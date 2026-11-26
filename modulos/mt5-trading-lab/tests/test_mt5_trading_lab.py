"""Tests del Laboratorio MT5 (backend + comprobaciones de la pestaña).

Correr: python correr_tests.py   (desde la raíz de Weave-modulos)
"""
import base64
import csv
import importlib.util
import io
import json
import os
import pathlib
import re
import shutil
import socket
import sqlite3
import subprocess
import tempfile
import unittest
import zipfile
from typing import Any

AQUI = pathlib.Path(__file__).resolve().parent.parent
FIXTURES = pathlib.Path(__file__).resolve().parent / "fixtures"
spec = importlib.util.spec_from_file_location("backend_mt5_trading_lab", AQUI / "backend.py")
assert spec is not None and spec.loader is not None
backend = importlib.util.module_from_spec(spec)
spec.loader.exec_module(backend)

INFORME_ES = FIXTURES / "ReportTester-CruceMedias_v2.1-EURUSD-H1.html"


# ---------------------------------------------------------------- utilidades de test

class Base(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.mkdtemp(prefix="mt5lab_")

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def api(self, metodo, ruta, cuerpo=None, consulta=None, esperado: "int | None" = 200) -> Any:
        r = backend.manejar({"metodo": metodo, "ruta": ruta, "consulta": consulta or {}, "cuerpo": cuerpo,
                             "datos_dir": self.tmp})
        codigo, obj = (r if isinstance(r, tuple) else (200, r))
        if esperado is not None:
            self.assertEqual(codigo, esperado, f"{metodo} {ruta} -> {codigo}: {obj}")
        return obj if esperado is not None else (codigo, obj)

    def analizar(self, archivos, tareas=None, esperado: "int | None" = 200) -> Any:
        cuerpo = {"archivos": [{"nombre": n, "datos_b64": base64.b64encode(d).decode()} for n, d in archivos],
                  "tareas": tareas or []}
        return self.api("POST", "/import/analyze", cuerpo, esperado=esperado)

    def importar(self, archivos, tareas=None, commit=None) -> Any:
        an = self.analizar(archivos, tareas)
        cuerpo = dict(commit or {})
        cuerpo["sesion"] = an["sesion"]
        return an, self.api("POST", "/import/commit", cuerpo)

    def n_estudios(self):
        con = sqlite3.connect(str(pathlib.Path(self.tmp) / "mt5_lab" / "lab.sqlite3"))
        try:
            return con.execute("SELECT COUNT(*) FROM estudios").fetchone()[0]
        finally:
            con.close()


def zip_bytes(archivos, carpeta=""):
    b = io.BytesIO()
    with zipfile.ZipFile(b, "w", zipfile.ZIP_DEFLATED) as z:
        for n, d in archivos:
            z.writestr((carpeta + "/" if carpeta else "") + n, d)
    return b.getvalue()


def spreadsheet(filas):
    def celda(v):
        return f'<Cell><Data ss:Type="String">{v}</Data></Cell>'
    cuerpo = "".join("<Row>" + "".join(celda(v) for v in f) + "</Row>" for f in filas)
    return ('<?xml version="1.0" encoding="UTF-8"?>\n<?mso-application progid="Excel.Sheet"?>\n'
            '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" '
            'xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'
            f'<Worksheet ss:Name="Tester"><Table>{cuerpo}</Table></Worksheet></Workbook>').encode("utf-8")


def xml_informe(experto, simbolo, tf, neto, pf, n, gan, sharpe=1.2, dd="250.00 (2.40%)", desde="2022.01.01",
                hasta="2022.12.31", params=("Lots=0.1", "StopLoss=200")):
    bruto = round(neto * 2, 2)
    return spreadsheet([
        ["Strategy Tester Report"], ["Settings"], ["Expert:", experto], ["Symbol:", simbolo],
        ["Period:", f"{tf} ({desde} - {hasta})"], ["Inputs:", params[0]], *[["", p] for p in params[1:]],
        ["Currency:", "USD"], ["Initial Deposit:", "10 000.00"], ["Leverage:", "1:100"], ["Results"],
        ["History Quality:", "99%"],
        ["Total Net Profit:", f"{neto:.2f}", "Balance Drawdown Absolute:", "10.00", "Equity Drawdown Absolute:", "12.00"],
        ["Gross Profit:", f"{bruto:.2f}", "Balance Drawdown Maximal:", dd, "Equity Drawdown Maximal:", "300.00 (2.90%)"],
        ["Gross Loss:", f"{-(bruto - neto):.2f}", "Balance Drawdown Relative:", "2.40% (250.00)", "Equity Drawdown Relative:", "2.90% (300.00)"],
        ["Profit Factor:", f"{pf:.2f}", "Expected Payoff:", f"{neto / n:.2f}", "Margin Level:", "1000.00%"],
        ["Recovery Factor:", "2.00", "Sharpe Ratio:", f"{sharpe:.2f}", "Z-Score:", "0.10 (8.00%)"],
        ["Total Trades:", str(n), "Short Trades (won %):", f"{n // 2} (50.00%)", "Long Trades (won %):", f"{n - n // 2} (50.00%)"],
        ["Total Deals:", str(2 * n), "Profit Trades (% of total):", f"{gan} ({gan / n * 100:.2f}%)",
         "Loss Trades (% of total):", f"{n - gan} ({(n - gan) / n * 100:.2f}%)"],
    ])


def csv_posiciones(n=12, sin=(), sep=",", decimal=".", simbolo="EURUSD", fechas="iso", codificacion="utf-8"):
    cols = ["Ticket", "Type", "Volume", "Price", "Close Price", "S/L", "Profit", "Open Time", "Close Time",
            "Commission", "Swap", "Symbol"]
    cols = [c for c in cols if c not in sin]
    lineas = [sep.join(cols)]
    for i in range(n):
        tipo = "buy" if i % 3 else "sell"
        ab = 1.1000 + i * 0.001
        mov = 0.0020 if i % 4 else -0.0015
        ce = ab + mov if tipo == "buy" else ab - mov
        sl = ab - 0.0010 if tipo == "buy" else ab + 0.0010
        ben = round(mov * 0.1 * 100000, 2)
        dia = 3 + i
        if fechas == "iso":
            fa, fc = f"2023.02.{dia:02d} 10:00:00", f"2023.02.{dia:02d} 18:30:00"
        else:   # ambiguas dd/mm o mm/dd: todas <= 12
            fa, fc = f"0{1 + i % 9}/0{2 + i % 7}/2023 10:00", f"0{1 + i % 9}/0{2 + i % 7}/2023 18:30"
        vals = {"Ticket": str(1000 + i), "Type": tipo, "Volume": "0.10", "Price": f"{ab:.5f}", "Close Price": f"{ce:.5f}",
                "S/L": f"{sl:.5f}", "Profit": f"{ben:.2f}", "Open Time": fa, "Close Time": fc, "Commission": "-0.70",
                "Swap": "0.00", "Symbol": simbolo}
        fila = [vals[c] for c in cols]
        if decimal == ",":
            fila = [v.replace(".", ",") if re.match(r"^-?\d+\.\d+$", v) else v for v in fila]
        lineas.append(sep.join(fila))
    texto = "\r\n".join(lineas) + "\r\n"
    if codificacion == "utf-16":
        return b"\xff\xfe" + texto.encode("utf-16-le")
    return texto.encode(codificacion)


def set_utf16(params):
    texto = "; saved automatically\r\n" + "".join(f"{k}={v}||{v}||1||{v}||N\r\n" for k, v in params.items())
    return b"\xff\xfe" + texto.encode("utf-16-le")


def opt_xml(func, a_vals=range(1, 13), b_vals=range(1, 13), c_vals=(1, 2, 3), ops=lambda a, b: 50):
    filas = [["Pass", "Result", "Profit", "Expected Payoff", "Profit Factor", "Recovery Factor", "Sharpe Ratio",
              "Custom", "Equity DD %", "Trades", "PeriodoA", "PeriodoB", "Filtro"]]
    n = 0
    for a in a_vals:
        for b in b_vals:
            for c in c_vals:
                v = func(a, b) + (c - 2) * 0.3 if c_vals != (1,) else func(a, b)
                filas.append([str(n), f"{v:.4f}", f"{v * 10:.2f}", "1.00", "1.50", "2.00", "0.50", "0", "5.00",
                              str(ops(a, b)), str(a), str(b), str(c)])
                n += 1
    return spreadsheet(filas)


def meseta(a, b):
    if a == 1 and b == 1:
        return 130.0                          # pico aislado (no robusto)
    if 5 <= a <= 9 and 5 <= b <= 9:
        return 100.0 + (((a * 3 + b * 5) % 5) - 2) * 0.5   # meseta 5x5 con ruido pequeño
    return 40.0 if (a + b) % 2 == 0 else 0.0  # fondo ruidoso


def paquete_criterio1():
    ficheros = [
        ("TrendEA_v1.2_EURUSD_H1_report.xml", xml_informe("TrendEA_v1.2", "EURUSD", "H1", 1500.0, 1.65, 120, 66)),
        ("Scalper_v2_GBPUSD_M15.xml", xml_informe("Scalper_v2", "GBPUSD", "M15", 800.0, 1.30, 410, 230)),
        ("GridBot_v3.0_USDJPY_H4-report.xml", xml_informe("GridBot_v3.0", "USDJPY", "H4", -200.0, 0.85, 95, 40)),
        ("TrendEA_v1.2_EURUSD_H1-set.set", set_utf16({"Lots": 0.1, "Periodo": 21})),
        ("Scalper_v2_GBPUSD_M15_2023.01.01.set", set_utf16({"Lots": 0.2, "Periodo": 5})),
        ("GridBot_v3.0_USDJPY_H4.set", set_utf16({"Lots": 0.05, "Periodo": 50})),
        ("Breakout_EURUSD_H1_deals.csv", csv_posiciones(14)),
        ("MeanRev_v1_XAUUSD_M30.csv", csv_posiciones(9, simbolo="XAUUSD", sep=";", decimal=",")),
        ("notas_investigacion.md", "# Notas\n\nIdea: filtrar por ATR.".encode("utf-8")),
    ]
    return zip_bytes(ficheros, carpeta="investigacion_portatil")


# ---------------------------------------------------------------- utilidades del backend

class TestUtilidades(unittest.TestCase):
    def test_numeros_tolerantes(self):
        casos = {"10 000.00": 10000.0, "10 000,50": 10000.5, "1.234,56": 1234.56, "1,234.56": 1234.56,
                 "-12,5": -12.5, "567.89 (5.12%)": 567.89, "\u2212 3.5": -3.5, "1\u00a0234.00": 1234.0, "": None,
                 "abc": None, "5.12% (567.89)": 5.12}
        for t, v in casos.items():
            with self.subTest(t=t):
                self.assertEqual(backend.num(t), v)
        self.assertEqual(backend.pct_parentesis("567.89 (5.12%)"), 5.12)
        self.assertEqual(backend.dinero_parentesis("5.12% (1 567.89)"), 1567.89)

    def test_codificaciones(self):
        texto = "Símbolo;Beneficio\r\nEURUSD;10,5\r\n"
        for cod, data in (("utf-16-le", b"\xff\xfe" + texto.encode("utf-16-le")),
                          ("utf-16-be", b"\xfe\xff" + texto.encode("utf-16-be")),
                          ("utf-8-sig", b"\xef\xbb\xbf" + texto.encode("utf-8")),
                          ("utf-8", texto.encode("utf-8")), ("cp1252", texto.encode("cp1252"))):
            with self.subTest(cod=cod):
                t, c = backend.decodificar(data)
                self.assertEqual(c, cod)
                self.assertIn("Símbolo", t)

    def test_fechas(self):
        self.assertEqual(backend.fecha("2023.01.05 10:20:30"), "2023-01-05T10:20:30")
        self.assertEqual(backend.fecha("05/01/2023 10:20"), "2023-01-05T10:20:00")
        self.assertEqual(backend.fecha("05/01/2023", "mdy"), "2023-05-01T00:00:00")
        self.assertIsNone(backend.orden_fechas(["01/02/2023", "03/04/2023"]))
        self.assertEqual(backend.orden_fechas(["25/02/2023"]), "dmy")
        self.assertEqual(backend.orden_fechas(["02/25/2023"]), "mdy")
        self.assertEqual(backend.orden_fechas(["2023.02.25"]), "iso")

    def test_csv_exportado_neutraliza_formulas(self):
        self.assertEqual(backend.celda_csv("=HYPERLINK(1)"), "'=HYPERLINK(1)")
        self.assertEqual(backend.celda_csv("+cmd"), "'+cmd")
        self.assertEqual(backend.celda_csv("@SUM(A1)"), "'@SUM(A1)")
        self.assertEqual(backend.celda_csv("-x"), "'-x")
        self.assertEqual(backend.celda_csv("-12.5"), "-12.5")
        self.assertEqual(backend.celda_csv(-12.5), "-12.5")
        self.assertEqual(backend.celda_csv(7), "7")

    def test_nombres_no_ascii_y_largos(self):
        n = backend.nombre_seguro("Estrategía ñandú «v2» " + "x" * 200 + ".HTML")
        self.assertTrue(n.isascii())
        self.assertLessEqual(len(n), 80)
        self.assertTrue(n.endswith(".html"))
        self.assertEqual(backend.nombre_seguro("../../etc/passwd"), "passwd")

    def test_estrategia_y_version(self):
        self.assertEqual(backend.separar_estrategia_version("Experts\\Advisors\\CruceMedias_v2.1.ex5"), ("CruceMedias", "v2.1"))
        self.assertEqual(backend.separar_estrategia_version("Scalper"), ("Scalper", ""))
        self.assertEqual(backend.siguiente_version("v1.9"), "v1.10")
        self.assertEqual(backend.raiz_nombre("TrendEA_v1.2_EURUSD_H1-set.set"), backend.raiz_nombre("TrendEA_v1.2_EURUSD_H1_report.xml"))


# ---------------------------------------------------------------- criterios de aceptación

class TestImportacion(Base):
    def test_c1_importacion_multiple_cinco_estudios_y_sets(self):
        an, res = self.importar([("investigacion.zip", paquete_criterio1())])
        self.assertEqual(len(an["estudios"]), 5, an)
        self.assertEqual(len(res["creados"]), 5, res)
        self.assertEqual(self.n_estudios(), 5)
        esperados = {"TrendEA": {"Lots": 0.1, "Periodo": 21.0}, "Scalper": {"Lots": 0.2, "Periodo": 5.0},
                     "GridBot": {"Lots": 0.05, "Periodo": 50.0}}
        lista = self.api("GET", "/studies", consulta={"mostrar_descartadas": "1"})["estudios"]
        self.assertEqual(len(lista), 5)
        por_est = {e["estrategia"]: e for e in lista}
        self.assertEqual(set(por_est), {"TrendEA", "Scalper", "GridBot", "Breakout", "MeanRev"})
        for est, params in esperados.items():
            det = self.api("GET", f"/studies/{por_est[est]['id']}")
            self.assertEqual(det["parametros"], params, est)
            self.assertEqual(det["parametros_origen"], "set")
            sets = [a for a in det["archivos"] if a["rol"] == "set"]
            self.assertEqual(len(sets), 1, est)
            self.assertIn(est, sets[0]["nombre_original"])
        # Los CSV de deals no llevan .set
        for est in ("Breakout", "MeanRev"):
            det = self.api("GET", f"/studies/{por_est[est]['id']}")
            self.assertFalse([a for a in det["archivos"] if a["rol"] == "set"])
        self.assertEqual(por_est["MeanRev"]["simbolo"], "XAUUSD")
        self.assertEqual(por_est["Scalper"]["timeframe"], "M15")
        self.assertEqual(por_est["TrendEA"]["version"], "v1.2")

    def test_c2_fidelidad_metricas_informe_real_es(self):
        """Informe del Strategy Tester en español (UTF-16 LE): cada métrica frente a lo que muestra MT5."""
        an, res = self.importar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        self.assertEqual(len(res["creados"]), 1)
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        mi = det["metricas_informe"]
        mt5 = {"profit_factor": 1.79, "beneficio_neto": 221.95, "dd_saldo_dinero": 58.16, "dd_saldo_pct": 0.58,
               "dd_equidad_dinero": 68.63, "dd_equidad_pct": 0.68, "win_rate": 56.76, "n_operaciones": 37,
               "sharpe": 2.31, "beneficio_bruto": 502.07, "perdida_bruta": -280.12, "expectativa": 6.00,
               "factor_recuperacion": 3.82, "n_transacciones": 74}
        for k, v in mt5.items():
            with self.subTest(metrica=k):
                self.assertAlmostEqual(mi[k], v, delta=0.01)
        calc = det["metricas_calc"]
        for k in ("profit_factor", "beneficio_neto", "dd_saldo_dinero", "win_rate", "n_operaciones", "expectativa"):
            with self.subTest(recalculada=k):
                self.assertAlmostEqual(calc[k], mt5[k], delta=0.01)
        self.assertEqual(det["diferencias_informe"], [])
        self.assertEqual((det["estrategia"], det["version"], det["simbolo"], det["timeframe"]), ("CruceMedias", "v2.1", "EURUSD", "H1"))
        self.assertEqual(det["desde"][:10], "2023-01-02")
        self.assertEqual(det["config"]["deposito"], 10000.0)
        self.assertEqual(det["config"]["calidad_historial"], 100.0)
        self.assertEqual(det["parametros"]["InpMediaLenta"], 48.0)       # parámetros del propio informe (sin .set)
        self.assertEqual(det["parametros_origen"], "informe")
        self.assertEqual(det["config"]["riesgo"], {"InpRiesgo": 1.0})
        self.assertEqual(det["curva_tipo"], "saldo")
        self.assertEqual(det["curva"][-1][1], 10221.95)
        self.assertTrue(calc["incluye_comision"] and calc["incluye_swap"])
        self.assertIsNotNone(calc["resultado_r"])                        # stop inicial de la tabla de órdenes
        self.assertEqual(det["metricas"]["sharpe_definicion"], "MT5")
        self.assertIn("2023", calc["por_anio"])
        self.assertEqual(det["fuente"], "MT5")

    def test_c2_xml_ingles(self):
        _, res = self.importar([("Scalper_v2_GBPUSD_M15.xml", xml_informe("Scalper_v2", "GBPUSD", "M15", 800.0, 1.30, 410, 230))])
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        self.assertAlmostEqual(det["metricas_informe"]["profit_factor"], 1.30, delta=0.01)
        self.assertAlmostEqual(det["metricas_informe"]["win_rate"], 56.10, delta=0.01)
        self.assertEqual(det["metricas_informe"]["dd_saldo_dinero"], 250.0)
        self.assertEqual(det["metricas_informe"]["dd_saldo_pct"], 2.4)
        self.assertIn("Curva no disponible en los datos importados", det["avisos"])

    def test_c3_csv_invalido_rechazado_sin_tocar_la_base(self):
        self.importar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        antes = self.n_estudios()
        for falta, nombre in (("Profit", "beneficio"), ("Close Time", "hora cierre")):
            with self.subTest(falta=falta):
                an, res = self.importar([("malo.csv", csv_posiciones(5, sin=(falta,)))])
                self.assertEqual(an["estudios"], [])
                self.assertEqual(len(an["rechazados"]), 1)
                self.assertIn(nombre, an["rechazados"][0]["error"])
                self.assertEqual(an["rechazados"][0]["columnas_ausentes"], [nombre])
                self.assertEqual(res["creados"], [])
                self.assertEqual(self.n_estudios(), antes)

    def test_csv_que_no_es_de_deals_se_guarda_como_adjunto(self):
        an, res = self.importar([("calendario.csv", b"fecha,evento\n2023-01-01,NFP\n")])
        self.assertEqual(an["rechazados"], [])
        self.assertEqual(an["archivos"][an["sin_clasificar"][0]]["tipo"], "csv")
        self.assertEqual(len(res["sin_clasificar"]), 1)

    def test_c4_csv_sin_opcionales(self):
        _, res = self.importar([("Rapido_EURUSD_M5.csv", csv_posiciones(10, sin=("Commission", "Swap", "S/L")))])
        eid = res["creados"][0]["id"]
        self.assertEqual(res["metricas_no_calculables"][eid], ["comisiones", "swaps", "resultado_r", "media_r", "caida_r"])
        det = self.api("GET", f"/studies/{eid}")
        self.assertIsNone(det["metricas_calc"]["comisiones"])
        self.assertFalse(det["metricas_calc"]["incluye_swap"])
        self.assertEqual(det["metricas_calc"]["n_operaciones"], 10)
        self.assertEqual(det["curva_tipo"], "saldo")
        self.assertIn("dd_equidad", det["no_disponibles"])
        self.assertIsNone(det["metricas"]["dd_equidad_dinero"])

    def test_csv_utf16_punto_y_coma_coma_decimal(self):
        _, res = self.importar([("Rev_GBPUSD_H1.csv", csv_posiciones(6, sep=";", decimal=",", codificacion="utf-16"))])
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        self.assertEqual(det["metricas_calc"]["n_operaciones"], 6)
        self.assertAlmostEqual(det["metricas_calc"]["comisiones"], -4.2, places=6)

    def test_fechas_ambiguas_piden_confirmacion(self):
        an = self.analizar([("Amb_EURUSD_H1.csv", csv_posiciones(4, fechas="ambiguas"))])
        self.assertTrue(an["estudios"][0]["fecha_ambigua"])
        res = self.api("POST", "/import/commit", {"sesion": an["sesion"], "estudios": [
            {"clave": an["estudios"][0]["clave"], "formato_fecha": "mdy"}]})
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        self.assertEqual(det["desde"][:10], "2023-01-02")   # 01/02/2023 leído como mm/dd

    def test_deals_mt5_parciales_coberturas_abiertas_y_flujos(self):
        cab = "Time;Deal;Symbol;Type;Direction;Volume;Price;Order;Commission;Swap;Profit;Balance;Comment;Position"
        filas = [
            "2023.03.01 00:00:00;1;;balance;;;;;0;0;5 000,00;5 000,00;Deposit;",
            "2023.03.01 10:00:00;2;EURUSD;buy;in;0,20;1,10000;10;-1,40;0;0;5 000,00;;100",
            "2023.03.01 11:00:00;3;EURUSD;sell;in;0,10;1,10100;11;-0,70;0;0;5 000,00;;101",   # cobertura
            "2023.03.01 12:00:00;4;EURUSD;sell;out;0,10;1,10200;12;-0,70;0;20,00;5 000,00;;100",  # parcial
            "2023.03.02 09:00:00;5;EURUSD;sell;out;0,10;1,10300;13;-0,70;-0,50;30,00;5 000,00;;100",
            "2023.03.02 10:00:00;6;EURUSD;buy;out;0,10;1,10000;14;-0,70;0;10,00;5 000,00;;101",
            "2023.03.03 10:00:00;7;;balance;;;;;0;0;-1 000,00;4 000,00;Withdrawal;",
            "2023.03.03 11:00:00;8;EURUSD;buy;in;0,30;1,10500;15;-2,10;0;0;4 000,00;;102",   # queda abierta
        ]
        data = ("\r\n".join([cab] + filas)).encode("cp1252")
        _, res = self.importar([("Hedge_EURUSD_M15.csv", data)])
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        calc = det["metricas_calc"]
        self.assertEqual(calc["n_operaciones"], 3)
        # Comisión de entrada prorrateada: 0,20 lotes con -1,40 -> -0,70 por cada cierre de 0,10
        self.assertAlmostEqual(calc["beneficio_neto"], (20 - 0.7 - 0.7) + (30 - 0.7 - 0.7 - 0.5) + (10 - 0.7 - 0.7), places=6)
        self.assertEqual(det["config"]["deposito"], 5000.0)
        self.assertEqual(len(det["flujos"]), 2)
        self.assertEqual(len(det["abiertas"]), 1)
        self.assertTrue(any("abierta" in a for a in det["avisos"]))
        tipos = sorted(o["tipo"] for o in det["operaciones_muestra"])
        self.assertEqual(tipos, ["buy", "buy", "sell"])

    def test_inout_reverso_netting(self):
        cab = "Time,Deal,Symbol,Type,Direction,Volume,Price,Order,Commission,Swap,Profit,Balance,Comment"
        filas = ["2023.03.01 10:00:00,2,EURUSD,buy,in,0.10,1.10000,10,0,0,0,0,",
                 "2023.03.01 12:00:00,3,EURUSD,sell,in/out,0.30,1.10200,11,0,0,20.00,0,",
                 "2023.03.01 15:00:00,4,EURUSD,buy,out,0.20,1.10100,12,0,0,20.00,0,"]
        _, res = self.importar([("Net_EURUSD_H1.csv", "\n".join([cab] + filas).encode())])
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        self.assertEqual(det["metricas_calc"]["n_operaciones"], 2)
        ops = det["operaciones_muestra"]
        self.assertEqual([o["tipo"] for o in ops], ["buy", "sell"])
        self.assertAlmostEqual(ops[1]["volumen"], 0.2)

    def test_candidatos_de_tarea_por_similitud(self):
        tareas = [{"id": "t1", "titulo": "Backtest TrendEA v1.2 EURUSD 2022", "coste_usd": 0.42},
                  {"id": "t2", "titulo": "Arreglar CSS del panel", "coste_usd": 0.1},
                  {"id": "t3", "titulo": "TrendEA: investigación", "coste_usd": 0.2}]
        an = self.analizar([("TrendEA_v1.2_EURUSD_H1_report.xml", xml_informe("TrendEA_v1.2", "EURUSD", "H1", 1500, 1.65, 120, 66))], tareas)
        cand = an["estudios"][0]["candidatos_tarea"]
        self.assertEqual(cand[0]["id"], "t1")
        self.assertNotIn("t2", [c["id"] for c in cand])
        # Asociar tarea es opcional
        res = self.api("POST", "/import/commit", {"sesion": an["sesion"], "estudios": [
            {"clave": an["estudios"][0]["clave"], "tareas": ["t1"]}]})
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        self.assertEqual(det["tareas"], ["t1"])

    def test_reasignar_archivos_en_la_revision(self):
        z = zip_bytes([("A_v1_EURUSD_H1.xml", xml_informe("A_v1", "EURUSD", "H1", 100, 1.2, 50, 26)),
                       ("B_v1_EURUSD_H1.xml", xml_informe("B_v1", "EURUSD", "H1", 100, 1.2, 50, 26)),
                       ("captura.png", b"\x89PNG\r\n\x1a\n" + b"0" * 20)])
        an = self.analizar([("x.zip", z)])
        self.assertEqual(len(an["sin_clasificar"]), 1)        # la captura no se puede emparejar sola
        png = an["sin_clasificar"][0]
        claves = {e["estrategia"]: e["clave"] for e in an["estudios"]}
        res = self.api("POST", "/import/commit", {"sesion": an["sesion"], "estudios": [
            {"clave": claves["A"], "adjuntos": [png]}, {"clave": claves["B"], "adjuntos": []}]})
        a = next(c for c in res["creados"] if c["estrategia"] == "A")
        det = self.api("GET", f"/studies/{a['id']}")
        self.assertEqual([x["tipo"] for x in det["archivos"] if x["rol"] != "principal"], ["imagen"])
        self.assertEqual(res["sin_clasificar"], [])

    def test_informe_desconocido_queda_no_reconocido_y_se_puede_reintentar(self):
        html = ("<html><head><title>Strategy Tester Report</title></head><body><table>"
                "<tr><td>Ganancia final:</td><td>1 234.50</td></tr><tr><td>Ratio PF:</td><td>1.42</td></tr>"
                "<tr><td>Operaciones hechas:</td><td>88</td></tr></table></body></html>").encode("utf-8")
        _, res = self.importar([("Raro_v1_EURUSD_H1.html", html)])
        eid = res["creados"][0]["id"]
        det = self.api("GET", f"/studies/{eid}")
        self.assertFalse(det["reconocido"])
        self.assertEqual(det["metricas_informe"], {})
        self.assertTrue(any("no reconocido" in a for a in det["avisos"]))
        r = self.api("POST", f"/studies/{eid}/reparse", {"alias": {"Ganancia final": "beneficio_neto", "Ratio PF": "profit_factor",
                                                                    "Operaciones hechas": "n_operaciones"}})
        self.assertTrue(r["reconocido"])
        self.assertEqual(r["metricas_informe"]["profit_factor"], 1.42)

    def test_notas_md_importadas(self):
        _, res = self.importar([("inv.zip", paquete_criterio1())])
        # La nota está en la carpeta con 5 estudios: no se puede emparejar -> sin clasificar, visible
        self.assertEqual([s["nombre"] for s in res["sin_clasificar"]], ["notas_investigacion.md"])
        sin = self.api("GET", "/files", consulta={"sin_clasificar": "1"})["archivos"]
        self.assertEqual(len(sin), 1)
        eid = res["creados"][0]["id"]
        self.api("POST", f"/file/{sin[0]['id']}/assign", {"estudio_id": eid})
        self.assertEqual(self.api("GET", "/files", consulta={"sin_clasificar": "1"})["archivos"], [])


class TestSeguridad(Base):
    def test_zip_con_ruta_fuera_rechazado(self):
        b = io.BytesIO()
        with zipfile.ZipFile(b, "w") as z:
            z.writestr("../fuera.txt", "x")
        r = self.analizar([("malo.zip", b.getvalue())], esperado=None)
        self.assertEqual(r[0], 400)
        self.assertIn("Ruta fuera", r[1]["error"])
        self.assertEqual(self.n_estudios(), 0)

    def test_zip_con_enlace_simbolico(self):
        b = io.BytesIO()
        with zipfile.ZipFile(b, "w") as z:
            i = zipfile.ZipInfo("enlace")
            i.external_attr = (0o120777 << 16)
            z.writestr(i, "/etc/passwd")
        codigo, obj = self.analizar([("l.zip", b.getvalue())], esperado=None)
        self.assertEqual(codigo, 400)
        self.assertIn("simbólico", obj["error"])

    def test_zip_con_contrasena(self):
        data = bytearray(zip_bytes([("secreto.html", "x")]))
        data[6] |= 0x1                                    # bit de cifrado en la cabecera local
        cd = data.find(b"PK\x01\x02")
        data[cd + 8] |= 0x1                               # y en el directorio central
        codigo, obj = self.analizar([("p.zip", bytes(data))], esperado=None)
        self.assertEqual(codigo, 400)
        self.assertIn("contraseña", obj["error"])
        self.assertEqual(self.n_estudios(), 0)

    def test_zip_corrupto_no_importa_nada(self):
        z = paquete_criterio1()
        corrupto = z[:200] + b"\x00" * 50 + z[250:]
        codigo, obj = self.analizar([("c.zip", corrupto)], esperado=None)
        self.assertEqual(codigo, 400)
        self.assertIn("No se ha importado nada", obj["error"])
        self.assertEqual(self.n_estudios(), 0)

    def test_limite_de_tamano_con_tamano_real(self):
        self.api("POST", "/config", {"limites": {"zip_mb": 0.001}})
        codigo, obj = self.analizar([("g.zip", paquete_criterio1())], esperado=None)
        self.assertEqual(codigo, 413)
        self.assertIn("límite", obj["error"])
        self.assertIn("MB", obj["error"])
        self.assertGreater(obj["real_mb"], 0)

    def test_limite_archivos_por_estudio(self):
        self.api("POST", "/config", {"limites": {"archivos_estudio": 3}})
        z = zip_bytes([("S_v1_EURUSD_H1.xml", xml_informe("S_v1", "EURUSD", "H1", 100, 1.2, 50, 26))] +
                      [(f"cap{i}.png", b"\x89PNG\r\n\x1a\n" + bytes([i])) for i in range(4)])
        codigo, obj = self.analizar([("z.zip", z)], esperado=None)
        self.assertEqual(codigo, 413)
        self.assertEqual((obj["limite"], obj["real"]), (3, 5))

    def test_bomba_zip_por_ratio(self):
        z = zip_bytes([("ceros.csv", b"0" * 5_000_000)])
        codigo, obj = self.analizar([("b.zip", z)], esperado=None)
        self.assertEqual(codigo, 413)
        self.assertIn("compresión", obj["error"])

    def test_xml_con_doctype_no_se_analiza(self):
        xml = b'<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaa">]><Workbook><Row><Cell>&a;</Cell></Row></Workbook>'
        an, res = self.importar([("ataque.xml", xml)])
        self.assertEqual(an["archivos"][an["sin_clasificar"][0]]["tipo"], "xml_inseguro")
        self.assertEqual(res["creados"], [])

    def test_ejecutables_y_serializados_solo_se_guardan(self):
        maligno = b"cos\nsystem\n(S'echo pwned'\ntR."
        z = zip_bytes([("S_v1_EURUSD_H1.xml", xml_informe("S_v1", "EURUSD", "H1", 100, 1.2, 50, 26)),
                       ("modelo.pkl", maligno), ("script.py", b"import os\nos.system('x')\n"), ("EA.ex5", b"MZ\x00\x01"),
                       ("EA.mq5", b"void OnTick(){}"), ("lib.dll", b"MZ")])
        an, res = self.importar([("z.zip", z)])
        tipos = {a["nombre"]: a["tipo"] for a in an["archivos"].values()}
        for n in ("modelo.pkl", "script.py", "EA.ex5", "EA.mq5", "lib.dll"):
            self.assertEqual(tipos[n], "peligroso", n)
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        pkl = next(a for a in det["archivos"] if a["nombre_original"].endswith("modelo.pkl"))
        f = self.api("GET", f"/file/{pkl['id']}")
        self.assertEqual(f["mime"], "application/octet-stream")
        self.assertTrue(f["peligroso"])
        self.assertFalse(f["previsualizable"])

    def test_html_importado_nunca_se_sirve_como_html(self):
        _, res = self.importar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        f = self.api("GET", f"/file/{det['archivos'][0]['id']}")
        self.assertEqual(f["mime"], "application/octet-stream")
        self.assertFalse(f["previsualizable"])

    def test_pdf_e_imagen_previsualizables(self):
        z = zip_bytes([("S_v1_EURUSD_H1.xml", xml_informe("S_v1", "EURUSD", "H1", 100, 1.2, 50, 26)),
                       ("doc.pdf", b"%PDF-1.4\n%%EOF"), ("cap.png", b"\x89PNG\r\n\x1a\n0000")])
        _, res = self.importar([("z.zip", z)])
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        for a in det["archivos"]:
            if a["tipo"] in ("documento", "imagen"):
                f = self.api("GET", f"/file/{a['id']}")
                self.assertTrue(f["previsualizable"])
                self.assertIn(f["mime"], ("application/pdf", "image/png"))

    def test_nombres_no_ascii_conservan_el_original(self):
        _, res = self.importar([("Estrategía_ñ_v1_EURUSD_H1.xml", xml_informe("Estrategía_ñ_v1", "EURUSD", "H1", 100, 1.2, 50, 26))])
        det = self.api("GET", f"/studies/{res['creados'][0]['id']}")
        self.assertEqual(det["archivos"][0]["nombre_original"], "Estrategía_ñ_v1_EURUSD_H1.xml")
        con = sqlite3.connect(str(pathlib.Path(self.tmp) / "mt5_lab" / "lab.sqlite3"))
        ruta = con.execute("SELECT ruta FROM archivos").fetchone()[0]
        con.close()
        self.assertTrue(ruta.isascii())


class TestDuplicadosYFusion(Base):
    def test_c5_reimportar_marca_duplicados_y_fusionar_conserva_todo(self):
        z = paquete_criterio1()
        _, r1 = self.importar([("a.zip", z)], commit={"estudios": None})
        _, r2 = self.importar([("a.zip", z)])
        self.assertEqual(len(r2["posibles_duplicados"]), 5)
        self.assertTrue(all(d["motivo"] == "mismo hash" for d in r2["posibles_duplicados"]))
        orig = next(c for c in r1["creados"] if c["estrategia"] == "TrendEA")["id"]
        dup = next(c for c in r2["creados"] if c["estrategia"] == "TrendEA")["id"]
        det_dup = self.api("GET", f"/studies/{dup}")
        self.assertEqual(det_dup["duplicado_de"], [orig])
        self.assertEqual(len(self.api("GET", "/studies", consulta={"solo_no_duplicados": "1"})["estudios"]), 5)
        # Notas, etiquetas, tareas, coste y versiones distintas en cada uno
        self.api("POST", "/notes", {"ambito": "estudio", "ref": orig, "texto": "nota original"})
        self.api("POST", "/notes", {"ambito": "estudio", "ref": dup, "texto": "nota del duplicado"})
        self.api("PATCH", f"/studies/{orig}", {"etiquetas": ["robusto"], "tareas": ["t1"], "coste_manual": {"coste": 1.5, "horas": 2}})
        self.api("PATCH", f"/studies/{dup}", {"etiquetas": ["otro-equipo"], "tareas": ["t2"], "coste_manual": {"coste": 0.5, "horas": 1}})
        v = self.api("POST", "/versions", {"estrategia": "TrendEA", "nombre": "v1.2-portatil", "nota": "del otro equipo"})
        self.api("PATCH", f"/studies/{dup}", {"version_id": v["id"]})
        a_orig = {a["sha256"] + a["rol"] for a in self.api("GET", f"/studies/{orig}")["archivos"]}
        ids_arch = {a["id"] for s in (orig, dup) for a in self.api("GET", f"/studies/{s}")["archivos"]}
        r = self.api("POST", "/studies/merge", {"superviviente": orig, "absorbido": dup})
        det = self.api("GET", f"/studies/{orig}")
        self.assertEqual({n["texto"] for n in det["notas"]}, {"nota original", "nota del duplicado"})
        self.assertEqual(set(det["etiquetas"]), {"robusto", "otro-equipo"})
        self.assertEqual(det["tareas"], ["t1", "t2"])
        self.assertEqual(det["coste_manual"]["coste"], 2.0)
        self.assertEqual(det["coste_manual"]["horas"], 3.0)
        self.assertIn(v["id"], det["versiones"])
        self.assertEqual({a["id"] for a in det["archivos"]}, ids_arch)
        self.assertTrue(a_orig <= {a["sha256"] + a["rol"] for a in det["archivos"]})
        abs_ = self.api("GET", f"/studies/{dup}")
        self.assertTrue(abs_["borrado"])
        self.assertEqual(abs_["absorbido_por"], orig)
        self.assertNotIn(dup, [e["id"] for e in self.api("GET", "/studies")["estudios"]])
        # Toda fusión se puede deshacer
        self.api("POST", "/studies/merge/undo", {"fusion_id": r["fusion_id"]})
        self.assertEqual({n["texto"] for n in self.api("GET", f"/studies/{dup}")["notas"]}, {"nota del duplicado"})
        self.assertEqual(self.api("GET", f"/studies/{orig}")["etiquetas"], ["robusto"])
        self.assertFalse(self.api("GET", f"/studies/{dup}")["borrado"])

    def test_duplicado_por_clave_exige_mismo_contexto(self):
        a = xml_informe("Clave_v1", "EURUSD", "H1", 100, 1.2, 50, 26)
        b = xml_informe("Clave_v1", "EURUSD", "H1", 100, 1.2, 50, 26, sharpe=1.3)            # otro hash, mismo contexto
        c = xml_informe("Clave_v1", "EURUSD", "H1", 100, 1.2, 50, 26, params=("Lots=0.5", "StopLoss=200"))  # otro riesgo
        d = xml_informe("Clave_v2", "EURUSD", "H1", 100, 1.2, 50, 26, sharpe=1.4)            # otra versión, mismas métricas
        _, r1 = self.importar([("a.xml", a)])
        _, r2 = self.importar([("b.xml", b)])
        _, r3 = self.importar([("c.xml", c)])
        _, r4 = self.importar([("d.xml", d)])
        self.assertEqual(r2["posibles_duplicados"][0]["motivo"], "misma clave y contexto")
        self.assertEqual(r3["posibles_duplicados"], [])
        self.assertEqual(r4["posibles_duplicados"], [])
        det = self.api("GET", f"/studies/{r4['creados'][0]['id']}")
        self.assertTrue(det["controles"])     # métricas iguales entre versiones: posible control válido

    def test_fusion_con_metricas_distintas_exige_confirmacion(self):
        _, r1 = self.importar([("a.xml", xml_informe("F_v1", "EURUSD", "H1", 100, 1.2, 50, 26))])
        _, r2 = self.importar([("b.xml", xml_informe("F_v1", "EURUSD", "H1", 300, 1.9, 50, 30))])
        a, b = r1["creados"][0]["id"], r2["creados"][0]["id"]
        codigo, obj = self.api("POST", "/studies/merge", {"superviviente": a, "absorbido": b}, esperado=None)
        self.assertEqual(codigo, 409)
        self.assertIn("profit_factor", obj["diff"])
        self.assertFalse(self.api("GET", f"/studies/{b}")["borrado"])
        self.api("POST", "/studies/merge", {"superviviente": a, "absorbido": b, "confirmar_diff": True})
        self.assertTrue(self.api("GET", f"/studies/{b}")["borrado"])

    def test_c12_fusion_con_perdida_cero(self):
        _, r1 = self.importar([("a.xml", xml_informe("Z_v1", "EURUSD", "H1", 100, 1.2, 50, 26))])
        _, r2 = self.importar([("Z_v1_EURUSD_H1_deals.csv", csv_posiciones(8))])
        a, b = r1["creados"][0]["id"], r2["creados"][0]["id"]
        for i in range(3):
            self.api("POST", "/notes", {"ambito": "estudio", "ref": a, "texto": f"A{i}"})
            self.api("POST", "/notes", {"ambito": "estudio", "ref": b, "texto": f"B{i}"})
        self.api("PATCH", f"/studies/{a}", {"etiquetas": ["x", "comun"]})
        self.api("PATCH", f"/studies/{b}", {"etiquetas": ["y", "comun"]})
        antes_notas = {n["texto"] for s in (a, b) for n in self.api("GET", f"/studies/{s}")["notas"]}
        antes_etq = {t for s in (a, b) for t in self.api("GET", f"/studies/{s}")["etiquetas"]}
        antes_ver = {v for s in (a, b) for v in self.api("GET", f"/studies/{s}")["versiones"]}
        antes_arch = {x["id"] for s in (a, b) for x in self.api("GET", f"/studies/{s}")["archivos"]}
        self.api("POST", "/studies/merge", {"superviviente": a, "absorbido": b, "confirmar_diff": True})
        det = self.api("GET", f"/studies/{a}")
        self.assertEqual({n["texto"] for n in det["notas"]}, antes_notas)
        self.assertEqual(set(det["etiquetas"]), antes_etq)
        self.assertEqual(set(det["versiones"]), antes_ver)
        self.assertEqual({x["id"] for x in det["archivos"]}, antes_arch)
        self.assertTrue(any(h["accion"] == "fusion" for h in det["historial"]))
        self.assertTrue(any(h["detalle"].get("de_estudio") == b for h in det["historial"]))


class TestSinEfectosExternos(Base):
    def test_c6_cero_red_cero_gasto_y_solo_su_carpeta(self):
        llamadas = []
        originales = (socket.socket.connect, socket.socket.connect_ex, socket.create_connection, socket.getaddrinfo)

        def bloquear(*a, **k):
            llamadas.append(a[1:] if len(a) > 1 else a)
            raise OSError("red prohibida en los tests")
        socket.socket.connect = bloquear
        socket.socket.connect_ex = bloquear
        socket.create_connection = bloquear
        socket.getaddrinfo = bloquear
        try:
            _, res = self.importar([("a.zip", paquete_criterio1()), (INFORME_ES.name, INFORME_ES.read_bytes()),
                                    ("Opt_EURUSD_H1.xml", opt_xml(meseta))])
            ids = [c["id"] for c in res["creados"]]
            self.api("GET", "/studies")
            self.api("GET", f"/studies/{ids[0]}")
            self.api("PATCH", f"/studies/{ids[0]}", {"estado": "Idea", "etiquetas": ["a"]})
            self.api("GET", "/compare", consulta={"ids": ",".join(ids[:3])})
            oid = res["optimizaciones"][0]["id"]
            self.api("GET", f"/optimizations/{oid}/heatmap", consulta={"x": "PeriodoA", "y": "PeriodoB"})
            self.api("GET", f"/optimizations/{oid}/top")
            self.api("POST", "/plan", {"estrategia": "TrendEA"})
            self.api("GET", "/plan/sugerencias")
            self.api("POST", "/shadow", {})
            self.api("POST", "/export", {"ids": ids, "formatos": ["md", "csv", "zip"]})
            self.api("POST", "/studies/merge", {"superviviente": ids[0], "absorbido": ids[1], "confirmar_diff": True})
            self.api("DELETE", f"/studies/{ids[2]}")
            self.api("GET", "/health")
            self.api("GET", "/activity")
        finally:
            socket.socket.connect, socket.socket.connect_ex, socket.create_connection, socket.getaddrinfo = originales
        self.assertEqual(llamadas, [])
        base = pathlib.Path(self.tmp)
        self.assertEqual([p.name for p in base.iterdir()], ["mt5_lab"])
        permitidos = {"lab.sqlite3", "lab.sqlite3-journal", "raw", "exports", "backups"}
        self.assertTrue({p.name for p in (base / "mt5_lab").iterdir()} <= permitidos)
        # El backend no importa nada de red ni de ejecución de procesos.
        fuente = (AQUI / "backend.py").read_text(encoding="utf-8")
        for prohibido in ("import socket", "urllib.request", "http.client", "requests", "subprocess", "import pickle",
                          "pickle.load", "marshal", "os.system", "eval(", "exec(", "MetaTrader5"):
            self.assertFalse(prohibido in fuente, f"backend.py contiene {prohibido!r}")
        # Ningún endpoint del backend crea tareas ni gasto en Weave (no hay acceso a la API de Weave).
        self.assertNotIn("/api/", fuente)


class TestExportacion(Base):
    def preparar(self):
        _, res = self.importar([(INFORME_ES.name, INFORME_ES.read_bytes()), ("Breakout_EURUSD_H1_deals.csv", csv_posiciones(14))])
        ids = [c["id"] for c in res["creados"]]
        self.api("POST", "/notes", {"ambito": "estudio", "ref": ids[0], "texto": "Nota con <script>alert(1)</script> y **negrita**"})
        self.api("POST", "/notes", {"ambito": "estudio", "ref": ids[1], "texto": "=HYPERLINK(\"x\")"})
        self.api("POST", "/improvements", {"estrategia": "CruceMedias", "titulo": "Filtro ATR",
                                           "justificacion": "Reduce operaciones en rango", "version_objetivo": "v2.2"})
        self.api("POST", "/plan", {"estrategia": "CruceMedias", "version": "v2.2", "simbolo": "EURUSD", "timeframe": "H1",
                                   "desde": "2023-07-01", "hasta": "2023-12-31", "parametros": {"InpATR": 14}})
        return ids

    def test_c7_md_csv_zip_con_todas_las_secciones(self):
        ids = self.preparar()
        r = self.api("POST", "/export", {"ids": ids, "formatos": ["md", "csv", "zip"]})
        arch = {a["nombre"]: base64.b64decode(a["b64"]) for a in r["archivos"]}
        md = arch["informe.md"].decode("utf-8")
        for sec in ("## Resumen por estudio", "### Métricas", "### Notas", "## Mejoras propuestas",
                    "## Plan de próximos backtests", "### Curva de saldo"):
            self.assertIn(sec, md)
        self.assertIn("Filtro ATR", md)
        self.assertIn("| Nº operaciones | 37 | 37 |", md)             # recuentos sin decimales
        self.assertIn("| Profit factor | 1.79 | 1.79 |", md)
        self.assertIn("- [ ] CruceMedias v2.2", md)
        self.assertIn("&lt;script&gt;", md)
        self.assertNotIn("<script>", md)
        imgs = re.findall(r"data:image/png;base64,([A-Za-z0-9+/=]+)\)", md)
        self.assertEqual(len(imgs), 2)
        for i in imgs:
            self.assertEqual(base64.b64decode(i)[:8], b"\x89PNG\r\n\x1a\n")
        filas = list(csv.DictReader(io.StringIO(arch["metricas.csv"].decode("utf-8-sig"))))
        self.assertEqual(len(filas), 2)
        self.assertEqual({f["id"] for f in filas}, set(ids))
        nota = next(f["notas"] for f in filas if f["id"] == ids[1])
        self.assertTrue(nota.startswith("'="))
        pb = next(f for f in filas if f["estrategia"] == "CruceMedias")
        self.assertAlmostEqual(float(pb["perdida_bruta"]), -280.12)    # negativos intactos
        z = zipfile.ZipFile(io.BytesIO(arch["informe.zip"]))
        nombres = z.namelist()
        self.assertIn("informe.md", nombres)
        self.assertIn("metricas.csv", nombres)
        self.assertEqual(len([n for n in nombres if n.startswith("curvas/") and n.endswith(".png")]), 2)
        self.assertTrue(any(n.startswith(f"raw/{ids[0]}/") for n in nombres))
        self.assertIsNone(z.testzip())
        self.assertTrue((pathlib.Path(self.tmp) / "mt5_lab" / "exports" / r["carpeta"] / "informe.zip").is_file())

    def test_secciones_elegidas(self):
        ids = self.preparar()
        r = self.api("POST", "/export", {"ids": ids[:1], "formatos": ["md"], "secciones": ["resumen", "metricas"]})
        md = base64.b64decode(r["archivos"][0]["b64"]).decode()
        self.assertIn("### Métricas", md)
        self.assertNotIn("## Mejoras propuestas", md)
        self.assertNotIn("data:image/png", md)

    def test_imagen_del_canvas_se_respeta(self):
        ids = self.preparar()
        png = backend.png_curva([["a", 1], ["b", 3], ["c", 2]], 50, 20)
        r = self.api("POST", "/export", {"ids": ids[:1], "formatos": ["md"],
                                         "imagenes": {ids[0]: "data:image/png;base64," + base64.b64encode(png).decode()}})
        md = base64.b64decode(r["archivos"][0]["b64"]).decode()
        self.assertIn(base64.b64encode(png).decode(), md)

    def test_c9_informe_indica_datos_de_weave_obsoletos(self):
        ids = self.preparar()
        self.api("PATCH", f"/studies/{ids[0]}", {"tareas": ["t9"]})
        weave = {"obsoleto": True, "fecha": "2026-11-25T09:12:00", "campos_obsoletos": ["saldo", "gasto", "tareas"],
                 "tareas": {"t9": {"titulo": "Backtest", "coste_usd": 0.75}}}
        r = self.api("POST", "/export", {"ids": ids, "formatos": ["md"], "weave": weave})
        md = base64.b64decode(r["archivos"][0]["b64"]).decode()
        self.assertIn("OBSOLETOS", md)
        self.assertIn("2026-11-25T09:12:00", md)
        self.assertIn("saldo, gasto, tareas", md)
        self.assertIn("0.75 USD (est.)", md)
        s = self.api("POST", "/shadow", {"weave": weave})
        self.assertTrue(s["weave_obsoleto"])
        self.assertEqual(s["campos_obsoletos"], ["saldo", "gasto", "tareas"])
        sin = next(c for c in s["costes"] if c["id"] == ids[1])
        self.assertTrue(sin["sin_tarea"])
        self.assertIsNone(sin["coste"])


class TestOptimizaciones(Base):
    def importar_opt(self, xml, nombre="Opt_EURUSD_H1.xml"):
        _, res = self.importar([(nombre, xml)])
        return res["optimizaciones"][0]["id"]

    def test_c8_meseta_conocida_y_top_n_igual_a_la_tabla(self):
        oid = self.importar_opt(opt_xml(meseta))
        hm = self.api("GET", f"/optimizations/{oid}/heatmap", consulta={"x": "PeriodoA", "y": "PeriodoB", "metric": "resultado"})
        self.assertFalse(hm["sin_meseta"])
        vx, vy = hm["x"]["valores"], hm["y"]["valores"]
        region = {(vx[i], vy[j]) for i, j in hm["meseta"]["celdas"]}
        esperada = {(float(a), float(b)) for a in range(6, 9) for b in range(6, 9)}
        self.assertEqual(region, esperada)
        self.assertEqual(hm["meseta"]["centro"], {"PeriodoA": 7.0, "PeriodoB": 7.0})
        self.assertNotIn((1.0, 1.0), region)                              # el pico aislado no es robusto
        # Tercer parámetro agregado por MEDIANA, nunca por máximo
        self.assertEqual(hm["otros_parametros"], ["Filtro"])
        self.assertIn("MEDIANA", hm["nota_agregado"])
        self.assertAlmostEqual(hm["matriz"][vy.index(1.0)][vx.index(1.0)], 130.0)
        codigo, _ = self.api("GET", f"/optimizations/{oid}/heatmap", consulta={"x": "PeriodoA", "y": "PeriodoB", "agregado": "maximo"}, esperado=None)
        self.assertEqual(codigo, 400)
        # Top-N == tabla de combinaciones filtrada y ordenada por la misma métrica
        for filtros in (None, json.dumps({"operaciones": [30, None], "resultado": [50, 120]})):
            q = {"metric": "resultado", "n": "10"}
            if filtros:
                q["filtros"] = filtros
            top = self.api("GET", f"/optimizations/{oid}/top", consulta=q)["top"]
            tabla = self.api("GET", f"/optimizations/{oid}/pasadas", consulta=dict(q, por_pagina="10"))["filas"]
            self.assertEqual([t["n"] for t in top], [f["n"] for f in tabla])
            self.assertEqual(top[0]["distancia"], 0.0)
            self.assertTrue(all(top[i]["valor"] >= top[i + 1]["valor"] for i in range(len(top) - 1)))
        # Fijar el tercer parámetro en lugar de agregarlo
        hm2 = self.api("GET", f"/optimizations/{oid}/heatmap", consulta={"x": "PeriodoA", "y": "PeriodoB", "fijos": json.dumps({"Filtro": 3})})
        self.assertAlmostEqual(hm2["matriz"][vy.index(1.0)][vx.index(1.0)], 130.3)
        self.assertEqual(hm2["otros_parametros"], [])

    def test_meseta_exige_operaciones_minimas(self):
        oid = self.importar_opt(opt_xml(meseta, ops=lambda a, b: 5 if (a, b) == (7, 7) else 50))
        hm = self.api("GET", f"/optimizations/{oid}/heatmap", consulta={"x": "PeriodoA", "y": "PeriodoB"})
        vx, vy = hm["x"]["valores"], hm["y"]["valores"]
        region = {(vx[i], vy[j]) for i, j in hm["meseta"]["celdas"]}
        self.assertNotIn((7.0, 7.0), region)
        self.assertEqual(len(region), 8)

    def test_sin_meseta_clara_top5(self):
        oid = self.importar_opt(opt_xml(lambda a, b: float((a * 37 + b * 91) % 17) * (1 if (a + b) % 2 else -1)))
        hm = self.api("GET", f"/optimizations/{oid}/heatmap", consulta={"x": "PeriodoA", "y": "PeriodoB", "min_ops": "0"})
        self.assertTrue(hm["sin_meseta"])
        self.assertEqual(hm["mensaje"], "Sin meseta clara")
        self.assertEqual(len(hm["top5"]), 5)

    def test_menos_es_mejor_invierte_percentil(self):
        oid = self.importar_opt(opt_xml(meseta))
        hm = self.api("GET", f"/optimizations/{oid}/heatmap", consulta={"x": "PeriodoA", "y": "PeriodoB", "metric": "dd_equidad_pct"})
        self.assertFalse(hm["mayor_es_mejor"])

    def test_un_solo_parametro_vista_de_linea(self):
        oid = self.importar_opt(opt_xml(lambda a, b: a * 2.0, b_vals=(1,), c_vals=(1,)))
        codigo, obj = self.api("GET", f"/optimizations/{oid}/heatmap", consulta={"x": "PeriodoA", "y": "PeriodoB"}, esperado=None)
        self.assertEqual(codigo, 422)
        self.assertTrue(obj["un_parametro"])
        linea = self.api("GET", f"/optimizations/{oid}/linea")
        self.assertEqual(linea["param"], "PeriodoA")
        self.assertEqual(len(linea["puntos"]), 12)
        disp = self.api("GET", f"/optimizations/{oid}/dispersion", consulta={"x": "PeriodoA", "y": "operaciones"})
        self.assertEqual(disp["total"], 12)

    def test_forward_al_lado(self):
        filas = [["Pass", "Forward Result", "Back Result", "Profit", "Trades", "A", "B"]]
        n = 0
        for a in range(1, 5):
            for b in range(1, 5):
                filas.append([str(n), str(a * b), str(a + b), "1", "40", str(a), str(b)])
                n += 1
        oid = self.importar_opt(spreadsheet(filas), "Fwd_EURUSD_H1.xml")
        hm = self.api("GET", f"/optimizations/{oid}/heatmap", consulta={"x": "A", "y": "B", "metric": "back_resultado"})
        self.assertIsNotNone(hm["forward"])
        self.assertEqual(hm["forward"][3][3], 16)

    def test_sugerencia_de_plan_desde_la_meseta(self):
        self.importar_opt(opt_xml(meseta))
        sug = self.api("GET", "/plan/sugerencias")["sugerencias"]
        self.assertTrue(any(s["parametros"] == {"PeriodoA": 7.0, "PeriodoB": 7.0} for s in sug))


class TestEstudios(Base):
    def test_c11_backup_previo_y_papelera(self):
        _, res0 = self.importar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        eid = res0["creados"][0]["id"]
        self.api("POST", "/notes", {"ambito": "estudio", "ref": eid, "texto": "no perder"})
        grande = zip_bytes([("S_v1_EURUSD_H1.xml", xml_informe("S_v1", "EURUSD", "H1", 100, 1.2, 50, 26))]
                           + [(f"extras/nota_{i}.md", f"nota {i}".encode()) for i in range(101)])
        _, res = self.importar([("grande.zip", grande)])
        self.assertTrue(res["backup"])
        copia = pathlib.Path(self.tmp) / "mt5_lab" / "backups" / res["backup"]
        self.assertTrue(copia.is_file())
        con = sqlite3.connect(str(copia))
        self.assertEqual(con.execute("SELECT COUNT(*) FROM estudios").fetchone()[0], 1)   # estado previo a la escritura
        con.close()
        self.assertEqual(self.n_estudios(), 2)
        # Papelera
        det_antes = self.api("GET", f"/studies/{eid}")
        self.api("DELETE", f"/studies/{eid}")
        self.assertNotIn(eid, [e["id"] for e in self.api("GET", "/studies")["estudios"]])
        self.assertIn(eid, [e["id"] for e in self.api("GET", "/studies", consulta={"papelera": "1"})["estudios"]])
        st = self.api("GET", "/stats")
        self.assertEqual(st["total"], 1)
        self.assertEqual(st["papelera"], 1)
        codigo, _ = self.api("POST", "/export", {"ids": [eid], "formatos": ["md"]}, esperado=None)
        self.assertEqual(codigo, 400)
        otro = res["creados"][0]["id"]
        r = self.api("POST", "/export", {"ids": [eid, otro], "formatos": ["csv"]})
        self.assertEqual(r["omitidos"], [eid])
        self.assertNotIn(eid, base64.b64decode(r["archivos"][0]["b64"]).decode())
        self.assertNotIn(eid, [e["id"] for e in self.api("GET", "/compare", consulta={"ids": f"{eid},{otro}"})["estudios"]])
        self.api("POST", f"/studies/{eid}/restore")
        det = self.api("GET", f"/studies/{eid}")
        self.assertEqual(det["metricas_informe"], det_antes["metricas_informe"])
        self.assertEqual([n["texto"] for n in det["notas"]], ["no perder"])
        self.assertEqual({a["id"] for a in det["archivos"]}, {a["id"] for a in det_antes["archivos"]})
        self.assertEqual(self.api("GET", "/stats")["total"], 2)

    def test_listado_filtros_orden_y_descartadas(self):
        _, res = self.importar([("a.zip", paquete_criterio1())])
        ids = {c["estrategia"]: c["id"] for c in res["creados"]}
        self.api("PATCH", f"/studies/{ids['GridBot']}", {"estado": "Descartada"})
        lista = self.api("GET", "/studies")["estudios"]
        self.assertNotIn(ids["GridBot"], [e["id"] for e in lista])
        self.assertEqual(len(self.api("GET", "/studies", consulta={"mostrar_descartadas": "1"})["estudios"]), 5)
        self.assertEqual([e["estrategia"] for e in self.api("GET", "/studies", consulta={"simbolo": "GBPUSD"})["estudios"]], ["Scalper"])
        self.assertEqual(len(self.api("GET", "/studies", consulta={"fuente": "MT5"})["estudios"]), 2)
        pf = self.api("GET", "/studies", consulta={"orden": "profit_factor", "dir": "desc"})["estudios"]
        vals = [e["profit_factor"] for e in pf if e["profit_factor"] is not None]
        self.assertEqual(vals, sorted(vals, reverse=True))
        e = next(x for x in lista if x["estrategia"] == "Scalper")
        self.assertEqual(e["n_operaciones"], 410)
        self.assertEqual(e["estado"], "En prueba")

    def test_validacion_exige_periodo_no_usado(self):
        _, res = self.importar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        eid = res["creados"][0]["id"]
        codigo, obj = self.api("PATCH", f"/studies/{eid}", {"estado": "Validada"}, esperado=None)
        self.assertEqual(codigo, 409)
        self.api("PATCH", f"/studies/{eid}", {"validacion": {"diseno_desde": "2023-01-01", "diseno_hasta": "2023-06-30",
                                                              "criterio": "PF > 1.3 con DD < 5 %", "variantes": 7}})
        codigo, _ = self.api("PATCH", f"/studies/{eid}", {"estado": "Validada", "validacion": {
            "prueba_desde": "2023-05-01", "prueba_hasta": "2023-08-31", "comprobado": True}}, esperado=None)
        self.assertEqual(codigo, 409)                                  # solapa con el diseño
        self.api("PATCH", f"/studies/{eid}", {"estado": "Validada", "validacion": {
            "prueba_desde": "2023-07-01", "prueba_hasta": "2023-12-31", "comprobado": True}})
        det = self.api("GET", f"/studies/{eid}")
        self.assertEqual(det["estado"], "Validada")
        self.assertIn("criterio_fecha", det["validacion"])
        self.assertTrue(any("Muestra pequeña" in a for a in det["avisos"]))   # 37 < 100
        for estado in ("En demo", "Superada"):
            self.api("PATCH", f"/studies/{eid}", {"estado": estado})

    def test_ajuste_swap_sin_borrar_original(self):
        filas = ["Ticket,Type,Volume,Price,Close Price,Profit,Open Time,Close Time,Commission,Swap,Symbol"]
        for i in range(5):
            filas.append(f"{i},buy,1.00,100,101,100,2023.01.0{i + 2} 10:00,2023.01.0{i + 3} 10:00,0,0,MYSYM")
        _, res = self.importar([("Propio_MYSYM_H1.csv", "\n".join(filas).encode())])
        eid = res["creados"][0]["id"]
        det = self.api("GET", f"/studies/{eid}")
        self.assertTrue(det["metricas_calc"]["sin_swap"])
        # Deals importados (cuenta desconocida): el swap a 0 no se achaca al probador
        self.assertTrue(any("Sin swap" in a and "exportación" in a for a in det["avisos"]))
        self.assertFalse(any("probador" in a for a in det["avisos"]))
        self.api("PATCH", f"/studies/{eid}", {"cuenta": "backtest"})
        avisos = self.api("GET", f"/studies/{eid}")["avisos"]
        self.assertTrue(any("Sin swap" in a and "probador" in a for a in avisos))
        r = self.api("POST", f"/studies/{eid}/swap", {"swap_largo": -2.5, "swap_corto": 1})
        self.assertAlmostEqual(r["metricas_ajustadas"]["beneficio_neto"], 500 - 5 * 2.5)
        det = self.api("GET", f"/studies/{eid}")
        self.assertEqual(det["metricas_calc"]["beneficio_neto"], 500)
        self.assertAlmostEqual(det["metricas_ajustadas"]["beneficio_neto"], 487.5)

    def test_coste_manual_guarda_original(self):
        _, res = self.importar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        eid = res["creados"][0]["id"]
        self.api("PATCH", f"/studies/{eid}", {"coste_manual": {"coste": 3.0, "horas": 5}, "coste_original": {"coste": 1.25, "horas": 2}})
        self.api("PATCH", f"/studies/{eid}", {"coste_manual": {"coste": 4.0}})
        cm = self.api("GET", f"/studies/{eid}")["coste_manual"]
        self.assertEqual((cm["coste"], cm["horas"], cm["original_coste"], cm["original_horas"]), (4.0, 5.0, 1.25, 2))

    def test_estudio_manual_y_estado_invalido(self):
        e = self.api("POST", "/studies", {"estrategia": "IdeaNueva", "version": "v0.1", "simbolo": "EURUSD", "timeframe": "M15"})
        self.assertEqual(e["estado"], "Idea")
        codigo, _ = self.api("PATCH", f"/studies/{e['id']}", {"estado": "Ganadora"}, esperado=None)
        self.assertEqual(codigo, 400)

    def test_comparar(self):
        _, res = self.importar([("a.zip", paquete_criterio1()), (INFORME_ES.name, INFORME_ES.read_bytes())])
        ids = {c["estrategia"]: c["id"] for c in res["creados"]}
        r = self.api("GET", "/compare", consulta={"ids": f"{ids['TrendEA']},{ids['Scalper']},{ids['GridBot']}"})
        self.assertEqual(r["mejor_peor"]["profit_factor"], {"mejor": ids["TrendEA"], "peor": ids["GridBot"]})
        self.assertEqual(r["mejor_peor"]["beneficio_neto"]["peor"], ids["GridBot"])
        d = next(x for x in r["deltas"] if x["a"] == ids["TrendEA"] and x["b"] == ids["Scalper"] and x["metrica"] == "profit_factor")
        self.assertAlmostEqual(d["delta"], -0.35)
        self.assertAlmostEqual(d["pct"], -0.35 / 1.65 * 100, places=3)
        self.assertIn("Cambia el símbolo entre los estudios", r["avisos"])
        r2 = self.api("GET", "/compare", consulta={"ids": f"{ids['CruceMedias']},{ids['Breakout']}"})
        self.assertEqual(r2["periodo_comun"]["desde"], "2023-02-03T10:00:00")   # periodo común = el del CSV
        self.assertEqual(r2["periodo_comun"]["metricas"][ids["Breakout"]]["n_operaciones"], 14)
        self.assertLess(r2["periodo_comun"]["metricas"][ids["CruceMedias"]]["n_operaciones"], 37)
        self.assertIsNotNone(r2["tramos"][ids["CruceMedias"]])
        self.assertIn(ids["CruceMedias"], r2["curvas"])
        r3 = self.api("POST", "/compare", {"ids": list(ids.values()) * 2})
        self.assertEqual(len(r3["estudios"]), 12)
        self.assertTrue(any("8 como máximo" in a for a in r3["avisos"]))

    def test_informe_sombra_real_frente_a_backtest(self):
        _, res = self.importar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        bt = res["creados"][0]["id"]
        det = self.api("GET", f"/studies/{bt}")
        ops = det["operaciones_muestra"][:10]
        # Cuenta demo: las mismas 10 operaciones con algo de deslizamiento, una que falta y una que sobra
        filas = ["Ticket,Type,Volume,Price,Close Price,Profit,Open Time,Close Time,Commission,Swap,Symbol"]
        for k, o in enumerate(ops[:-1]):
            px = o["precio_apertura"] + (0.0002 if o["tipo"] == "buy" else -0.0002)
            ben = o["beneficio"] - 2 - (40 if k == 3 else 0)
            filas.append(f"{100 + k},{o['tipo']},0.10,{px:.5f},{o['precio_cierre']:.5f},{ben:.2f},"
                         f"{o['apertura'].replace('-', '.').replace('T', ' ')},{o['cierre'].replace('-', '.').replace('T', ' ')},-0.70,0,EURUSD")
        filas.append("999,buy,0.10,1.07000,1.06000,-100.00,2023.01.20 03:00:00,2023.01.20 05:00:00,-0.70,0,EURUSD")
        _, r2 = self.importar([("Demo_CruceMedias_EURUSD_H1.csv", "\n".join(filas).encode())])
        real = r2["creados"][0]["id"]
        self.api("PATCH", f"/studies/{real}", {"cuenta": "demo", "sombra_de": bt})
        s = self.api("POST", "/shadow", {})
        cruce = s["cruces"][0]
        self.assertEqual(cruce["emparejadas"], 9)
        self.assertEqual(cruce["n_sobran"], 1)
        self.assertGreaterEqual(cruce["n_faltan"], 1)
        self.assertAlmostEqual(cruce["pares"][0]["deslizamiento_entrada"], 0.0002, places=6)
        self.assertTrue(s["alertas"])
        self.assertEqual(s["alertas"][0]["metrica"], "dd_saldo_dinero")
        self.api("POST", "/deviations", {"estudio_id": real, "metrica": "dd_saldo_dinero", "causa": "slippage", "texto": "noticias"})
        s = self.api("POST", "/shadow", {})
        fila = next(f for f in s["cruces"][0]["desviaciones"] if f["metrica"] == "dd_saldo_dinero")
        self.assertEqual((fila["causa"], fila["texto"]), ("slippage", "noticias"))
        # Umbral configurable y persistido
        self.api("POST", "/config", {"umbral_dd": 100})
        self.assertEqual(self.api("GET", "/config")["umbral_dd"], 100)
        self.assertEqual(self.api("POST", "/shadow", {})["alertas"], [])

    def test_versiones_rollback_mejoras_y_plan(self):
        _, res = self.importar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        v = self.api("GET", "/versions", consulta={"estrategia": "CruceMedias"})["versiones"]
        self.assertEqual([x["nombre"] for x in v], ["v2.1"])
        self.assertTrue(v[0]["vigente"])
        self.assertEqual(v[0]["estudios"][0]["id"], res["creados"][0]["id"])
        n = self.api("POST", "/versions", {"estrategia": "CruceMedias", "nombre": "v2.2", "padre_id": v[0]["id"],
                                           "nota": "Filtro ATR", "etiquetas": ["mejor conocida"]})
        self.api("POST", "/versions/rollback", {"id": n["id"], "motivo": "probar"})
        self.api("POST", "/versions/rollback", {"id": v[0]["id"], "motivo": "volver"})
        vs = {x["nombre"]: x for x in self.api("GET", "/versions", consulta={"estrategia": "CruceMedias"})["versiones"]}
        self.assertTrue(vs["v2.1"]["vigente"])
        self.assertFalse(vs["v2.2"]["vigente"])
        self.assertEqual(vs["v2.2"]["etiquetas"], ["mejor conocida"])
        hist = self.api("GET", "/versions")["historial"]
        self.assertEqual(len([h for h in hist if h["accion"] == "rollback"]), 2)
        m = self.api("POST", "/improvements", {"estrategia": "CruceMedias", "titulo": "ATR", "justificacion": "rango"})
        self.api("POST", "/improvements", {"id": m["id"], "estado": "aceptada"})
        self.assertEqual(self.api("GET", "/improvements")["mejoras"][0]["estado"], "aceptada")
        codigo, _ = self.api("POST", "/improvements", {"estrategia": "X", "titulo": "sin justificación"}, esperado=None)
        self.assertEqual(codigo, 400)
        sug = self.api("GET", "/plan/sugerencias")["sugerencias"]
        self.assertEqual(sug[0]["version"], "v2.2")
        p = self.api("POST", "/plan", dict(sug[0]))
        self.api("POST", "/plan", {"id": p["id"], "estado": "hecha"})
        self.assertEqual(self.api("GET", "/plan")["plan"][0]["estado"], "hecha")
        act = self.api("GET", "/activity")["actividad"]
        self.assertTrue(any(a["accion"] == "importacion" for a in act))
        self.assertTrue(any(a["accion"] == "rollback" for a in act))

    def test_salud(self):
        h = self.api("GET", "/health")
        self.assertEqual(h["version"], backend.VERSION)
        self.assertTrue(h["ruta_datos"].endswith("mt5_lab"))
        self.assertIsNotNone(h["espacio_libre"])

    def test_ruta_desconocida(self):
        codigo, _ = self.api("GET", "/nada", esperado=None)
        self.assertEqual(codigo, 404)

    def test_consulta_embebida_en_la_ruta(self):
        self.importar([("a.zip", paquete_criterio1())])
        r = self.api("GET", "/studies?simbolo=GBPUSD&mostrar_descartadas=1")
        self.assertEqual([e["estrategia"] for e in r["estudios"]], ["Scalper"])
        r = self.api("POST", "/studies/xxx", {"_metodo": "PATCH", "estado": "Idea"}, esperado=None)
        self.assertEqual(r[0], 404)

    def test_subida_por_trozos(self):
        data = paquete_criterio1()
        mitad = len(data) // 2
        r = self.api("POST", "/import/upload", {"nombre": "inv.zip", "datos_b64": base64.b64encode(data[:mitad]).decode()})
        self.api("POST", "/import/upload", {"sesion": r["sesion"], "nombre": "inv.zip", "datos_b64": base64.b64encode(data[mitad:]).decode()})
        an = self.api("POST", "/import/analyze", {"sesion": r["sesion"]})
        self.assertEqual(len(an["estudios"]), 5)
        self.api("POST", "/import/cancel", {"sesion": r["sesion"]})
        self.assertEqual(self.n_estudios(), 0)

    def test_importar_carpeta_conserva_subcarpetas_para_emparejar(self):
        """Carpeta elegida/soltada: cada archivo llega con su ruta relativa y se agrupa por subcarpeta."""
        png = b"\x89PNG\r\n\x1a\n"
        archivos = [
            ("inv/trend/TrendEA_v1.2_EURUSD_H1_report.xml", xml_informe("TrendEA_v1.2", "EURUSD", "H1", 1500.0, 1.65, 120, 66)),
            ("inv/trend/captura.png", png + b"trend"),
            ("inv/trend/ideas.md", "# Trend\n\nProbar filtro ATR.".encode("utf-8")),
            ("inv\\scalper\\Scalper_v2_GBPUSD_M15.xml", xml_informe("Scalper_v2", "GBPUSD", "M15", 800.0, 1.30, 410, 230)),
            ("inv\\scalper\\captura.png", png + b"scalper"),          # mismo nombre, otra subcarpeta
            ("../../fuera/Breakout_EURUSD_H1_deals.csv", csv_posiciones(14)),
        ]
        an, res = self.importar(archivos)
        self.assertEqual(len(an["archivos"]), 6)                      # los dos captura.png no se pisan
        self.assertEqual(an["sin_clasificar"], [])
        por_est = {e["estrategia"]: e for e in an["estudios"]}
        self.assertEqual(set(por_est), {"TrendEA", "Scalper", "Breakout"})
        adj = {est: sorted(an["archivos"][c]["ruta_original"] for c in e["adjuntos"]) for est, e in por_est.items()}
        self.assertEqual(adj["TrendEA"], ["inv/trend/captura.png", "inv/trend/ideas.md"])
        self.assertEqual(adj["Scalper"], ["inv/scalper/captura.png"])
        self.assertEqual(adj["Breakout"], [])
        # «..» nunca sobrevive: ni en lo que se muestra ni en disco
        rutas = [a["ruta_original"] for a in an["archivos"].values()]
        self.assertIn("fuera/Breakout_EURUSD_H1_deals.csv", rutas)
        self.assertFalse(any(".." in r.split("/") for r in rutas))
        ids = {c["estrategia"]: c["id"] for c in res["creados"]}
        det = self.api("GET", f"/studies/{ids['TrendEA']}")
        self.assertEqual(sorted(a["nombre_original"] for a in det["archivos"]),
                         ["inv/trend/TrendEA_v1.2_EURUSD_H1_report.xml", "inv/trend/captura.png", "inv/trend/ideas.md"])
        self.assertEqual([n["texto"] for n in det["notas"]], ["# Trend\n\nProbar filtro ATR."])
        base = pathlib.Path(self.tmp).resolve()
        for p in base.rglob("*"):
            self.assertIn(base / "mt5_lab", [p.resolve(), *p.resolve().parents])
        self.assertEqual([p.name for p in base.iterdir()], ["mt5_lab"])


# ---------------------------------------------------------------- la pestaña

ARCHIVOS_PESTANA = ["index.html", "app.css", "app.js", "lib.js", "graficos.js", "worker.js"]


class TestPestana(unittest.TestCase):
    def test_archivos_y_modulo_json(self):
        m = json.loads((AQUI / "modulo.json").read_text(encoding="utf-8"))
        self.assertEqual(m["nombre"], "Laboratorio MT5")
        self.assertEqual(m["icono"], "📈")
        self.assertTrue(m["backend"])
        for f in ARCHIVOS_PESTANA:
            self.assertTrue((AQUI / f).is_file(), f)

    def test_c10_sin_dominios_externos(self):
        for f in ARCHIVOS_PESTANA:
            texto = (AQUI / f).read_text(encoding="utf-8")
            with self.subTest(archivo=f):
                self.assertNotIn("http://", texto)
                self.assertNotIn("https://", texto)
                self.assertNotRegex(texto, r"""\b(src|href|action)\s*=\s*["']?(https?:)?//""")
                self.assertNotRegex(texto, r"""url\(\s*["']?(https?:)?//""")
                self.assertNotRegex(texto, r"""@import""")
                self.assertNotRegex(texto, r"""\bimportScripts\s*\(\s*["'](https?:)?//""")
                self.assertNotRegex(texto, r"""\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon)\s*\(""")

    def test_scripts_relativos(self):
        html = (AQUI / "index.html").read_text(encoding="utf-8")
        srcs = re.findall(r"""<(?:script|link)\b[^>]*\b(?:src|href)\s*=\s*["']([^"']+)""", html)
        self.assertTrue(srcs)
        for s in srcs:
            self.assertTrue((AQUI / s).is_file(), s)

    def test_costes_marcados_como_estimacion(self):
        js = (AQUI / "app.js").read_text(encoding="utf-8")
        self.assertIn("est.", js)

    def test_sin_dialogos_del_navegador(self):
        """En un iframe aislado confirm()/prompt()/alert() pueden estar bloqueados: la pestaña usa su diálogo."""
        for f in ("app.js", "graficos.js", "lib.js"):
            js = (AQUI / f).read_text(encoding="utf-8")
            with self.subTest(archivo=f):
                self.assertNotRegex(js, r"(?<![\w.$])(?:window\.)?(confirm|prompt|alert)\s*\(")
        self.assertIn("function preguntar(", (AQUI / "app.js").read_text(encoding="utf-8"))
        self.assertIn(".modal-fondo", (AQUI / "app.css").read_text(encoding="utf-8"))

    def test_importar_admite_carpetas(self):
        js = (AQUI / "app.js").read_text(encoding="utf-8")
        self.assertIn("webkitdirectory", js)            # elegir una carpeta entera
        self.assertIn("webkitGetAsEntry", js)           # soltar una carpeta
        self.assertIn("webkitRelativePath", js)         # la subcarpeta viaja al backend

    def test_ui_nunca_lanza_tareas_ni_gasta(self):
        js = (AQUI / "app.js").read_text(encoding="utf-8") + (AQUI / "lib.js").read_text(encoding="utf-8")
        rutas = set(re.findall(r"""api\(\s*['"`](/api/[^'"`?]*)""", js))
        self.assertTrue(rutas)
        permitidas = {"/api/tareas", "/api/proyectos", "/api/gasto", "/api/resumen", "/api/modelos"}
        for r in rutas:
            self.assertTrue(r in permitidas or re.match(r"^/api/tareas/\$\{[^}]+\}(/eventos)?$", r), r)
        self.assertNotRegex(js, r"""api\(\s*['"`]\s*(POST|PUT|PATCH|DELETE)""")


@unittest.skipUnless(shutil.which("node"), "node no disponible: se omite la lógica JS")
class TestLogicaJS(unittest.TestCase):
    def correr(self, codigo):
        script = ("const L = require(" + json.dumps(str(AQUI / "lib.js")) + ");\n"
                  "(async () => {\n" + codigo + "\n})().catch(e => { console.error(e); process.exit(1); });")
        r = subprocess.run(["node", "-e", script], capture_output=True, text=True, timeout=60, encoding="utf-8")
        self.assertEqual(r.returncode, 0, r.stderr)
        return json.loads(r.stdout.strip().splitlines()[-1])

    def test_markdown_escapa_html_y_no_carga_enlaces(self):
        r = self.correr("""
          const h = L.markdown('# Título\\n<img src=x onerror=alert(1)>\\n**negrita** y [web](javascript:alert(1)) ![img](a.png)\\n- uno\\n- dos\\n\\n`<b>`');
          console.log(JSON.stringify(h));""")
        self.assertIn("<h1>Título</h1>", r)
        self.assertIn("&lt;img src=x onerror=alert(1)&gt;", r)
        self.assertNotIn("<img", r)
        self.assertNotIn("javascript:", r)
        self.assertIn("<strong>negrita</strong>", r)
        self.assertIn("<li>uno</li>", r)
        self.assertIn("<code>&lt;b&gt;</code>", r)

    def test_c9_puente_weave_caido_usa_copia_obsoleta(self):
        r = self.correr("""
          let guardado = null;
          const cache = { leer: async () => guardado, guardar: async (d) => { guardado = JSON.parse(JSON.stringify(d)); } };
          const ok = async (ruta) => ({ '/api/tareas': [{id: 't1', titulo: 'A', coste_usd: 0.5}], '/api/resumen': {saldo: 10},
                                        '/api/gasto?dias=90': {total: 1, filas: []}, '/api/proyectos': [], '/api/modelos': [] })[ruta];
          const a = await L.cargarWeave(ok, cache, () => '2026-11-25T09:12:00');
          const mal = async (ruta) => { if (ruta === '/api/resumen' || ruta === '/api/tareas') throw new Error('caído'); return ok(ruta); };
          const b = await L.cargarWeave(mal, cache, () => '2026-11-25T10:00:00');
          const nada = async () => { throw new Error('caído'); };
          const c = await L.cargarWeave(nada, { leer: async () => null, guardar: async () => {} }, () => 'x');
          console.log(JSON.stringify({a, b, c}));""")
        self.assertFalse(r["a"]["obsoleto"])
        self.assertTrue(r["b"]["obsoleto"])
        self.assertEqual(sorted(r["b"]["campos_obsoletos"]), ["resumen", "tareas"])
        self.assertEqual(r["b"]["fechas"]["tareas"], "2026-11-25T09:12:00")
        self.assertEqual(r["b"]["datos"]["tareas"][0]["id"], "t1")
        self.assertEqual(r["b"]["datos"]["resumen"]["saldo"], 10)
        self.assertEqual(r["b"]["fechas"]["proyectos"], "2026-11-25T10:00:00")
        self.assertIsNone(r["c"]["datos"]["tareas"])
        self.assertEqual(len(r["c"]["campos_obsoletos"]), 5)

    def test_gasto_por_estudio_y_formatos(self):
        r = self.correr("""
          const tareas = [{id: 't1', coste_usd: 0.5}, {id: 't2', coste_usd: 0.25}];
          console.log(JSON.stringify({
            g: L.gastoEstudio({tareas: ['t1', 't2', 'zz']}, tareas),
            sin: L.gastoEstudio({tareas: []}, tareas),
            usd: L.fmtUSD(0.75), guion: L.fmtNum(null), pct: L.fmtNum(12.345, 2),
            orden: L.ordenar([{a: 2}, {a: null}, {a: 5}], 'a', 'desc').map(x => x.a),
            mp: L.mejorPeor([{id: 'x', v: 1}, {id: 'y', v: 3}], 'v', true),
            dd: L.mejorPeor([{id: 'x', v: 1}, {id: 'y', v: 3}], 'v', false),
            hace: L.frescura('2026-11-25T09:10:00', '2026-11-25T09:12:00', false),
            obs: L.frescura('2026-11-25T09:12:00', '2026-11-25T10:12:00', true),
            col: L.colorDivergente(0.5), ticks: L.ticks(0, 100, 5),
            local: L.ahoraLocal(new Date(2026, 10, 25, 9, 5, 7))
          }));""")
        self.assertEqual(r["local"], "2026-11-25T09:05:07")
        self.assertEqual(r["g"], {"importe": 0.75, "desconocidas": 1})
        self.assertIsNone(r["sin"])
        self.assertIn("est.", r["usd"])
        self.assertEqual(r["guion"], "—")
        self.assertEqual(r["orden"], [5, 2, None])
        self.assertEqual(r["mp"], {"mejor": "y", "peor": "x"})
        self.assertEqual(r["dd"], {"mejor": "x", "peor": "y"})
        self.assertEqual(r["hace"], "datos de Weave: hace 2 min")
        self.assertEqual(r["obs"], "obsoletos: 25/11 09:12")
        self.assertTrue(r["col"].startswith("rgb("))
        self.assertEqual(r["ticks"][0], 0)
        self.assertEqual(r["ticks"][-1], 100)


# ---------------------------------------------------------------- v1.1: backtests propios y almacén

PROPIO_A = (
    "entry_time,exit_time,direction,model,killzone,entry,exit,sl,tps,lots,lot,pnl,r,rr_planned,reason,balance\n"
    "2022-07-12 16:45:00+00:00,2022-07-13 16:30:00+00:00,short,continuation,newyork,1728.62,1728.11,1739.81,"
    "1717.43/1706.25/1695.06,0.04/0.02/0.02,0.08,46.22,0.513,10.0,tp1+be+be,10046.22\n"
    "2022-07-14 03:15:00+00:00,2022-07-14 12:30:00+00:00,long,continuation,,1730.83,1713.76,1736.52,"
    "1725.14/1719.45/1713.76,0.07/0.05/0.05,0.17,-100.00,-1.0,10.0,sl,9946.22\n"
    "2022-07-15 09:00:00+00:00,2022-07-15 11:00:00+00:00,long,reversal,london,1700.00,1710.00,1695.00,"
    "1710/1720/1730,0.10,0.10,100.00,2.0,10.0,tp1,10046.22\n").encode()

PROPIO_B = (
    "entry_t,exit_t,side,lots,entry,exit,reason,points,pnl\n"
    "2020-01-07 16:40:00,2020-01-07 17:00:13,1,0.15,1569.23,1565.97,SL,-3.26,-48.9\n"
    "2020-01-09 03:15:00,2020-01-09 08:23:10,-1,0.18,1558.91,1553.63,TP,5.28,95.04\n").encode()

DEALS_MT5 = (
    "Time,Deal,Symbol,Type,Direction,Volume,Price,Order,Commission,Swap,Profit,Balance,Comment\n"
    "2023.02.03 10:00:00,1,EURUSD,buy,in,0.10,1.10000,11,-0.35,0.00,0.00,10000.00,\n"
    "2023.02.03 18:30:00,2,EURUSD,sell,out,0.10,1.10200,12,-0.35,0.00,20.00,10019.30,\n").encode()


class TestBacktestsPropios(Base):
    def filas(self, datos):
        return backend.filas_csv(backend.decodificar(datos)[0])[0]

    def test_lista_con_long_short_y_saldo(self):
        r = backend.analizar_csv_deals(self.filas(PROPIO_A))
        self.assertTrue(r["propio"])
        self.assertEqual(r["formato"], "posiciones")
        ops = r["operaciones"]
        self.assertEqual([o["tipo"] for o in ops], ["sell", "buy", "buy"])
        self.assertEqual([o["ticket"] for o in ops], ["1", "2", "3"])          # no trae ticket: número de fila
        self.assertEqual(ops[0]["apertura"], "2022-07-12T16:45:00")             # la hora, tal cual
        self.assertEqual(ops[0]["cierre"], "2022-07-13T16:30:00")
        self.assertEqual(ops[0]["volumen"], 0.08)                                # «lot» (total) antes que «lots»
        self.assertEqual(ops[0]["precio_apertura"], 1728.62)
        self.assertEqual(ops[0]["precio_cierre"], 1728.11)
        self.assertEqual(ops[0]["sl"], 1739.81)
        self.assertAlmostEqual(ops[0]["riesgo"], 46.22 / 0.513, places=3)       # riesgo = |beneficio / R|
        self.assertEqual(ops[1]["riesgo"], 100.0)
        self.assertEqual([f["importe"] for f in r["flujos"]], [10000.0])        # depósito = saldo − beneficio
        calc, _curva, _nc = backend.calcular_metricas(ops, None, r["flujos"], r["tiene"])
        self.assertEqual(calc["deposito"], 10000.0)
        self.assertEqual(calc["beneficio_neto"], 46.22)
        texto = " · ".join(r["avisos"])
        for trozo in ("backtest propio", "«direction»", "No trae ticket", "Depósito inicial deducido", "zona horaria"):
            self.assertIn(trozo, texto)

    def test_lista_con_lado_1_y_menos_1(self):
        r = backend.analizar_csv_deals(self.filas(PROPIO_B))
        self.assertEqual([o["tipo"] for o in r["operaciones"]], ["buy", "sell"])
        self.assertEqual([o["volumen"] for o in r["operaciones"]], [0.15, 0.18])
        self.assertEqual(r["flujos"], [])                                       # sin saldo no se inventa depósito
        self.assertEqual(round(sum(o["beneficio"] for o in r["operaciones"]), 2), 46.14)

    def test_volumen_por_tramos_se_suma_si_no_hay_total(self):
        datos = PROPIO_B.replace(b",0.15,", b",0.05/0.05/0.02,")
        r = backend.analizar_csv_deals(self.filas(datos))
        self.assertEqual(r["operaciones"][0]["volumen"], 0.12)
        self.assertIn("Volumen por tramos (a/b/c): se suma", r["avisos"])

    def test_se_importa_como_estudio_de_backtest(self):
        an, res = self.importar([("operaciones_v1.1_m15_cuenta10000.csv", PROPIO_A)])
        self.assertEqual(an["rechazados"], [])
        self.assertEqual(len(an["estudios"]), 1)
        self.assertEqual(an["estudios"][0]["n_operaciones"], 3)
        self.assertTrue(any("backtest propio" in a for a in an["estudios"][0]["avisos"]))
        self.assertEqual(len(res["creados"]), 1)
        self.assertEqual(res["errores"], [])
        con = sqlite3.connect(str(pathlib.Path(self.tmp) / "mt5_lab" / "lab.sqlite3"))
        try:
            self.assertEqual(con.execute("SELECT cuenta FROM estudios").fetchone()[0], "backtest")
        finally:
            con.close()

    def test_lo_de_mt5_no_se_toca(self):
        for nombre, datos in (("deals", DEALS_MT5), ("posiciones", csv_posiciones(4))):
            with self.subTest(nombre):
                filas = self.filas(datos)
                otras, avisos = backend.adaptar_operaciones_propias(filas)
                self.assertIs(otras, filas)
                self.assertEqual(avisos, [])
        r = backend.analizar_csv_deals(self.filas(DEALS_MT5))
        self.assertEqual(r["formato"], "deals")
        self.assertFalse(r["propio"])

    def test_un_lado_que_no_se_entiende_no_se_adivina(self):
        # «direction» con in/out es un CSV de deals incompleto: sigue rechazado, nombrando lo que falta.
        datos = PROPIO_B.replace(b"side", b"direction").replace(b",1,0.15", b",in,0.15").replace(b",-1,0.18", b",out,0.18")
        an = self.analizar([("raro.csv", datos)])
        self.assertEqual(an["estudios"], [])
        self.assertEqual(len(an["rechazados"]), 1)
        self.assertIn("Faltan columnas obligatorias", an["rechazados"][0]["error"])


class TestAlmacenOcupado(Base):
    def db(self):
        return str(pathlib.Path(self.tmp) / "mt5_lab" / "lab.sqlite3")

    def test_se_lee_mientras_otra_importacion_escribe(self):
        self.importar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        escritor = sqlite3.connect(self.db())
        try:
            escritor.execute("PRAGMA cache_spill = OFF")
            escritor.execute("BEGIN IMMEDIATE")              # la transacción larga de una importación
            escritor.execute("UPDATE estudios SET version = version")
            self.assertEqual(self.api("GET", "/health")["version"], backend.VERSION)
            self.assertEqual(len(self.api("GET", "/studies")["estudios"]), 1)
        finally:
            escritor.rollback()
            escritor.close()

    def test_el_esquema_se_ejecuta_una_vez(self):
        self.api("GET", "/health")
        con = sqlite3.connect(self.db())
        try:
            self.assertNotEqual(con.execute("PRAGMA user_version").fetchone()[0], 0)
            self.assertEqual(con.execute("PRAGMA journal_mode").fetchone()[0], "delete")
        finally:
            con.close()
        lab = backend.Lab(self.tmp)   # con la huella puesta, abrir no escribe nada
        try:
            self.assertFalse(lab.con.in_transaction)
            self.assertEqual(lab.con.total_changes, 0)
        finally:
            lab.cerrar()

    def test_base_antigua_sin_huella_se_pone_al_dia(self):
        self.api("GET", "/health")
        con = sqlite3.connect(self.db())
        con.execute("PRAGMA user_version = 0")
        con.execute("DROP TABLE IF EXISTS actividad")
        con.commit()
        con.close()
        self.assertIn("actividad", self.api("GET", "/activity"))   # el esquema volvió a crearla

    def test_confirmar_dos_veces_a_la_vez_se_rechaza(self):
        an = self.analizar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        marca = pathlib.Path(self.tmp) / "mt5_lab" / "raw" / "_staging" / an["sesion"] / ".confirmando"
        marca.write_text("")                                  # otra confirmación de esta sesión está en marcha
        codigo, obj = self.api("POST", "/import/commit", {"sesion": an["sesion"]}, esperado=None)
        self.assertEqual(codigo, 409)
        self.assertIn("ya se está confirmando", obj["error"])
        self.assertTrue(marca.exists())                       # la marca es de la otra: no se toca
        self.assertEqual(self.n_estudios(), 0)
        viejo = marca.stat().st_mtime - 3600                  # quedó de un proceso que murió hace una hora
        os.utime(marca, (viejo, viejo))
        res = self.api("POST", "/import/commit", {"sesion": an["sesion"]})
        self.assertEqual(len(res["creados"]), 1)

    def test_una_confirmacion_que_falla_deja_reintentar(self):
        an = self.analizar([(INFORME_ES.name, INFORME_ES.read_bytes())])
        codigo, _ = self.api("POST", "/import/commit", {"sesion": an["sesion"], "estudios": [{"clave": "no-existe"}]},
                             esperado=None)
        self.assertEqual(codigo, 400)
        self.assertEqual(len(self.api("POST", "/import/commit", {"sesion": an["sesion"]})["creados"]), 1)

    def test_los_rechazados_se_guardan_si_se_pide(self):
        malo = ("malo.csv", csv_posiciones(5, sin=("Profit",)))
        an, res = self.importar([malo], commit={"guardar_rechazados": True})
        self.assertEqual(len(an["rechazados"]), 1)
        self.assertEqual(res["creados"], [])
        self.assertEqual(res["errores"], [])
        self.assertEqual(res["rechazados_guardados"], 1)
        self.assertEqual(len(res["sin_clasificar"]), 1)
        self.assertIn("Rechazado y guardado como adjunto", res["sin_clasificar"][0]["mensaje"])
        self.assertIn("beneficio", res["sin_clasificar"][0]["mensaje"])
        self.assertEqual(self.n_estudios(), 0)
        _, res = self.importar([malo])                        # sin pedirlo, como siempre: no se guarda
        self.assertEqual(res["sin_clasificar"], [])
        self.assertEqual(res["rechazados_guardados"], 0)
        self.assertEqual(len(res["errores"]), 1)

    def test_la_pestana_no_confirma_dos_veces(self):
        js = (AQUI / "app.js").read_text(encoding="utf-8")
        self.assertIn("boton.disabled = true", js)
        self.assertIn("guardar_rechazados: guardarRech", js)


class TestNombresDeducidos(Base):
    CARPETA = "Alfa/M15/2_Backtests_Python/v1.1"

    def test_el_nombre_ya_no_confunde_plataforma_cuenta_ni_ano(self):
        casos = {
            "mt5_trades_alfa_bos_v1.4_xauusd.csv": ("alfa_bos", "v1.4", "XAUUSD", None),
            "mt5_trades_alfa_v1.4_m5_xauusd_2020.csv": ("alfa", "v1.4", "XAUUSD", "M5"),
            "Rapido_eurusd_H1.csv": ("Rapido", "", "EURUSD", "H1"),
            "CruceMedias_v2.1-EURUSD-H1.csv": ("CruceMedias", "v2.1", "EURUSD", "H1"),
            "Tendencia_us30_M5.csv": ("Tendencia", "", "US30", "M5"),
        }
        for nombre, (est, ver, sim, tf) in casos.items():
            with self.subTest(nombre):
                ni = backend.info_desde_nombre(nombre)
                self.assertEqual((ni["estrategia"], ni["version"], ni["simbolo"], ni["timeframe"]), (est, ver, sim, tf))
                self.assertTrue(ni["estrategia_del_nombre"])

    def test_una_palabra_de_seis_letras_no_es_un_simbolo(self):
        for nombre in ("Master_filter_H1.csv", "Gaussian_breaks_M15.csv"):
            with self.subTest(nombre):
                self.assertIsNone(backend.info_desde_nombre(nombre)["simbolo"])

    def test_si_el_nombre_no_dice_la_estrategia_la_dice_la_carpeta(self):
        ni = backend.info_desde_nombre("operaciones_v1.1_m15_cuenta10000.csv")
        self.assertFalse(ni["estrategia_del_nombre"])
        self.assertEqual((ni["version"], ni["timeframe"]), ("v1.1", "M15"))
        for carpeta in (self.CARPETA, "copia.zip/" + self.CARPETA, "Alfa_completo_2026-11-25/" + self.CARPETA,
                        self.CARPETA.replace("/", "\\")):
            with self.subTest(carpeta):
                ni = backend.info_desde_ruta("operaciones_v1.1_m15_cuenta10000.csv", carpeta)
                self.assertEqual(ni["estrategia"], "Alfa")
                self.assertEqual(ni["origen"]["estrategia"], "Alfa")
                self.assertEqual((ni["version"], ni["timeframe"], ni["simbolo"]), ("v1.1", "M15", None))

    def test_la_carpeta_completa_lo_que_falta_y_no_pisa_el_nombre(self):
        ni = backend.info_desde_ruta("operaciones.csv", "Lab/Oro/XAUUSD/H1/v2.3/results")
        self.assertEqual((ni["estrategia"], ni["version"], ni["simbolo"], ni["timeframe"]), ("Oro", "v2.3", "XAUUSD", "H1"))
        ni = backend.info_desde_ruta("Rapido_v1.0_EURUSD_M5.csv", "Lab/Oro/XAUUSD/H1/v2.3")
        self.assertEqual((ni["estrategia"], ni["version"], ni["simbolo"], ni["timeframe"]), ("Rapido", "v1.0", "EURUSD", "M5"))
        self.assertEqual(ni["origen"], {})
        ni = backend.info_desde_ruta("operaciones_cuenta5000.csv", "results/2_Backtests_Python")
        self.assertEqual(ni["estrategia"], "operaciones_cuenta5000")   # nadie lo dice: queda el nombre, como antes

    def test_importacion_con_estrategia_de_la_carpeta_y_simbolo_de_sus_hermanos(self):
        an, res = self.importar([
            (self.CARPETA + "/operaciones_v1.1_m15_cuenta10000.csv", PROPIO_A),
            ("Alfa/Codigo/results/mt5_trades_alfa_v1.4_m5_xauusd_2020.csv", PROPIO_B)])
        por = {e["principal"]: e for e in an["estudios"]}
        a, b_ = por["operaciones_v1.1_m15_cuenta10000.csv"], por["mt5_trades_alfa_v1.4_m5_xauusd_2020.csv"]
        self.assertEqual((a["estrategia"], a["version"], a["simbolo"], a["timeframe"]), ("Alfa", "v1.1", "XAUUSD", "M15"))
        self.assertEqual((b_["estrategia"], b_["version"], b_["simbolo"], b_["timeframe"]), ("Alfa", "v1.4", "XAUUSD", "M5"))
        avisos = " · ".join(a["avisos"])
        self.assertIn("Estrategia tomada de la carpeta «Alfa»", avisos)
        self.assertIn("se propone XAUUSD", avisos)
        self.assertNotIn("se propone", " · ".join(b_["avisos"]))        # este sí lo dice en su nombre
        # Sin elegir nada a mano, lo guardado es lo propuesto.
        con = sqlite3.connect(str(pathlib.Path(self.tmp) / "mt5_lab" / "lab.sqlite3"))
        try:
            filas = sorted(con.execute("SELECT estrategia, version, simbolo, timeframe FROM estudios").fetchall())
        finally:
            con.close()
        self.assertEqual(filas, [("Alfa", "v1.1", "XAUUSD", "M15"), ("Alfa", "v1.4", "XAUUSD", "M5")])
        self.assertEqual(len(res["creados"]), 2)

    def test_sin_hermanos_no_se_inventa_el_simbolo(self):
        an = self.analizar([(self.CARPETA + "/operaciones_v1.1_m15_cuenta10000.csv", PROPIO_A)])
        self.assertEqual(an["estudios"][0]["estrategia"], "Alfa")
        self.assertIsNone(an["estudios"][0]["simbolo"])

    def test_si_los_hermanos_no_coinciden_no_se_propone_simbolo(self):
        an = self.analizar([
            (self.CARPETA + "/operaciones_v1.1_m15_cuenta10000.csv", PROPIO_A),
            ("Alfa/a/trades_alfa_v1.4_xauusd.csv", PROPIO_B),
            ("Alfa/b/trades_alfa_v1.5_eurusd.csv", PROPIO_B.replace(b"0.15", b"0.16"))])
        por = {e["principal"]: e for e in an["estudios"]}
        self.assertIsNone(por["operaciones_v1.1_m15_cuenta10000.csv"]["simbolo"])

    def test_la_estrategia_se_escribe_como_en_el_laboratorio(self):
        self.importar([("Alfa_BOS_v1.0_XAUUSD_M15.csv", PROPIO_A)])
        an = self.analizar([("mt5_trades_alfa_bos_v1.4_xauusd.csv", PROPIO_B)])
        self.assertEqual(an["estudios"][0]["estrategia"], "Alfa_BOS")
        self.assertEqual(an["estudios"][0]["simbolo"], "XAUUSD")

    def test_el_nombre_de_un_informe_no_se_toca(self):
        # La estrategia de un informe sale de su contenido: ni carpeta ni grafías la cambian.
        an = self.analizar([("OtraCosa/v9/" + INFORME_ES.name, INFORME_ES.read_bytes())])
        self.assertEqual((an["estudios"][0]["estrategia"], an["estudios"][0]["version"]), ("CruceMedias", "v2.1"))


if __name__ == "__main__":
    unittest.main()
