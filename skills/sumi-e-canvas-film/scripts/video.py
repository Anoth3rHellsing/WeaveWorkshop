"""Convierte una película HTML (motor Escenarios) en un MP4 listo para YouTube.

No graba la pantalla: dibuja cada fotograma a su tiempo exacto con drawFrame(t) (la película es función de t),
renderiza el sonido sin conexión con __renderSong y une las dos cosas con ffmpeg. Sale idéntico a verla en el
navegador, sin tirones, aunque el ordenador sea lento.

¿Sin consola? Haz doble clic en «Convertir a MP4» (en la carpeta Claude-Hollywood): abre una ventana que hace lo mismo.

Uso (lo más sencillo: entra en la carpeta de las películas y ejecútalo):
  cd peliculas
  python ../herramientas/video.py                               # convierte TODAS las películas .html de la carpeta
  python ../herramientas/video.py tiembla-fermin.html            # solo esa → tiembla-fermin.mp4 a su lado
Más opciones:
  python video.py ruta/pelicula.html salida.mp4                 # 1080p a 30 fps, toda la película
  python video.py pelicula.html prueba.mp4 --desde 50 --hasta 70  # un tramo
  python video.py pelicula.html salida.mp4 --fps 60 --jobs 4      # 60 fps, cuatro navegadores en paralelo
  python video.py pelicula.html salida.mp4 --w 2560 --h 1440      # 1440p (YouTube le da más bitrate)
  python ../herramientas/video.py --vertical                     # todas en vertical 9:16 (Reels, Shorts, TikTok) → *-vertical.mp4
  python video.py pelicula.html clip.mp4 --vertical --desde 360 --hasta 405 --titulo "Ramiro contra Ramiro"   # un clip con gancho
Para muchos clips a la vez: herramientas/clips.py (lee herramientas/clips.json).

Opciones: --fps (30) · --w/--h (1920×1080) · --vertical (1080×1920: la cámara sigue a quien habla) · --titulo TEXTO (rótulo de gancho
          al empezar y tarjeta «episodio completo» al final; el sonido entra y sale suave) · --desde/--hasta (s) · --jobs (núcleos − 1, máx. 6) · --crf (18; menor = mejor)
          --calidad (calidad JPEG de transferencia, 0,95) · --sin-audio · --chrome RUTA (otro Chromium/Chrome)
Requiere: pip install playwright imageio-ffmpeg  y  python -m playwright install chromium  (o un ffmpeg en el PATH).
Funciona con las películas del motor Escenarios (las que tienen bootFilm: vapor-y-bit, tiembla-fermin…)."""
import asyncio, base64, os, pathlib, shutil, struct, subprocess, sys, tempfile, time

class OtroMotor(Exception): pass   # películas de los motores anteriores: no tienen drawFrame(t) ni bootFilm
class Cancelado(Exception): pass

LAUNCH = ['--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling']
NOWIN = {'creationflags': 0x08000000} if sys.platform == 'win32' else {}   # en Windows, sin ventanas negras de ffmpeg

def opciones(src, out=None, **kw):
    o = {'src': src, 'out': out or os.path.splitext(src)[0] + '.mp4', 'fps': 30, 'w': 1920, 'h': 1080, 'desde': 0.0, 'hasta': None,
         'jobs': max(1, min(6, (os.cpu_count() or 2) - 1)), 'crf': 18, 'calidad': .95, 'audio': True, 'chrome': None, 'titulo': None}
    o.update(kw)
    if es_vertical(src):   # hecha en vertical (9:16): sale siempre en vertical, con el alto que se pida como ancho
        if o['w'] > o['h']: o['w'], o['h'] = o['h'], o['w']
    elif out is None and o['h'] > o['w']: o['out'] = os.path.splitext(src)[0] + '-vertical.mp4'
    return o

def es_vertical(path):
    """¿La película está hecha en vertical? Lo dice su <meta name="formato" content="9:16">."""
    try: return 'name="formato" content="9:16"' in open(path, encoding='utf-8', errors='ignore').read(4000)
    except OSError: return False

def ffmpeg_exe():
    """ffmpeg del sistema o, si no hay, el que trae el paquete imageio-ffmpeg (pip install imageio-ffmpeg)."""
    f = shutil.which('ffmpeg')
    if f: return f
    try:
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception: return None

def compatible(path):
    """Mira el texto del HTML sin abrirlo: 'si' (imagen y sonido), 'mudo' (sin __renderSong) o 'no' (otro motor)."""
    try: s = open(path, encoding='utf-8', errors='ignore').read()
    except OSError: return 'no'
    if 'function bootFilm' not in s or 'function drawFrame' not in s: return 'no'
    return 'si' if '__renderSong' in s else 'mudo'

async def launch(p, o):
    """Chromium de Playwright; si no está la versión que espera, prueba --chrome, $CHROME o los que haya en PLAYWRIGHT_BROWSERS_PATH."""
    cands = [o.get('chrome'), os.environ.get('CHROME')]
    root = os.environ.get('PLAYWRIGHT_BROWSERS_PATH', os.path.expanduser('~/.cache/ms-playwright'))
    if os.path.isdir(root): cands += sorted([os.path.join(root, d, 'chrome-linux', 'chrome') for d in os.listdir(root) if d.startswith('chromium-')], reverse=True)
    try:
        if not o.get('chrome'): return await p.chromium.launch(args=LAUNCH)
    except Exception: pass
    for c in cands:
        if c and os.path.exists(c): return await p.chromium.launch(executable_path=c, args=LAUNCH)
    raise RuntimeError('No encuentro Chromium: instala lo necesario (python -m playwright install chromium) o pasa --chrome RUTA')

async def chromium_ok():
    from playwright.async_api import async_playwright
    async with async_playwright() as p: b = await launch(p, {}); await b.close()
    return True

async def open_film(b, url, w, h, q=''):
    pg = await b.new_page(viewport={'width': w, 'height': h}, device_scale_factor=1)
    errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
    await pg.goto(url + '?t=0' + q)
    if not await pg.evaluate("typeof drawFrame === 'function' && typeof bootFilm === 'function' && typeof window.__seek === 'function' && typeof FILM === 'object'"):
        await pg.close(); raise OtroMotor()
    await pg.wait_for_function('window.__ready === true', timeout=600000)
    # el lienzo a la medida pedida (sin el tope de 1080p del reproductor) y el bucle del reproductor en reposo
    await pg.evaluate('''([w, h]) => { cv.getBoundingClientRect = () => ({ width: w, height: h }); window.devicePixelRatio = 1;
      resize = function () { if (W === w && H === h) return false; W = cv.width = w; H = cv.height = h; U = H / 1000; SW = W / U;
        PAPER = makePaper(W, H); FX = mk(W, H); fx = FX.getContext('2d'); if (typeof POSTPAT2 !== 'undefined') POSTPAT2 = null; if (typeof VIG2 !== 'undefined') VIG2 = null; if (typeof onResize === 'function') onResize(); return true; };
      resize(); READY = false; }''', [w, h])
    return pg, errs

async def video_part(b, url, o, k0, k1, path, prog, idx, ff, encs, cancel, log):
    pg, errs = await open_film(b, url, o['w'], o['h'])
    if o.get('titulo'):   # clip: rótulo de gancho al empezar y tarjeta final (los dibuja el motor, 25_vertical.js)
        await pg.evaluate('c => { CLIP = Object.assign(c, { film: document.title.toUpperCase() }); }', {'t0': o['desde'], 't1': o['_hasta'], 'title': o['titulo']})
    fps, t0 = o['fps'], o['desde']; ticks = max(1, round(60 / fps))
    enc = subprocess.Popen([ff, '-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', str(fps), '-i', '-',
                            '-c:v', 'libx264', '-preset', 'medium', '-crf', str(o['crf']), '-pix_fmt', 'yuv420p', '-r', str(fps), path], stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=open(path + '.log', 'w'), **NOWIN)
    encs.append(enc)
    # calentar medio segundo antes del primer fotograma (telas y física quedan como si viniera de atrás)
    await pg.evaluate('t => { for (let i = 30; i > 0; i--) drawFrame(t - i / 60, 1); }', t0 + k0 / fps)
    k, B = k0, 6
    while k < k1:
        if cancel and cancel.is_set(): raise Cancelado()
        n = min(B, k1 - k)
        frames = await pg.evaluate('''([ts, ticks, q]) => ts.map(t => { drawFrame(t, ticks); return cv.toDataURL('image/jpeg', q).slice(23); })''',
                                   [[t0 + (k + i) / fps for i in range(n)], ticks, o['calidad']])
        for f in frames: enc.stdin.write(base64.b64decode(f))
        k += n; prog[idx] = k - k0
    enc.stdin.close(); await asyncio.to_thread(enc.wait); await pg.close()
    if errs: log('  errores en la página (tramo %d): %s' % (idx, '; '.join(errs[:3])))
    if enc.returncode: raise RuntimeError('ffmpeg falló en el tramo %d: %s' % (idx, open(path + '.log', errors='replace').read().strip()[-400:]))

SEG_AUDIO, PRE_AUDIO, XF_AUDIO = 30.0, 12.0, .05   # tramo, colchón previo y fundido de las uniones (s)

async def audio(b, url, o, dur, path, log, estado, cancel=None):
    """El sonido sin conexión, por tramos: el coste de __renderSong crece con el cuadrado de la duración
    (30 s ≈ 3 s, 120 s ≈ 56 s, una película de 7 min ≈ 12 min de una vez). Cada tramo se renderiza con 12 s de colchón
    previo (las notas que empezaron antes siguen sonando) y las uniones se funden en 50 ms."""
    pg, errs = await open_film(b, url, 640, 360)
    if not await pg.evaluate('typeof window.__renderSong === "function"'): log('  esta película no tiene __renderSong: el vídeo sale sin sonido'); await pg.close(); return False
    sr, t0 = 48000, o['desde']; N = max(1, int(-(-dur // SEG_AUDIO))); xf = int(XF_AUDIO * sr)
    L = [bytearray(), bytearray()]; peak = 0.0
    for i in range(N):
        if cancel and cancel.is_set(): await pg.close(); raise Cancelado()
        estado['audio'] = (i, N)
        a = t0 + i * SEG_AUDIO; e = min(t0 + dur, a + SEG_AUDIO); ra = max(0.0, a - PRE_AUDIO); last = i == N - 1
        n = await pg.evaluate('([a, d, sr]) => window.__renderSong(a, d, sr)', [ra, (e - ra) + (0 if last else XF_AUDIO), sr])
        k0 = int(round((a - ra) * sr)); k1 = min(n, k0 + int(round((e - a) * sr)) + (0 if last else xf))
        for c in (0, 1):
            seg = memoryview(base64.b64decode(await pg.evaluate('([c, i, m]) => window.__songChunk(c, i, m)', [c, k0, k1 - k0]))).cast('h')
            if L[c] and xf:   # fundido: la cola del tramo anterior con la cabeza de este
                prev = memoryview(L[c]).cast('h'); m = len(prev); f = min(xf, len(seg), m)
                for j in range(f): w = j / f; prev[m - f + j] = int(prev[m - f + j] * (1 - w) + seg[j] * w)
                prev.release(); L[c] += seg[f:].tobytes()
            else: L[c] += seg.tobytes()
        peak = max(peak, await pg.evaluate('window.__songPeak'))
    estado['audio'] = (N, N); await pg.close()
    ch = [memoryview(bytes(x)).cast('h') for x in L]; n = min(len(ch[0]), len(ch[1]), int(round(dur * sr)))
    inter = bytearray(n * 4); mv = memoryview(inter).cast('h'); mv[0::2] = ch[0][:n]; mv[1::2] = ch[1][:n]
    with open(path, 'wb') as f:
        f.write(b'RIFF' + struct.pack('<I', 36 + len(inter)) + b'WAVEfmt ' + struct.pack('<IHHIIHH', 16, 1, 2, sr, sr * 4, 4, 16) + b'data' + struct.pack('<I', len(inter)) + inter)
    log('  sonido listo: %.1f s en %d tramos · pico %.2f' % (n / sr, N, peak)); return True

async def convertir(o, log=print, progreso=None, cancel=None, etapa=None):
    """Convierte o['src'] en o['out']. Devuelve la ruta del MP4, o None si la película es de otro motor.
    log(texto) · progreso(hechos, total, segundos_que_quedan) · cancel: objeto con is_set() (threading.Event)
    etapa(texto): en qué está cuando la imagen ya terminó (el sonido y la unión no tienen fotogramas que contar)."""
    from playwright.async_api import async_playwright
    ff = ffmpeg_exe()
    if not ff: raise RuntimeError('Falta ffmpeg: instala lo necesario (pip install imageio-ffmpeg) o pon ffmpeg en el PATH')
    url = pathlib.Path(o['src']).resolve().as_uri(); out = os.path.abspath(o['out'])
    tmp = tempfile.mkdtemp(prefix='video_'); encs = []; t_start = time.time()
    try:
        async with async_playwright() as p:
            b = await launch(p, o)
            try:
                try: pg, _ = await open_film(b, url, 640, 360)
                except OtroMotor: log('%s es de un motor anterior: esta herramienta no puede convertirla' % os.path.basename(o['src'])); return None
                dur_film = await pg.evaluate('FILM.DUR'); await pg.close()
                hasta = min(o['hasta'] if o['hasta'] is not None else dur_film, dur_film); dur = hasta - o['desde']; o['_hasta'] = hasta
                nf = int(round(dur * o['fps'])); J = max(1, min(o['jobs'], nf // (o['fps'] * 2) or 1))
                log('%s → %s · %.1f s · %d×%d a %d fps · %d fotogramas · %d tramos en paralelo' % (os.path.basename(o['src']), os.path.basename(out), dur, o['w'], o['h'], o['fps'], nf, J))
                cuts = [round(nf * j / J) for j in range(J + 1)]; parts = [os.path.join(tmp, 'p%02d.mp4' % j) for j in range(J)]; prog = [0] * J
                estado = {'audio': (0, 1)}
                async def report():
                    last = 0
                    while True:
                        await asyncio.sleep(.5); done = sum(prog); el = time.time() - t_start; eta = (el / done) * (nf - done) if done else None
                        ai, an = estado['audio']; falta_audio = o['audio'] and ai < an
                        if done >= nf and falta_audio:   # la imagen ya está: que se vea que sigue trabajando
                            txt = 'Imagen lista ✓ · terminando el sonido (tramo %d de %d)…' % (ai + 1, an)
                            if etapa: etapa(txt)
                            elif time.time() - last > 10: last = time.time(); log('  ' + txt)
                        elif progreso: progreso(done, nf, eta)
                        elif done and time.time() - last > 10: last = time.time(); log('  %5.1f %% · %d/%d fotogramas · quedan ~%d min' % (100 * done / nf, done, nf, eta / 60))
                rep = asyncio.create_task(report())
                tasks = [video_part(b, url, o, cuts[j], cuts[j + 1], parts[j], prog, j, ff, encs, cancel, log) for j in range(J)]
                wav = os.path.join(tmp, 'audio.wav')
                if o['audio']: tasks.append(audio(b, url, o, dur, wav, log, estado, cancel))
                try: res = await asyncio.gather(*tasks)
                finally: rep.cancel()
                has_audio = o['audio'] and res[-1]
            finally:
                await b.close()
        if progreso: progreso(nf, nf, 0)
        log('  uniendo imagen y sonido…')
        if etapa: etapa('Uniendo imagen y sonido…')
        lst = os.path.join(tmp, 'lista.txt'); open(lst, 'w', encoding='utf-8').write(''.join("file '%s'\n" % q.replace('\\', '/') for q in parts))
        cmd = [ff, '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', lst]
        cmd += ['-i', wav, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest'] if has_audio else ['-c:v', 'copy']
        if has_audio and (o.get('titulo') or o['desde'] > 0 or o.get('hasta') is not None): cmd += ['-af', 'afade=t=in:d=0.25,afade=t=out:st=%.2f:d=0.8' % max(0, dur - .8)]   # un tramo (clip o capítulo): el sonido entra y sale suave
        r = subprocess.run(cmd[:1] + ['-nostdin'] + cmd[1:] + ['-movflags', '+faststart', out], stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True, errors='replace', **NOWIN)
        if r.returncode: raise RuntimeError('ffmpeg no pudo unir el vídeo: %s' % (r.stderr.strip()[-400:] or r.returncode))
        log('listo: %s (%.1f MB, %.1f min de trabajo)' % (out, os.path.getsize(out) / 1e6, (time.time() - t_start) / 60))
        return out
    finally:
        for e in encs:
            if e.poll() is None:
                try: e.kill()
                except Exception: pass
        shutil.rmtree(tmp, ignore_errors=True)

def films_here(vertical=False):
    """Sin argumentos: todas las películas de la carpeta actual (no las variantes -artifact ni las que ya tienen su .mp4)."""
    fs = [f for f in sorted(os.listdir('.')) if f.endswith('.html') and not f.endswith('-artifact.html')]
    if not fs: raise SystemExit('No hay películas .html en esta carpeta (%s)' % os.getcwd())
    todo = []
    for f in fs:
        mp4 = os.path.splitext(f)[0] + ('-vertical.mp4' if vertical and not es_vertical(f) else '.mp4')
        if os.path.exists(mp4): print('ya existe %s: me la salto (bórrala para rehacerla)' % mp4)
        elif compatible(f) == 'no': print('%s es de un motor anterior: me la salto' % f)
        else: todo.append(f)
    return todo

def args(a):
    if a and a[0] in ('-h', '--help'): print(__doc__); sys.exit(0)
    pos = []
    while a and not a[0].startswith('--'): pos.append(a.pop(0))
    kw = {}; i = 0
    while i < len(a):
        k = a[i].lstrip('-')
        if k == 'sin-audio': kw['audio'] = False; i += 1; continue
        if k == 'vertical': kw['w'], kw['h'] = 1080, 1920; i += 1; continue
        v = a[i + 1]; i += 2
        kw[k] = v if k in ('chrome', 'titulo') else float(v) if k in ('desde', 'hasta', 'calidad') else int(v)
    return opciones(pos[0], pos[1] if len(pos) > 1 else None, **kw)

if __name__ == '__main__':
    a = sys.argv[1:]
    try:
        if not a or a[0].startswith('--') and a[0] not in ('-h', '--help'):
            for f in films_here('--vertical' in a): asyncio.run(convertir(args([f] + a)))
        else: asyncio.run(convertir(args(a)))
    except (RuntimeError, KeyboardInterrupt) as e: raise SystemExit(str(e) or 'cancelado')
