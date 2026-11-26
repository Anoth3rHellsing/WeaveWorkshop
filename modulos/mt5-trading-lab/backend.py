"""Laboratorio MT5 — backend de Weave (solo librería estándar).

Lee artefactos ya producidos por MetaTrader 5 (informes del Strategy Tester en
HTML/XML, CSV de deals, .set, optimizaciones, notas, PDF, imágenes), los indexa
en SQLite y calcula métricas. Nunca se conecta a MT5, nunca ejecuta backtests,
nunca hace peticiones de red y nunca escribe fuera de su carpeta de datos
(<datos_dir>/mt5_lab: lab.sqlite3, raw/, exports/, backups/).

El contenido importado son DATOS: nunca se ejecuta, nunca se deserializa
(.pkl, .py, .ex5, .mq5, .dll… se guardan como adjuntos y ya está) y nunca se
interpreta como instrucciones.

Contrato con Weave: manejar(peticion) -> objeto | (codigo, objeto).
"""
import base64
import csv
import getpass
import hashlib
import io
import json
import math
import re
import shutil
import sqlite3
import statistics
import struct
import time
import unicodedata
import uuid
import xml.etree.ElementTree as ET
import zipfile
import zlib
from datetime import datetime
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qsl   # solo para leer la consulta de la ruta: sin red

VERSION = "1.1.1"
ESTADOS = ["Idea", "En prueba", "En demo", "Validada", "Superada", "Descartada"]
CUENTAS = ["backtest", "demo", "real", "desconocida"]
LIMITES_DEFECTO = {
    "zip_mb": 200,              # tamaño máximo de lo subido en una importación
    "archivos_importacion": 500,
    "archivos_estudio": 50,
    "almacen_mb": 500,          # almacenamiento total (aviso al 80 %)
    "descomprimido_mb": 1024,   # tamaño descomprimido total de un ZIP
    "ratio_compresion": 200,    # ratio máximo por entrada (bombas ZIP)
    "backup_mb": 50,            # importación "grande" -> copia de seguridad previa
    "backup_archivos": 100,
}
CONFIG_DEFECTO = {
    "umbral_dd": 1.5,           # alerta si DD real > 1,5 x DD estimado
    "umbral_beneficio_pct": 50.0,
    "tolerancia_min": 5,        # emparejado de operaciones real/backtest (minutos)
    "min_ops_celda": 30,        # meseta: mínimo de operaciones por celda
    "top_n": 10,
    "min_operaciones": 100,     # aviso de muestra pequeña
    "tolerancia_metricas": 0.01,
}
PELIGROSAS = {".pkl", ".pickle", ".joblib", ".npy", ".py", ".pyc", ".pyw", ".ipynb", ".ex5", ".ex4",
              ".mq5", ".mq4", ".mqh", ".dll", ".exe", ".bat", ".cmd", ".ps1", ".sh", ".js", ".vbs",
              ".so", ".dylib", ".jar", ".msi", ".com", ".scr", ".lnk", ".hta", ".wsf"}
IMAGENES = {".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
            ".webp": "image/webp", ".bmp": "image/bmp"}
TIMEFRAMES = ["M1", "M2", "M3", "M4", "M5", "M6", "M10", "M12", "M15", "M20", "M30",
              "H1", "H2", "H3", "H4", "H6", "H8", "H12", "D1", "W1", "MN1", "MN"]
MENOR_ES_MEJOR = {"dd_saldo_dinero", "dd_saldo_pct", "dd_saldo_rel_pct", "dd_equidad_dinero",
                  "dd_equidad_pct", "dd_equidad_rel_pct", "caida_r", "peor_racha", "peor_racha_importe_neg",
                  "tiempo_sin_maximo_dias", "dd_pct", "dd_dinero"}
METRICAS_CLAVE = ["n_operaciones", "beneficio_neto", "profit_factor", "sharpe", "dd_saldo_dinero",
                  "dd_saldo_pct", "dd_equidad_dinero", "dd_equidad_pct", "win_rate", "expectativa",
                  "factor_recuperacion"]
# Métricas con la MISMA definición en el informe de MT5 y en el recálculo -> se comparan.
MISMA_DEFINICION = ["beneficio_neto", "beneficio_bruto", "perdida_bruta", "profit_factor",
                    "n_operaciones", "win_rate", "expectativa", "dd_saldo_dinero"]
NOMBRES_METRICAS = {
    "n_operaciones": "Nº operaciones", "beneficio_neto": "Beneficio neto", "beneficio_bruto": "Beneficio bruto",
    "perdida_bruta": "Pérdida bruta", "profit_factor": "Profit factor", "sharpe": "Sharpe",
    "dd_saldo_dinero": "Caída máx. saldo", "dd_saldo_pct": "Caída máx. saldo %",
    "dd_saldo_rel_pct": "Caída relativa saldo %", "dd_equidad_dinero": "Caída máx. equidad",
    "dd_equidad_pct": "Caída máx. equidad %", "win_rate": "Win rate %", "expectativa": "Expectativa",
    "factor_recuperacion": "Factor de recuperación", "comisiones": "Comisiones", "swaps": "Swaps",
    "duracion_media_h": "Duración media (h)", "peor_racha": "Peor racha (ops)",
    "peor_racha_importe": "Peor racha (importe)", "tiempo_sin_maximo_dias": "Tiempo sin nuevo máximo (días)",
    "resultado_r": "Resultado (R)", "media_r": "Media por operación (R)", "caida_r": "Caída (R)",
    "sin_top10": "Resultado sin las 10 mejores", "sin_top20": "Resultado sin las 20 mejores",
    "sharpe_operaciones": "Sharpe por operación (recalc.)",
}


class ErrorLab(Exception):
    def __init__(self, codigo, mensaje, **extra):
        super().__init__(mensaje)
        self.codigo = codigo
        self.mensaje = mensaje
        self.extra = extra


# ---------------------------------------------------------------- utilidades

def ahora():
    return datetime.now().isoformat(timespec="seconds")


def nuevo_id():
    return uuid.uuid4().hex[:12]


def jd(o):
    return json.dumps(o, ensure_ascii=False, default=str)


def jl(s, defecto=None):
    if s is None or s == "":
        return defecto
    try:
        return json.loads(s)
    except (TypeError, ValueError):
        return defecto


def sin_acentos(s):
    return "".join(c for c in unicodedata.normalize("NFKD", str(s)) if not unicodedata.combining(c))


def norm(s):
    """Etiqueta/cabecera normalizada: minúsculas, sin acentos, sin paréntesis ni signos."""
    t = sin_acentos(s).lower()
    t = re.sub(r"\([^)]*\)", " ", t)
    t = re.sub(r"s\s*/\s*l", "sl", t)
    t = re.sub(r"t\s*/\s*p", "tp", t)
    return re.sub(r"[^a-z0-9%]+", "", t)


def nombre_seguro(nombre, maximo=80):
    """Nombre para almacenamiento: ASCII, sin rutas, corto. El original se guarda aparte."""
    base = Path(str(nombre).replace("\\", "/")).name or "archivo"
    ext = Path(base).suffix.lower()
    raiz = base[: -len(ext)] if ext else base
    raiz = sin_acentos(raiz)
    raiz = re.sub(r"[^A-Za-z0-9._-]+", "_", raiz).strip("._") or "archivo"
    ext = re.sub(r"[^a-z0-9.]+", "", ext)[:10]
    if len(raiz) + len(ext) > maximo:
        h = hashlib.sha1(base.encode("utf-8", "replace")).hexdigest()[:8]
        raiz = raiz[: maximo - len(ext) - 9] + "_" + h
    return raiz + ext


def decodificar(data):
    if data.startswith(b"\xff\xfe"):
        return data[2:].decode("utf-16-le", "replace"), "utf-16-le"
    if data.startswith(b"\xfe\xff"):
        return data[2:].decode("utf-16-be", "replace"), "utf-16-be"
    if data.startswith(b"\xef\xbb\xbf"):
        return data[3:].decode("utf-8", "replace"), "utf-8-sig"
    muestra = data[:4000]
    if len(muestra) >= 4:
        if muestra[1::2].count(0) > len(muestra) // 4:
            return data.decode("utf-16-le", "replace"), "utf-16-le"
        if muestra[0::2].count(0) > len(muestra) // 4:
            return data.decode("utf-16-be", "replace"), "utf-16-be"
    try:
        return data.decode("utf-8"), "utf-8"
    except UnicodeDecodeError:
        return data.decode("cp1252", "replace"), "cp1252"


def num(s):
    """Número tolerante: '10 000.00', '1.234,56', '1,234.56', '-12,5', '567.89 (5.12%)'."""
    if s is None or isinstance(s, bool):
        return None
    if isinstance(s, (int, float)):
        return float(s) if math.isfinite(float(s)) else None
    t = str(s).strip().replace("\u00a0", " ").replace("\u202f", " ").replace("\u2212", "-")
    m = re.search(r"[-+]?\s?\d[\d .,']*", t)
    if not m:
        return None
    x = m.group(0).strip().replace(" ", "").replace("'", "")
    if "," in x and "." in x:
        if x.rfind(",") > x.rfind("."):
            x = x.replace(".", "").replace(",", ".")
        else:
            x = x.replace(",", "")
    elif "," in x:
        x = x.replace(",", "") if x.count(",") > 1 else x.replace(",", ".")
    elif x.count(".") > 1:
        x = x.replace(".", "")
    x = x.rstrip(".")
    try:
        v = float(x)
    except ValueError:
        return None
    return v if math.isfinite(v) else None


def pct_parentesis(s):
    m = re.search(r"\(\s*([-+]?[\d\s.,]+)\s*%\s*\)", str(s or ""))
    return num(m.group(1)) if m else None


def dinero_parentesis(s):
    m = re.search(r"\(\s*([-+]?[\d\s.,]+)\s*\)", str(s or ""))
    return num(m.group(1)) if m else None


_F_ISO = re.compile(r"^\s*(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?")
_F_DMY = re.compile(r"^\s*(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?")


def fecha(s, orden=None):
    """Fecha/hora tal cual (hora del servidor, sin convertir) -> 'YYYY-MM-DDTHH:MM:SS'."""
    if s is None:
        return None
    t = str(s).strip()
    m = _F_ISO.match(t)
    if m:
        y, mo, d = int(m.group(1)), int(m.group(2)), int(m.group(3))
    else:
        m = _F_DMY.match(t)
        if not m:
            return None
        a, b, y = int(m.group(1)), int(m.group(2)), int(m.group(3))
        if orden == "mdy":
            mo, d = a, b
        else:
            d, mo = a, b
    hh, mi, ss = int(m.group(4) or 0), int(m.group(5) or 0), int(m.group(6) or 0)
    try:
        return datetime(y, mo, d, hh, mi, ss).isoformat()
    except ValueError:
        return None


def orden_fechas(valores):
    """'iso' | 'dmy' | 'mdy' | None (ambiguo: hay que confirmar)."""
    dmy = mdy = False
    vistos = False
    for v in valores:
        t = str(v or "").strip()
        if not t:
            continue
        if _F_ISO.match(t):
            return "iso"
        m = _F_DMY.match(t)
        if m:
            vistos = True
            a, b = int(m.group(1)), int(m.group(2))
            if a > 12:
                dmy = True
            if b > 12:
                mdy = True
    if not vistos:
        return "iso"
    if dmy and not mdy:
        return "dmy"
    if mdy and not dmy:
        return "mdy"
    return None


def dt(s):
    try:
        return datetime.fromisoformat(s) if s else None
    except ValueError:
        return None


def mediana(xs):
    xs = [x for x in xs if x is not None]
    return statistics.median(xs) if xs else None


def percentil(xs, p):
    xs = sorted(x for x in xs if x is not None)
    if not xs:
        return None
    if len(xs) == 1:
        return xs[0]
    k = (len(xs) - 1) * p / 100.0
    f = math.floor(k)
    c = min(f + 1, len(xs) - 1)
    return xs[f] + (xs[c] - xs[f]) * (k - f)


def redondear(v, n=4):
    return None if v is None else round(v, n)


def levenshtein(a, b):
    if a == b:
        return 0
    if not a or not b:
        return max(len(a), len(b))
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def tokens(s):
    return [t for t in re.split(r"[^a-z0-9.]+", sin_acentos(s).lower()) if t]


# ---------------------------------------------------------------- lectura de tablas

class _Tablas(HTMLParser):
    """Extrae filas/celdas de texto de un HTML. Nunca renderiza ni ejecuta nada."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.filas, self.texto = [], []
        self.fila = self.celda = None
        self.ignorar = 0
        self.titulo = ""
        self.en_titulo = False

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.ignorar += 1
        elif tag == "title":
            self.en_titulo = True
        elif tag == "tr":
            self._cerrar_fila()
            self.fila = []
        elif tag in ("td", "th"):
            if self.fila is None:
                self.fila = []
            self._cerrar_celda()
            self.celda = []
        elif tag == "br" and self.celda is not None:
            self.celda.append(" ")

    def handle_endtag(self, tag):
        if tag in ("script", "style"):
            self.ignorar = max(0, self.ignorar - 1)
        elif tag == "title":
            self.en_titulo = False
        elif tag in ("td", "th"):
            self._cerrar_celda()
        elif tag in ("tr", "table"):
            self._cerrar_fila()

    def handle_data(self, d):
        if self.ignorar:
            return
        if self.en_titulo:
            self.titulo += d
        elif self.celda is not None:
            self.celda.append(d)
        else:
            self.texto.append(d)

    def _cerrar_celda(self):
        if self.celda is not None and self.fila is not None:
            self.fila.append(re.sub(r"\s+", " ", "".join(self.celda)).strip())
            self.texto.append(" ".join(self.celda))
        self.celda = None

    def _cerrar_fila(self):
        self._cerrar_celda()
        if self.fila is not None and any(self.fila):
            self.filas.append(self.fila)
        self.fila = None


def filas_html(texto):
    p = _Tablas()
    p.feed(texto)
    p.close()
    p._cerrar_fila()
    return p.filas, p.titulo.strip(), " ".join(p.texto)


def xml_seguro(texto):
    if re.search(r"<!DOCTYPE|<!ENTITY", texto, re.I):
        raise ErrorLab(400, "XML con DOCTYPE o entidades: no se analiza por seguridad")
    texto = re.sub(r"^\s*<\?xml[^>]*\?>", "", texto)
    return ET.fromstring(texto)


def filas_xml(texto):
    """Filas de un XML de hoja de cálculo (formato de exportación de MT5). None si no es tabular."""
    raiz = xml_seguro(texto)
    filas = []
    for el in raiz.iter():
        if str(el.tag).split("}")[-1] != "Row":
            continue
        fila = []
        for c in el:
            if str(c.tag).split("}")[-1] != "Cell":
                continue
            idx = None
            for k, v in c.attrib.items():
                if k.split("}")[-1] == "Index":
                    idx = int(v)
            if idx and idx - 1 > len(fila):
                fila.extend([""] * (idx - 1 - len(fila)))
            fila.append(re.sub(r"\s+", " ", "".join(c.itertext())).strip())
        if any(fila):
            filas.append(fila)
    return filas or None


def filas_csv(texto):
    lineas = [l for l in texto.splitlines() if l.strip()]
    if not lineas:
        return [], ","
    cab = lineas[0]
    sep = max([",", ";", "\t"], key=lambda s: cab.count(s))
    if cab.count(sep) == 0:
        sep = ","
    filas = [[c.strip() for c in f] for f in csv.reader(io.StringIO("\n".join(lineas)), delimiter=sep)]
    return [f for f in filas if any(f)], sep


# ---------------------------------------------------------------- cabeceras y alias

ALIAS = {
    "ticket": ["ticket", "deal", "transaccion", "trato", "negocio", "numero", "id", "nro"],
    "posicion": ["position", "posicion", "positionid", "idposicion"],
    "orden": ["order", "orden"],
    "tipo": ["type", "tipo"],
    "direccion": ["direction", "direccion", "entry", "sentido"],
    "volumen": ["volume", "volumen", "lots", "lotes", "lote", "size"],
    "precio": ["price", "precio", "openprice", "precioapertura", "precioentrada", "entryprice",
               "preciodeapertura", "preciodeentrada"],
    "precio_cierre": ["closeprice", "preciocierre", "preciosalida", "exitprice", "preciodecierre",
                      "preciodesalida"],
    "beneficio": ["profit", "beneficio", "ganancia", "pl", "pnl", "profitloss"],
    "hora_apertura": ["opentime", "timeopen", "horaapertura", "fechaapertura", "apertura", "entrytime",
                      "horaentrada", "fechahoradeapertura", "horadeapertura", "fechadeapertura", "opendate",
                      "timeopened"],
    "hora_cierre": ["closetime", "timeclose", "horacierre", "fechacierre", "cierre", "exittime", "horasalida",
                    "fechahoradecierre", "horadecierre", "fechadecierre", "closedate", "timeclosed"],
    "hora": ["time", "hora", "fecha", "fechahora", "datetime", "date", "tiempo"],
    "comision": ["commission", "comision", "comisiones", "fee", "fees", "commissions"],
    "swap": ["swap", "swaps"],
    "simbolo": ["symbol", "simbolo", "instrument", "instrumento", "activo"],
    "sl": ["sl", "stoploss"],
    "tp": ["tp", "takeprofit"],
    "riesgo": ["risk", "riesgo", "riesgoinicial", "initialrisk"],
    "balance": ["balance", "saldo"],
    "comentario": ["comment", "comentario"],
    "estado": ["state", "estado"],
}
_ALIAS_INV = {a: c for c, lista in ALIAS.items() for a in lista}
NOMBRE_COLUMNA = {"ticket": "ticket", "tipo": "tipo", "volumen": "volumen", "precio": "precio",
                  "beneficio": "beneficio", "hora_apertura": "hora apertura", "hora_cierre": "hora cierre",
                  "hora": "hora", "direccion": "dirección"}


def mapear_cabecera(cab):
    pos = {}
    for i, h in enumerate(cab):
        c = _ALIAS_INV.get(norm(h))
        if c:
            pos.setdefault(c, []).append(i)
    m = {c: v[0] for c, v in pos.items()}
    # Exportación de posiciones de MT5: dos columnas "Time" y dos "Price" (apertura, cierre).
    if len(pos.get("hora", [])) >= 2 and "hora_apertura" not in m and "hora_cierre" not in m:
        m["hora_apertura"], m["hora_cierre"] = pos["hora"][0], pos["hora"][1]
        del m["hora"]
    if len(pos.get("precio", [])) >= 2 and "precio_cierre" not in m:
        m["precio_cierre"] = pos["precio"][1]
    if "ticket" not in m and "posicion" in m and "direccion" not in m:
        m["ticket"] = m.pop("posicion")
    return m


def tipo_op(s):
    n = norm(s)
    if n.startswith("buy") or n.startswith("compra"):
        return "buy"
    if n.startswith("sell") or n.startswith("venta"):
        return "sell"
    if n in ("balance", "saldo", "deposit", "deposito", "withdrawal", "retiro", "retirada", "credit",
             "credito", "correction", "correccion", "bonus", "bono", "charge", "cargo"):
        return "balance"
    return None


def direccion_op(s):
    n = norm(s)
    if n in ("in", "entrada"):
        return "in"
    if n in ("out", "salida", "outby"):
        return "out"
    if n in ("inout", "entradasalida", "reverse", "reversa"):
        return "inout"
    return None


# ---------------------------------------------------------------- listas de operaciones propias

# Nombres de columna (ya normalizados con norm) de las listas de operaciones que escriben los
# backtests propios (Python), en orden de preferencia. No son exportaciones de MT5.
_PROPIO = {
    "lado": ("direction", "side", "lado", "direccion", "sentido"),
    "apertura": ("entrytime", "entryt", "opentime", "timeopen", "horaentrada", "horaapertura"),
    "cierre": ("exittime", "exitt", "closetime", "timeclose", "horasalida", "horacierre"),
    "pnl": ("pnl", "profit", "pl", "beneficio", "profitloss"),
    "entrada": ("entry", "entryprice", "openprice", "precioentrada", "precioapertura"),
    "salida": ("exit", "exitprice", "closeprice", "preciosalida", "preciocierre"),
    "volumen": ("lot", "volume", "volumen", "lots", "lotes", "size"),
    "sl": ("sl", "stoploss"),
    "r": ("r", "rmultiple", "rmult"),
    "saldo": ("balance", "saldo"),
    "motivo": ("reason", "motivo", "comment", "comentario"),
    "simbolo": ("symbol", "simbolo", "instrument", "instrumento"),
    "ticket": ("ticket", "id", "trade", "tradeid"),
}
_LADOS = {"long": "buy", "largo": "buy", "buy": "buy", "compra": "buy",
          "short": "sell", "corto": "sell", "sell": "sell", "venta": "sell"}


def lado_propio(v):
    """long/short, buy/sell o 1/-1 -> 'buy' | 'sell' | None."""
    t = str(v or "").strip().lower()
    if t in _LADOS:
        return _LADOS[t]
    try:
        x = float(t)
    except ValueError:
        return None
    return "buy" if x == 1 else ("sell" if x == -1 else None)


def _decimal(x, cifras=8):
    return ("%.*f" % (cifras, x)).rstrip("0").rstrip(".") or "0"


def adaptar_operaciones_propias(filas):
    """Lista de operaciones de un backtest propio -> tabla de posiciones que ya sabe leer el importador.

    Se reconoce por: sin columna de tipo, con hora de entrada, hora de salida, beneficio y una
    columna de lado cuyos valores son TODOS long/short, buy/sell o 1/-1 (en un CSV de deals de MT5
    esa columna dice in/out, así que no se confunde). Lo que el archivo no trae se deduce y se avisa:
    ticket = número de fila, depósito = saldo de la primera fila menos su beneficio, riesgo = |beneficio / R|.
    Devuelve (filas, avisos). Si no es ese formato devuelve (filas, []) sin tocar nada."""
    if len(filas) < 2:
        return filas, []
    cab = [norm(h) for h in filas[0]]
    if "type" in cab or "tipo" in cab:
        return filas, []
    col = {}
    for k, nombres in _PROPIO.items():
        for nb in nombres:
            if nb in cab:
                col[k] = cab.index(nb)
                break
    if not all(k in col for k in ("lado", "apertura", "cierre", "pnl")):
        return filas, []

    def g(f, k):
        i = col.get(k)
        return f[i] if i is not None and i < len(f) else ""

    cuerpo = filas[1:]
    lados = [lado_propio(g(f, "lado")) for f in cuerpo]
    if any(l is None for l in lados):
        return filas, []
    original = filas[0]
    avisos = ["Lista de operaciones de un backtest propio (no es una exportación de MT5): se leyó «%s» como lado, "
              "«%s» como apertura, «%s» como cierre y «%s» como beneficio"
              % tuple(original[col[k]] for k in ("lado", "apertura", "cierre", "pnl"))]
    if "ticket" not in col:
        avisos.append("No trae ticket: las operaciones se numeran por orden de fila")
    extras = [(k, t) for k, t in (("sl", "S/L"), ("r", "Risk"), ("simbolo", "Symbol")) if k in col]
    salida = [["Ticket", "Open Time", "Type", "Volume", "Price", "Close Time", "Close Price", "Profit"]
              + [t for _, t in extras] + ["Comment"]]
    tramos = False
    for n, (f, lado) in enumerate(zip(cuerpo, lados), 1):
        crudo = g(f, "volumen")
        partes = [num(x) for x in str(crudo).split("/")]
        partes = [x for x in partes if x is not None]
        tramos = tramos or len(partes) > 1
        fila = [g(f, "ticket") or str(n), g(f, "apertura"), lado, _decimal(sum(partes)) if partes else "",
                g(f, "entrada"), g(f, "cierre"), g(f, "salida"), g(f, "pnl")]
        for k, _ in extras:
            if k == "r":
                pnl, r = num(g(f, "pnl")), num(g(f, "r"))
                fila.append(_decimal(abs(pnl / r), 4) if pnl is not None and r and abs(r) > 1e-9 else "")
            else:
                fila.append(g(f, k))
        fila.append(g(f, "motivo"))
        salida.append(fila)
    if tramos:
        avisos.append("Volumen por tramos (a/b/c): se suma")
    if "r" in col:
        avisos.append("Riesgo por operación deducido de beneficio / R")
    if "saldo" in col:
        saldo0, pnl0 = num(g(cuerpo[0], "saldo")), num(g(cuerpo[0], "pnl"))
        deposito = round(saldo0 - pnl0, 2) if saldo0 is not None and pnl0 is not None else None
        if deposito and deposito > 0:
            t0 = g(cuerpo[0], "apertura")
            salida.insert(1, ["0", t0, "balance", "", "", t0, "", _decimal(deposito, 2)]
                          + ["" for _ in extras] + ["Depósito inicial deducido del saldo"])
            avisos.append("Depósito inicial deducido del saldo de la primera fila: %.2f" % deposito)
    if any(re.search(r"(?:[+-]\d{2}:?\d{2}|Z)\s*$", g(f, "apertura")) for f in cuerpo[:50]):
        avisos.append("Las horas traen zona horaria: se guardan tal cual, sin convertir")
    return salida, avisos


# ---------------------------------------------------------------- deals -> operaciones

def procesar_deals(deals):
    """Empareja entradas y salidas por posición (o FIFO por símbolo y lado si no hay posición).
    Soporta cierres parciales, coberturas, reversos (in/out) y posiciones abiertas.
    Depósitos y retiradas van aparte (flujos). Devuelve (operaciones, flujos, abiertas, avisos)."""
    deals = sorted(deals, key=lambda d: (d["hora"], d.get("orden_n", 0)))
    ops, flujos, avisos = [], [], []
    por_id, colas = {}, {}

    def cola(d, lado):
        if d.get("posicion"):
            return por_id.setdefault(d["posicion"], [])
        return colas.setdefault((d.get("simbolo") or "", lado), [])

    def abrir(d, lado, vol):
        if vol <= 1e-12:
            return
        frac = vol / d["volumen"] if d["volumen"] else 1.0
        cola(d, lado).append({"lado": lado, "vol": vol, "precio": d["precio"], "apertura": d["hora"],
                              "comision": (d.get("comision") or 0.0) * frac, "simbolo": d.get("simbolo"),
                              "sl": d.get("sl"), "orden": d.get("orden")})

    for d in deals:
        t = d["tipo"]
        if t == "balance":
            flujos.append({"hora": d["hora"], "importe": d.get("beneficio") or 0.0,
                           "comentario": d.get("comentario") or ""})
            continue
        if t not in ("buy", "sell"):
            continue
        dirc = d.get("direccion")
        if dirc == "in":
            abrir(d, t, d["volumen"])
            continue
        if dirc not in ("out", "inout"):
            continue
        lado = "buy" if t == "sell" else "sell"   # una salida "sell" cierra una posición "buy"
        q = cola(d, lado)
        resto, cerrado, coste_px, com_ent = d["volumen"], 0.0, 0.0, 0.0
        apertura, sl, lado_real = None, None, lado
        while resto > 1e-12 and q:
            p = q[0]
            tomar = min(p["vol"], resto)
            share = p["comision"] * (tomar / p["vol"]) if p["vol"] else 0.0
            p["comision"] -= share
            com_ent += share
            coste_px += tomar * (p["precio"] or 0.0)
            apertura = p["apertura"] if apertura is None else min(apertura, p["apertura"])
            sl = sl if sl is not None else p.get("sl")
            lado_real = p["lado"]
            p["vol"] -= tomar
            resto -= tomar
            cerrado += tomar
            if p["vol"] <= 1e-12:
                q.pop(0)
        frac_cierre = (cerrado / d["volumen"]) if (d["volumen"] and dirc == "inout") else 1.0
        if cerrado <= 1e-12:
            avisos.append(f"Salida sin entrada previa (ticket {d.get('ticket')}): se cuenta con apertura desconocida")
        ops.append({
            "ticket": d.get("ticket"), "simbolo": d.get("simbolo"), "tipo": lado_real,
            "volumen": round(cerrado if cerrado > 1e-12 else d["volumen"], 8),
            "apertura": apertura, "cierre": d["hora"],
            "precio_apertura": (coste_px / cerrado) if cerrado > 1e-12 else None,
            "precio_cierre": d["precio"], "beneficio": d.get("beneficio") or 0.0,
            "comision": (d.get("comision") or 0.0) * frac_cierre + com_ent if d.get("comision") is not None or com_ent else (None if d.get("comision") is None else 0.0),
            "swap": d.get("swap"), "sl": sl, "riesgo": d.get("riesgo"),
        })
        if dirc == "inout" and resto > 1e-12:
            d2 = dict(d)
            d2["comision"] = (d.get("comision") or 0.0) * (resto / d["volumen"]) if d.get("comision") is not None else None
            d2["volumen"] = resto
            abrir(d2, t, resto)
    abiertas = [dict(p) for q in list(por_id.values()) + list(colas.values()) for p in q if p["vol"] > 1e-12]
    return ops, flujos, abiertas, avisos


def leer_deals_filas(filas, orden=None, mapa=None, cab_idx=0):
    """Tabla de deals (hora, tipo, dirección...). mapa = cabecera ya mapeada."""
    cab = filas[cab_idx]
    m = mapa or mapear_cabecera(cab)
    tiene = {k: k in m for k in ("comision", "swap", "simbolo", "sl")}
    col_h = m.get("hora", m.get("hora_cierre"))
    deals = []
    for n, f in enumerate(filas[cab_idx + 1:]):
        def g(k):
            i = m.get(k)
            return f[i] if i is not None and i < len(f) else None
        h = fecha(f[col_h] if col_h is not None and col_h < len(f) else None, orden)
        if not h:
            continue
        t = tipo_op(g("tipo"))
        if t is None:
            continue
        deals.append({
            "hora": h, "orden_n": n, "ticket": g("ticket"), "tipo": t, "direccion": direccion_op(g("direccion")),
            "volumen": num(g("volumen")) or 0.0, "precio": num(g("precio")), "beneficio": num(g("beneficio")) or 0.0,
            "comision": num(g("comision")) if tiene["comision"] else None,
            "swap": num(g("swap")) if tiene["swap"] else None,
            "simbolo": g("simbolo"), "posicion": g("posicion"), "orden": g("orden"),
            "sl": num(g("sl")) if tiene["sl"] else None, "comentario": g("comentario"),
            "riesgo": num(g("riesgo")) if "riesgo" in m else None, "balance": num(g("balance")),
        })
    return deals, tiene


def analizar_csv_deals(filas, orden=None):
    """CSV de deals/posiciones. Devuelve dict o lanza ErrorLab(422) nombrando las columnas ausentes."""
    filas, avisos_propio = adaptar_operaciones_propias(filas)
    cab = filas[0]
    m = mapear_cabecera(cab)
    if "direccion" in m:   # formato deals (una fila por deal, entradas y salidas)
        if "hora" not in m and "hora_cierre" in m:
            m["hora"] = m["hora_cierre"]
        requeridas = ["ticket", "hora", "tipo", "direccion", "volumen", "precio", "beneficio"]
        formato = "deals"
    else:                  # formato posiciones (una fila por operación cerrada)
        requeridas = ["ticket", "tipo", "volumen", "precio", "beneficio", "hora_apertura", "hora_cierre"]
        formato = "posiciones"
    faltan = [NOMBRE_COLUMNA[c] for c in requeridas if c not in m]
    if faltan:
        raise ErrorLab(422, "CSV de deals rechazado. Faltan columnas obligatorias: " + ", ".join(faltan),
                       columnas_ausentes=faltan)
    cols_fecha = [m.get("hora"), m.get("hora_apertura"), m.get("hora_cierre")]
    valores = [f[i] for f in filas[1:] for i in cols_fecha if i is not None and i < len(f)]
    detectado = orden_fechas(valores)
    ambigua = detectado is None
    orden_uso = orden or (detectado if detectado in ("dmy", "mdy") else "dmy")
    tiene = {k: k in m for k in ("comision", "swap", "simbolo", "sl", "riesgo")}
    if formato == "deals":
        deals, _ = leer_deals_filas(filas, orden_uso, m)
        ops, flujos, abiertas, avisos = procesar_deals(deals)
    else:
        ops, flujos, avisos, abiertas = [], [], [], []
        for f in filas[1:]:
            def g(k):
                i = m.get(k)
                return f[i] if i is not None and i < len(f) else None
            t = tipo_op(g("tipo"))
            if t == "balance":
                flujos.append({"hora": fecha(g("hora_cierre") or g("hora_apertura"), orden_uso),
                               "importe": num(g("beneficio")) or 0.0, "comentario": g("comentario") or ""})
                continue
            if t is None:
                continue
            cierre = fecha(g("hora_cierre"), orden_uso)
            if not cierre:
                abiertas.append({"ticket": g("ticket"), "apertura": fecha(g("hora_apertura"), orden_uso)})
                continue
            ops.append({
                "ticket": g("ticket"), "simbolo": g("simbolo"), "tipo": t, "volumen": num(g("volumen")) or 0.0,
                "apertura": fecha(g("hora_apertura"), orden_uso), "cierre": cierre,
                "precio_apertura": num(g("precio")), "precio_cierre": num(g("precio_cierre")),
                "beneficio": num(g("beneficio")) or 0.0,
                "comision": num(g("comision")) if tiene["comision"] else None,
                "swap": num(g("swap")) if tiene["swap"] else None,
                "sl": num(g("sl")) if tiene["sl"] else None,
                "riesgo": num(g("riesgo")) if tiene["riesgo"] else None,
            })
    ops.sort(key=lambda o: o["cierre"] or "")
    no_calc = []
    if not tiene["comision"]:
        no_calc.append("comisiones")
    if not tiene["swap"]:
        no_calc.append("swaps")
    if not tiene["simbolo"]:
        no_calc.append("por_simbolo")
    simbolos = [o["simbolo"] for o in ops if o.get("simbolo")]
    simbolo = max(set(simbolos), key=simbolos.count) if simbolos else None
    return {"formato": formato, "operaciones": ops, "flujos": flujos, "abiertas": abiertas,
            "avisos": avisos_propio + avisos, "propio": bool(avisos_propio),
            "tiene": tiene, "no_calculables_columnas": no_calc, "simbolo": simbolo,
            "fecha_ambigua": ambigua, "orden_fechas": orden_uso if ambigua else detectado}


# ---------------------------------------------------------------- métricas

def calcular_metricas(ops, deposito=None, flujos=None, tiene=None):
    """Métricas sobre operaciones cerradas ordenadas por hora de cierre (hora del servidor).
    Definición de operación: cada salida (out/inout), su resultado = beneficio + comisión
    (incluida la parte de la comisión de entrada) + swap. Igual que el total de MT5."""
    tiene = tiene or {}
    ops = sorted([o for o in ops if o.get("cierre")], key=lambda o: o["cierre"])
    res = {}
    no_calc = []
    if deposito is None and flujos:
        primero = ops[0]["cierre"] if ops else None
        dep = sum(f["importe"] for f in flujos if f.get("hora") and (primero is None or f["hora"] <= primero) and f["importe"] > 0)
        deposito = dep or None
    netos = [(o.get("beneficio") or 0.0) + (o.get("comision") or 0.0) + (o.get("swap") or 0.0) for o in ops]
    n = len(ops)
    res["n_operaciones"] = n
    gp = sum(x for x in netos if x > 0)
    gl = sum(x for x in netos if x < 0)
    res["beneficio_bruto"] = round(gp, 2)
    res["perdida_bruta"] = round(gl, 2)
    res["beneficio_neto"] = round(gp + gl, 2)
    res["profit_factor"] = round(gp / abs(gl), 4) if gl < 0 else None
    gan = sum(1 for x in netos if x > 0)
    res["ganadoras"] = gan
    res["perdedoras"] = sum(1 for x in netos if x < 0)
    res["win_rate"] = round(gan / n * 100, 4) if n else None
    res["expectativa"] = round((gp + gl) / n, 4) if n else None
    res["largas"] = sum(1 for o in ops if o.get("tipo") == "buy")
    res["cortas"] = sum(1 for o in ops if o.get("tipo") == "sell")
    res["comisiones"] = round(sum(o.get("comision") or 0 for o in ops), 2) if tiene.get("comision", True) else None
    res["swaps"] = round(sum(o.get("swap") or 0 for o in ops), 2) if tiene.get("swap", True) else None
    res["incluye_comision"] = bool(tiene.get("comision", True))
    res["incluye_swap"] = bool(tiene.get("swap", True))
    # Curva de saldo y caídas (sobre saldo: con solo operaciones no hay equidad).
    base = deposito or 0.0
    saldo, pico, dd_max, dd_pct_en_max, dd_rel = base, base, 0.0, None, 0.0
    curva = [[ops[0]["apertura"] or ops[0]["cierre"], round(base, 2)]] if ops else []
    ultimo_max_t, sin_max = (dt(ops[0]["cierre"]) if ops else None), 0.0
    for o, x in zip(ops, netos):
        saldo += x
        curva.append([o["cierre"], round(saldo, 2)])
        t = dt(o["cierre"])
        if saldo > pico + 1e-9:
            pico = saldo
            if ultimo_max_t and t:
                sin_max = max(sin_max, (t - ultimo_max_t).total_seconds() / 86400)
            ultimo_max_t = t
        caida = pico - saldo
        if caida > dd_max + 1e-9:
            dd_max = caida
            dd_pct_en_max = caida / pico * 100 if pico > 0 and deposito else None
        if pico > 0 and deposito:
            dd_rel = max(dd_rel, caida / pico * 100)
    if ops and ultimo_max_t and dt(ops[-1]["cierre"]):
        sin_max = max(sin_max, (dt(ops[-1]["cierre"]) - ultimo_max_t).total_seconds() / 86400)
    res["dd_saldo_dinero"] = round(dd_max, 2)
    res["dd_saldo_pct"] = redondear(dd_pct_en_max, 4)
    res["dd_saldo_rel_pct"] = redondear(dd_rel, 4) if deposito else None
    res["dd_equidad_dinero"] = None
    res["dd_equidad_pct"] = None
    res["factor_recuperacion"] = round((gp + gl) / dd_max, 4) if dd_max > 0 else None
    res["tiempo_sin_maximo_dias"] = round(sin_max, 2) if ops else None
    res["deposito"] = deposito
    # Sharpe por operación (definición propia: media/desv. de rendimientos por operación).
    rends, s = [], base
    for x in netos:
        if s > 0:
            rends.append(x / s)
        s += x
    if len(rends) >= 2 and statistics.pstdev(rends) > 0:
        res["sharpe_operaciones"] = round(statistics.mean(rends) / statistics.stdev(rends), 4)
    else:
        res["sharpe_operaciones"] = None
    dur = [(dt(o["cierre"]) - dt(o["apertura"])).total_seconds() / 3600 for o in ops if dt(o.get("apertura")) and dt(o.get("cierre"))]
    res["duracion_media_h"] = round(statistics.mean(dur), 4) if dur else None
    # Peor racha
    racha = peor = 0
    imp = peor_imp = 0.0
    for x in netos:
        if x < 0:
            racha += 1
            imp += x
            if racha > peor or (racha == peor and imp < peor_imp):
                peor, peor_imp = racha, imp
        else:
            racha, imp = 0, 0.0
    res["peor_racha"] = peor
    res["peor_racha_importe"] = round(peor_imp, 2)
    # Por año y por mes
    por_anio, por_mes, por_simbolo = {}, {}, {}
    for o, x in zip(ops, netos):
        por_anio[o["cierre"][:4]] = round(por_anio.get(o["cierre"][:4], 0.0) + x, 2)
        por_mes[o["cierre"][:7]] = round(por_mes.get(o["cierre"][:7], 0.0) + x, 2)
        if o.get("simbolo"):
            por_simbolo[o["simbolo"]] = round(por_simbolo.get(o["simbolo"], 0.0) + x, 2)
    res["por_anio"], res["por_mes"] = por_anio, por_mes
    res["por_simbolo"] = por_simbolo if tiene.get("simbolo", True) and por_simbolo else None
    orden_desc = sorted(netos, reverse=True)
    res["sin_top10"] = round(sum(orden_desc[10:]), 2) if n > 10 else None
    res["sin_top20"] = round(sum(orden_desc[20:]), 2) if n > 20 else None
    # R: exige el riesgo inicial (columna de riesgo, o stop inicial + precios).
    rs = []
    for o, x in zip(ops, netos):
        r = o.get("riesgo")
        if not r and o.get("sl") and o.get("precio_apertura") and o.get("precio_cierre") and o["precio_cierre"] != o["precio_apertura"]:
            r = abs(o["precio_apertura"] - o["sl"]) * abs((o.get("beneficio") or 0.0) / (o["precio_cierre"] - o["precio_apertura"]))
        rs.append(x / r if r and r > 0 else None)
    conocidos = [r for r in rs if r is not None]
    if conocidos:
        res["resultado_r"] = round(sum(conocidos), 4)
        res["media_r"] = round(statistics.mean(conocidos), 4)
        acc = p = c = 0.0
        for r in conocidos:
            acc += r
            p = max(p, acc)
            c = max(c, p - acc)
        res["caida_r"] = round(c, 4)
        res["r_parcial"] = len(conocidos) < n
    else:
        res["resultado_r"] = res["media_r"] = res["caida_r"] = None
        if n:
            no_calc += ["resultado_r", "media_r", "caida_r"]
    # Swap: el probador no cobra swap en símbolos propios -> marcar "sin swap".
    noches = sum(1 for o in ops if dt(o.get("apertura")) and dt(o.get("cierre")) and dt(o["cierre"]).date() > dt(o["apertura"]).date())
    res["sin_swap"] = bool(tiene.get("swap", True) and noches > 0 and all(not (o.get("swap") or 0) for o in ops))
    res["posiciones_con_noche"] = noches
    return res, curva, no_calc


def metricas_ajustadas_swap(ops, deposito, flujos, tiene, swap_largo, swap_corto):
    """Versión ajustada con swap por lote y noche (no borra la original)."""
    nuevas = []
    for o in ops:
        o2 = dict(o)
        a, c = dt(o.get("apertura")), dt(o.get("cierre"))
        noches = (c.date() - a.date()).days if a and c else 0
        tasa = swap_largo if o.get("tipo") == "buy" else swap_corto
        o2["swap"] = (o.get("swap") or 0.0) + noches * (o.get("volumen") or 0.0) * tasa
        nuevas.append(o2)
    t = dict(tiene or {})
    t["swap"] = True
    return calcular_metricas(nuevas, deposito, flujos, t)


# ---------------------------------------------------------------- informes del Strategy Tester

def clasificar_etiqueta(etq):
    n = norm(etq)
    if not n:
        return None
    if any(w in n for w in ("reduccion", "disminucion", "drawdown", "caida", "retroceso")):
        tgt = "equidad" if any(w in n for w in ("equidad", "equity", "fondos", "patrimonio")) else (
            "saldo" if ("balance" in n or "saldo" in n) else None)
        tipo = "abs" if "absolut" in n else "max" if "maxim" in n else "rel" if "relativ" in n else None
        if tgt and tipo:
            return f"dd_{tgt}_{tipo}"
        return None
    tabla = {
        "experto": "experto", "expert": "experto", "asesor": "experto", "asesorexperto": "experto",
        "simbolo": "simbolo", "symbol": "simbolo", "periodo": "periodo", "period": "periodo",
        "parametros": "parametros", "inputs": "parametros", "parametrosdeentrada": "parametros",
        "entradas": "parametros", "empresa": "empresa", "company": "empresa", "broker": "empresa",
        "divisa": "divisa", "currency": "divisa", "moneda": "divisa",
        "depositoinicial": "deposito", "initialdeposit": "deposito", "deposito": "deposito",
        "apalancamiento": "apalancamiento", "leverage": "apalancamiento",
        "calidaddelhistorial": "calidad_historial", "historyquality": "calidad_historial",
        "calidaddehistorial": "calidad_historial", "calidaddelahistoria": "calidad_historial",
        "barras": "barras", "bars": "barras", "ticks": "ticks", "simbolos": "simbolos", "symbols": "simbolos",
        "modelo": "modelo_ticks", "modelado": "modelo_ticks", "modelling": "modelo_ticks", "modeling": "modelo_ticks",
        "beneficioneto": "beneficio_neto", "beneficionetototal": "beneficio_neto", "totalnetprofit": "beneficio_neto",
        "netprofit": "beneficio_neto", "beneficiobruto": "beneficio_bruto", "grossprofit": "beneficio_bruto",
        "perdidasbrutas": "perdida_bruta", "perdidabruta": "perdida_bruta", "grossloss": "perdida_bruta",
        "factordebeneficio": "profit_factor", "factordebeneficios": "profit_factor", "profitfactor": "profit_factor",
        "factordeganancia": "profit_factor", "rentabilidad": "profit_factor",
        "beneficioesperado": "expectativa", "expectedpayoff": "expectativa", "gananciaesperada": "expectativa",
        "factorderecuperacion": "factor_recuperacion", "recoveryfactor": "factor_recuperacion",
        "ratiodesharpe": "sharpe", "sharperatio": "sharpe", "coeficientedesharpe": "sharpe", "indicedesharpe": "sharpe",
        "totaldeoperaciones": "n_operaciones", "totaltrades": "n_operaciones", "operacionestotales": "n_operaciones",
        "totaldetransacciones": "n_transacciones", "totaldeals": "n_transacciones",
        "operacionesrentables": "ganadoras", "transaccionesrentables": "ganadoras", "profittrades": "ganadoras",
        "operacionesganadoras": "ganadoras", "tradesrentables": "ganadoras",
        "operacionesirrentables": "perdedoras", "transaccionesirrentables": "perdedoras", "losstrades": "perdedoras",
        "operacionesperdedoras": "perdedoras", "operacionesconperdidas": "perdedoras",
        "posicionescortas": "cortas", "shorttrades": "cortas", "posicioneslargas": "largas", "longtrades": "largas",
        "zscore": "z_score", "ahpr": "ahpr", "ghpr": "ghpr", "correlacionlr": "lr_correlacion",
        "lrcorrelation": "lr_correlacion", "ontesterresultado": "ontester", "ontesterresult": "ontester",
    }
    return tabla.get(n)


def parse_parametro(txt):
    if "=" not in txt:
        return None
    k, v = txt.split("=", 1)
    k = k.strip()
    if not re.match(r"^[A-Za-z_][\w .]*$", k):
        return None
    v = v.strip()
    nv = num(v) if re.match(r"^[-+]?[\d\s.,]+$", v) else None
    return k, (nv if nv is not None else v)


def separar_estrategia_version(nombre):
    base = re.split(r"[\\/]", str(nombre or ""))[-1]
    base = re.sub(r"\.(ex5|mq5|ex4|mq4)$", "", base, flags=re.I).strip()
    m = re.search(r"[\s_\-]*v(?:er(?:sion)?)?[\s_.\-]?(\d+(?:[._]\d+)*)\s*$", base, re.I)
    if m:
        return base[: m.start()].strip(" _-") or base, "v" + m.group(1).replace("_", ".")
    return base, ""


def tabla_por_cabecera(filas, pred):
    for i, f in enumerate(filas):
        ns = {norm(c) for c in f}
        if pred(ns):
            return i
    return None


def parse_informe(filas, titulo="", alias_extra=None):
    alias_extra = {norm(k): v for k, v in (alias_extra or {}).items()}
    info = {"parametros": {}, "config": {}, "metricas_informe": {}, "operaciones": [], "flujos": [],
            "abiertas": [], "avisos": [], "etiquetas_vistas": []}
    mi, cfg = info["metricas_informe"], info["config"]
    idx_param = None
    for i, f in enumerate(filas):
        j = 0
        while j < len(f):
            c = f[j]
            if c.endswith(":") and 0 < len(c) < 90:
                k = j + 1
                while k < len(f) and f[k] == "":
                    k += 1
                v = f[k] if k < len(f) and not f[k].endswith(":") else ""
                clave = alias_extra.get(norm(c[:-1])) or clasificar_etiqueta(c[:-1])
                info["etiquetas_vistas"].append(c[:-1])
                if clave:
                    asignar_etiqueta(info, clave, v)
                    if clave == "parametros":
                        idx_param = i
                if v:
                    j = k
            j += 1
    if idx_param is not None:
        for f in filas[idx_param + 1:]:
            celdas = [c for c in f if c]
            if f and f[0] == "" and celdas and all("=" in c for c in celdas):
                for c in celdas:
                    p = parse_parametro(c)
                    if p:
                        info["parametros"][p[0]] = p[1]
            else:
                break
    # Tabla de órdenes (para el stop inicial) y de transacciones (deals).
    sl_por_orden = {}
    io_ = tabla_por_cabecera(filas, lambda ns: "sl" in ns and ({"orden", "order"} & ns) and ({"estado", "state"} & ns))
    if io_ is not None:
        mo = mapear_cabecera(filas[io_])
        for f in filas[io_ + 1:]:
            if len(f) < len(filas[io_]) - 3:
                break
            o = f[mo["orden"]] if "orden" in mo and mo["orden"] < len(f) else None
            s = num(f[mo["sl"]]) if "sl" in mo and mo["sl"] < len(f) else None
            if o and s:
                sl_por_orden[o.strip()] = s
    idl = tabla_por_cabecera(filas, lambda ns: ({"direccion", "direction"} & ns) and ({"beneficio", "profit"} & ns))
    if idl is not None:
        deals, tiene = leer_deals_filas(filas, None, None, idl)
        for d in deals:
            if d["direccion"] == "in" and d.get("orden") and d["orden"].strip() in sl_por_orden:
                d["sl"] = sl_por_orden[d["orden"].strip()]
        ops, flujos, abiertas, av = procesar_deals(deals)
        info.update(operaciones=ops, flujos=flujos, abiertas=abiertas)
        info["avisos"] += av
        info["tiene"] = {"comision": tiene["comision"], "swap": tiene["swap"], "simbolo": tiene["simbolo"],
                         "sl": bool(sl_por_orden)}
    info["reconocido"] = mi.get("beneficio_neto") is not None and (
        mi.get("profit_factor") is not None or mi.get("n_operaciones") is not None)
    if mi.get("n_operaciones") and mi.get("ganadoras") is not None and mi.get("win_rate") is None:
        mi["win_rate"] = round(mi["ganadoras"] / mi["n_operaciones"] * 100, 4)
    if mi.get("n_operaciones") and mi.get("beneficio_neto") is not None and mi.get("expectativa") is None:
        mi["expectativa"] = round(mi["beneficio_neto"] / mi["n_operaciones"], 4)
    est, ver = separar_estrategia_version(info.get("experto") or "")
    info["estrategia"], info["version"] = est, ver
    riesgo = {k: v for k, v in info["parametros"].items() if re.search(r"risk|riesgo|lot", k, re.I)}
    if riesgo:
        cfg["riesgo"] = riesgo
    info["titulo"] = titulo
    return info


def asignar_etiqueta(info, clave, v):
    mi, cfg = info["metricas_informe"], info["config"]
    if clave == "experto":
        info["experto"] = v
    elif clave == "simbolo":
        info["simbolo"] = v.strip() or None
    elif clave == "periodo":
        m = re.match(r"^\s*(\w+)\s*\(\s*([\d./\-]+)\s*-\s*([\d./\-]+)\s*\)", v)
        if m:
            info["timeframe"] = m.group(1).upper()
            info["desde"], info["hasta"] = fecha(m.group(2)), fecha(m.group(3))
        elif v.strip():
            info["timeframe"] = v.split()[0].upper()
    elif clave == "parametros":
        p = parse_parametro(v)
        if p:
            info["parametros"][p[0]] = p[1]
    elif clave in ("empresa", "divisa", "apalancamiento", "modelo_ticks"):
        cfg[clave] = v
    elif clave == "deposito":
        cfg["deposito"] = num(v)
    elif clave == "calidad_historial":
        cfg["calidad_historial"] = num(v)
    elif clave in ("barras", "ticks", "simbolos"):
        cfg[clave] = num(v)
    elif clave in ("beneficio_neto", "beneficio_bruto", "perdida_bruta", "profit_factor", "expectativa",
                   "factor_recuperacion", "sharpe", "z_score", "ahpr", "ghpr", "lr_correlacion", "ontester"):
        mi[clave] = num(v)
    elif clave in ("n_operaciones", "n_transacciones"):
        mi[clave] = num(v)
    elif clave in ("ganadoras", "perdedoras", "cortas", "largas"):
        mi[clave] = num(v)
        p = pct_parentesis(v)
        if clave == "ganadoras" and p is not None:
            mi["win_rate"] = p
        elif clave in ("cortas", "largas") and p is not None:
            mi[clave + "_ganadoras_pct"] = p
    elif clave.startswith("dd_"):
        _, tgt, tipo = clave.split("_")
        if tipo == "abs":
            mi[f"dd_{tgt}_abs"] = num(v)
        elif tipo == "max":
            mi[f"dd_{tgt}_dinero"] = num(v)
            mi[f"dd_{tgt}_pct"] = pct_parentesis(v)
        elif tipo == "rel":
            mi[f"dd_{tgt}_rel_pct"] = num(v)
            mi[f"dd_{tgt}_rel_dinero"] = dinero_parentesis(v)


def parse_set(texto):
    params = {}
    for linea in texto.splitlines():
        linea = linea.strip()
        if not linea or linea.startswith(";") or "=" not in linea:
            continue
        k, v = linea.split("=", 1)
        v = v.split("||")[0].strip()
        nv = num(v) if re.match(r"^[-+]?[\d\s.,]+$", v) else None
        if re.match(r"^[A-Za-z_][\w.]*$", k.strip()):
            params[k.strip()] = nv if nv is not None else v
    return params


# ---------------------------------------------------------------- optimizaciones

METRICAS_OPT = {
    "result": "resultado", "resultado": "resultado", "profit": "beneficio", "beneficio": "beneficio",
    "expectedpayoff": "expectativa", "beneficioesperado": "expectativa",
    "profitfactor": "profit_factor", "factordebeneficio": "profit_factor", "factordebeneficios": "profit_factor",
    "recoveryfactor": "factor_recuperacion", "factorderecuperacion": "factor_recuperacion",
    "sharperatio": "sharpe", "ratiodesharpe": "sharpe", "custom": "custom", "personalizado": "custom",
    "equitydd%": "dd_equidad_pct", "equitydd": "dd_equidad_pct", "reducciondeequidad%": "dd_equidad_pct",
    "reducciondelaequidad%": "dd_equidad_pct", "ddequidad%": "dd_equidad_pct", "drawdown%": "dd_equidad_pct",
    "trades": "operaciones", "operaciones": "operaciones", "transacciones": "operaciones",
    "forwardresult": "forward_resultado", "resultadoforward": "forward_resultado",
    "backresult": "back_resultado", "resultadoback": "back_resultado",
}
COL_PASADA = {"pass", "pasada", "paso", "pase"}


def es_cabecera_opt(fila):
    ns = [norm(c) for c in fila]
    return any(n in COL_PASADA for n in ns) and sum(1 for n in ns if n in METRICAS_OPT) >= 1


def parse_optimizacion(filas):
    ic = next(i for i, f in enumerate(filas) if es_cabecera_opt(f))
    cab = filas[ic]
    ns = [norm(c) for c in cab]
    col_pasada = next(i for i, n in enumerate(ns) if n in COL_PASADA)
    metricas = {i: METRICAS_OPT[n] for i, n in enumerate(ns) if n in METRICAS_OPT}
    params = {i: cab[i].strip() for i in range(len(cab)) if i != col_pasada and i not in metricas and cab[i].strip()}
    pasadas = []
    for f in filas[ic + 1:]:
        if len(f) <= col_pasada or num(f[col_pasada]) is None:
            continue
        p = {}
        for i, nombre in params.items():
            if i < len(f):
                v = num(f[i]) if re.match(r"^[-+]?[\d\s.,]+$", f[i] or "") else None
                p[nombre] = v if v is not None else f[i]
        m = {mk: num(f[i]) for i, mk in metricas.items() if i < len(f)}
        pasadas.append({"n": int(num(f[col_pasada])), "params": p, "metricas": m})
    variables = [nm for nm in params.values() if len({str(ps["params"].get(nm)) for ps in pasadas}) > 1]
    nombres_m = list(dict.fromkeys(metricas.values()))
    objetivo = "resultado" if "resultado" in nombres_m else (nombres_m[0] if nombres_m else None)
    return {"parametros": list(params.values()), "variables": variables, "metricas": nombres_m,
            "objetivo": objetivo, "pasadas": pasadas,
            "forward": any(k.startswith("forward") for k in nombres_m)}


# ---------------------------------------------------------------- detección por contenido

def es_html(cab, ext=""):
    """HTML (informe del probador) frente a XML de hoja de cálculo (que también tiene <Table>)."""
    c = cab.lstrip().lower()
    if c.startswith("<?xml") or "<workbook" in c or "urn:schemas-microsoft-com:office:spreadsheet" in c:
        return False
    return "<html" in c or "<table" in c or ext in (".htm", ".html")


def detectar(nombre, data):
    """Tipo por CONTENIDO (la extensión solo decide qué nunca se abre)."""
    ext = Path(nombre).suffix.lower()
    if ext in PELIGROSAS:
        return {"tipo": "peligroso", "mensaje": "Ejecutable/código/serializado: solo se guarda como adjunto, nunca se abre"}
    if ext == ".zip" or data[:4] == b"PK\x03\x04":
        return {"tipo": "otro", "mensaje": "ZIP anidado: se guarda como adjunto sin descomprimir"}
    if ext == ".pdf" or data[:5] == b"%PDF-":
        return {"tipo": "documento", "mime": "application/pdf"}
    if ext in IMAGENES or data[:8] == b"\x89PNG\r\n\x1a\n" or data[:3] == b"\xff\xd8\xff":
        mime = IMAGENES.get(ext) or ("image/png" if data[:4] == b"\x89PNG" else "image/jpeg")
        return {"tipo": "imagen", "mime": mime}
    if b"\x00" in data[:4000] and not (data[:2] in (b"\xff\xfe", b"\xfe\xff") or data[1:2] == b"\x00" or data[0:1] == b"\x00"):
        return {"tipo": "otro", "mensaje": "Binario no reconocido"}
    texto, cod = decodificar(data)
    cab = texto[:3000].lower()
    if ext == ".set" or (re.search(r"^\s*\w+=[^\n]*\|\|", texto, re.M) and ext in (".set", ".txt", "")):
        return {"tipo": "set", "codificacion": cod, "parametros": parse_set(texto)}
    if ext in (".md", ".markdown", ".txt") and "<html" not in cab:
        return {"tipo": "nota", "codificacion": cod, "texto": texto}
    filas = None
    try:
        if es_html(cab, ext):
            filas, titulo, plano = filas_html(texto)
            formato = "html"
        elif cab.lstrip().startswith("<") or ext == ".xml":
            filas, titulo, plano = filas_xml(texto), "", ""
            formato = "xml"
            if filas is None:
                return {"tipo": "otro", "mensaje": "XML no tabular", "codificacion": cod}
        elif ext in (".csv", ".tsv", ".txt", ""):
            filas, _sep = filas_csv(texto)
            titulo, plano, formato = "", "", "csv"
        else:
            return {"tipo": "otro", "codificacion": cod}
    except ErrorLab as e:
        return {"tipo": "xml_inseguro", "mensaje": e.mensaje}
    except ET.ParseError as e:
        return {"tipo": "otro", "mensaje": f"XML no válido: {e}"}
    filas = filas or []
    if any(es_cabecera_opt(f) for f in filas[:30]):
        return {"tipo": "optimizacion", "formato": formato, "codificacion": cod}
    if formato in ("html", "xml"):
        info = parse_informe(filas, titulo)
        if info["reconocido"]:
            return {"tipo": "informe", "formato": formato, "codificacion": cod}
        pista = (titulo + " " + plano[:5000]).lower()
        if any(w in pista for w in ("strategy tester", "simulador de estrategias", "probador de estrategias",
                                    "informe del simulador", "tester report")):
            return {"tipo": "informe_no_reconocido", "formato": formato, "codificacion": cod,
                    "mensaje": "Informe del Strategy Tester con formato no reconocido"}
        return {"tipo": "otro", "formato": formato, "codificacion": cod}
    # CSV
    if filas:
        m = mapear_cabecera(adaptar_operaciones_propias(filas)[0][0])
        señales = {"ticket", "tipo", "volumen", "precio", "beneficio", "hora_apertura", "hora_cierre", "hora", "direccion"} & set(m)
        if len(señales) >= 3 and ({"tipo", "volumen", "beneficio", "direccion"} & set(m)):
            try:
                r = analizar_csv_deals(filas)
                return {"tipo": "deals", "formato": "csv", "codificacion": cod, "fecha_ambigua": r["fecha_ambigua"]}
            except ErrorLab as e:
                return {"tipo": "deals_invalido", "mensaje": e.mensaje, "columnas_ausentes": e.extra.get("columnas_ausentes")}
    return {"tipo": "csv", "codificacion": cod, "mensaje": "CSV que no es de deals: se guarda como adjunto"}


def info_desde_nombre(nombre):
    """Estrategia, versión, símbolo y timeframe a partir del nombre del archivo."""
    base = Path(nombre).stem
    toks = re.split(r"[\s_\-]+", base)
    simbolo = tf = None
    resto = []
    for t in toks:
        if not t:
            continue
        if tf is None and t.upper() in TIMEFRAMES:
            tf = t.upper()
        elif simbolo is None and re.match(r"^[A-Z]{6}[a-z.]{0,3}$|^(XAU|XAG|US|GER|UK|NAS|SPX|BTC|ETH)[A-Z0-9]{2,6}$", t):
            simbolo = t
        elif simbolo is None and _SIMBOLO_MINUSCULAS.match(t):   # «xauusd», «eurusd»: solo pares conocidos
            simbolo = t.upper()
        elif re.match(r"^\d{4}[.\-]?\d{2}[.\-]?\d{2}$|^\d{8}$|^\d{1,2}[.\-]\d{1,2}[.\-]\d{4}$", t):
            continue
        elif norm(t) in RAIZ_SUFIJOS or _NO_ES_ESTRATEGIA.match(sin_acentos(t)):
            continue
        else:
            resto.append(t)
    est, ver = separar_estrategia_version("_".join(resto))
    if not ver:
        for t in resto:
            if re.match(r"^v\d+(\.\d+)*$", t, re.I):
                ver = t.lower()
        est = "_".join(t for t in resto if not re.match(r"^v\d+(\.\d+)*$", t, re.I)) or est
    if re.match(r"^v\d+(\.\d+)*$", est or "", re.I):   # solo quedaba la versión: el nombre no dice la estrategia
        est = ""
    return {"estrategia": est or base, "version": ver, "simbolo": simbolo, "timeframe": tf,
            "estrategia_del_nombre": bool(est)}


_MONEDAS = "AUD|CAD|CHF|CNH|EUR|GBP|HKD|JPY|MXN|NOK|NZD|PLN|SEK|SGD|TRY|USD|ZAR"
_SIMBOLO_MINUSCULAS = re.compile(r"^(?:(?:XAU|XAG|XPT|XPD|BTC|ETH)(?:%s)|(?:%s){2}|(?:US|GER|UK|NAS|SPX)\d{2,4})$"
                                 % (_MONEDAS, _MONEDAS), re.I)
# Trozos del nombre que no son la estrategia: la plataforma, el tamaño de la cuenta y el año.
_NO_ES_ESTRATEGIA = re.compile(r"^(?:mt[45]|(?:cuenta|account|acct|deposito|deposit|capital)\d+k?|(?:19|20)\d{2})$", re.I)
CARPETAS_GENERICAS = {"backtest", "backtests", "python", "codigo", "code", "src", "result", "results", "resultado",
                      "resultados", "data", "datos", "mt4", "mt5", "reports", "reportes", "informes", "export",
                      "exports", "exportaciones", "output", "outputs", "salida", "salidas", "csv", "html", "xml",
                      "logs", "sets", "archivos", "files", "optimizaciones", "optimizations", "completo", "copia",
                      "backup", "real", "demo", "live", "final", "old", "new", "tmp", "temp"}


def info_desde_ruta(nombre, carpeta=""):
    """Como info_desde_nombre; lo que el nombre no dice se busca en sus carpetas, de la más cercana
    hacia arriba. Una carpeta da la estrategia si no es genérica («2_Backtests_Python», «results»),
    ni una versión, ni un timeframe, ni un símbolo. "origen" dice de qué carpeta salió cada dato."""
    ni = info_desde_nombre(nombre)
    if not ni.pop("estrategia_del_nombre"):
        ni["estrategia"] = None
    ni["origen"] = {}
    for parte in reversed([x for x in str(carpeta or "").replace("\\", "/").split("/") if x]):
        if all(ni.get(k) for k in ("estrategia", "version", "simbolo", "timeframe")):
            break
        generica = True
        for t in (x for x in re.split(r"[\s_\-]+", parte) if x):
            if t.upper() in TIMEFRAMES:
                dato = ("timeframe", t.upper())
            elif re.match(r"^v\d+(\.\d+)*$", t, re.I):
                dato = ("version", t.lower())
            elif re.match(r"^[A-Z]{6}$", t) or _SIMBOLO_MINUSCULAS.match(t):
                dato = ("simbolo", t.upper())
            else:
                if not (t.isdigit() or norm(t) in CARPETAS_GENERICAS or norm(t) in RAIZ_SUFIJOS
                        or _NO_ES_ESTRATEGIA.match(sin_acentos(t))):
                    generica = False
                continue
            if not ni.get(dato[0]):
                ni[dato[0]] = dato[1]
                ni["origen"][dato[0]] = parte
        if not generica and not ni.get("estrategia"):
            ni["estrategia"] = separar_estrategia_version(parte)[0]
            ni["origen"]["estrategia"] = parte
    if not ni.get("estrategia"):
        ni["estrategia"] = Path(nombre).stem
    return ni


def conocido_por_estrategia(lab, archivos_d):
    """Lo que ya se sabe de cada estrategia, sin distinguir mayúsculas ni separadores:
    {clave: {"grafia": cómo se escribe, "simbolos": {símbolos vistos}}}.
    Manda cómo está escrita en el laboratorio; si allí no está, la grafía con más mayúsculas de
    los CSV de esta importación (su nombre o su carpeta)."""
    cache = getattr(lab, "_conocido", None)
    if cache and cache[0] is archivos_d:
        return cache[1]
    mapa = {}
    for est, sim, n in lab.con.execute("SELECT estrategia, simbolo, COUNT(*) FROM estudios WHERE borrado=0 "
                                       "AND estrategia IS NOT NULL GROUP BY 1, 2"):
        m = mapa.setdefault(norm(est), {"grafias": {}, "simbolos": set(), "lab": True})
        m["grafias"][est] = m["grafias"].get(est, 0) + n
        if sim:
            m["simbolos"].add(sim)
    for a in archivos_d.values():
        if a.get("tipo") != "deals":
            continue
        ni = info_desde_ruta(a["nombre"], a.get("carpeta"))
        if not ni["origen"].get("estrategia") and ni["estrategia"] == Path(a["nombre"]).stem:
            continue   # ni el nombre ni las carpetas dicen la estrategia
        m = mapa.setdefault(norm(ni["estrategia"]), {"grafias": {}, "simbolos": set(), "lab": False})
        if not m["lab"]:
            m["grafias"][ni["estrategia"]] = sum(1 for ch in ni["estrategia"] if ch.isupper())
        if ni.get("simbolo"):
            m["simbolos"].add(ni["simbolo"])
    for m in mapa.values():
        m["grafia"] = sorted(m["grafias"], key=lambda g: (-m["grafias"][g], g))[0]
    lab._conocido = (archivos_d, mapa)
    return mapa


RAIZ_SUFIJOS = {"report", "informe", "set", "deals", "operaciones", "trades", "history", "historial",
                "optimization", "optimizacion", "reporttester", "tester", "results", "resultados", "params",
                "parametros", "inputs"}


def raiz_nombre(nombre):
    base = Path(str(nombre).replace("\\", "/")).name
    base = re.sub(r"\.[A-Za-z0-9]{1,8}$", "", base)
    base = re.sub(r"\.(set|htm|html|xml|csv)$", "", base, flags=re.I)
    toks = re.split(r"[\s_\-]+", sin_acentos(base).lower())
    out = [t for t in toks if t and norm(t) not in RAIZ_SUFIJOS
           and not re.match(r"^\d{4}[.\-]?\d{2}[.\-]?\d{2}$|^\d{8}$|^\d{1,2}[.\-]\d{1,2}[.\-]\d{4}$", t)]
    return " ".join(out)


def fechas_en_nombre(nombre):
    """(fecha, ambigua) para fechas del tipo dd-mm-aaaa/mm-dd-aaaa en el nombre."""
    m = re.search(r"(?<!\d)(\d{1,2})[.\-_](\d{1,2})[.\-_](\d{4})(?!\d)", nombre)
    if m:
        a, b = int(m.group(1)), int(m.group(2))
        return m.group(0), (a <= 12 and b <= 12 and a != b)
    return None, False


# ---------------------------------------------------------------- almacén

ESQUEMA = """
CREATE TABLE IF NOT EXISTS estudios (
  id TEXT PRIMARY KEY, estrategia TEXT, version TEXT, estado TEXT, fuente TEXT, cuenta TEXT,
  simbolo TEXT, timeframe TEXT, desde TEXT, hasta TEXT, fecha_estudio TEXT, creado TEXT, modificado TEXT,
  borrado INTEGER DEFAULT 0, borrado_en TEXT, absorbido_por TEXT, posible_duplicado INTEGER DEFAULT 0,
  duplicado_de TEXT, version_id TEXT, sombra_de TEXT, reconocido INTEGER DEFAULT 1, tipo TEXT, datos TEXT);
CREATE TABLE IF NOT EXISTS archivos (
  id TEXT PRIMARY KEY, estudio_id TEXT, optimizacion_id TEXT, nombre_original TEXT, ruta TEXT, tipo TEXT,
  rol TEXT, mime TEXT, tamano INTEGER, sha256 TEXT, importacion_id TEXT, creado TEXT);
CREATE INDEX IF NOT EXISTS ix_arch_est ON archivos(estudio_id);
CREATE INDEX IF NOT EXISTS ix_arch_sha ON archivos(sha256);
CREATE TABLE IF NOT EXISTS notas (
  id TEXT PRIMARY KEY, ambito TEXT, ref TEXT, texto TEXT, origen TEXT, creado TEXT, modificado TEXT);
CREATE TABLE IF NOT EXISTS versiones (
  id TEXT PRIMARY KEY, estrategia TEXT, nombre TEXT, padre_id TEXT, fecha TEXT, nota TEXT, etiquetas TEXT,
  parametros TEXT, vigente INTEGER DEFAULT 0, origen TEXT, creado TEXT);
CREATE TABLE IF NOT EXISTS historial (
  id TEXT PRIMARY KEY, ref_tipo TEXT, ref TEXT, fecha TEXT, accion TEXT, detalle TEXT);
CREATE TABLE IF NOT EXISTS mejoras (
  id TEXT PRIMARY KEY, estrategia TEXT, titulo TEXT, justificacion TEXT, estado TEXT, version_objetivo TEXT,
  creado TEXT, modificado TEXT);
CREATE TABLE IF NOT EXISTS plan (
  id TEXT PRIMARY KEY, estrategia TEXT, version TEXT, simbolo TEXT, timeframe TEXT, desde TEXT, hasta TEXT,
  parametros TEXT, estado TEXT, origen TEXT, nota TEXT, creado TEXT, modificado TEXT);
CREATE TABLE IF NOT EXISTS optimizaciones (
  id TEXT PRIMARY KEY, nombre TEXT, estrategia TEXT, simbolo TEXT, timeframe TEXT, parametros TEXT,
  variables TEXT, metricas TEXT, objetivo TEXT, n_pasadas INTEGER, forward INTEGER, borrado INTEGER DEFAULT 0,
  creado TEXT);
CREATE TABLE IF NOT EXISTS pasadas (opt_id TEXT, n INTEGER, params TEXT, metricas TEXT);
CREATE INDEX IF NOT EXISTS ix_pasadas ON pasadas(opt_id);
CREATE TABLE IF NOT EXISTS actividad (
  id TEXT PRIMARY KEY, fecha TEXT, usuario TEXT, accion TEXT, archivos TEXT, resultado TEXT);
CREATE TABLE IF NOT EXISTS fusiones (
  id TEXT PRIMARY KEY, fecha TEXT, superviviente TEXT, absorbido TEXT, snapshot TEXT, deshecha INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS desviaciones (
  id TEXT PRIMARY KEY, estudio_id TEXT, metrica TEXT, causa TEXT, texto TEXT, creado TEXT, modificado TEXT);
CREATE TABLE IF NOT EXISTS config (clave TEXT PRIMARY KEY, valor TEXT);
"""
COLS_ESTUDIO = ["id", "estrategia", "version", "estado", "fuente", "cuenta", "simbolo", "timeframe", "desde",
                "hasta", "fecha_estudio", "creado", "modificado", "borrado", "borrado_en", "absorbido_por",
                "posible_duplicado", "duplicado_de", "version_id", "sombra_de", "reconocido", "tipo"]


class Lab:
    def __init__(self, datos_dir):
        self.base = Path(datos_dir) / "mt5_lab"
        self.raw = self.base / "raw"
        self.exports = self.base / "exports"
        self.backups = self.base / "backups"
        self.staging = self.raw / "_staging"
        for d in (self.base, self.raw, self.exports, self.backups):
            d.mkdir(parents=True, exist_ok=True)
        self.db_path = self.base / "lab.sqlite3"
        # Una importación grande escribe durante minutos en una sola transacción. Antes, cada
        # petición ejecutaba el esquema entero al abrir (pide el candado de escritura) y esperaba
        # solo 5 s: todo lo demás fallaba con «database is locked» mientras tanto.
        # - El esquema solo se ejecuta cuando cambia (su huella va en user_version): abrir ya no escribe.
        # - Quien de verdad necesite escribir espera hasta 60 s en vez de 5.
        # - Sin WAL a propósito: aquí se abre y se cierra en cada petición, y en Windows montar y
        #   desmontar el WAL cada vez llega a costar segundos (medido). La transacción larga no
        #   vuelca a disco hasta el final (ver escritura_larga), así que leer no espera.
        self.con = sqlite3.connect(str(self.db_path), timeout=60)
        self.con.row_factory = sqlite3.Row
        huella = zlib.crc32(ESQUEMA.encode("utf-8")) & 0x7FFFFFFF
        if self.con.execute("PRAGMA user_version").fetchone()[0] != huella:
            self.con.executescript(ESQUEMA)
            self.con.execute(f"PRAGMA user_version = {huella}")
            self.con.commit()

    def escritura_larga(self):
        """Antes de una transacción grande: que SQLite no vuelque páginas al archivo a media
        transacción. Volcar exige el candado exclusivo y dejaría sin leer a las demás peticiones
        hasta el commit; así solo esperan el instante del commit."""
        self.con.execute("PRAGMA cache_spill = OFF")

    def cerrar(self):
        self.con.close()

    # -- config
    def config(self):
        cfg = json.loads(json.dumps(CONFIG_DEFECTO))
        cfg["limites"] = dict(LIMITES_DEFECTO)
        for r in self.con.execute("SELECT clave, valor FROM config"):
            v = jl(r["valor"])
            if r["clave"] == "limites" and isinstance(v, dict):
                cfg["limites"].update(v)
            else:
                cfg[r["clave"]] = v
        return cfg

    def limite(self, k):
        return self.config()["limites"][k]

    # -- estudios
    def estudio(self, eid, incluir_borrados=True):
        r = self.con.execute("SELECT * FROM estudios WHERE id=?", (eid,)).fetchone()
        if not r or (not incluir_borrados and r["borrado"]):
            return None
        e = {k: r[k] for k in COLS_ESTUDIO}
        e["duplicado_de"] = jl(r["duplicado_de"], [])
        e.update(jl(r["datos"], {}))
        return e

    def guardar_estudio(self, e, nuevo=False):
        datos = {k: v for k, v in e.items() if k not in COLS_ESTUDIO}
        vals = [e.get(k) for k in COLS_ESTUDIO]
        vals[COLS_ESTUDIO.index("duplicado_de")] = jd(e.get("duplicado_de") or [])
        if nuevo:
            self.con.execute(f"INSERT INTO estudios ({','.join(COLS_ESTUDIO)}, datos) VALUES ({','.join('?' * (len(COLS_ESTUDIO) + 1))})",
                             vals + [jd(datos)])
        else:
            sets = ",".join(f"{k}=?" for k in COLS_ESTUDIO[1:])
            self.con.execute(f"UPDATE estudios SET {sets}, datos=? WHERE id=?", vals[1:] + [jd(datos), e["id"]])

    def hist(self, ref_tipo, ref, accion, detalle=None):
        hid = nuevo_id()
        self.con.execute("INSERT INTO historial VALUES (?,?,?,?,?,?)", (hid, ref_tipo, ref, ahora(), accion, jd(detalle or {})))
        return hid

    def actividad(self, accion, archivos=None, resultado=None, usuario=None):
        self.con.execute("INSERT INTO actividad VALUES (?,?,?,?,?,?)",
                         (nuevo_id(), ahora(), usuario or usuario_local(), accion, jd(archivos or []), jd(resultado or {})))

    def uso_bytes(self):
        total = 0
        for p in self.base.rglob("*"):
            if p.is_file():
                try:
                    total += p.stat().st_size
                except OSError:
                    pass
        return total

    def backup(self, motivo):
        destino = self.backups / f"lab-{datetime.now().strftime('%Y%m%d-%H%M%S')}-{nuevo_id()[:4]}.sqlite3"
        self.con.commit()
        b = sqlite3.connect(str(destino))
        with b:
            self.con.backup(b)
        b.close()
        self.actividad("backup", [], {"archivo": destino.name, "motivo": motivo})
        return destino.name


def usuario_local():
    try:
        return getpass.getuser()
    except Exception:
        return "local"


def metricas_principales(e):
    """Valor mostrado: manual > informe de MT5 > recalculado."""
    out = {}
    man, inf, calc = e.get("metricas_manual") or {}, e.get("metricas_informe") or {}, e.get("metricas_calc") or {}
    claves = set(man) | set(inf) | set(calc)
    for k in claves:
        for fuente in (man, inf, calc):
            if fuente.get(k) is not None:
                out[k] = fuente[k]
                break
        else:
            out[k] = None
    if out.get("sharpe") is None and calc.get("sharpe_operaciones") is not None:
        out["sharpe"] = calc["sharpe_operaciones"]
        out["sharpe_definicion"] = "por operación (recalculado)"
    elif out.get("sharpe") is not None:
        out["sharpe_definicion"] = "MT5"
    return out


def comparar_informe_calc(inf, calc, tol):
    diffs = []
    for k in MISMA_DEFINICION:
        a, b = inf.get(k), calc.get(k)
        if a is None or b is None:
            continue
        if abs(a - b) > tol + 1e-9:
            diffs.append({"metrica": k, "informe": a, "recalculada": b, "diferencia": round(b - a, 6)})
    return diffs


def avisos_estudio(e, cfg):
    av = list(e.get("avisos_import") or [])
    m = metricas_principales(e)
    n = m.get("n_operaciones")
    if n is not None and n < cfg.get("min_operaciones", 100):
        av.append(f"Muestra pequeña: {int(n)} operaciones (< {cfg.get('min_operaciones', 100)})")
    for d in e.get("diferencias_informe") or []:
        av.append(f"{NOMBRES_METRICAS.get(d['metrica'], d['metrica'])}: informe {d['informe']} vs recalculada {d['recalculada']}")
    if (e.get("metricas_calc") or {}).get("sin_swap"):
        if e.get("cuenta") != "backtest":   # solo en el probador se explica por un símbolo propio
            av.append("Sin swap: hay posiciones que pasan la noche y el swap es 0 (revisa si la exportación de la cuenta lo incluye)")
        else:
            av.append("Sin swap: hay posiciones que pasan la noche y el swap es 0 (símbolo propio en el probador)")
    if e.get("curva_tipo") is None:
        av.append("Curva no disponible en los datos importados")
    if not e.get("reconocido", True):
        av.append("Informe no reconocido: métricas vacías, confirma los campos a mano y reintenta")
    if e.get("abiertas"):
        av.append(f"{len(e['abiertas'])} posición(es) abierta(s) al final: no cuentan en las métricas")
    return av


def resumen_estudio(e, cfg):
    m = metricas_principales(e)
    dd_pct = m.get("dd_equidad_pct") if m.get("dd_equidad_pct") is not None else m.get("dd_saldo_pct")
    dd_din = m.get("dd_equidad_dinero") if m.get("dd_equidad_dinero") is not None else m.get("dd_saldo_dinero")
    return {
        "id": e["id"], "estrategia": e.get("estrategia"), "version": e.get("version"), "estado": e.get("estado"),
        "n_operaciones": m.get("n_operaciones"), "profit_factor": m.get("profit_factor"), "sharpe": m.get("sharpe"),
        "sharpe_definicion": m.get("sharpe_definicion"), "dd_pct": dd_pct, "dd_dinero": dd_din,
        "dd_tipo": "equidad" if m.get("dd_equidad_pct") is not None else "saldo",
        "win_rate": m.get("win_rate"), "expectativa": m.get("expectativa"), "beneficio_neto": m.get("beneficio_neto"),
        "fecha_estudio": e.get("fecha_estudio"), "fuente": e.get("fuente"), "cuenta": e.get("cuenta"),
        "simbolo": e.get("simbolo"), "timeframe": e.get("timeframe"), "desde": e.get("desde"), "hasta": e.get("hasta"),
        "tareas": e.get("tareas") or [], "coste_manual": e.get("coste_manual"), "modificado": e.get("modificado"),
        "posible_duplicado": bool(e.get("posible_duplicado")), "duplicado_de": e.get("duplicado_de") or [],
        "motivo_duplicado": e.get("motivo_duplicado"), "etiquetas": e.get("etiquetas") or [],
        "n_avisos": len(avisos_estudio(e, cfg)), "borrado": bool(e.get("borrado")), "reconocido": bool(e.get("reconocido", 1)),
        "sombra_de": e.get("sombra_de"),
    }


# ---------------------------------------------------------------- importación: ZIP y staging

def leer_zip_seguro(data, lim, destino, prefijo):
    """Extrae un ZIP con todas las comprobaciones. Lanza ErrorLab sin dejar nada a medias."""
    try:
        zf = zipfile.ZipFile(io.BytesIO(data))
        infos = zf.infolist()
    except (zipfile.BadZipFile, zipfile.LargeZipFile, OSError, ValueError) as e:
        raise ErrorLab(400, f"ZIP corrupto o ilegible: {e}. No se ha importado nada.")
    archivos = [i for i in infos if not i.is_dir()]
    if len(archivos) > lim["archivos_importacion"]:
        raise ErrorLab(413, f"El ZIP tiene {len(archivos)} archivos; el límite es {lim['archivos_importacion']} por importación.",
                       limite=lim["archivos_importacion"], real=len(archivos))
    total = 0
    for i in archivos:
        n = i.filename.replace("\\", "/")
        partes = n.split("/")
        if n.startswith("/") or re.match(r"^[A-Za-z]:", n) or ".." in partes:
            raise ErrorLab(400, f"Ruta fuera de la carpeta en el ZIP: {i.filename!r}. No se ha importado nada.")
        if ((i.external_attr >> 16) & 0o170000) == 0o120000:
            raise ErrorLab(400, f"El ZIP contiene un enlace simbólico ({i.filename!r}): rechazado. No se ha importado nada.")
        if i.flag_bits & 0x1:
            raise ErrorLab(400, "ZIP protegido con contraseña: no se puede importar. No se ha importado nada.")
        total += i.file_size
        if i.file_size > 1_000_000 and i.compress_size and i.file_size / i.compress_size > lim["ratio_compresion"]:
            raise ErrorLab(413, f"Ratio de compresión sospechoso en {i.filename!r} ({i.file_size // max(1, i.compress_size)}:1; límite {lim['ratio_compresion']}:1).")
    if total > lim["descomprimido_mb"] * 1024 * 1024:
        raise ErrorLab(413, f"Tamaño descomprimido {total / 1048576:.1f} MB; el límite es {lim['descomprimido_mb']} MB.",
                       limite_mb=lim["descomprimido_mb"], real_mb=round(total / 1048576, 3))
    salida = []
    leidos = 0
    for k, i in enumerate(archivos):
        try:
            with zf.open(i) as fh:
                trozos = []
                while True:
                    b = fh.read(1 << 20)
                    if not b:
                        break
                    leidos += len(b)
                    if leidos > lim["descomprimido_mb"] * 1024 * 1024:
                        raise ErrorLab(413, f"Tamaño descomprimido superior a {lim['descomprimido_mb']} MB.")
                    trozos.append(b)
                contenido = b"".join(trozos)
        except ErrorLab:
            raise
        except (zipfile.BadZipFile, RuntimeError, zlib.error, OSError, EOFError, NotImplementedError) as e:
            raise ErrorLab(400, f"ZIP corrupto ({i.filename!r}): {e}. No se ha importado nada.")
        n = i.filename.replace("\\", "/")
        carpeta = "/".join(n.split("/")[:-1])
        clave = f"{prefijo}{k:04d}"
        (destino / clave).write_bytes(contenido)
        try:
            fz = datetime(*i.date_time).isoformat()
        except ValueError:
            fz = None
        salida.append({"clave": clave, "nombre": n.split("/")[-1], "ruta_original": n, "carpeta": carpeta,
                       "tamano": len(contenido), "fecha": fz})
    return salida


def limpiar_staging(lab):
    if not lab.staging.exists():
        return
    limite = time.time() - 24 * 3600
    for d in lab.staging.iterdir():
        try:
            if d.is_dir() and d.stat().st_mtime < limite:
                shutil.rmtree(d, ignore_errors=True)
        except OSError:
            pass


def sesion_dir(lab, sesion):
    if not re.match(r"^[a-f0-9]{12}$", str(sesion or "")):
        raise ErrorLab(400, "Sesión de importación no válida")
    return lab.staging / sesion


def subir_trozo(lab, cuerpo):
    sesion = cuerpo.get("sesion") or nuevo_id()
    d = sesion_dir(lab, sesion)
    (d / "subidas").mkdir(parents=True, exist_ok=True)
    nombre = str(cuerpo.get("nombre") or "archivo")
    seguro = nombre_seguro(nombre)
    meta_p = d / "subidas.json"
    meta = jl(meta_p.read_text(encoding="utf-8"), {}) if meta_p.exists() else {}
    clave = meta.get(nombre, {}).get("clave") or f"u{len(meta):03d}_{seguro}"
    try:
        datos = base64.b64decode(cuerpo.get("datos_b64") or "", validate=False)
    except (ValueError, TypeError):
        raise ErrorLab(400, "Trozo base64 no válido")
    lim = lab.limite("zip_mb") * 1024 * 1024
    actual = sum((d / "subidas" / m["clave"]).stat().st_size for m in meta.values() if (d / "subidas" / m["clave"]).exists())
    if actual + len(datos) > lim:
        shutil.rmtree(d, ignore_errors=True)
        raise ErrorLab(413, f"La subida supera el límite de {lab.limite('zip_mb')} MB (tamaño real: {(actual + len(datos)) / 1048576:.1f} MB).",
                       limite_mb=lab.limite("zip_mb"), real_mb=round((actual + len(datos)) / 1048576, 3))
    with open(d / "subidas" / clave, "ab") as fh:
        fh.write(datos)
    meta[nombre] = {"clave": clave, "nombre": nombre, "fecha": cuerpo.get("fecha")}
    meta_p.write_text(jd(meta), encoding="utf-8")
    return {"ok": True, "sesion": sesion, "recibido": len(datos)}


def preparar_archivos(lab, d, lim):
    """Convierte lo subido en archivos analizables (expande ZIPs)."""
    meta = jl((d / "subidas.json").read_text(encoding="utf-8"), {}) if (d / "subidas.json").exists() else {}
    destino = d / "archivos"
    if destino.exists():
        shutil.rmtree(destino)
    destino.mkdir(parents=True)
    salida = []
    total = sum((d / "subidas" / m["clave"]).stat().st_size for m in meta.values())
    if total > lim["zip_mb"] * 1024 * 1024:
        raise ErrorLab(413, f"La importación ocupa {total / 1048576:.1f} MB; el límite es {lim['zip_mb']} MB.",
                       limite_mb=lim["zip_mb"], real_mb=round(total / 1048576, 3))
    for k, m in enumerate(meta.values()):
        data = (d / "subidas" / m["clave"]).read_bytes()
        if m["nombre"].lower().endswith(".zip") or data[:4] == b"PK\x03\x04":
            raiz = Path(m["nombre"]).stem
            for a in leer_zip_seguro(data, lim, destino, f"z{k:02d}_"):
                a["zip"] = m["nombre"]
                a["carpeta"] = (raiz + "/" + a["carpeta"]).rstrip("/") if a["carpeta"] else raiz
                salida.append(a)
        else:
            clave = f"s{k:04d}"
            (destino / clave).write_bytes(data)
            # Al importar una carpeta el nombre trae su ruta relativa: la subcarpeta se conserva para
            # emparejar cada informe con sus adjuntos (es solo un dato; nunca se usa como ruta en disco).
            partes = [p for p in m["nombre"].replace("\\", "/").split("/") if p and p not in (".", "..")]
            partes = partes or ["archivo"]
            salida.append({"clave": clave, "nombre": partes[-1], "ruta_original": "/".join(partes),
                           "carpeta": "/".join(partes[:-1]), "tamano": len(data), "fecha": m.get("fecha")})
    if len(salida) > lim["archivos_importacion"]:
        raise ErrorLab(413, f"La importación tiene {len(salida)} archivos; el límite es {lim['archivos_importacion']}.",
                       limite=lim["archivos_importacion"], real=len(salida))
    return salida


def similitud_tarea(est, tarea):
    a = sin_acentos(f"{est.get('estrategia') or ''} {est.get('version') or ''}").lower().strip()
    b = sin_acentos(str(tarea.get("titulo") or "")).lower()
    if not a or not b:
        return 0.0
    lev = 1 - levenshtein(a, b[: max(len(a) * 2, 1)]) / max(len(a), min(len(b), len(a) * 2), 1)
    ta = set(tokens(est.get("estrategia") or "")) | ({est["version"].lower()} if est.get("version") else set())
    tb = set(tokens(b))
    tok = len(ta & tb) / len(ta) if ta else 0.0
    sub = 1.0 if tokens(est.get("estrategia") or "") and all(t in b for t in tokens(est.get("estrategia") or "")) else 0.0
    fecha_ok = 0.0
    for f in (est.get("fecha_estudio"), est.get("desde"), est.get("hasta")):
        if f and (f[:10] in b or f[:7] in b or f[:10].replace("-", ".") in b):
            fecha_ok = 1.0
    return round(max(0.0, 0.45 * lev + 0.35 * max(tok, sub) + 0.2 * fecha_ok), 4)


def candidatos_tarea(est, tareas, n=5):
    out = []
    for t in tareas or []:
        s = similitud_tarea(est, t)
        if s >= 0.25:
            out.append({"id": t.get("id"), "titulo": t.get("titulo"), "puntuacion": s,
                        "coste_usd": t.get("coste_usd")})
    out.sort(key=lambda x: -x["puntuacion"])
    return out[:n]


def construir_estudio(lab, archivos_d, principal, adjuntos, orden_fechas_=None):
    """Estudio a partir de su archivo principal (informe o deals) y sus adjuntos. Sin escribir."""
    p = archivos_d[principal]
    data = p["_data"]()
    texto, _cod = decodificar(data)
    e = {"estrategia": None, "version": "", "simbolo": None, "timeframe": None, "desde": None, "hasta": None,
         "parametros": {}, "config": {}, "metricas_informe": {}, "operaciones": [], "flujos": [], "abiertas": [],
         "avisos_import": [], "tipo": p["tipo"], "reconocido": 1, "no_calculables": [], "no_disponibles": []}
    tiene = {"comision": True, "swap": True, "simbolo": True}
    if p["tipo"] in ("informe", "informe_no_reconocido"):
        if p.get("formato") == "xml":
            filas, titulo = filas_xml(texto) or [], ""
        else:
            filas, titulo, _ = filas_html(texto)
        info = parse_informe(filas, titulo, p.get("alias"))
        e.update({k: info.get(k) for k in ("estrategia", "version", "simbolo", "timeframe", "desde", "hasta")})
        e.update(parametros=info["parametros"], parametros_origen="informe" if info["parametros"] else None,
                 config=info["config"], metricas_informe=info["metricas_informe"], operaciones=info["operaciones"],
                 flujos=info["flujos"], abiertas=info["abiertas"])
        e["avisos_import"] += info["avisos"]
        e["reconocido"] = 1 if info["reconocido"] else 0
        e["fuente"], e["cuenta"] = "MT5", "backtest"
        tiene.update(info.get("tiene") or {})
        if not info["reconocido"]:
            e["metricas_informe"] = {}
            e["etiquetas_vistas"] = info["etiquetas_vistas"][:200]
    else:  # deals
        filas, _ = filas_csv(texto)
        r = analizar_csv_deals(filas, orden_fechas_)
        e.update(operaciones=r["operaciones"], flujos=r["flujos"], abiertas=r["abiertas"], simbolo=r["simbolo"])
        e["avisos_import"] += r["avisos"]
        # Una lista de operaciones de un backtest propio es un backtest, no una cuenta.
        e["fuente"], e["cuenta"] = "importado", ("backtest" if r.get("propio") else "desconocida")
        e["formato_csv"] = r["formato"]
        e["fecha_ambigua"] = r["fecha_ambigua"]
        e["orden_fechas"] = r["orden_fechas"]
        tiene.update(r["tiene"])
        e["no_calculables"] += r["no_calculables_columnas"]
        if e["operaciones"]:
            e["desde"] = min((o["apertura"] or o["cierre"]) for o in e["operaciones"])
            e["hasta"] = max(o["cierre"] for o in e["operaciones"])
    # Lo que el contenido no dice sale del nombre del archivo y, si tampoco, de sus carpetas.
    nombre_info = info_desde_ruta(p["nombre"], p.get("carpeta"))
    deducida = not e.get("estrategia")
    for k in ("estrategia", "version", "simbolo", "timeframe"):
        if not e.get(k):
            e[k] = nombre_info.get(k) or e.get(k)
            if e[k] and nombre_info["origen"].get(k) and k in ("estrategia", "simbolo"):
                e["avisos_import"].append(("Estrategia tomada" if k == "estrategia" else "Símbolo tomado")
                                          + " de la carpeta «%s»" % nombre_info["origen"][k])
    if p["tipo"] == "deals":
        sabido = conocido_por_estrategia(lab, archivos_d).get(norm(e.get("estrategia") or ""))
        if sabido and deducida:
            e["estrategia"] = sabido["grafia"]   # una sola estrategia, se escriba como se escriba el archivo
        if sabido and not e.get("simbolo") and len(sabido["simbolos"]) == 1:
            e["simbolo"] = next(iter(sabido["simbolos"]))
            e["avisos_import"].append("El archivo no dice el símbolo: se propone %s, el de los demás estudios de "
                                      "%s. Revísalo" % (e["simbolo"], e["estrategia"]))
    # .set adyacente: parámetros (si no hay .set se quedan los del informe)
    for c in adjuntos:
        a = archivos_d.get(c)
        if not a:
            continue
        if a["tipo"] == "set":
            e["parametros"] = parse_set(decodificar(a["_data"]())[0])
            e["parametros_origen"] = "set"
        elif a["tipo"] == "deals" and not e["operaciones"]:
            filas, _ = filas_csv(decodificar(a["_data"]())[0])
            try:
                r = analizar_csv_deals(filas, orden_fechas_)
                e.update(operaciones=r["operaciones"], flujos=r["flujos"], abiertas=r["abiertas"])
                tiene.update(r["tiene"])
            except ErrorLab:
                pass
    deposito = (e["config"] or {}).get("deposito")
    if e["operaciones"]:
        calc, curva, no_calc = calcular_metricas(e["operaciones"], deposito, e["flujos"], tiene)
        e["metricas_calc"], e["curva"] = calc, curva
        e["curva_tipo"] = "saldo"
        e["no_calculables"] = list(dict.fromkeys(e["no_calculables"] + no_calc))
        if deposito is None and calc.get("deposito"):
            e["config"]["deposito"] = calc["deposito"]
    else:
        e["metricas_calc"], e["curva"], e["curva_tipo"] = {}, [], None
    if e["metricas_informe"].get("dd_equidad_dinero") is None:
        e["no_disponibles"].append("dd_equidad")
    e["tiene"] = tiene
    e["diferencias_informe"] = comparar_informe_calc(e["metricas_informe"], e["metricas_calc"], CONFIG_DEFECTO["tolerancia_metricas"])
    return e


def clave_duplicado(e):
    return (e.get("estrategia") or "", e.get("version") or "", e.get("simbolo") or "", e.get("timeframe") or "",
            (e.get("desde") or "")[:10], (e.get("hasta") or "")[:10])


def contexto_igual(a, b):
    ca, cb = a.get("config") or {}, b.get("config") or {}
    return ((a.get("parametros") or {}) == (b.get("parametros") or {}) and ca.get("deposito") == cb.get("deposito")
            and ca.get("riesgo") == cb.get("riesgo") and ca.get("modelo_ticks") == cb.get("modelo_ticks"))


def metricas_iguales(a, b, tol=0.01):
    ma, mb = metricas_principales(a), metricas_principales(b)
    claves = ("n_operaciones", "profit_factor", "beneficio_neto")
    if any(ma.get(k) is None or mb.get(k) is None for k in claves):
        return False
    return all(abs(ma[k] - mb[k]) <= tol for k in claves)


def buscar_duplicados(lab, e, sha, extra=None):
    """Mismo hash = seguro. Misma estrategia+versión+rango+símbolo/TF + mismos parámetros,
    riesgo, depósito y modelo = aviso. Métricas iguales con distinta versión = posible control."""
    seguros, avisos, controles = [], [], []
    if sha:
        for r in lab.con.execute("SELECT DISTINCT a.estudio_id FROM archivos a JOIN estudios s ON s.id=a.estudio_id "
                                 "WHERE a.sha256=? AND a.rol='principal' AND s.borrado=0", (sha,)):
            seguros.append(r[0])
    cand = [lab.estudio(r[0]) for r in lab.con.execute(
        "SELECT id FROM estudios WHERE borrado=0 AND estrategia IS ? AND simbolo IS ?", (e.get("estrategia"), e.get("simbolo")))]
    cand += list(extra or [])
    for o in cand:
        if not o or o["id"] in seguros:
            continue
        if o.get("_sha") and o.get("_sha") == sha:
            seguros.append(o["id"])
            continue
        if clave_duplicado(o) == clave_duplicado(e):
            if contexto_igual(o, e):
                avisos.append(o["id"])
        elif (o.get("version") or "") != (e.get("version") or "") and metricas_iguales(o, e):
            controles.append(o["id"])
    return seguros, avisos, controles


def analizar(lab, cuerpo):
    limpiar_staging(lab)
    cfg = lab.config()
    lim = cfg["limites"]
    if cuerpo.get("archivos"):   # alternativa a /import/upload para importaciones pequeñas
        sesion = None
        for a in cuerpo["archivos"]:
            r = subir_trozo(lab, {"sesion": sesion, "nombre": a.get("nombre"), "datos_b64": a.get("datos_b64"),
                                  "fecha": a.get("fecha")})
            sesion = r["sesion"]
    else:
        sesion = cuerpo.get("sesion")
    d = sesion_dir(lab, sesion)
    if not (d / "subidas.json").exists():
        raise ErrorLab(400, "No hay archivos subidos en esta sesión")
    try:
        lista = preparar_archivos(lab, d, lim)
    except ErrorLab:
        shutil.rmtree(d, ignore_errors=True)
        raise
    archivos_d = {}
    for a in lista:
        ruta = d / "archivos" / a["clave"]
        data = ruta.read_bytes()
        a["sha256"] = hashlib.sha256(data).hexdigest()
        try:
            det = detectar(a["nombre"], data)
        except Exception as ex:   # nunca se descarta en silencio
            det = {"tipo": "otro", "mensaje": f"No se pudo analizar: {ex}"}
        det.pop("texto", None)
        det.pop("parametros", None)
        a.update({k: v for k, v in det.items()})
        a["raiz"] = raiz_nombre(a["nombre"])
        archivos_d[a["clave"]] = a
    propuesta = agrupar(lab, archivos_d, d, cuerpo.get("tareas") or [], cfg)
    propuesta["sesion"] = sesion
    for e in propuesta["estudios"]:
        n = 1 + len(e["adjuntos"])
        if n > lim["archivos_estudio"]:
            shutil.rmtree(d, ignore_errors=True)
            raise ErrorLab(413, f"El estudio «{e['estrategia']}» tiene {n} archivos; el límite es {lim['archivos_estudio']} por estudio.",
                           limite=lim["archivos_estudio"], real=n)
    (d / "analisis.json").write_text(jd({"archivos": archivos_d, "propuesta": propuesta}), encoding="utf-8")
    return propuesta


def _lector(d, clave):
    return lambda: (d / "archivos" / clave).read_bytes()


def agrupar(lab, archivos_d, d, tareas, cfg):
    for c, a in archivos_d.items():
        a["_data"] = _lector(d, c)
    principales = [a for a in archivos_d.values() if a["tipo"] in ("informe", "informe_no_reconocido")]
    deals = [a for a in archivos_d.values() if a["tipo"] == "deals"]
    asign = {}   # clave archivo -> clave principal
    estudios = [a["clave"] for a in principales]
    for dl in deals:   # CSV de deals con la misma raíz que un informe de su carpeta -> deals de ese informe
        par = next((p for p in principales if p["raiz"] and p["raiz"] == dl["raiz"] and p["carpeta"] == dl["carpeta"]), None)
        if par:
            asign[dl["clave"]] = par["clave"]
        else:
            estudios.append(dl["clave"])
    sin_clasificar = []
    for c, a in archivos_d.items():
        if c in estudios or c in asign or a["tipo"] in ("optimizacion", "deals_invalido"):
            continue
        destino = emparejar(a, [archivos_d[k] for k in estudios])
        if destino:
            asign[c] = destino
        else:
            sin_clasificar.append(c)
    propuesta = {"estudios": [], "optimizaciones": [], "sin_clasificar": [], "rechazados": [], "archivos": {}}
    ya = []
    for k in estudios:
        adj = [c for c, p in asign.items() if p == k]
        a = archivos_d[k]
        try:
            e = construir_estudio(lab, archivos_d, k, adj)
        except ErrorLab as ex:
            propuesta["rechazados"].append({"clave": k, "archivo": a["nombre"], "error": ex.mensaje})
            continue
        e["fecha_estudio"] = a.get("fecha") or ahora()
        e["_sha"] = a["sha256"]
        e["id"] = "nuevo:" + k
        seg, avi, ctl = buscar_duplicados(lab, e, a["sha256"], ya)
        ya.append(e)
        f_nombre, ambigua_nombre = fechas_en_nombre(a["nombre"])
        propuesta["estudios"].append({
            "clave": k, "principal": a["nombre"], "tipo": a["tipo"], "adjuntos": adj,
            "estrategia": e["estrategia"], "version": e["version"], "simbolo": e["simbolo"],
            "timeframe": e["timeframe"], "desde": e["desde"], "hasta": e["hasta"], "reconocido": bool(e["reconocido"]),
            "metricas": {k2: v for k2, v in metricas_principales(e).items() if k2 in METRICAS_CLAVE},
            "n_operaciones": len(e["operaciones"]), "no_calculables": e["no_calculables"],
            "duplicados": [{"id": x, "seguro": True, "motivo": "mismo hash"} for x in seg]
                          + [{"id": x, "seguro": False, "motivo": "misma estrategia, versión, rango, símbolo/TF y contexto"} for x in avi],
            "controles": ctl,
            "candidatos_tarea": candidatos_tarea(e, tareas),
            "fecha_ambigua": bool(e.get("fecha_ambigua")) or ambigua_nombre,
            "fecha_nombre": f_nombre if ambigua_nombre else None,
            "avisos": e["avisos_import"][:20],
            "diferencias_informe": e["diferencias_informe"],
        })
    for c, a in archivos_d.items():
        if a["tipo"] == "optimizacion":
            try:
                texto = decodificar(a["_data"]())[0]
                filas = filas_xml(texto) if a.get("formato") == "xml" else (filas_html(texto)[0] if a.get("formato") == "html" else filas_csv(texto)[0])
                o = parse_optimizacion(filas)
                ni = info_desde_nombre(a["nombre"])
                propuesta["optimizaciones"].append({"clave": c, "archivo": a["nombre"], "estrategia": ni["estrategia"],
                                                    "simbolo": ni["simbolo"], "timeframe": ni["timeframe"],
                                                    "parametros": o["parametros"], "variables": o["variables"],
                                                    "metricas": o["metricas"], "objetivo": o["objetivo"],
                                                    "n_pasadas": len(o["pasadas"]), "forward": o["forward"],
                                                    "aviso": "Más de 200 000 pasadas: tabla paginada y meseta sobre versión agregada" if len(o["pasadas"]) > 200000 else None})
            except Exception as ex:
                sin_clasificar.append(c)
                a["mensaje"] = f"Optimización no legible: {ex}"
        elif a["tipo"] == "deals_invalido":
            propuesta["rechazados"].append({"clave": c, "archivo": a["nombre"], "error": a.get("mensaje"),
                                            "columnas_ausentes": a.get("columnas_ausentes")})
    propuesta["sin_clasificar"] = sin_clasificar
    for c, a in archivos_d.items():
        propuesta["archivos"][c] = {k: a.get(k) for k in ("nombre", "ruta_original", "carpeta", "tipo", "tamano",
                                                          "sha256", "mensaje", "fecha")}
    for a in archivos_d.values():
        a.pop("_data", None)
    return propuesta


def emparejar(a, principales):
    if not principales:
        return None
    mismos = [p for p in principales if p["carpeta"] == a["carpeta"]]
    for grupo in (mismos, principales):
        for p in grupo:
            if a["raiz"] and p["raiz"] == a["raiz"]:
                return p["clave"]
    ta = set(a["raiz"].split())
    mejor, punt = None, 0.0
    for p in mismos or principales:
        tp = set(p["raiz"].split())
        if ta and tp:
            s = len(ta & tp) / len(ta | tp)
            if s > punt:
                mejor, punt = p, s
    if mejor and punt >= 0.5:
        return mejor["clave"]
    if len(mismos) == 1:
        return mismos[0]["clave"]
    return None


def guardar_archivo(lab, d, clave, a, estudio_id, rol, importacion_id, carpeta, optimizacion_id=None):
    destino_dir = lab.raw / carpeta
    destino_dir.mkdir(parents=True, exist_ok=True)
    nombre = nombre_seguro(a["nombre"])
    destino = destino_dir / nombre
    i = 1
    while destino.exists():
        destino = destino_dir / f"{Path(nombre).stem}_{i}{Path(nombre).suffix}"
        i += 1
    shutil.copyfile(d / "archivos" / clave, destino)
    fid = nuevo_id()
    mime = a.get("mime") or {"documento": "application/pdf"}.get(a["tipo"]) or "application/octet-stream"
    lab.con.execute("INSERT INTO archivos VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                    (fid, estudio_id, optimizacion_id, a.get("ruta_original") or a["nombre"],
                     str(destino.relative_to(lab.raw)).replace("\\", "/"), a["tipo"], rol, mime, a["tamano"],
                     a["sha256"], importacion_id, ahora()))
    return fid


def version_para(lab, estrategia, nombre, parametros, origen="importado"):
    nombre = nombre or "sin versión"
    r = lab.con.execute("SELECT id FROM versiones WHERE estrategia IS ? AND nombre=?", (estrategia, nombre)).fetchone()
    if r:
        return r[0]
    vid = nuevo_id()
    hay_vigente = lab.con.execute("SELECT 1 FROM versiones WHERE estrategia IS ? AND vigente=1", (estrategia,)).fetchone()
    lab.con.execute("INSERT INTO versiones VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                    (vid, estrategia, nombre, None, ahora()[:10], "Creada al importar" if origen == "importado" else "",
                     jd([]), jd(parametros or {}), 0 if hay_vigente else 1, origen, ahora()))
    lab.hist("version", vid, "creada", {"estrategia": estrategia, "nombre": nombre, "origen": origen})
    return vid


def confirmar(lab, cuerpo):
    d = sesion_dir(lab, cuerpo.get("sesion"))
    if not (d / "analisis.json").exists():
        raise ErrorLab(400, "Analiza la importación antes de confirmarla")
    # Una importación grande tarda minutos: un segundo «confirmar» de la misma sesión (doble clic,
    # o reintento porque la pestaña dejó de esperar) no puede correr a la vez que el primero.
    marca = d / ".confirmando"
    try:
        if marca.exists() and time.time() - marca.stat().st_mtime > 1800:
            marca.unlink()   # quedó de un proceso que murió a medias
        marca.open("x").close()
    except FileExistsError:
        raise ErrorLab(409, "Esta importación ya se está confirmando: espera a que termine")
    try:
        return _confirmar(lab, cuerpo, d)
    finally:
        try:
            marca.unlink()
        except OSError:
            pass             # al terminar bien la carpeta de la sesión ya no existe


def _confirmar(lab, cuerpo, d):
    an = jl((d / "analisis.json").read_text(encoding="utf-8"), {})
    archivos_d, prop = an["archivos"], an["propuesta"]
    for c, a in archivos_d.items():
        a["_data"] = _lector(d, c)
    cfg = lab.config()
    lim = cfg["limites"]
    usuario = cuerpo.get("usuario")
    elecciones = {e["clave"]: e for e in (cuerpo.get("estudios") or [])}
    plan_est = []
    if cuerpo.get("estudios") is None:
        plan_est = [{"clave": e["clave"], "adjuntos": e["adjuntos"]} for e in prop["estudios"]]
    else:
        plan_est = list(cuerpo["estudios"])
    # Los rechazados no se importan, salvo que se pida guardarlos: entonces quedan como adjuntos
    # sin clasificar, con su error a la vista, sin operaciones ni métricas.
    guardar_rech = bool(cuerpo.get("guardar_rechazados"))
    error_rech = {r["clave"]: r.get("error") for r in prop["rechazados"]}
    rechazados_claves = set() if guardar_rech else set(error_rech)
    usados = set()
    for e in plan_est:
        if e.get("crear", True) is False:
            continue
        k = e["clave"]
        if not str(k).startswith("nuevo:"):
            if k not in archivos_d or archivos_d[k]["tipo"] not in ("informe", "informe_no_reconocido", "deals"):
                raise ErrorLab(400, f"El archivo principal {k!r} no es un informe ni un CSV de deals")
            usados.add(k)
        if e.get("adjuntos") is None:
            e["adjuntos"] = next((p["adjuntos"] for p in prop["estudios"] if p["clave"] == k), [])
        usados.update(e["adjuntos"])
        if 1 + len(e["adjuntos"]) > lim["archivos_estudio"]:
            raise ErrorLab(413, f"Un estudio tiene {1 + len(e['adjuntos'])} archivos; el límite es {lim['archivos_estudio']}.",
                           limite=lim["archivos_estudio"], real=1 + len(e["adjuntos"]))
    opts = cuerpo.get("optimizaciones")
    if opts is None:
        opts = [{"clave": o["clave"]} for o in prop["optimizaciones"]]
    opts = [o for o in opts if o.get("crear", True) is not False]
    usados.update(o["clave"] for o in opts)
    sin_clas = [c for c in archivos_d if c not in usados and c not in rechazados_claves]
    total_bytes = sum(archivos_d[c]["tamano"] for c in usados | set(sin_clas))
    n_archivos = len(usados | set(sin_clas))
    uso = lab.uso_bytes()
    if uso + total_bytes > lim["almacen_mb"] * 1048576:
        raise ErrorLab(413, f"Sin espacio en el laboratorio: ocupado {uso / 1048576:.1f} MB + {total_bytes / 1048576:.1f} MB "
                            f"supera el límite de {lim['almacen_mb']} MB.", limite_mb=lim["almacen_mb"])
    backup = None
    if total_bytes > lim["backup_mb"] * 1048576 or n_archivos > lim["backup_archivos"]:
        backup = lab.backup(f"importación grande: {n_archivos} archivos, {total_bytes / 1048576:.1f} MB")
    lab.escritura_larga()
    imp_id = nuevo_id()
    resumen = {"creados": [], "asociados": 0, "posibles_duplicados": [], "metricas_no_calculables": {},
               "errores": [] if guardar_rech else [dict(r) for r in prop["rechazados"]],
               "rechazados_guardados": len(error_rech) if guardar_rech else 0,
               "optimizaciones": [], "sin_clasificar": [],
               "backup": backup, "importacion_id": imp_id}
    creados = []
    try:
        for e_in in plan_est:
            if e_in.get("crear", True) is False:
                continue
            k = e_in["clave"]
            if str(k).startswith("nuevo:"):
                e = {"estrategia": e_in.get("estrategia") or k[6:], "version": e_in.get("version") or "",
                     "parametros": {}, "config": {}, "metricas_informe": {}, "metricas_calc": {}, "operaciones": [],
                     "flujos": [], "abiertas": [], "avisos_import": [], "tipo": "manual", "reconocido": 1,
                     "fuente": "importado", "cuenta": "desconocida", "curva": [], "curva_tipo": None,
                     "no_calculables": [], "no_disponibles": ["dd_equidad"], "simbolo": None, "timeframe": None,
                     "desde": None, "hasta": None}
                sha = None
                fecha_est = ahora()
            else:
                a = archivos_d[k]
                try:
                    e = construir_estudio(lab, archivos_d, k, e_in["adjuntos"], e_in.get("formato_fecha"))
                except ErrorLab as ex:
                    resumen["errores"].append({"clave": k, "archivo": a["nombre"], "error": ex.mensaje})
                    continue
                sha = a["sha256"]
                fecha_est = a.get("fecha") or ahora()
            for campo in ("estrategia", "version", "simbolo", "timeframe", "desde", "hasta", "cuenta"):
                if e_in.get(campo):
                    e[campo] = e_in[campo]
            e["_sha"] = sha
            seg, avi, ctl = buscar_duplicados(lab, e, sha, creados)
            eid = nuevo_id()
            e.update(id=eid, estado=e_in.get("estado") or "En prueba", fecha_estudio=fecha_est, creado=ahora(),
                     modificado=ahora(), borrado=0, posible_duplicado=1 if (seg or avi) else 0,
                     duplicado_de=seg + avi, motivo_duplicado=("mismo hash" if seg else ("misma clave y contexto" if avi else None)),
                     controles=ctl, tareas=[t for t in (e_in.get("tareas") or []) if t], etiquetas=[],
                     validacion={}, versiones=[], importacion_id=imp_id)
            e["version_id"] = version_para(lab, e["estrategia"], e["version"], e.get("parametros"))
            e["versiones"] = [e["version_id"]]
            e.pop("_sha", None)
            lab.guardar_estudio(e, nuevo=True)
            e["_sha"] = sha
            creados.append(e)
            if not str(k).startswith("nuevo:"):
                guardar_archivo(lab, d, k, archivos_d[k], eid, "principal", imp_id, eid)
            for c in e_in["adjuntos"]:
                a = archivos_d[c]
                rol = {"set": "set", "deals": "deals", "nota": "nota", "peligroso": "peligroso"}.get(a["tipo"], "adjunto")
                guardar_archivo(lab, d, c, a, eid, rol, imp_id, eid)
                resumen["asociados"] += 1
                if a["tipo"] == "nota":
                    texto = decodificar(a["_data"]())[0]
                    lab.con.execute("INSERT INTO notas VALUES (?,?,?,?,?,?,?)",
                                    (nuevo_id(), "estudio", eid, texto, f"importado:{a['nombre']}", ahora(), ahora()))
            lab.hist("estudio", eid, "importado", {"archivo": archivos_d[k]["nombre"] if k in archivos_d else None,
                                                    "importacion": imp_id})
            resumen["creados"].append({"id": eid, "estrategia": e["estrategia"], "version": e["version"],
                                       "simbolo": e.get("simbolo"), "timeframe": e.get("timeframe")})
            if e["posible_duplicado"]:
                resumen["posibles_duplicados"].append({"id": eid, "de": e["duplicado_de"], "motivo": e["motivo_duplicado"]})
            if e.get("no_calculables"):
                resumen["metricas_no_calculables"][eid] = e["no_calculables"]
        for o_in in opts:
            c = o_in["clave"]
            a = archivos_d[c]
            texto = decodificar(a["_data"]())[0]
            filas = filas_xml(texto) if a.get("formato") == "xml" else (filas_html(texto)[0] if a.get("formato") == "html" else filas_csv(texto)[0])
            o = parse_optimizacion(filas)
            ni = info_desde_nombre(a["nombre"])
            oid = nuevo_id()
            lab.con.execute("INSERT INTO optimizaciones VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                            (oid, o_in.get("nombre") or Path(a["nombre"]).stem, o_in.get("estrategia") or ni["estrategia"],
                             o_in.get("simbolo") or ni["simbolo"], o_in.get("timeframe") or ni["timeframe"],
                             jd(o["parametros"]), jd(o["variables"]), jd(o["metricas"]), o["objetivo"],
                             len(o["pasadas"]), 1 if o["forward"] else 0, 0, ahora()))
            lab.con.executemany("INSERT INTO pasadas VALUES (?,?,?,?)",
                                ((oid, p["n"], jd(p["params"]), jd(p["metricas"])) for p in o["pasadas"]))
            guardar_archivo(lab, d, c, a, None, "optimizacion", imp_id, f"_optimizaciones/{oid}", oid)
            resumen["optimizaciones"].append({"id": oid, "nombre": Path(a["nombre"]).stem, "n_pasadas": len(o["pasadas"])})
        for c in sin_clas:
            a = archivos_d[c]
            if c in error_rech:
                a["mensaje"] = "Rechazado y guardado como adjunto: " + str(error_rech[c] or a.get("mensaje") or "")
            fid = guardar_archivo(lab, d, c, a, None, "sin_clasificar", imp_id, "_sin_clasificar")
            resumen["sin_clasificar"].append({"id": fid, "nombre": a["nombre"], "tipo": a["tipo"], "mensaje": a.get("mensaje")})
        lab.actividad("importacion", [a.get("ruta_original") or a["nombre"] for a in archivos_d.values()],
                      {"creados": len(resumen["creados"]), "optimizaciones": len(resumen["optimizaciones"]),
                       "posibles_duplicados": len(resumen["posibles_duplicados"]), "errores": len(resumen["errores"]),
                       "sin_clasificar": len(resumen["sin_clasificar"]), "backup": backup}, usuario)
        lab.con.commit()
    except Exception:
        lab.con.rollback()
        for e in creados:
            shutil.rmtree(lab.raw / e["id"], ignore_errors=True)
        raise
    shutil.rmtree(d, ignore_errors=True)
    uso = lab.uso_bytes()
    if uso > lim["almacen_mb"] * 1048576 * 0.8:
        resumen["aviso_almacen"] = f"Almacenamiento al {uso / (lim['almacen_mb'] * 1048576) * 100:.0f} % del límite"
    resumen["ok"] = True
    return resumen


# ---------------------------------------------------------------- estudios: lectura y edición

def filtrar_estudios(lab, q):
    cfg = lab.config()
    papelera = q.get("papelera") in ("1", "true", True)
    filas = lab.con.execute("SELECT id FROM estudios WHERE borrado=?", (1 if papelera else 0,)).fetchall()
    out = []
    estados = [s for s in str(q.get("estado") or "").split(",") if s]
    for r in filas:
        e = lab.estudio(r[0])
        if papelera and e.get("absorbido_por") and q.get("incluir_absorbidos") not in ("1", "true"):
            pass
        if q.get("estrategia") and (e.get("estrategia") or "").lower() != str(q["estrategia"]).lower():
            continue
        if q.get("simbolo") and (e.get("simbolo") or "").lower() != str(q["simbolo"]).lower():
            continue
        if q.get("timeframe") and (e.get("timeframe") or "").upper() != str(q["timeframe"]).upper():
            continue
        if estados and e.get("estado") not in estados:
            continue
        if not estados and not papelera and e.get("estado") == "Descartada" and q.get("mostrar_descartadas") not in ("1", "true", True):
            continue
        if q.get("fuente") and e.get("fuente") != q["fuente"]:
            continue
        if q.get("desde") and (e.get("fecha_estudio") or "")[:10] < str(q["desde"])[:10]:
            continue
        if q.get("hasta") and (e.get("fecha_estudio") or "")[:10] > str(q["hasta"])[:10]:
            continue
        if q.get("solo_no_duplicados") in ("1", "true", True) and e.get("posible_duplicado"):
            continue
        out.append(resumen_estudio(e, cfg))
    campo = q.get("orden") or "fecha_estudio"
    desc = (q.get("dir") or "desc") == "desc"
    con_valor = [x for x in out if x.get(campo) is not None]
    sin_valor = [x for x in out if x.get(campo) is None]
    con_valor.sort(key=lambda x: (x[campo] if not isinstance(x[campo], str) else x[campo].lower()), reverse=desc)
    return con_valor + sin_valor


def detalle_estudio(lab, eid):
    e = lab.estudio(eid)
    if not e:
        raise ErrorLab(404, "Estudio no encontrado")
    cfg = lab.config()
    e.pop("_sha", None)
    e["metricas"] = metricas_principales(e)
    e["avisos"] = avisos_estudio(e, cfg)
    e["archivos"] = [dict(r) for r in lab.con.execute(
        "SELECT id, nombre_original, tipo, rol, mime, tamano, sha256, creado FROM archivos WHERE estudio_id=? ORDER BY creado", (eid,))]
    e["notas"] = [dict(r) for r in lab.con.execute("SELECT * FROM notas WHERE ambito='estudio' AND ref=? ORDER BY creado", (eid,))]
    e["historial"] = [dict(r, detalle=jl(r["detalle"], {})) for r in lab.con.execute(
        "SELECT * FROM historial WHERE ref_tipo='estudio' AND ref=? ORDER BY fecha, rowid", (eid,))]
    if e.get("version_id"):
        v = lab.con.execute("SELECT * FROM versiones WHERE id=?", (e["version_id"],)).fetchone()
        e["version_detalle"] = fila_version(v) if v else None
    ops = e.pop("operaciones", []) or []
    e["n_operaciones_detalle"] = len(ops)
    e["operaciones_muestra"] = ops[:500]
    e["nombres_metricas"] = NOMBRES_METRICAS
    return e


CAMPOS_EDITABLES = {"estado", "etiquetas", "estrategia", "version", "version_id", "simbolo", "timeframe", "desde",
                    "hasta", "tareas", "cuenta", "sombra_de", "validacion", "metricas_manual", "posible_duplicado",
                    "fecha_estudio"}


def editar_estudio(lab, eid, cambios):
    e = lab.estudio(eid, incluir_borrados=False)
    if not e:
        raise ErrorLab(404, "Estudio no encontrado o en la papelera")
    cfg = lab.config()
    antes = {}
    if "estado" in cambios:
        if cambios["estado"] not in ESTADOS:
            raise ErrorLab(400, f"Estado no válido. Estados: {', '.join(ESTADOS)}")
        if cambios["estado"] == "Validada":
            val = dict(e.get("validacion") or {})
            val.update(cambios.get("validacion") or {})
            comprobar_validacion(val)
    if "cuenta" in cambios and cambios["cuenta"] not in CUENTAS:
        raise ErrorLab(400, f"Cuenta no válida: {', '.join(CUENTAS)}")
    if "sombra_de" in cambios and cambios["sombra_de"]:
        if cambios["sombra_de"] == eid or not lab.estudio(cambios["sombra_de"], incluir_borrados=False):
            raise ErrorLab(400, "El backtest de referencia no existe")
    for k, v in cambios.items():
        if k == "coste_manual":
            antes[k] = e.get("coste_manual")
            cm = dict(e.get("coste_manual") or {})
            orig = cambios.get("coste_original") or {}
            if "original_coste" not in cm:
                cm["original_coste"] = orig.get("coste")
                cm["original_horas"] = orig.get("horas")
            for kk in ("coste", "horas"):
                if kk in (v or {}):
                    cm[kk] = None if v[kk] in (None, "") else float(v[kk])
            e["coste_manual"] = cm
        elif k == "validacion":
            antes[k] = e.get("validacion")
            val = dict(e.get("validacion") or {})
            nueva = dict(v or {})
            if nueva.get("criterio") and nueva.get("criterio") != val.get("criterio"):
                nueva["criterio_fecha"] = ahora()
            val.update(nueva)
            e["validacion"] = val
        elif k == "etiquetas":
            antes[k] = e.get("etiquetas")
            e["etiquetas"] = sorted({str(t).strip() for t in (v or []) if str(t).strip()})
        elif k == "posible_duplicado":
            antes[k] = e.get("posible_duplicado")
            e["posible_duplicado"] = 1 if v else 0
        elif k in CAMPOS_EDITABLES:
            antes[k] = e.get(k)
            e[k] = v
            if k == "version_id" and v and v not in (e.get("versiones") or []):
                e["versiones"] = (e.get("versiones") or []) + [v]
    e["modificado"] = ahora()
    lab.guardar_estudio(e)
    lab.hist("estudio", eid, "editado", {"antes": antes, "despues": {k: cambios[k] for k in cambios}})
    lab.con.commit()
    return resumen_estudio(e, cfg)


def comprobar_validacion(val):
    if not (val.get("prueba_desde") and val.get("prueba_hasta") and val.get("comprobado")):
        raise ErrorLab(409, "No se puede pasar a «Validada» sin una comprobación en un periodo no usado para elegir "
                            "(indica periodo de comprobación y márcala como hecha).")
    if val.get("diseno_desde") and val.get("diseno_hasta"):
        if not (val["prueba_desde"] > val["diseno_hasta"] or val["prueba_hasta"] < val["diseno_desde"]):
            raise ErrorLab(409, "El periodo de comprobación se solapa con el de diseño: no vale para validar.")


def borrar_estudio(lab, eid):
    e = lab.estudio(eid, incluir_borrados=False)
    if not e:
        raise ErrorLab(404, "Estudio no encontrado")
    e["borrado"], e["borrado_en"] = 1, ahora()
    lab.guardar_estudio(e)
    lab.hist("estudio", eid, "a_papelera", {})
    lab.actividad("papelera", [], {"estudio": eid})
    lab.con.commit()
    return {"ok": True}


def restaurar_estudio(lab, eid):
    e = lab.estudio(eid)
    if not e:
        raise ErrorLab(404, "Estudio no encontrado")
    if e.get("absorbido_por"):
        raise ErrorLab(409, "Este estudio fue absorbido en una fusión: deshaz la fusión para recuperarlo")
    e["borrado"], e["borrado_en"] = 0, None
    lab.guardar_estudio(e)
    lab.hist("estudio", eid, "restaurado", {})
    lab.actividad("restaurar", [], {"estudio": eid})
    lab.con.commit()
    return {"ok": True}


def crear_estudio_manual(lab, c):
    if not c.get("estrategia"):
        raise ErrorLab(400, "Falta la estrategia")
    eid = nuevo_id()
    e = {"id": eid, "estrategia": c["estrategia"], "version": c.get("version") or "", "estado": c.get("estado") or "Idea",
         "fuente": "manual", "cuenta": c.get("cuenta") or "desconocida", "simbolo": c.get("simbolo"),
         "timeframe": c.get("timeframe"), "desde": c.get("desde"), "hasta": c.get("hasta"),
         "fecha_estudio": c.get("fecha_estudio") or ahora(), "creado": ahora(), "modificado": ahora(), "borrado": 0,
         "posible_duplicado": 0, "duplicado_de": [], "reconocido": 1, "tipo": "manual", "parametros": c.get("parametros") or {},
         "config": c.get("config") or {}, "metricas_informe": {}, "metricas_calc": {}, "metricas_manual": c.get("metricas_manual") or {},
         "operaciones": [], "curva": [], "curva_tipo": None, "tareas": c.get("tareas") or [], "etiquetas": [],
         "validacion": {}, "no_calculables": [], "no_disponibles": []}
    if e["estado"] not in ESTADOS:
        raise ErrorLab(400, "Estado no válido")
    e["version_id"] = version_para(lab, e["estrategia"], e["version"], e["parametros"], "manual")
    e["versiones"] = [e["version_id"]]
    lab.guardar_estudio(e, nuevo=True)
    lab.hist("estudio", eid, "creado_manual", {})
    lab.con.commit()
    return resumen_estudio(e, lab.config())


def reparsear(lab, eid, c):
    """Reintenta un informe no reconocido con alias de etiquetas confirmados a mano."""
    e = lab.estudio(eid, incluir_borrados=False)
    if not e:
        raise ErrorLab(404, "Estudio no encontrado")
    r = lab.con.execute("SELECT * FROM archivos WHERE estudio_id=? AND rol='principal'", (eid,)).fetchone()
    if not r:
        raise ErrorLab(400, "El estudio no tiene archivo principal")
    data = (lab.raw / r["ruta"]).read_bytes()
    texto = decodificar(data)[0]
    alias = c.get("alias") or {}
    if es_html(texto[:3000]):
        filas, titulo, _ = filas_html(texto)
    else:
        filas, titulo = filas_xml(texto) or [], ""
    info = parse_informe(filas, titulo, alias)
    antes = e.get("metricas_informe")
    e["metricas_informe"] = info["metricas_informe"]
    e["reconocido"] = 1 if info["reconocido"] else 0
    for k in ("estrategia", "version", "simbolo", "timeframe", "desde", "hasta"):
        if info.get(k):
            e[k] = info[k]
    if info["operaciones"]:
        e["operaciones"] = info["operaciones"]
        calc, curva, no_calc = calcular_metricas(info["operaciones"], info["config"].get("deposito"), info["flujos"], info.get("tiene"))
        e["metricas_calc"], e["curva"], e["curva_tipo"] = calc, curva, "saldo"
    e["config"] = {**(e.get("config") or {}), **info["config"]}
    e["diferencias_informe"] = comparar_informe_calc(e["metricas_informe"], e.get("metricas_calc") or {}, 0.01)
    e["modificado"] = ahora()
    lab.guardar_estudio(e)
    lab.hist("estudio", eid, "reanalizado", {"alias": alias, "antes": antes})
    lab.con.commit()
    return {"ok": True, "reconocido": bool(e["reconocido"]), "metricas_informe": e["metricas_informe"]}


def ajustar_swap(lab, eid, c):
    e = lab.estudio(eid, incluir_borrados=False)
    if not e:
        raise ErrorLab(404, "Estudio no encontrado")
    if not e.get("operaciones"):
        raise ErrorLab(400, "Sin operaciones no se puede ajustar el swap")
    largo, corto = float(c.get("swap_largo") or 0), float(c.get("swap_corto") or 0)
    m, curva, _ = metricas_ajustadas_swap(e["operaciones"], (e.get("config") or {}).get("deposito"), e.get("flujos"),
                                          e.get("tiene"), largo, corto)
    e["metricas_ajustadas"] = m
    e["curva_ajustada"] = curva
    e["ajuste"] = {"swap_largo": largo, "swap_corto": corto, "fecha": ahora()}
    e["modificado"] = ahora()
    lab.guardar_estudio(e)
    lab.hist("estudio", eid, "ajuste_swap", e["ajuste"])
    lab.con.commit()
    return {"ok": True, "metricas_ajustadas": m, "original": e.get("metricas_calc")}


# ---------------------------------------------------------------- fusión

def diff_estudios(a, b):
    ma, mb = metricas_principales(a), metricas_principales(b)
    out = {}
    for k in METRICAS_CLAVE:
        if ma.get(k) != mb.get(k) and not (ma.get(k) is not None and mb.get(k) is not None and abs(ma[k] - mb[k]) <= 0.01):
            out[k] = {"superviviente": ma.get(k), "absorbido": mb.get(k)}
    for k in ("estrategia", "version", "simbolo", "timeframe", "desde", "hasta"):
        if a.get(k) != b.get(k):
            out[k] = {"superviviente": a.get(k), "absorbido": b.get(k)}
    return out


def fusionar(lab, c):
    sid, aid = c.get("superviviente"), c.get("absorbido")
    if not sid or not aid or sid == aid:
        raise ErrorLab(400, "Indica superviviente y absorbido distintos")
    s, a = lab.estudio(sid, False), lab.estudio(aid, False)
    if not s or not a:
        raise ErrorLab(404, "Estudio no encontrado o en la papelera")
    diff = diff_estudios(s, a)
    metricas_dif = [k for k in diff if k in METRICAS_CLAVE]
    if c.get("previsualizar"):
        return {"ok": True, "diff": diff}
    if metricas_dif and not c.get("confirmar_diff"):
        return 409, {"ok": False, "requiere_confirmacion": True, "diff": diff,
                     "error": "Las métricas difieren: confirma la fusión explícitamente tras revisar el diff"}
    snap = {"superviviente": json.loads(jd(s)), "absorbido": json.loads(jd(a))}
    archivos = [r[0] for r in lab.con.execute("SELECT id FROM archivos WHERE estudio_id=?", (aid,))]
    notas = [r[0] for r in lab.con.execute("SELECT id FROM notas WHERE ambito='estudio' AND ref=?", (aid,))]
    lab.con.execute("UPDATE archivos SET estudio_id=? WHERE estudio_id=?", (sid, aid))
    lab.con.execute("UPDATE notas SET ref=? WHERE ambito='estudio' AND ref=?", (sid, aid))
    copiados = []
    for r in lab.con.execute("SELECT * FROM historial WHERE ref_tipo='estudio' AND ref=? ORDER BY fecha, rowid", (aid,)).fetchall():
        hid = nuevo_id()
        det = jl(r["detalle"], {})
        det["de_estudio"] = aid
        lab.con.execute("INSERT INTO historial VALUES (?,?,?,?,?,?)", (hid, "estudio", sid, r["fecha"], r["accion"], jd(det)))
        copiados.append(hid)
    s["etiquetas"] = sorted(set(s.get("etiquetas") or []) | set(a.get("etiquetas") or []))
    s["tareas"] = list(dict.fromkeys((s.get("tareas") or []) + (a.get("tareas") or [])))
    vers = (s.get("versiones") or []) + [s.get("version_id")] + (a.get("versiones") or []) + [a.get("version_id")]
    s["versiones"] = [v for v in dict.fromkeys(vers) if v]
    cs, ca = s.get("coste_manual") or {}, a.get("coste_manual") or {}
    if cs or ca:
        nuevo = {}
        for k in ("coste", "horas", "original_coste", "original_horas"):
            vals = [x.get(k) for x in (cs, ca) if x.get(k) is not None]
            nuevo[k] = sum(vals) if vals else None
        s["coste_manual"] = nuevo
    s["absorbidos"] = (s.get("absorbidos") or []) + [aid]
    s["duplicado_de"] = [x for x in (s.get("duplicado_de") or []) if x != aid]
    s["posible_duplicado"] = 1 if s["duplicado_de"] else 0
    s["modificado"] = ahora()
    a["borrado"], a["borrado_en"], a["absorbido_por"], a["posible_duplicado"] = 1, ahora(), sid, 0
    lab.guardar_estudio(s)
    lab.guardar_estudio(a)
    fid = nuevo_id()
    snap.update(archivos=archivos, notas=notas, historial_copiado=copiados)
    lab.con.execute("INSERT INTO fusiones VALUES (?,?,?,?,?,?)", (fid, ahora(), sid, aid, jd(snap), 0))
    snap["historial_copiado"].append(lab.hist("estudio", sid, "fusion", {"absorbido": aid, "fusion": fid, "diff": diff}))
    lab.hist("estudio", aid, "absorbido", {"superviviente": sid, "fusion": fid})
    lab.con.execute("UPDATE fusiones SET snapshot=? WHERE id=?", (jd(snap), fid))
    # Los demás que apuntaban al absorbido como duplicado pasan a apuntar al superviviente.
    for r in lab.con.execute("SELECT id FROM estudios WHERE borrado=0 AND duplicado_de LIKE ?", (f'%"{aid}"%',)).fetchall():
        o = lab.estudio(r[0])
        o["duplicado_de"] = [x for x in dict.fromkeys(sid if x == aid else x for x in o["duplicado_de"]) if x != o["id"]]
        o["posible_duplicado"] = 1 if o["duplicado_de"] else 0
        lab.guardar_estudio(o)
    lab.actividad("fusion", [], {"superviviente": sid, "absorbido": aid, "fusion": fid}, c.get("usuario"))
    lab.con.commit()
    return {"ok": True, "fusion_id": fid, "superviviente": sid, "diff": diff}


def deshacer_fusion(lab, c):
    r = lab.con.execute("SELECT * FROM fusiones WHERE id=?", (c.get("fusion_id"),)).fetchone()
    if not r:
        raise ErrorLab(404, "Fusión no encontrada")
    if r["deshecha"]:
        raise ErrorLab(409, "Esa fusión ya se deshizo")
    snap = jl(r["snapshot"], {})
    s, a = snap["superviviente"], snap["absorbido"]
    lab.guardar_estudio(s)
    lab.guardar_estudio(a)
    for fid in snap.get("archivos", []):
        lab.con.execute("UPDATE archivos SET estudio_id=? WHERE id=?", (a["id"], fid))
    for nid in snap.get("notas", []):
        lab.con.execute("UPDATE notas SET ref=? WHERE id=?", (a["id"], nid))
    for hid in snap.get("historial_copiado", []):
        lab.con.execute("DELETE FROM historial WHERE id=?", (hid,))
    lab.con.execute("UPDATE fusiones SET deshecha=1 WHERE id=?", (r["id"],))
    lab.hist("estudio", s["id"], "fusion_deshecha", {"fusion": r["id"]})
    lab.hist("estudio", a["id"], "fusion_deshecha", {"fusion": r["id"]})
    lab.actividad("fusion_deshecha", [], {"fusion": r["id"], "superviviente": s["id"], "absorbido": a["id"]}, c.get("usuario"))
    lab.con.commit()
    return {"ok": True}


# ---------------------------------------------------------------- versiones, notas, mejoras, plan

def fila_version(r):
    return {"id": r["id"], "estrategia": r["estrategia"], "nombre": r["nombre"], "padre_id": r["padre_id"],
            "fecha": r["fecha"], "nota": r["nota"], "etiquetas": jl(r["etiquetas"], []),
            "parametros": jl(r["parametros"], {}), "vigente": bool(r["vigente"]), "origen": r["origen"], "creado": r["creado"]}


def listar_versiones(lab, q):
    sql, args = "SELECT * FROM versiones", []
    if q.get("estrategia"):
        sql += " WHERE estrategia=?"
        args.append(q["estrategia"])
    vers = [fila_version(r) for r in lab.con.execute(sql + " ORDER BY estrategia, fecha, creado", args)]
    estudios = [lab.estudio(r[0]) for r in lab.con.execute("SELECT id FROM estudios WHERE borrado=0")]
    for v in vers:
        v["estudios"] = [{"id": e["id"], "estado": e.get("estado"), "simbolo": e.get("simbolo"), "timeframe": e.get("timeframe")}
                         for e in estudios if e.get("version_id") == v["id"] or v["id"] in (e.get("versiones") or [])]
    hist = [dict(r, detalle=jl(r["detalle"], {})) for r in lab.con.execute(
        "SELECT * FROM historial WHERE ref_tipo='version' ORDER BY fecha DESC, rowid DESC LIMIT 300")]
    return {"versiones": vers, "historial": hist}


def guardar_version(lab, c):
    if c.get("id"):
        r = lab.con.execute("SELECT * FROM versiones WHERE id=?", (c["id"],)).fetchone()
        if not r:
            raise ErrorLab(404, "Versión no encontrada")
        v = fila_version(r)
        for k in ("nombre", "nota", "etiquetas", "parametros", "padre_id", "fecha"):
            if k in c:
                v[k] = c[k]
        lab.con.execute("UPDATE versiones SET nombre=?, nota=?, etiquetas=?, parametros=?, padre_id=?, fecha=? WHERE id=?",
                        (v["nombre"], v["nota"], jd(v["etiquetas"]), jd(v["parametros"]), v["padre_id"], v["fecha"], v["id"]))
        lab.hist("version", v["id"], "editada", {k: c[k] for k in c if k != "id"})
    else:
        if not c.get("estrategia") or not c.get("nombre"):
            raise ErrorLab(400, "Faltan estrategia y nombre de versión")
        if lab.con.execute("SELECT 1 FROM versiones WHERE estrategia=? AND nombre=?", (c["estrategia"], c["nombre"])).fetchone():
            raise ErrorLab(409, "Ya existe esa versión para la estrategia")
        vid = nuevo_id()
        hay = lab.con.execute("SELECT 1 FROM versiones WHERE estrategia=? AND vigente=1", (c["estrategia"],)).fetchone()
        lab.con.execute("INSERT INTO versiones VALUES (?,?,?,?,?,?,?,?,?,?,?)",
                        (vid, c["estrategia"], c["nombre"], c.get("padre_id"), c.get("fecha") or ahora()[:10], c.get("nota") or "",
                         jd(c.get("etiquetas") or []), jd(c.get("parametros") or {}), 0 if hay else 1, "manual", ahora()))
        lab.hist("version", vid, "creada", {"estrategia": c["estrategia"], "nombre": c["nombre"], "nota": c.get("nota")})
        v = {"id": vid}
    lab.con.commit()
    return {"ok": True, "id": v["id"]}


def rollback_version(lab, c):
    r = lab.con.execute("SELECT * FROM versiones WHERE id=?", (c.get("id"),)).fetchone()
    if not r:
        raise ErrorLab(404, "Versión no encontrada")
    anterior = lab.con.execute("SELECT id, nombre FROM versiones WHERE estrategia IS ? AND vigente=1", (r["estrategia"],)).fetchone()
    lab.con.execute("UPDATE versiones SET vigente=0 WHERE estrategia IS ?", (r["estrategia"],))
    lab.con.execute("UPDATE versiones SET vigente=1 WHERE id=?", (r["id"],))
    lab.hist("version", r["id"], "rollback", {"estrategia": r["estrategia"], "a": r["nombre"],
                                              "desde": anterior["nombre"] if anterior else None, "motivo": c.get("motivo"),
                                              "nota": "Solo registro: no se ejecuta nada"})
    lab.actividad("rollback", [], {"estrategia": r["estrategia"], "version": r["nombre"]}, c.get("usuario"))
    lab.con.commit()
    return {"ok": True}


def notas(lab, metodo, q, c):
    if metodo == "GET":
        sql, args = "SELECT * FROM notas WHERE 1=1", []
        for k in ("ambito", "ref"):
            if q.get(k):
                sql += f" AND {k}=?"
                args.append(q[k])
        return {"notas": [dict(r) for r in lab.con.execute(sql + " ORDER BY creado", args)]}
    if c.get("id"):
        r = lab.con.execute("SELECT * FROM notas WHERE id=?", (c["id"],)).fetchone()
        if not r:
            raise ErrorLab(404, "Nota no encontrada")
        lab.con.execute("UPDATE notas SET texto=?, modificado=? WHERE id=?", (str(c.get("texto") or ""), ahora(), c["id"]))
        nid = c["id"]
        ref_t, ref = r["ambito"], r["ref"]
    else:
        if c.get("ambito") not in ("estudio", "estrategia") or not c.get("ref"):
            raise ErrorLab(400, "La nota necesita ámbito (estudio/estrategia) y referencia")
        nid = nuevo_id()
        lab.con.execute("INSERT INTO notas VALUES (?,?,?,?,?,?,?)",
                        (nid, c["ambito"], c["ref"], str(c.get("texto") or ""), "manual", ahora(), ahora()))
        ref_t, ref = c["ambito"], c["ref"]
    if ref_t == "estudio":
        lab.hist("estudio", ref, "nota", {"nota": nid})
    lab.con.commit()
    return {"ok": True, "id": nid}


def mejoras(lab, metodo, q, c):
    if metodo == "GET":
        sql, args = "SELECT * FROM mejoras", []
        if q.get("estrategia"):
            sql += " WHERE estrategia=?"
            args.append(q["estrategia"])
        return {"mejoras": [dict(r) for r in lab.con.execute(sql + " ORDER BY creado DESC", args)]}
    estado = c.get("estado") or "abierta"
    if estado not in ("abierta", "aceptada", "descartada"):
        raise ErrorLab(400, "Estado de mejora: abierta, aceptada o descartada")
    if c.get("id"):
        r = lab.con.execute("SELECT * FROM mejoras WHERE id=?", (c["id"],)).fetchone()
        if not r:
            raise ErrorLab(404, "Mejora no encontrada")
        m = dict(r)
        m.update({k: c[k] for k in ("titulo", "justificacion", "estado", "version_objetivo", "estrategia") if k in c})
        lab.con.execute("UPDATE mejoras SET estrategia=?, titulo=?, justificacion=?, estado=?, version_objetivo=?, modificado=? WHERE id=?",
                        (m["estrategia"], m["titulo"], m["justificacion"], m["estado"], m["version_objetivo"], ahora(), m["id"]))
        mid = m["id"]
    else:
        if not c.get("estrategia") or not c.get("titulo") or not c.get("justificacion"):
            raise ErrorLab(400, "La mejora necesita estrategia, título y justificación")
        mid = nuevo_id()
        lab.con.execute("INSERT INTO mejoras VALUES (?,?,?,?,?,?,?,?)",
                        (mid, c["estrategia"], c["titulo"], c["justificacion"], estado, c.get("version_objetivo"), ahora(), ahora()))
    lab.con.commit()
    return {"ok": True, "id": mid}


CAMPOS_PLAN = ("estrategia", "version", "simbolo", "timeframe", "desde", "hasta", "parametros", "estado", "origen", "nota")


def plan(lab, metodo, q, c):
    if metodo == "GET":
        filas = []
        for r in lab.con.execute("SELECT * FROM plan ORDER BY creado DESC"):
            d = dict(r)
            d["parametros"] = jl(d["parametros"], {})
            if q.get("estrategia") and d["estrategia"] != q["estrategia"]:
                continue
            filas.append(d)
        return {"plan": filas}
    estado = c.get("estado") or "pendiente"
    if estado not in ("pendiente", "hecha", "descartada"):
        raise ErrorLab(400, "Estado del plan: pendiente, hecha o descartada")
    if c.get("id"):
        r = lab.con.execute("SELECT * FROM plan WHERE id=?", (c["id"],)).fetchone()
        if not r:
            raise ErrorLab(404, "Entrada no encontrada")
        p = dict(r)
        p["parametros"] = jl(p["parametros"], {})
        p.update({k: c[k] for k in CAMPOS_PLAN if k in c})
        lab.con.execute("UPDATE plan SET estrategia=?, version=?, simbolo=?, timeframe=?, desde=?, hasta=?, parametros=?, "
                        "estado=?, origen=?, nota=?, modificado=? WHERE id=?",
                        (p["estrategia"], p["version"], p["simbolo"], p["timeframe"], p["desde"], p["hasta"],
                         jd(p["parametros"]), p["estado"], p["origen"], p["nota"], ahora(), p["id"]))
        pid = p["id"]
    else:
        if not c.get("estrategia"):
            raise ErrorLab(400, "La entrada del plan necesita estrategia")
        pid = nuevo_id()
        lab.con.execute("INSERT INTO plan VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                        (pid, c["estrategia"], c.get("version"), c.get("simbolo"), c.get("timeframe"), c.get("desde"),
                         c.get("hasta"), jd(c.get("parametros") or {}), estado, c.get("origen") or "manual",
                         c.get("nota"), ahora(), ahora()))
    lab.con.commit()
    return {"ok": True, "id": pid}


def siguiente_version(v):
    m = re.search(r"(\d+)(?!.*\d)", v or "")
    if not m:
        return (v + " " if v else "") + "v2" if v else "v1"
    return v[: m.start()] + str(int(m.group(1)) + 1) + v[m.end():]


def clave_version(v):
    return [int(x) if x.isdigit() else x for x in re.split(r"(\d+)", v or "")]


def sugerencias_plan(lab):
    sug = []
    estudios = [lab.estudio(r[0]) for r in lab.con.execute("SELECT id FROM estudios WHERE borrado=0")]
    por_est = {}
    for e in estudios:
        if e.get("estado") == "Descartada":
            continue
        por_est.setdefault(e.get("estrategia"), []).append(e)
    for est, lista in por_est.items():
        ult = max(lista, key=lambda e: (clave_version(e.get("version") or ""), e.get("fecha_estudio") or ""))
        vig = lab.con.execute("SELECT parametros FROM versiones WHERE estrategia IS ? AND vigente=1", (est,)).fetchone()
        sug.append({"estrategia": est, "version": siguiente_version(ult.get("version") or ""), "simbolo": ult.get("simbolo"),
                    "timeframe": ult.get("timeframe"), "desde": (ult.get("desde") or "")[:10], "hasta": (ult.get("hasta") or "")[:10],
                    "parametros": jl(vig[0], {}) if vig else (ult.get("parametros") or {}), "origen": "sugerido",
                    "nota": f"Siguiente versión de {est} {ult.get('version') or ''}".strip()})
    for r in lab.con.execute("SELECT * FROM optimizaciones WHERE borrado=0"):
        variables = jl(r["variables"], [])
        if len(variables) < 2:
            continue
        try:
            hm = heatmap(lab, r["id"], {"x": variables[0], "y": variables[1], "metric": r["objetivo"]})
        except ErrorLab:
            continue
        if hm.get("meseta") and hm["meseta"].get("centro"):
            sug.append({"estrategia": r["estrategia"], "version": "", "simbolo": r["simbolo"], "timeframe": r["timeframe"],
                        "desde": "", "hasta": "", "parametros": hm["meseta"]["centro"], "origen": "sugerido",
                        "nota": f"Combinación central de la meseta robusta de «{r['nombre']}» ({hm['metrica']})"})
    return {"sugerencias": sug}


# ---------------------------------------------------------------- optimizaciones: mapa, meseta, top-N

def cargar_opt(lab, oid):
    r = lab.con.execute("SELECT * FROM optimizaciones WHERE id=? AND borrado=0", (oid,)).fetchone()
    if not r:
        raise ErrorLab(404, "Optimización no encontrada")
    o = dict(r)
    for k in ("parametros", "variables", "metricas"):
        o[k] = jl(o[k], [])
    pas = [{"n": p[0], "params": jl(p[1], {}), "metricas": jl(p[2], {})}
           for p in lab.con.execute("SELECT n, params, metricas FROM pasadas WHERE opt_id=? ORDER BY n", (oid,))]
    return o, pas


def mayor_es_mejor(metrica):
    return metrica not in MENOR_ES_MEJOR


def aplicar_filtros_pasadas(pas, filtros):
    if not filtros:
        return pas
    if isinstance(filtros, str):
        filtros = jl(filtros, {}) or {}
    out = []
    for p in pas:
        ok = True
        for k, (lo, hi) in filtros.items():
            v = p["metricas"].get(k, p["params"].get(k))
            if v is None or not isinstance(v, (int, float)) or (lo is not None and v < lo) or (hi is not None and v > hi):
                ok = False
                break
        if ok:
            out.append(p)
    return out


def ordenar_pasadas(pas, metrica):
    signo = -1 if mayor_es_mejor(metrica) else 1
    con = [p for p in pas if isinstance(p["metricas"].get(metrica), (int, float))]
    sin = [p for p in pas if not isinstance(p["metricas"].get(metrica), (int, float))]
    con.sort(key=lambda p: (signo * p["metricas"][metrica], p["n"]))
    return con + sin


def tabla_pasadas(lab, oid, q):
    o, pas = cargar_opt(lab, oid)
    metrica = q.get("metric") or o["objetivo"]
    pas = ordenar_pasadas(aplicar_filtros_pasadas(pas, q.get("filtros")), metrica)
    if q.get("dir") == "asc" and mayor_es_mejor(metrica) or q.get("dir") == "desc" and not mayor_es_mejor(metrica):
        con = [p for p in pas if isinstance(p["metricas"].get(metrica), (int, float))]
        pas = list(reversed(con)) + pas[len(con):]
    max_pp = 500 if o["n_pasadas"] > 200000 else 5000
    pp = max(1, min(int(q.get("por_pagina") or 500), max_pp))
    pag = max(1, int(q.get("pagina") or 1))
    return {"total": len(pas), "pagina": pag, "por_pagina": pp, "metrica": metrica,
            "aviso": "Más de 200 000 pasadas: tabla paginada (500 filas por página)" if o["n_pasadas"] > 200000 else None,
            "filas": pas[(pag - 1) * pp: pag * pp]}


def top_n(lab, oid, q):
    o, pas = cargar_opt(lab, oid)
    metrica = q.get("metric") or o["objetivo"]
    n = int(q.get("n") or lab.config().get("top_n", 10))
    filtrado = ordenar_pasadas(aplicar_filtros_pasadas(pas, q.get("filtros")), metrica)
    top = [p for p in filtrado if isinstance(p["metricas"].get(metrica), (int, float))][:n]
    params = o["variables"] or o["parametros"]
    valores = {k: sorted({p["params"].get(k) for p in pas if isinstance(p["params"].get(k), (int, float))}) for k in params}
    rangos = {k: (v[-1] - v[0]) if len(v) > 1 else 0 for k, v in valores.items()}
    indice = {}
    for p in pas:
        try:
            clave = tuple(valores[k].index(p["params"].get(k)) for k in params)
        except ValueError:
            continue
        indice[clave] = p
    out = []
    mejor = top[0] if top else None
    for p in top:
        dist = 0.0
        for k in params:
            a, b = p["params"].get(k), mejor["params"].get(k)
            if isinstance(a, (int, float)) and isinstance(b, (int, float)) and rangos[k]:
                dist += ((a - b) / rangos[k]) ** 2
        vec = [p["metricas"][metrica]]
        try:
            clave = [valores[k].index(p["params"].get(k)) for k in params]
            for i in range(len(params)):
                for s in (-1, 1):
                    c2 = list(clave)
                    c2[i] += s
                    v = indice.get(tuple(c2))
                    if v and isinstance(v["metricas"].get(metrica), (int, float)):
                        vec.append(v["metricas"][metrica])
        except ValueError:
            pass
        out.append({"n": p["n"], "params": p["params"], "valor": p["metricas"][metrica], "metricas": p["metricas"],
                    "distancia": round(math.sqrt(dist), 6), "robustez": round(statistics.mean(vec), 6), "vecinos": len(vec) - 1})
    return {"metrica": metrica, "top": out}


def heatmap(lab, oid, q):
    o, pas = cargar_opt(lab, oid)
    x, y = q.get("x"), q.get("y")
    metrica = q.get("metric") or o["objetivo"]
    variables = o["variables"]
    if len(variables) < 2 or not x or not y or x == y:
        raise ErrorLab(422, "El mapa necesita dos parámetros variables distintos; usa la vista de línea/dispersión",
                       un_parametro=len(variables) < 2, variables=variables)
    fijos = q.get("fijos") or {}
    if isinstance(fijos, str):
        fijos = jl(fijos, {}) or {}
    agregado = q.get("agregado") or "mediana"
    if agregado not in ("mediana", "fijar"):
        raise ErrorLab(400, "Agregado permitido: mediana (o fijar los demás parámetros). Nunca máximo.")
    def igual(a, b):
        na, nb = num(a) if not isinstance(a, (int, float)) else a, num(b) if not isinstance(b, (int, float)) else b
        if na is not None and nb is not None and re.match(r"^[-+]?[\d.,\s]+$", str(b)):
            return abs(na - nb) < 1e-9
        return str(a) == str(b)
    sel = [p for p in pas if all(igual(p["params"].get(k), v) for k, v in fijos.items())]
    sel = aplicar_filtros_pasadas(sel, q.get("filtros"))
    otros = [v for v in variables if v not in (x, y) and v not in fijos]
    grandes = len(pas) > 20000
    max_ejes = int(q.get("max_ejes") or (100 if grandes else 400))

    def ejes(nombre):
        vals = sorted({p["params"].get(nombre) for p in sel if isinstance(p["params"].get(nombre), (int, float))})
        if len(vals) <= max_ejes:
            return vals, None
        lo, hi = vals[0], vals[-1]
        paso = (hi - lo) / max_ejes
        return [lo + paso * (i + 0.5) for i in range(max_ejes)], (lo, paso)

    vx, bx = ejes(x)
    vy, by = ejes(y)
    if not vx or not vy:
        raise ErrorLab(422, "Los parámetros elegidos no son numéricos")

    def idx(v, vals, b):
        if b is None:
            return vals.index(v)
        return min(int((v - b[0]) / b[1]) if b[1] else 0, len(vals) - 1)

    celdas = {}
    for p in sel:
        a, b, m = p["params"].get(x), p["params"].get(y), p["metricas"].get(metrica)
        if not isinstance(a, (int, float)) or not isinstance(b, (int, float)) or not isinstance(m, (int, float)):
            continue
        celdas.setdefault((idx(a, vx, bx), idx(b, vy, by)), []).append(p)
    matriz = [[None] * len(vx) for _ in vy]
    conteo = [[0] * len(vx) for _ in vy]
    operaciones = [[None] * len(vx) for _ in vy]
    forward = [[None] * len(vx) for _ in vy] if o["forward"] else None
    for (i, j), lista in celdas.items():
        matriz[j][i] = mediana([p["metricas"][metrica] for p in lista])
        conteo[j][i] = len(lista)
        ops = [p["metricas"].get("operaciones") for p in lista if p["metricas"].get("operaciones") is not None]
        operaciones[j][i] = mediana(ops) if ops else None
        if forward is not None:
            fw = [p["metricas"].get("forward_resultado") for p in lista if p["metricas"].get("forward_resultado") is not None]
            forward[j][i] = mediana(fw) if fw else None
    min_ops = int(q.get("min_ops") if q.get("min_ops") not in (None, "") else lab.config().get("min_ops_celda", 30))
    mes = detectar_meseta(matriz, operaciones, min_ops, mayor_es_mejor(metrica))
    vals = [v for f in matriz for v in f if v is not None]
    res = {"metrica": metrica, "mayor_es_mejor": mayor_es_mejor(metrica), "x": {"param": x, "valores": vx, "agrupado": bx is not None},
           "y": {"param": y, "valores": vy, "agrupado": by is not None}, "matriz": matriz, "conteo": conteo,
           "operaciones": operaciones, "forward": forward, "rango": [min(vals), max(vals)] if vals else None,
           "agregado": "mediana" if otros else "ninguno", "fijos": fijos, "otros_parametros": otros, "n_pasadas": len(pas),
           "n_seleccionadas": len(sel), "agregada": grandes, "min_ops": min_ops,
           "nota_agregado": (f"Los parámetros {', '.join(otros)} se agregan por MEDIANA (nunca por máximo)" if otros else
                             "Sin otros parámetros variables")}
    if mes["celdas"]:
        cx, cy = mes["centro"]
        res["meseta"] = {"celdas": mes["celdas"], "media": mes["media"], "centro_celda": [cx, cy],
                         "centro": {x: vx[cx], y: vy[cy]}}
        res["sin_meseta"] = False
    else:
        res["meseta"] = None
        res["sin_meseta"] = True
        res["mensaje"] = "Sin meseta clara"
        res["top5"] = mes["top5"]
    if len(pas) > 200000:
        res["aviso"] = "Más de 200 000 pasadas: meseta calculada sobre la versión agregada"
    return res


def detectar_meseta(matriz, operaciones, min_ops, mayor_mejor):
    """Meseta = región 4-conexa de celdas en el percentil 80 (20 si menos es mejor), con suficientes
    operaciones y estables: |v - media(vecinos)| < 10 % de la media, o del RANGO de la métrica si la
    media es negativa o cercana a 0. Si no hay región de >= 3 celdas -> top-5."""
    alto, ancho = len(matriz), len(matriz[0]) if matriz else 0

    def valida(i, j):
        v = matriz[j][i]
        if v is None:
            return False
        o = operaciones[j][i]
        return o is None or o >= min_ops

    vals = [matriz[j][i] for j in range(alto) for i in range(ancho) if valida(i, j)]
    if not vals:
        return {"celdas": [], "top5": [], "centro": None, "media": None}
    rango = (max(vals) - min(vals)) or 1.0
    umbral = percentil(vals, 80 if mayor_mejor else 20)
    cand = set()
    for j in range(alto):
        for i in range(ancho):
            if not valida(i, j):
                continue
            v = matriz[j][i]
            if (mayor_mejor and v < umbral - 1e-12) or (not mayor_mejor and v > umbral + 1e-12):
                continue
            vec = [matriz[jj][ii] for ii, jj in ((i - 1, j), (i + 1, j), (i, j - 1), (i, j + 1))
                   if 0 <= ii < ancho and 0 <= jj < alto and valida(ii, jj)]
            if not vec:
                continue
            media = statistics.mean(vec)
            base = abs(media) if (media > 0 and abs(media) > 0.05 * rango) else rango
            if abs(v - media) / base < 0.10:
                cand.add((i, j))
    vistos, regiones = set(), []
    for c in sorted(cand):
        if c in vistos:
            continue
        pila, reg = [c], []
        vistos.add(c)
        while pila:
            i, j = pila.pop()
            reg.append((i, j))
            for n in ((i - 1, j), (i + 1, j), (i, j - 1), (i, j + 1)):
                if n in cand and n not in vistos:
                    vistos.add(n)
                    pila.append(n)
        regiones.append(reg)
    regiones = [r for r in regiones if len(r) >= 3]
    if not regiones:
        orden = sorted(((matriz[j][i], i, j) for j in range(alto) for i in range(ancho) if valida(i, j)),
                       key=lambda t: (-t[0] if mayor_mejor else t[0], t[2], t[1]))
        return {"celdas": [], "top5": [[i, j, v] for v, i, j in orden[:5]], "centro": None, "media": None}
    signo = 1 if mayor_mejor else -1
    reg = max(regiones, key=lambda r: (len(r), signo * statistics.mean(matriz[j][i] for i, j in r)))
    mx = statistics.median_low(sorted(i for i, _ in reg))
    my = statistics.median_low(sorted(j for _, j in reg))
    centro = min(reg, key=lambda c: (abs(c[0] - mx) + abs(c[1] - my), c[1], c[0]))
    return {"celdas": sorted([list(c) for c in reg]), "centro": list(centro),
            "media": statistics.mean(matriz[j][i] for i, j in reg), "top5": []}


def linea_opt(lab, oid, q):
    o, pas = cargar_opt(lab, oid)
    param = q.get("param") or (o["variables"][0] if o["variables"] else None)
    metrica = q.get("metric") or o["objetivo"]
    grupos = {}
    for p in pas:
        a, m = p["params"].get(param), p["metricas"].get(metrica)
        if isinstance(a, (int, float)) and isinstance(m, (int, float)):
            grupos.setdefault(a, []).append(m)
    return {"param": param, "metrica": metrica,
            "puntos": [[k, mediana(v), len(v)] for k, v in sorted(grupos.items())]}


def dispersion_opt(lab, oid, q):
    o, pas = cargar_opt(lab, oid)
    x, y = q.get("x"), q.get("y")
    metrica = q.get("metric") or o["objetivo"]
    pts = []
    for p in pas:
        vx = p["metricas"].get(x, p["params"].get(x))
        vy = p["metricas"].get(y, p["params"].get(y))
        m = p["metricas"].get(metrica)
        if all(isinstance(v, (int, float)) for v in (vx, vy, m)):
            pts.append([vx, vy, m, p["n"]])
    paso = max(1, len(pts) // 50000)
    return {"x": x, "y": y, "metrica": metrica, "total": len(pts), "submuestreo": paso, "puntos": pts[::paso]}


def detalle_opt(lab, oid):
    o, pas = cargar_opt(lab, oid)
    o["n_pasadas"] = len(pas)
    o["muestra"] = pas[:5]
    o["aviso"] = "Más de 200 000 pasadas: tabla paginada y meseta sobre versión agregada" if len(pas) > 200000 else None
    o["un_parametro"] = len(o["variables"]) < 2
    o["valores"] = {k: sorted({p["params"].get(k) for p in pas if p["params"].get(k) is not None},
                              key=lambda v: (isinstance(v, str), v))[:500] for k in o["variables"]}
    return o


# ---------------------------------------------------------------- comparar

def ops_en_rango(ops, desde, hasta):
    return [o for o in ops or [] if o.get("cierre") and (not desde or o["cierre"] >= desde) and (not hasta or o["cierre"] <= hasta)]


def comparar(lab, ids, q=None):
    q = q or {}
    ests = [lab.estudio(i, False) for i in ids]
    ests = [e for e in ests if e]
    if not ests:
        raise ErrorLab(400, "Selecciona al menos un estudio")
    filas = []
    for e in ests:
        m = metricas_principales(e)
        filas.append({"id": e["id"], "nombre": f"{e.get('estrategia')} {e.get('version') or ''}".strip(),
                      "simbolo": e.get("simbolo"), "timeframe": e.get("timeframe"), "estado": e.get("estado"),
                      "metricas": {k: m.get(k) for k in METRICAS_CLAVE}})
    mejor_peor = {}
    for k in METRICAS_CLAVE:
        vals = [(f["metricas"][k], f["id"]) for f in filas if f["metricas"].get(k) is not None]
        if len(vals) < 2:
            continue
        orden = sorted(vals, key=lambda t: t[0], reverse=mayor_es_mejor(k))
        if orden[0][0] != orden[-1][0]:
            mejor_peor[k] = {"mejor": orden[0][1], "peor": orden[-1][1]}
    deltas = []
    for i in range(len(filas)):
        for j in range(i + 1, len(filas)):
            a, b = filas[i], filas[j]
            for k in METRICAS_CLAVE:
                va, vb = a["metricas"].get(k), b["metricas"].get(k)
                if va is None or vb is None:
                    continue
                deltas.append({"a": a["id"], "b": b["id"], "metrica": k, "delta": round(vb - va, 6),
                               "pct": round((vb - va) / abs(va) * 100, 4) if va else None})
    avisos = []
    def distinto(f, etiqueta):
        vals = {jd(f(e)) for e in ests}
        if len(vals) > 1:
            avisos.append(f"Cambia {etiqueta} entre los estudios")
    distinto(lambda e: [(e.get("desde") or "")[:10], (e.get("hasta") or "")[:10]], "el periodo")
    distinto(lambda e: e.get("simbolo"), "el símbolo")
    distinto(lambda e: (e.get("config") or {}).get("riesgo"), "el riesgo")
    distinto(lambda e: (e.get("config") or {}).get("deposito"), "el depósito")
    distinto(lambda e: (e.get("config") or {}).get("modelo_ticks"), "el modelo de ticks")
    distinto(lambda e: (e.get("metricas_calc") or {}).get("sin_swap"), "el swap (alguno sin swap)")
    if len(ests) > 8:
        avisos.append(f"Comparando {len(ests)} estudios: se recomiendan 8 como máximo")
    # Periodo común
    inicios = [e.get("desde") for e in ests if e.get("desde")]
    fines = [e.get("hasta") for e in ests if e.get("hasta")]
    comun = None
    if len(inicios) == len(ests) and len(fines) == len(ests) and max(inicios) < min(fines):
        desde, hasta = max(inicios), min(fines)
        comun = {"desde": desde, "hasta": hasta, "metricas": {}}
        for e in ests:
            ops = ops_en_rango(e.get("operaciones"), desde, hasta)
            if e.get("operaciones"):
                m, _, _ = calcular_metricas(ops, (e.get("config") or {}).get("deposito"), None, e.get("tiene"))
                comun["metricas"][e["id"]] = {k: m.get(k) for k in ("n_operaciones", "beneficio_neto", "profit_factor",
                                                                    "win_rate", "expectativa", "dd_saldo_dinero")}
            else:
                comun["metricas"][e["id"]] = None
    # Tramos (4 partes del periodo común o del propio)
    tramos = {}
    n_tramos = int(q.get("tramos") or 4)
    for e in ests:
        ops = e.get("operaciones") or []
        if not ops:
            tramos[e["id"]] = None
            continue
        d0 = dt(comun["desde"] if comun else (e.get("desde") or ops[0]["cierre"]))
        d1 = dt(comun["hasta"] if comun else (e.get("hasta") or ops[-1]["cierre"]))
        if not d0 or not d1 or d1 <= d0:
            tramos[e["id"]] = None
            continue
        paso = (d1 - d0) / n_tramos
        lista = []
        for t in range(n_tramos):
            a, b = (d0 + paso * t).isoformat(), (d0 + paso * (t + 1)).isoformat()
            m, _, _ = calcular_metricas(ops_en_rango(ops, a, b), None, None, e.get("tiene"))
            lista.append({"desde": a, "hasta": b, "n_operaciones": m["n_operaciones"], "beneficio_neto": m["beneficio_neto"],
                          "profit_factor": m["profit_factor"]})
        tramos[e["id"]] = lista
    # A igual caída: beneficio escalado para que todos tengan la misma caída máxima de saldo
    dds = {f["id"]: f["metricas"].get("dd_saldo_dinero") for f in filas}
    ref = min([v for v in dds.values() if v], default=None)
    igual = {}
    for f in filas:
        dd, ben = dds.get(f["id"]), f["metricas"].get("beneficio_neto")
        igual[f["id"]] = round(ben * ref / dd, 2) if (dd and ben is not None and ref) else None
    curvas = {e["id"]: e.get("curva") or [] for e in ests}
    return {"estudios": filas, "mejor_peor": mejor_peor, "deltas": deltas, "avisos": avisos, "periodo_comun": comun,
            "tramos": tramos, "igual_caida": {"caida_referencia": ref, "beneficio": igual}, "curvas": curvas,
            "curva_tipo": {e["id"]: e.get("curva_tipo") for e in ests}}


# ---------------------------------------------------------------- informe sombra

def sombra(lab, c):
    cfg = lab.config()
    umbral = float(c.get("umbral_dd") or cfg["umbral_dd"])
    tol = float(cfg.get("tolerancia_min", 5)) * 60
    weave = c.get("weave") or {}
    tareas = weave.get("tareas") or {}
    causas = {(r["estudio_id"], r["metrica"]): dict(r) for r in lab.con.execute("SELECT * FROM desviaciones")}
    estudios = [lab.estudio(r[0]) for r in lab.con.execute("SELECT id FROM estudios WHERE borrado=0")]
    por_id = {e["id"]: e for e in estudios}
    cruces, alertas, desv = [], [], []
    for e in estudios:
        if not e.get("sombra_de"):
            continue
        bt = por_id.get(e["sombra_de"])
        if not bt:
            continue
        desde, hasta = e.get("desde"), e.get("hasta")
        ops_bt = ops_en_rango(bt.get("operaciones"), desde, hasta)
        m_est, _, _ = calcular_metricas(ops_bt, (bt.get("config") or {}).get("deposito"), None, bt.get("tiene"))
        m_real = e.get("metricas_calc") or {}
        filas_d = []
        for k in ("beneficio_neto", "dd_saldo_dinero", "n_operaciones", "profit_factor", "win_rate", "comisiones", "swaps"):
            est_v, real_v = m_est.get(k), m_real.get(k)
            ratio = (real_v / est_v) if (est_v not in (None, 0) and real_v is not None) else None
            causa = causas.get((e["id"], k))
            filas_d.append({"metrica": k, "estimado": est_v, "real": real_v,
                            "diferencia": None if est_v is None or real_v is None else round(real_v - est_v, 4),
                            "ratio": redondear(ratio, 4), "causa": causa["causa"] if causa else None,
                            "texto": causa["texto"] if causa else None})
        dd_e, dd_r = m_est.get("dd_saldo_dinero"), m_real.get("dd_saldo_dinero")
        if dd_e and dd_r is not None and dd_r > umbral * dd_e:
            alertas.append({"estudio": e["id"], "backtest": bt["id"], "metrica": "dd_saldo_dinero",
                            "mensaje": f"Caída real {dd_r:.2f} supera {umbral}x la estimada ({dd_e:.2f})",
                            "ratio": round(dd_r / dd_e, 4)})
        # Por operación
        reales = list(e.get("operaciones") or [])
        usados, pares, sobran = set(), [], []
        for r in reales:
            tr = dt(r.get("apertura") or r.get("cierre"))
            mejor, dmin = None, None
            for i, b in enumerate(ops_bt):
                if i in usados or b.get("tipo") != r.get("tipo"):
                    continue
                if r.get("simbolo") and b.get("simbolo") and r["simbolo"] != b["simbolo"]:
                    continue
                tb = dt(b.get("apertura") or b.get("cierre"))
                if not tr or not tb:
                    continue
                dif = abs((tr - tb).total_seconds())
                if dif <= tol and (dmin is None or dif < dmin):
                    mejor, dmin = i, dif
            if mejor is None:
                sobran.append(r)
                continue
            usados.add(mejor)
            b = ops_bt[mejor]
            signo = 1 if r.get("tipo") == "buy" else -1
            def d_(k):
                return None if r.get(k) is None or b.get(k) is None else round(r[k] - b[k], 6)
            pares.append({"real": r.get("ticket"), "backtest": b.get("ticket"), "tipo": r.get("tipo"),
                          "apertura_real": r.get("apertura"), "apertura_bt": b.get("apertura"),
                          "dif_precio_apertura": d_("precio_apertura"), "dif_precio_cierre": d_("precio_cierre"),
                          "deslizamiento_entrada": None if d_("precio_apertura") is None else round(signo * d_("precio_apertura"), 6),
                          "dif_swap": d_("swap"), "dif_comision": d_("comision"), "dif_beneficio": d_("beneficio")})
        faltan = [b for i, b in enumerate(ops_bt) if i not in usados]
        cruces.append({"real": e["id"], "backtest": bt["id"], "nombre": f"{e.get('estrategia')} {e.get('version') or ''}".strip(),
                       "periodo": [desde, hasta], "desviaciones": filas_d, "emparejadas": len(pares), "pares": pares[:500],
                       "faltan": [{"ticket": b.get("ticket"), "apertura": b.get("apertura"), "tipo": b.get("tipo")} for b in faltan[:500]],
                       "sobran": [{"ticket": r.get("ticket"), "apertura": r.get("apertura"), "tipo": r.get("tipo")} for r in sobran[:500]],
                       "n_faltan": len(faltan), "n_sobran": len(sobran)})
        desv += [dict(f, estudio=e["id"]) for f in filas_d if f["diferencia"]]
    # Coste de investigación vs rendimiento
    costes = []
    for e in estudios:
        m = metricas_principales(e)
        ts = e.get("tareas") or []
        coste_w = None
        if ts:
            vals = [(tareas.get(t) or {}).get("coste_usd") for t in ts]
            vals = [v for v in vals if isinstance(v, (int, float))]
            coste_w = round(sum(vals), 4) if vals else None
        cm = e.get("coste_manual") or {}
        costes.append({"id": e["id"], "nombre": f"{e.get('estrategia')} {e.get('version') or ''}".strip(),
                       "profit_factor": m.get("profit_factor"), "tareas": ts,
                       "coste_weave_est": coste_w, "coste": cm.get("coste") if cm.get("coste") is not None else coste_w,
                       "horas": cm.get("horas"), "ajustado": cm.get("coste") is not None or cm.get("horas") is not None,
                       "original_coste": cm.get("original_coste"), "original_horas": cm.get("original_horas"),
                       "sin_tarea": not ts,
                       "nota": "Sin tarea de Weave asociada: gasto desconocido, cruce sombra omitido" if not ts else None})
    return {"umbral_dd": umbral, "cruces": cruces, "alertas": alertas, "desviaciones": desv, "costes": costes,
            "weave_obsoleto": bool(weave.get("obsoleto")), "weave_fecha": weave.get("fecha"),
            "campos_obsoletos": weave.get("campos_obsoletos") or []}


def guardar_desviacion(lab, c):
    if c.get("causa") not in ("parametros", "spread", "slippage", "otro"):
        raise ErrorLab(400, "Causa: parametros, spread, slippage u otro")
    if not c.get("estudio_id") or not c.get("metrica"):
        raise ErrorLab(400, "Falta estudio_id o métrica")
    r = lab.con.execute("SELECT id FROM desviaciones WHERE estudio_id=? AND metrica=?", (c["estudio_id"], c["metrica"])).fetchone()
    if r:
        lab.con.execute("UPDATE desviaciones SET causa=?, texto=?, modificado=? WHERE id=?", (c["causa"], c.get("texto"), ahora(), r[0]))
    else:
        lab.con.execute("INSERT INTO desviaciones VALUES (?,?,?,?,?,?,?)",
                        (nuevo_id(), c["estudio_id"], c["metrica"], c["causa"], c.get("texto"), ahora(), ahora()))
    lab.con.commit()
    return {"ok": True}


# ---------------------------------------------------------------- exportación

def png_bytes(ancho, alto, pix):
    filas = b"".join(b"\x00" + bytes(pix[y * ancho * 3:(y + 1) * ancho * 3]) for y in range(alto))

    def chunk(t, d):
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", ancho, alto, 8, 2, 0, 0, 0))
            + chunk(b"IDAT", zlib.compress(filas, 6)) + chunk(b"IEND", b""))


def png_curva(curva, ancho=640, alto=240):
    """Curva de saldo rasterizada (paleta de Weave) sin librerías."""
    fondo, rejilla, linea = (7, 5, 12), (40, 30, 64), (188, 160, 255)
    pix = bytearray(fondo * (ancho * alto))
    m = 16

    def pon(x, y, col):
        if 0 <= x < ancho and 0 <= y < alto:
            k = (y * ancho + x) * 3
            pix[k:k + 3] = bytes(col)
    for t in range(5):
        y = m + (alto - 2 * m) * t // 4
        for x in range(m, ancho - m):
            pon(x, y, rejilla)
        x = m + (ancho - 2 * m) * t // 4
        for yy in range(m, alto - m):
            pon(x, yy, rejilla)
    vals = [p[1] for p in curva if isinstance(p[1], (int, float))]
    if len(vals) >= 2:
        lo, hi = min(vals), max(vals)
        rng = (hi - lo) or 1.0
        pts = [(m + int((ancho - 2 * m - 1) * i / (len(vals) - 1)), alto - m - 1 - int((alto - 2 * m - 1) * (v - lo) / rng))
               for i, v in enumerate(vals)]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            dx, dy = abs(x1 - x0), -abs(y1 - y0)
            sx, sy = (1 if x0 < x1 else -1), (1 if y0 < y1 else -1)
            err = dx + dy
            while True:
                pon(x0, y0, linea)
                pon(x0, y0 + 1, linea)
                if x0 == x1 and y0 == y1:
                    break
                e2 = 2 * err
                if e2 >= dy:
                    err += dy
                    x0 += sx
                if e2 <= dx:
                    err += dx
                    y0 += sy
    return png_bytes(ancho, alto, pix)


def escapar_md(t):
    return str(t if t is not None else "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


def celda_md(t):
    return escapar_md(t).replace("|", "\\|").replace("\n", " ")


def fmt(v, dec=2):
    if v is None:
        return "—"
    if isinstance(v, bool):
        return "sí" if v else "no"
    if isinstance(v, (int, float)):
        return f"{v:,.{dec}f}".replace(",", " ")
    return str(v)


def celda_csv(v):
    """Neutraliza fórmulas (=, +, -, @, tab, CR) sin tocar números negativos."""
    if v is None:
        return ""
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return repr(round(v, 6)) if isinstance(v, float) else str(v)
    s = str(v)
    if s and s[0] in "=+-@\t\r":
        if re.match(r"^[-+]?\d+([.,]\d+)?([eE][-+]?\d+)?$", s):
            return s
        return "'" + s
    return s


SECCIONES = ["resumen", "metricas", "notas", "mejoras", "plan", "curvas"]


def exportar(lab, c):
    ids = c.get("ids") or []
    formatos = [f for f in (c.get("formatos") or ["md"]) if f in ("md", "csv", "zip")]
    if not formatos:
        raise ErrorLab(400, "Formatos: md, csv, zip")
    secciones = [s for s in (c.get("secciones") or SECCIONES) if s in SECCIONES]
    weave = c.get("weave") or {}
    tareas = weave.get("tareas") or {}
    ests, omitidos = [], []
    for i in ids:
        e = lab.estudio(i)
        if not e or e.get("borrado"):
            omitidos.append(i)
            continue
        ests.append(e)
    if not ests:
        raise ErrorLab(400, "No hay estudios exportables (los de la papelera no se exportan)")
    marca = datetime.now().strftime("%Y%m%d-%H%M%S") + "-" + nuevo_id()[:4]
    carpeta = lab.exports / marca
    carpeta.mkdir(parents=True)
    imagenes = {}
    for e in ests:
        dada = (c.get("imagenes") or {}).get(e["id"])
        if isinstance(dada, str) and dada.startswith("data:image/png;base64,"):
            try:
                b = base64.b64decode(dada.split(",", 1)[1])
                if b[:8] == b"\x89PNG\r\n\x1a\n":
                    imagenes[e["id"]] = b
                    continue
            except ValueError:
                pass
        if e.get("curva") and len(e["curva"]) >= 2:
            imagenes[e["id"]] = png_curva(e["curva"])
    estrategias = list(dict.fromkeys(e.get("estrategia") for e in ests))
    md = ["# Informe consolidado — Laboratorio MT5", "",
          f"Generado: {ahora()} · {len(ests)} estudio(s). Todo coste de Weave es una estimación (est.).", ""]
    if weave.get("obsoleto") or weave.get("campos_obsoletos"):
        md += [f"> Datos de Weave OBSOLETOS (última copia: {escapar_md(weave.get('fecha') or 'desconocida')}). "
               f"Campos obsoletos: {escapar_md(', '.join(weave.get('campos_obsoletos') or []) or 'todos')}.", ""]
    if omitidos:
        md += [f"> Omitidos por estar en la papelera o no existir: {len(omitidos)}.", ""]
    if "resumen" in secciones:
        md += ["## Resumen por estudio", "",
               "| Estrategia | Versión | Estado | Símbolo/TF | Periodo | Ops | PF | Sharpe | DD máx | Win rate | Expectativa | Coste est. |",
               "|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|"]
        for e in ests:
            m = metricas_principales(e)
            r = resumen_estudio(e, lab.config())
            md.append("| " + " | ".join(celda_md(x) for x in [
                e.get("estrategia"), e.get("version") or "—", e.get("estado"),
                f"{e.get('simbolo') or '—'} {e.get('timeframe') or ''}", f"{(e.get('desde') or '')[:10]} → {(e.get('hasta') or '')[:10]}",
                fmt(m.get("n_operaciones"), 0), fmt(m.get("profit_factor")), fmt(m.get("sharpe")),
                (fmt(r["dd_pct"]) + " %") if r["dd_pct"] is not None else fmt(r["dd_dinero"]), fmt(m.get("win_rate")) + " %",
                fmt(m.get("expectativa")), coste_texto(e, tareas)]) + " |")
        md.append("")
    for e in ests:
        nombre = f"{e.get('estrategia')} {e.get('version') or ''}".strip()
        md += [f"## {escapar_md(nombre)} — {escapar_md(e.get('simbolo') or '—')} {escapar_md(e.get('timeframe') or '')}", ""]
        if "resumen" in secciones:
            cfg_e = e.get("config") or {}
            md += [f"- Estado: {escapar_md(e.get('estado'))} · Fuente: {escapar_md(e.get('fuente'))} · Cuenta: {escapar_md(e.get('cuenta'))}",
                   f"- Periodo testeado: {escapar_md((e.get('desde') or '—')[:10])} → {escapar_md((e.get('hasta') or '—')[:10])} (hora del servidor)",
                   f"- Depósito: {fmt(cfg_e.get('deposito'))} · Riesgo: {escapar_md(jd(cfg_e.get('riesgo')) if cfg_e.get('riesgo') else '—')} · "
                   f"Modelo de ticks: {escapar_md(cfg_e.get('modelo_ticks') or '—')} · Calidad del historial: {fmt(cfg_e.get('calidad_historial'))} %",
                   f"- Tareas de Weave: {escapar_md(', '.join(e.get('tareas') or []) or '— (sin tarea: gasto desconocido)')} · Coste: {coste_texto(e, tareas)}",
                   ""]
            for a in avisos_estudio(e, lab.config()):
                md.append(f"> Aviso: {escapar_md(a)}")
            md.append("")
        if "metricas" in secciones:
            inf, calc = e.get("metricas_informe") or {}, e.get("metricas_calc") or {}
            md += ["### Métricas", "", "| Métrica | Informe MT5 | Recalculada |", "|---|---:|---:|"]
            for k, nom in NOMBRES_METRICAS.items():
                if inf.get(k) is None and calc.get(k) is None:
                    continue
                dec = 0 if k in ("n_operaciones", "peor_racha") else 2   # los recuentos van sin decimales
                md.append(f"| {celda_md(nom)} | {fmt(inf.get(k), dec)} | {fmt(calc.get(k), dec)} |")
            if e.get("no_calculables"):
                md.append("")
                md.append(f"No calculables: {escapar_md(', '.join(e['no_calculables']))}.")
            md.append("")
        if "curvas" in secciones:
            md += ["### Curva de saldo", ""]
            if e["id"] in imagenes:
                md += [f"![Curva de saldo de {escapar_md(nombre)}](data:image/png;base64,{base64.b64encode(imagenes[e['id']]).decode()})", ""]
            else:
                md += ["Curva no disponible en los datos importados.", ""]
        if "notas" in secciones:
            ns = [r["texto"] for r in lab.con.execute("SELECT texto FROM notas WHERE ambito='estudio' AND ref=? ORDER BY creado", (e["id"],))]
            md += ["### Notas", ""] + ([escapar_md(t) + "\n" for t in ns] or ["Sin notas.", ""])
    if "notas" in secciones:
        for est in estrategias:
            ns = [r["texto"] for r in lab.con.execute("SELECT texto FROM notas WHERE ambito='estrategia' AND ref=? ORDER BY creado", (est,))]
            if ns:
                md += [f"## Notas de la estrategia {escapar_md(est)}", ""] + [escapar_md(t) + "\n" for t in ns]
    if "mejoras" in secciones:
        md += ["## Mejoras propuestas", ""]
        filas = [r for est in estrategias for r in lab.con.execute("SELECT * FROM mejoras WHERE estrategia IS ? ORDER BY creado", (est,))]
        if filas:
            for r in filas:
                md.append(f"- [{escapar_md(r['estado'])}] **{escapar_md(r['titulo'])}** ({escapar_md(r['estrategia'])}"
                          f"{' → ' + escapar_md(r['version_objetivo']) if r['version_objetivo'] else ''}): {escapar_md(r['justificacion'])}")
        else:
            md.append("Sin mejoras propuestas.")
        md.append("")
    if "plan" in secciones:
        md += ["## Plan de próximos backtests", ""]
        filas = [r for est in estrategias for r in lab.con.execute("SELECT * FROM plan WHERE estrategia IS ? ORDER BY creado", (est,))]
        if filas:
            for r in filas:
                marca_ = "x" if r["estado"] == "hecha" else " "
                tachado = " (descartada)" if r["estado"] == "descartada" else ""
                md.append(f"- [{marca_}] {escapar_md(r['estrategia'])} {escapar_md(r['version'] or '')} · {escapar_md(r['simbolo'] or '—')} "
                          f"{escapar_md(r['timeframe'] or '')} · {escapar_md(r['desde'] or '')} → {escapar_md(r['hasta'] or '')} · "
                          f"parámetros: {escapar_md(r['parametros'])}{tachado}")
        else:
            md.append("Sin entradas en el plan.")
        md.append("")
        md.append("_El módulo no ejecuta backtests: este plan se ejecuta a mano fuera del módulo._")
    texto_md = "\n".join(md) + "\n"
    cols = ["id", "estrategia", "version", "estado", "fuente", "cuenta", "simbolo", "timeframe", "desde", "hasta"] + \
           list(NOMBRES_METRICAS.keys()) + ["tareas", "coste_est", "notas"]
    buf = io.StringIO()
    w = csv.writer(buf)
    w.writerow(cols)
    for e in ests:
        m = metricas_principales(e)
        ns = " / ".join(r["texto"] for r in lab.con.execute("SELECT texto FROM notas WHERE ambito='estudio' AND ref=?", (e["id"],)))
        fila = [e.get(k) for k in cols[:10]] + [m.get(k) if not isinstance(m.get(k), dict) else jd(m.get(k)) for k in NOMBRES_METRICAS] + \
               [" ".join(e.get("tareas") or []), coste_valor(e, tareas), ns]
        w.writerow([celda_csv(v) for v in fila])
    texto_csv = buf.getvalue()
    salida = []
    if "md" in formatos:
        (carpeta / "informe.md").write_text(texto_md, encoding="utf-8")
        salida.append({"nombre": "informe.md", "mime": "text/markdown", "b64": base64.b64encode(texto_md.encode("utf-8")).decode()})
    if "csv" in formatos:
        (carpeta / "metricas.csv").write_text("\ufeff" + texto_csv, encoding="utf-8")
        salida.append({"nombre": "metricas.csv", "mime": "text/csv", "b64": base64.b64encode(("\ufeff" + texto_csv).encode("utf-8")).decode()})
    if "zip" in formatos:
        zbuf = io.BytesIO()
        with zipfile.ZipFile(zbuf, "w", zipfile.ZIP_DEFLATED) as z:
            z.writestr("informe.md", texto_md)
            z.writestr("metricas.csv", "\ufeff" + texto_csv)
            for eid, img in imagenes.items():
                z.writestr(f"curvas/{eid}.png", img)
            for e in ests:
                for r in lab.con.execute("SELECT * FROM archivos WHERE estudio_id=?", (e["id"],)):
                    p = lab.raw / r["ruta"]
                    if p.is_file():
                        z.write(p, f"raw/{e['id']}/{Path(r['ruta']).name}")
        (carpeta / "informe.zip").write_bytes(zbuf.getvalue())
        salida.append({"nombre": "informe.zip", "mime": "application/zip", "b64": base64.b64encode(zbuf.getvalue()).decode()})
    lab.actividad("exportacion", [], {"estudios": [e["id"] for e in ests], "formatos": formatos, "carpeta": marca})
    lab.con.commit()
    return {"ok": True, "carpeta": marca, "archivos": salida, "omitidos": omitidos, "secciones": secciones}


def coste_valor(e, tareas):
    cm = e.get("coste_manual") or {}
    if cm.get("coste") is not None:
        return cm["coste"]
    vals = [(tareas.get(t) or {}).get("coste_usd") for t in e.get("tareas") or []]
    vals = [v for v in vals if isinstance(v, (int, float))]
    return round(sum(vals), 4) if vals else None


def coste_texto(e, tareas):
    v = coste_valor(e, tareas)
    return "—" if v is None else f"{v:.2f} USD (est.)"


# ---------------------------------------------------------------- archivos, actividad, salud

def servir_archivo(lab, fid):
    r = lab.con.execute("SELECT * FROM archivos WHERE id=?", (fid,)).fetchone()
    if not r:
        raise ErrorLab(404, "Archivo no encontrado")
    p = lab.raw / r["ruta"]
    if not p.is_file() or lab.raw.resolve() not in p.resolve().parents:
        raise ErrorLab(404, "Archivo no disponible en disco")
    previsualizable = r["mime"] == "application/pdf" or (r["mime"] or "").startswith("image/")
    # Nada importado se renderiza como HTML: lo no previsualizable se entrega como descarga.
    mime = r["mime"] if previsualizable else "application/octet-stream"
    return {"id": fid, "nombre": r["nombre_original"], "mime": mime, "previsualizable": previsualizable,
            "peligroso": r["tipo"] == "peligroso", "tamano": r["tamano"], "b64": base64.b64encode(p.read_bytes()).decode()}


def asignar_archivo(lab, fid, c):
    r = lab.con.execute("SELECT * FROM archivos WHERE id=?", (fid,)).fetchone()
    if not r:
        raise ErrorLab(404, "Archivo no encontrado")
    destino = c.get("estudio_id")
    if destino and not lab.estudio(destino, False):
        raise ErrorLab(404, "Estudio destino no encontrado")
    if destino:
        n = lab.con.execute("SELECT COUNT(*) FROM archivos WHERE estudio_id=?", (destino,)).fetchone()[0]
        if n + 1 > lab.limite("archivos_estudio"):
            raise ErrorLab(413, f"El estudio ya tiene {n} archivos; el límite es {lab.limite('archivos_estudio')}.")
    lab.con.execute("UPDATE archivos SET estudio_id=?, rol=? WHERE id=?",
                    (destino, "adjunto" if destino else "sin_clasificar", fid))
    if destino:
        lab.hist("estudio", destino, "adjunto_asignado", {"archivo": r["nombre_original"]})
    lab.con.commit()
    return {"ok": True}


def salud(lab):
    uso = lab.uso_bytes()
    lim = lab.limite("almacen_mb") * 1048576
    try:
        libre = shutil.disk_usage(str(lab.base)).free
    except OSError:
        libre = None
    return {"ok": True, "version": VERSION, "ruta_datos": str(lab.base), "espacio_libre": libre, "uso_bytes": uso,
            "limite_bytes": lim, "uso_pct": round(uso / lim * 100, 2) if lim else None,
            "aviso_almacen": uso > 0.8 * lim, "red": "ninguna (solo archivos locales)"}


def estadisticas(lab):
    estados = {s: 0 for s in ESTADOS}
    total = 0
    for r in lab.con.execute("SELECT estado, COUNT(*) FROM estudios WHERE borrado=0 GROUP BY estado"):
        estados[r[0]] = r[1]
        total += r[1]
    papelera = lab.con.execute("SELECT COUNT(*) FROM estudios WHERE borrado=1 AND absorbido_por IS NULL").fetchone()[0]
    duplicados = lab.con.execute("SELECT COUNT(*) FROM estudios WHERE borrado=0 AND posible_duplicado=1").fetchone()[0]
    activos = sum(v for k, v in estados.items() if k not in ("Descartada", "Superada"))
    estrategias = sorted({r[0] for r in lab.con.execute("SELECT estrategia FROM estudios WHERE borrado=0") if r[0]})
    simbolos = sorted({r[0] for r in lab.con.execute("SELECT simbolo FROM estudios WHERE borrado=0") if r[0]})
    tfs = sorted({r[0] for r in lab.con.execute("SELECT timeframe FROM estudios WHERE borrado=0") if r[0]})
    sin_clas = lab.con.execute("SELECT COUNT(*) FROM archivos WHERE estudio_id IS NULL AND rol='sin_clasificar'").fetchone()[0]
    return {"total": total, "activos": activos, "por_estado": estados, "papelera": papelera, "posibles_duplicados": duplicados,
            "estrategias": estrategias, "simbolos": simbolos, "timeframes": tfs, "sin_clasificar": sin_clas,
            "estados": ESTADOS, "cuentas": CUENTAS}


def guardar_config(lab, c):
    actual = lab.config()
    for k, v in c.items():
        if k == "limites" and isinstance(v, dict):
            lim = dict(actual["limites"])
            for kk, vv in v.items():
                if kk in LIMITES_DEFECTO:
                    if not isinstance(vv, (int, float)) or vv <= 0:
                        raise ErrorLab(400, f"Límite no válido: {kk}")
                    lim[kk] = vv
            lab.con.execute("INSERT OR REPLACE INTO config VALUES (?,?)", ("limites", jd(lim)))
        elif k in CONFIG_DEFECTO:
            if not isinstance(v, (int, float)) or isinstance(v, bool) or v <= 0:
                raise ErrorLab(400, f"Valor no válido para {k}")
            lab.con.execute("INSERT OR REPLACE INTO config VALUES (?,?)", (k, jd(v)))
    lab.con.commit()
    return lab.config()


# ---------------------------------------------------------------- router

def manejar(peticion):
    metodo = str(peticion.get("metodo") or "GET").upper()
    ruta_completa = str(peticion.get("ruta") or "/")
    ruta = "/" + ruta_completa.split("?")[0].strip("/")
    q = dict(peticion.get("consulta") or {})
    if "?" in ruta_completa:   # consulta embebida en la ruta (weave.backend('GET', '/studies?x=1'))
        for k, v in parse_qsl(ruta_completa.split("?", 1)[1], keep_blank_values=True):
            q.setdefault(k, v)
    q = {k: (v[0] if isinstance(v, list) and v else v) for k, v in q.items()}
    c = peticion.get("cuerpo")
    if isinstance(c, (bytes, bytearray)):
        c = c.decode("utf-8", "replace")
    if isinstance(c, str):
        c = jl(c, {}) if c.strip() else {}
    c = c or {}
    datos_dir = peticion.get("datos_dir")
    if not datos_dir:
        return 500, {"ok": False, "error": "Falta datos_dir"}
    try:
        lab = Lab(datos_dir)
    except (OSError, sqlite3.Error) as e:
        return 500, {"ok": False, "error": f"No se pudo abrir el almacén: {e}"}
    try:
        return despachar(lab, metodo, ruta, q, c)
    except ErrorLab as e:
        try:
            lab.con.rollback()
        except sqlite3.Error:
            pass
        return e.codigo, dict({"ok": False, "error": e.mensaje}, **e.extra)
    except (sqlite3.Error, OSError, ValueError, KeyError, TypeError) as e:
        try:
            lab.con.rollback()
        except sqlite3.Error:
            pass
        return 500, {"ok": False, "error": f"{type(e).__name__}: {e}"}
    finally:
        lab.cerrar()


def despachar(lab, metodo, ruta, q, c):
    partes = [p for p in ruta.split("/") if p]
    if ruta == "/health":
        return salud(lab)
    if ruta == "/stats":
        return estadisticas(lab)
    if ruta == "/config":
        return lab.config() if metodo == "GET" else guardar_config(lab, c)
    if ruta == "/import/upload" and metodo == "POST":
        return subir_trozo(lab, c)
    if ruta == "/import/analyze" and metodo == "POST":
        return analizar(lab, c)
    if ruta == "/import/commit" and metodo == "POST":
        return confirmar(lab, c)
    if ruta == "/import/cancel" and metodo == "POST":
        shutil.rmtree(sesion_dir(lab, c.get("sesion")), ignore_errors=True)
        return {"ok": True}
    if ruta == "/studies":
        if metodo == "GET":
            return {"estudios": filtrar_estudios(lab, q)}
        if metodo == "POST":
            return crear_estudio_manual(lab, c)
    if ruta == "/studies/merge" and metodo == "POST":
        return fusionar(lab, c)
    if ruta == "/studies/merge/undo" and metodo == "POST":
        return deshacer_fusion(lab, c)
    if ruta == "/merges":
        return {"fusiones": [{k: r[k] for k in ("id", "fecha", "superviviente", "absorbido", "deshecha")}
                             for r in lab.con.execute("SELECT * FROM fusiones ORDER BY fecha DESC")]}
    if len(partes) >= 2 and partes[0] == "studies":
        eid = partes[1]
        if len(partes) == 2:
            if metodo == "GET":
                return detalle_estudio(lab, eid)
            if metodo == "PATCH" or (metodo == "POST" and c.get("_metodo") == "PATCH"):
                c.pop("_metodo", None)
                return editar_estudio(lab, eid, c)
            if metodo == "DELETE":
                return borrar_estudio(lab, eid)
        if len(partes) == 3 and metodo == "POST":
            if partes[2] == "restore":
                return restaurar_estudio(lab, eid)
            if partes[2] == "reparse":
                return reparsear(lab, eid, c)
            if partes[2] == "swap":
                return ajustar_swap(lab, eid, c)
            if partes[2] == "delete":
                return borrar_estudio(lab, eid)
    if ruta == "/compare":
        ids = c.get("ids") if metodo == "POST" else [i for i in str(q.get("ids") or "").split(",") if i]
        return comparar(lab, ids or [], q)
    if ruta == "/versions":
        return listar_versiones(lab, q) if metodo == "GET" else guardar_version(lab, c)
    if ruta == "/versions/rollback" and metodo == "POST":
        return rollback_version(lab, c)
    if ruta == "/notes":
        return notas(lab, metodo, q, c)
    if ruta == "/improvements":
        return mejoras(lab, metodo, q, c)
    if ruta == "/plan":
        return plan(lab, metodo, q, c)
    if ruta == "/plan/sugerencias":
        return sugerencias_plan(lab)
    if ruta == "/optimizations":
        if metodo == "GET":
            return {"optimizaciones": [dict(dict(r), parametros=jl(r["parametros"], []), variables=jl(r["variables"], []),
                                            metricas=jl(r["metricas"], []))
                                       for r in lab.con.execute("SELECT * FROM optimizaciones WHERE borrado=0 ORDER BY creado DESC")]}
        raise ErrorLab(400, "Las optimizaciones se crean importando su XML/CSV desde Importar")
    if len(partes) >= 2 and partes[0] == "optimizations":
        oid = partes[1]
        sub = partes[2] if len(partes) > 2 else ""
        if sub == "":
            return detalle_opt(lab, oid)
        if sub == "heatmap":
            return heatmap(lab, oid, q)
        if sub == "pasadas":
            return tabla_pasadas(lab, oid, q)
        if sub == "top":
            return top_n(lab, oid, q)
        if sub == "linea":
            return linea_opt(lab, oid, q)
        if sub == "dispersion":
            return dispersion_opt(lab, oid, q)
    if ruta == "/shadow":
        return sombra(lab, c if metodo == "POST" else q)
    if ruta == "/deviations" and metodo == "POST":
        return guardar_desviacion(lab, c)
    if ruta == "/export" and metodo == "POST":
        return exportar(lab, c)
    if len(partes) == 2 and partes[0] == "file" and metodo == "GET":
        return servir_archivo(lab, partes[1])
    if len(partes) == 3 and partes[0] == "file" and partes[2] == "assign" and metodo == "POST":
        return asignar_archivo(lab, partes[1], c)
    if ruta == "/files":
        sql = "SELECT id, estudio_id, nombre_original, tipo, rol, mime, tamano, creado FROM archivos"
        if q.get("sin_clasificar") in ("1", "true"):
            sql += " WHERE estudio_id IS NULL AND rol='sin_clasificar'"
        return {"archivos": [dict(r) for r in lab.con.execute(sql + " ORDER BY creado DESC")]}
    if ruta == "/activity":
        return {"actividad": [dict(r, archivos=jl(r["archivos"], []), resultado=jl(r["resultado"], {}))
                              for r in lab.con.execute("SELECT * FROM actividad ORDER BY fecha DESC, rowid DESC LIMIT 500")]}
    raise ErrorLab(404, f"Ruta no encontrada: {metodo} {ruta}")
