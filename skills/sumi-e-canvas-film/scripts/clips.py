"""Clips para móvil (Reels, YouTube Shorts, TikTok): convierte los tramos de herramientas/clips.json en MP4 verticales.

Cada clip se dibuja en 1080×1920 con la cámara vertical del motor (sigue a quien habla), lleva un rótulo de gancho
al empezar y la tarjeta «episodio completo» al final, y el sonido entra y sale suave. Salen en peliculas/clips/.

Uso:
  python herramientas/clips.py                       # todos los de la lista (se salta los que ya existen)
  python herramientas/clips.py duelo bajada           # solo los que tengan esas palabras en el nombre
  python herramientas/clips.py --horizontal           # los mismos clips en 16:9
  python herramientas/clips.py --fps 60 --jobs 4      # cualquier otra opción de video.py
Para añadir un clip: copia una línea de clips.json y cambia película, desde, hasta y título.
Con el título vacío no se añade rótulo ni tarjeta (los capítulos de «Planta 99» ya traen los suyos)."""
import asyncio, json, os, sys
AQUI = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, AQUI)
import video

def main(a):
    if a and a[0] in ('-h', '--help'): print(__doc__); return
    horiz = '--horizontal' in a; a = [x for x in a if x != '--horizontal']
    filtro = []
    while a and not a[0].startswith('--'): filtro.append(a.pop(0))
    extra = video.args(['x.html'] + a); extra = {k: v for k, v in extra.items() if k not in ('src', 'out', 'w', 'h')}
    pelis = os.path.join(os.path.dirname(AQUI), 'peliculas'); dest = os.path.join(pelis, 'clips'); os.makedirs(dest, exist_ok=True)
    lista = json.load(open(os.path.join(AQUI, 'clips.json'), encoding='utf-8'))['clips']
    for c in lista:
        if filtro and not any(f in c['nombre'] for f in filtro): continue
        out = os.path.join(dest, c['nombre'] + ('-16x9' if horiz else '') + '.mp4')
        if os.path.exists(out): print('ya existe %s: me lo salto (bórralo para rehacerlo)' % os.path.basename(out)); continue
        src = os.path.join(pelis, c['pelicula'])
        if not os.path.exists(src): print('no encuentro %s: me lo salto' % c['pelicula']); continue
        w, h = (1920, 1080) if horiz else (1080, 1920)
        o = video.opciones(src, out, **{**extra, 'w': w, 'h': h, 'desde': float(c['desde']), 'hasta': float(c['hasta']), 'titulo': c['titulo']})
        asyncio.run(video.convertir(o))

if __name__ == '__main__':
    try: main(sys.argv[1:])
    except (RuntimeError, KeyboardInterrupt) as e: raise SystemExit(str(e) or 'cancelado')
