"""Genera el fixture ReportTester-CruceMedias_v2.1-EURUSD-H1.html (español, UTF-16 LE con BOM).

Reproduce la estructura del informe HTML del Strategy Tester de MT5: cabecera de ajustes,
bloque de resultados (etiqueta: valor en celdas alternas, números con espacio de miles y
porcentajes entre paréntesis), tabla de órdenes con S / L y tabla de transacciones
(deals in/out con comisión de entrada y salida, swap, un cierre parcial y el depósito).

El resumen se calcula AQUÍ, de forma independiente al backend, con las definiciones de MT5:
operación = cada transacción de salida; su resultado = beneficio + comisiones (entrada
prorrateada + salida) + swap. Se ejecuta a mano: python generar_informe_es.py
"""
from datetime import datetime, timedelta
from pathlib import Path

AQUI = Path(__file__).resolve().parent
SALIDA = AQUI / "ReportTester-CruceMedias_v2.1-EURUSD-H1.html"
DEPOSITO = 10000.0


def lcg(semilla):
    x = semilla
    while True:
        x = (1103515245 * x + 12345) % (2 ** 31)
        yield x / 2 ** 31


def f2(v):
    """10 000.00 / -1 234.56 (formato de MT5)."""
    s = f"{abs(v):,.2f}".replace(",", " ")
    return ("-" if v < 0 else "") + s


def construir():
    r = lcg(20230102)
    t = datetime(2023, 1, 2, 9, 0)
    precio = 1.06500
    deals = [{"t": datetime(2023, 1, 2, 0, 0), "tipo": "balance", "dir": "", "vol": None, "precio": None,
              "orden": "", "com": 0.0, "swap": 0.0, "ben": DEPOSITO, "coment": ""}]
    ordenes = []
    n_orden = 2
    for i in range(36):
        t += timedelta(hours=7 + int(next(r) * 30))
        lado = "buy" if next(r) < 0.55 else "sell"
        vol = 0.10
        entrada = round(precio + (next(r) - 0.5) * 0.004, 5)
        sl = round(entrada - 0.0030 if lado == "buy" else entrada + 0.0030, 5)
        mov = round((next(r) - 0.42) * 0.0090, 5)            # sesgo positivo
        salida = round(entrada + mov if lado == "buy" else entrada - mov, 5)
        if (lado == "buy" and salida < sl) or (lado == "sell" and salida > sl):
            salida = sl
        dur = timedelta(hours=2 + int(next(r) * 40))
        ordenes.append({"t": t, "orden": n_orden, "tipo": lado, "vol": vol, "precio": entrada, "sl": sl,
                        "tp": 0.0, "t2": t, "estado": "filled"})
        deals.append({"t": t, "tipo": lado, "dir": "in", "vol": vol, "precio": entrada, "orden": n_orden,
                      "com": -0.35, "swap": 0.0, "ben": 0.0, "coment": ""})
        n_orden += 1
        cierre_tipo = "sell" if lado == "buy" else "buy"
        cierre_t = t + dur
        noches = (cierre_t.date() - t.date()).days
        partes = [vol] if i != 7 else [0.05, 0.05]            # la operación 8 se cierra en dos partes
        for k, v in enumerate(partes):
            ct = cierre_t + timedelta(minutes=30 * k)
            px = salida if k == len(partes) - 1 else round((entrada + salida) / 2, 5)
            diff = (px - entrada) if lado == "buy" else (entrada - px)
            ben = round(diff * v * 100000, 2)
            swap = round(-0.62 * noches * v / 0.10, 2) if k == len(partes) - 1 else 0.0
            ordenes.append({"t": ct, "orden": n_orden, "tipo": cierre_tipo, "vol": v, "precio": px, "sl": 0.0,
                            "tp": 0.0, "t2": ct, "estado": "filled"})
            deals.append({"t": ct, "tipo": cierre_tipo, "dir": "out", "vol": v, "precio": px, "orden": n_orden,
                          "com": round(-0.35 * v / 0.10, 2), "swap": swap, "ben": ben,
                          "coment": "sl" if px == sl else ""})
            n_orden += 1
        t = cierre_t + timedelta(hours=1)
        precio = salida
    deals.sort(key=lambda d: d["t"])
    return deals, ordenes


def resumen(deals):
    """Cálculo independiente del resumen que imprime el informe."""
    abiertas = {}    # lado -> lista [vol, comision_restante]
    resultados = []
    saldo = 0.0
    for d in deals:
        if d["tipo"] == "balance":
            saldo += d["ben"]
            continue
        if d["dir"] == "in":
            abiertas.setdefault(d["tipo"], []).append([d["vol"], d["com"]])
            continue
        lado = "buy" if d["tipo"] == "sell" else "sell"
        pos = abiertas[lado][0]
        share = pos[1] * d["vol"] / pos[0]
        pos[1] -= share
        pos[0] = round(pos[0] - d["vol"], 8)
        if pos[0] <= 1e-9:
            abiertas[lado].pop(0)
        resultados.append(d["ben"] + d["com"] + share + d["swap"])
    gp = sum(x for x in resultados if x > 0)
    gl = sum(x for x in resultados if x < 0)
    curva = [DEPOSITO]
    for x in resultados:
        curva.append(curva[-1] + x)
    pico, dd, dd_pct, rel, rel_din = curva[0], 0.0, 0.0, 0.0, 0.0
    for v in curva:
        pico = max(pico, v)
        if pico - v > dd:
            dd, dd_pct = pico - v, (pico - v) / pico * 100
        if pico > 0 and (pico - v) / pico * 100 > rel:
            rel, rel_din = (pico - v) / pico * 100, pico - v
    n = len(resultados)
    gan = sum(1 for x in resultados if x > 0)
    return {
        "neto": round(gp + gl, 2), "bruto": round(gp, 2), "perdida": round(gl, 2), "pf": round(gp / abs(gl), 2),
        "esperado": round((gp + gl) / n, 2), "n": n, "gan": gan, "per": n - gan, "win": round(gan / n * 100, 2),
        "dd": round(dd, 2), "dd_pct": round(dd_pct, 2), "rel": round(rel, 2), "rel_din": round(rel_din, 2),
        "abs": round(max(0.0, DEPOSITO - min(curva)), 2), "recup": round((gp + gl) / dd, 2) if dd else 0.0,
        "transacciones": len(deals), "final": round(curva[-1], 2),
        "cortas": sum(1 for d in deals if d["dir"] == "out" and d["tipo"] == "buy"),
        "largas": sum(1 for d in deals if d["dir"] == "out" and d["tipo"] == "sell"),
    }


def html(deals, ordenes, s):
    sharpe, eq_dd, eq_pct = 2.31, round(s["dd"] * 1.18, 2), round(s["dd_pct"] * 1.18, 2)
    filas = []
    def fila(*pares):
        celdas = "".join(f'<td nowrap colspan="3">{a}</td><td nowrap align="left"><b>{b}</b></td>' for a, b in pares)
        filas.append(f'<tr align="right">{celdas}</tr>')
    def ajuste(a, b):
        filas.append(f'<tr align="right"><td nowrap colspan="3">{a}</td><td nowrap colspan="10" align="left"><b>{b}</b></td></tr>')
    def titulo(t):
        filas.append(f'<tr align="left"><td colspan="13"><div style="font: 10pt Tahoma"><b>{t}</b><br></div></td></tr>')
    filas.append('<tr align="center"><td colspan="13"><div style="font: 20pt Tahoma"><b>Informe del Simulador de Estrategias</b></div></td></tr>')
    filas.append('<tr align="center"><td colspan="13"><div style="font: 16pt Tahoma"><b>MetaQuotes-Demo (Build 4410)</b></div></td></tr>')
    titulo("Ajustes")
    ajuste("Experto:", "Experts\\Advisors\\CruceMedias_v2.1.ex5")
    ajuste("Símbolo:", "EURUSD")
    ajuste("Período:", "H1 (2023.01.02 - 2023.06.30)")
    ajuste("Parámetros:", "InpMediaRapida=12")
    for p in ("InpMediaLenta=48", "InpRiesgo=1.0", "InpStopPuntos=300", "InpComentario=cruce medias"):
        filas.append(f'<tr align="right"><td nowrap colspan="3"></td><td nowrap colspan="10" align="left"><b>{p}</b></td></tr>')
    ajuste("Empresa:", "MetaQuotes Ltd.")
    ajuste("Divisa:", "USD")
    ajuste("Depósito inicial:", f2(DEPOSITO))
    ajuste("Apalancamiento:", "1:100")
    titulo("Resultados")
    ajuste("Calidad del historial:", "100%")
    fila(("Barras:", "3 123"), ("Ticks:", "9 871 234"), ("Símbolos:", "1"))
    fila(("Beneficio Neto Total:", f2(s["neto"])), ("Reducción absoluta del balance:", f2(s["abs"])),
         ("Reducción absoluta de la equidad:", f2(round(s["abs"] * 1.1, 2))))
    fila(("Beneficio Bruto:", f2(s["bruto"])), ("Reducción máxima del balance:", f"{f2(s['dd'])} ({s['dd_pct']:.2f}%)"),
         ("Reducción máxima de la equidad:", f"{f2(eq_dd)} ({eq_pct:.2f}%)"))
    fila(("Pérdidas Brutas:", f2(s["perdida"])), ("Reducción relativa del balance:", f"{s['rel']:.2f}% ({f2(s['rel_din'])})"),
         ("Reducción relativa de la equidad:", f"{eq_pct:.2f}% ({f2(eq_dd)})"))
    fila(("Factor de Beneficio:", f"{s['pf']:.2f}"), ("Beneficio Esperado:", f"{s['esperado']:.2f}"), ("Nivel de margen:", "9 512.33%"))
    fila(("Factor de Recuperación:", f"{s['recup']:.2f}"), ("Ratio de Sharpe:", f"{sharpe:.2f}"), ("Z-Score:", "-0.53 (40.39%)"))
    fila(("AHPR:", "1.0011 (0.11%)"), ("Correlación LR:", "0.87"), ("OnTester resultado:", "0"))
    fila(("GHPR:", "1.0010 (0.10%)"), ("Error Estándar LR:", "54.21"), ("", ""))
    fila(("Total de operaciones:", str(s["n"])), ("Posiciones cortas (% rentables):", f"{s['cortas']} (50.00%)"),
         ("Posiciones largas (% rentables):", f"{s['largas']} (55.00%)"))
    fila(("Total de transacciones:", str(s["transacciones"])), ("Operaciones rentables (% del total):", f"{s['gan']} ({s['win']:.2f}%)"),
         ("Operaciones irrentables (% del total):", f"{s['per']} ({100 - s['win']:.2f}%)"))
    fila(("", ""), ("Máximo operación rentable:", "61.20"), ("Máximo operación irrentable:", "-30.70"))
    titulo("Órdenes")
    filas.append('<tr bgcolor="#E5F0FC" align="center"><td nowrap>Fecha/Hora de apertura</td><td>Orden</td><td>Símbolo</td>'
                 '<td>Tipo</td><td colspan="2">Volumen</td><td>Precio</td><td>S / L</td><td>T / P</td><td>Fecha/Hora</td>'
                 '<td>Estado</td><td colspan="2">Comentario</td></tr>')
    for o in ordenes:
        filas.append(f'<tr bgcolor="#FFFFFF" align="right"><td>{o["t"]:%Y.%m.%d %H:%M:%S}</td><td>{o["orden"]}</td><td>EURUSD</td>'
                     f'<td>{o["tipo"]}</td><td colspan="2">{o["vol"]:.2f} / {o["vol"]:.2f}</td><td>{o["precio"]:.5f}</td>'
                     f'<td>{o["sl"]:.5f}</td><td>{o["tp"]:.5f}</td><td>{o["t2"]:%Y.%m.%d %H:%M:%S}</td><td>{o["estado"]}</td>'
                     f'<td colspan="2"></td></tr>')
    titulo("Transacciones")
    filas.append('<tr bgcolor="#E5F0FC" align="center"><td nowrap>Fecha/Hora</td><td>Transacción</td><td>Símbolo</td><td>Tipo</td>'
                 '<td>Dirección</td><td>Volumen</td><td>Precio</td><td>Orden</td><td>Comisión</td><td>Swap</td><td>Beneficio</td>'
                 '<td>Balance</td><td>Comentario</td></tr>')
    saldo = 0.0
    tc = ts = tb = 0.0
    for k, d in enumerate(deals, 1):
        saldo += d["ben"] + d["com"] + d["swap"]
        tc, ts, tb = tc + d["com"], ts + d["swap"], tb + d["ben"]
        vol = f'{d["vol"]:.2f}' if d["vol"] else ""
        px = f'{d["precio"]:.5f}' if d["precio"] else ""
        filas.append(f'<tr bgcolor="#F7F7F7" align="right"><td>{d["t"]:%Y.%m.%d %H:%M:%S}</td><td>{k}</td>'
                     f'<td>{"EURUSD" if d["tipo"] != "balance" else ""}</td><td>{d["tipo"]}</td><td>{d["dir"]}</td>'
                     f'<td>{vol}</td><td>{px}</td><td>{d["orden"]}</td><td>{f2(d["com"])}</td><td>{f2(d["swap"])}</td>'
                     f'<td>{f2(d["ben"])}</td><td>{f2(saldo)}</td><td>{d["coment"]}</td></tr>')
    filas.append(f'<tr align="right"><td colspan="8"></td><td>{f2(tc)}</td><td>{f2(ts)}</td><td>{f2(tb)}</td><td>{f2(saldo)}</td><td></td></tr>')
    cuerpo = "\n".join(filas)
    return f"""<!DOCTYPE html PUBLIC "-//W3C//DTD HTML 4.0 Transitional//EN">
<html>
<head>
<title>Informe del Simulador de Estrategias</title>
<meta name="generator" content="client terminal">
<style type="text/css" media="screen">
td {{ font: 8pt Tahoma,Arial; }}
</style>
</head>
<body topmargin="1" marginheight="1">
<div align="center">
<table cellspacing="1" cellpadding="3" border="0" width="1000">
{cuerpo}
</table>
<img src="ReportTester-CruceMedias_v2.1-EURUSD-H1.png" title="Gráfico" width="820" height="200" border="0" alt="Gráfico">
</div>
</body>
</html>
"""


if __name__ == "__main__":
    deals, ordenes = construir()
    s = resumen(deals)
    SALIDA.write_bytes(b"\xff\xfe" + html(deals, ordenes, s).replace("\n", "\r\n").encode("utf-16-le"))
    for k, v in s.items():
        print(f"{k}: {v}")
