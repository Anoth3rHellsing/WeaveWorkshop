"""Claude Hollywood · Película → MP4 (ventana).

Doble clic en «Convertir a MP4» de la carpeta Claude-Hollywood, o:  python herramientas/convertir-a-mp4.pyw [película.html …]
Elige películas, pulsa «Convertir» y espera: el MP4 queda junto a cada película (o en la carpeta que elijas).
La primera vez, si falta algo, el botón «Instalar lo necesario» lo instala (Playwright, Chromium y un ffmpeg propio).
El trabajo de verdad lo hace video.py; esta ventana solo lo maneja."""
import asyncio, importlib, importlib.util, os, queue, subprocess, sys, threading, time
import tkinter as tk
from tkinter import ttk, filedialog, messagebox

AQUI = os.path.dirname(os.path.abspath(__file__))
PELIS = os.path.normpath(os.path.join(AQUI, '..', 'peliculas'))
sys.path.insert(0, AQUI)
import video   # noqa: E402  (el motor de conversión; no importa Playwright hasta que hace falta)

NOWIN = video.NOWIN
CALIDADES = [('1080p · 30 fps (recomendado)', 1920, 1080, 30), ('1080p · 60 fps (más fluido, tarda el doble)', 1920, 1080, 60), ('1440p · 30 fps (YouTube le da más nitidez)', 2560, 1440, 30), ('Vertical 9:16 · 1080×1920 · 30 fps (Reels, Shorts, TikTok: la cámara sigue a quien habla)', 1080, 1920, 30)]
ACENTO, FONDO, TINTA, SUAVE = '#b8452e', '#16131a', '#f3ede4', '#a59c94'

def abrir(ruta):
    """Abre una carpeta o archivo con el programa del sistema."""
    try:
        if sys.platform == 'win32': os.startfile(ruta)
        elif sys.platform == 'darwin': subprocess.Popen(['open', ruta])
        else: subprocess.Popen(['xdg-open', ruta])
    except Exception as e: messagebox.showerror('No se pudo abrir', str(e))

def mmss(s):
    s = int(max(0, s)); return '%d h %02d min' % (s // 3600, s % 3600 // 60) if s >= 3600 else '%d min %02d s' % (s // 60, s % 60) if s >= 60 else '%d s' % s

class App:
    def __init__(self, root, iniciales):
        self.root, self.q, self.cancel, self.trabajando, self.ultimo = root, queue.Queue(), threading.Event(), False, None
        self.films = {}   # iid → ruta
        root.title('Claude Hollywood · Película → MP4'); root.geometry('800x780'); root.minsize(680, 700); root.configure(bg=FONDO)
        st = ttk.Style(root)
        try: st.theme_use('clam')
        except tk.TclError: pass
        st.configure('.', background=FONDO, foreground=TINTA, fieldbackground='#221d26', **({'font': ('Segoe UI', 10)} if sys.platform == 'win32' else {}))
        st.configure('TLabel', background=FONDO, foreground=TINTA); st.configure('Suave.TLabel', foreground=SUAVE)
        st.configure('Titulo.TLabel', font=('Georgia', 20, 'bold'), foreground=TINTA)
        for w in ('TRadiobutton', 'TCheckbutton'):   # indicador oscuro y el punto/la marca en el color de la casa
            st.configure(w, background=FONDO, foreground=TINTA, indicatorbackground='#221d26', indicatorforeground=ACENTO, upperbordercolor='#6c6470', lowerbordercolor='#6c6470')
            st.map(w, background=[('active', FONDO)], indicatorbackground=[('pressed', '#2c2631'), ('selected', '#221d26')])
        st.configure('TButton', padding=(12, 6), background='#2c2631', foreground=TINTA, bordercolor='#3a3340'); st.map('TButton', background=[('active', '#3a3340'), ('disabled', '#1e1a22')], foreground=[('disabled', '#6c6470')])
        st.configure('Grande.TButton', font=('Segoe UI', 12, 'bold') if sys.platform == 'win32' else ('TkDefaultFont', 12, 'bold'), padding=(22, 10), background=ACENTO, foreground='#fff', bordercolor=ACENTO)
        st.map('Grande.TButton', background=[('active', '#cf5639'), ('disabled', '#4a2a25')])
        st.configure('Treeview', background='#221d26', fieldbackground='#221d26', foreground=TINTA, rowheight=26, bordercolor='#3a3340')
        st.configure('Treeview.Heading', background='#2c2631', foreground=SUAVE, relief='flat'); st.map('Treeview', background=[('selected', '#5a2c24')])
        st.configure('Horizontal.TProgressbar', troughcolor='#221d26', background=ACENTO, bordercolor='#3a3340', lightcolor=ACENTO, darkcolor=ACENTO)

        m = ttk.Frame(root, padding=18); m.pack(fill='both', expand=True); m.columnconfigure(0, weight=1)
        ttk.Label(m, text='Película → MP4', style='Titulo.TLabel').grid(row=0, column=0, sticky='w')
        ttk.Label(m, text='Convierte las películas de Claude Hollywood en vídeo para YouTube. Cada fotograma se dibuja a su tiempo exacto: sale igual que en el navegador.', style='Suave.TLabel', wraplength=700).grid(row=1, column=0, sticky='w', pady=(2, 10))
        self.dep = ttk.Frame(m); self.dep.grid(row=2, column=0, sticky='ew', pady=(0, 8)); self.dep.columnconfigure(0, weight=1)
        self.dep_txt = ttk.Label(self.dep, text='Comprobando lo necesario…', style='Suave.TLabel'); self.dep_txt.grid(row=0, column=0, sticky='w')
        self.dep_btn = ttk.Button(self.dep, text='Instalar lo necesario', command=self.instalar)

        # películas
        f = ttk.Frame(m); f.grid(row=3, column=0, sticky='nsew'); m.rowconfigure(3, weight=1); f.columnconfigure(0, weight=1); f.rowconfigure(0, weight=1, minsize=170)
        self.tv = ttk.Treeview(f, columns=('estado',), show='tree headings', selectmode='extended', height=7)
        self.tv.heading('#0', text='Película', anchor='w'); self.tv.heading('estado', text='Estado', anchor='w'); self.tv.column('#0', width=430); self.tv.column('estado', width=240)
        self.tv.grid(row=0, column=0, sticky='nsew'); sb = ttk.Scrollbar(f, orient='vertical', command=self.tv.yview); sb.grid(row=0, column=1, sticky='ns'); self.tv.configure(yscrollcommand=sb.set)
        bf = ttk.Frame(f); bf.grid(row=1, column=0, columnspan=2, sticky='w', pady=(6, 0))
        ttk.Button(bf, text='Añadir películas…', command=self.anadir).pack(side='left'); ttk.Button(bf, text='Quitar', command=self.quitar).pack(side='left', padx=6)
        ttk.Label(bf, text='Selecciona una o varias (Ctrl/Cmd + clic).', style='Suave.TLabel').pack(side='left', padx=8)

        # opciones
        op = ttk.Frame(m); op.grid(row=4, column=0, sticky='ew', pady=(12, 0)); op.columnconfigure(1, weight=1)
        ttk.Label(op, text='Calidad').grid(row=0, column=0, sticky='nw', padx=(0, 14))
        self.cal = tk.IntVar(value=0); qf = ttk.Frame(op); qf.grid(row=0, column=1, sticky='w')
        for i, (t, *_r) in enumerate(CALIDADES): ttk.Radiobutton(qf, text=t, variable=self.cal, value=i, command=self.refrescar).pack(anchor='w')
        ttk.Label(op, text='Guardar en').grid(row=1, column=0, sticky='nw', padx=(0, 14), pady=(8, 0))
        self.dest = None; df = ttk.Frame(op); df.grid(row=1, column=1, sticky='w', pady=(8, 0))
        self.dest_lbl = ttk.Label(df, text='junto a cada película'); self.dest_lbl.pack(side='left')
        ttk.Button(df, text='Cambiar…', command=self.elegir_dest).pack(side='left', padx=8); ttk.Button(df, text='Junto a la película', command=self.dest_junto).pack(side='left')
        self.son = tk.BooleanVar(value=True); ttk.Checkbutton(op, text='Con sonido', variable=self.son).grid(row=2, column=1, sticky='w', pady=(8, 0))

        # acción y progreso
        ac = ttk.Frame(m); ac.grid(row=5, column=0, sticky='ew', pady=(14, 0)); ac.columnconfigure(2, weight=1)
        self.go = ttk.Button(ac, text='Convertir', style='Grande.TButton', command=self.convertir); self.go.grid(row=0, column=0)
        self.stop = ttk.Button(ac, text='Cancelar', command=self.cancelar, state='disabled'); self.stop.grid(row=0, column=1, padx=8)
        self.abrir_btn = ttk.Button(ac, text='Abrir carpeta del vídeo', command=lambda: self.ultimo and abrir(os.path.dirname(self.ultimo)), state='disabled'); self.abrir_btn.grid(row=0, column=3, sticky='e')
        self.bar = ttk.Progressbar(m, mode='determinate', maximum=1000); self.bar.grid(row=6, column=0, sticky='ew', pady=(12, 2))
        self.estado = ttk.Label(m, text='Elige las películas y pulsa Convertir. Una película de 7 minutos tarda entre 20 y 40 minutos.', style='Suave.TLabel'); self.estado.grid(row=7, column=0, sticky='w')
        self.log = tk.Text(m, height=5, bg='#0f0d12', fg=SUAVE, insertbackground=TINTA, relief='flat', wrap='word', font=('Consolas', 9) if sys.platform == 'win32' else ('Menlo', 10) if sys.platform == 'darwin' else ('Monospace', 9))
        self.log.grid(row=8, column=0, sticky='ew', pady=(10, 0)); self.log.configure(state='disabled')

        # las películas de la carpeta peliculas/ y las que lleguen por la línea de órdenes (arrastrar sobre el lanzador)
        if os.path.isdir(PELIS):
            for fn in sorted(os.listdir(PELIS)):
                if fn.endswith('.html') and not fn.endswith('-artifact.html') and video.compatible(os.path.join(PELIS, fn)) != 'no': self.agregar(os.path.join(PELIS, fn))
        for p in iniciales: self.agregar(os.path.abspath(p), sel=True)
        threading.Thread(target=self.comprobar, daemon=True).start()
        root.after(100, self.bombear); root.protocol('WM_DELETE_WINDOW', self.cerrar)

    # ---------- lista ----------
    def estado_de(self, ruta):
        c = video.compatible(ruta)
        if c == 'no': return 'motor anterior: no se puede'
        mp4 = self.salida(ruta)
        if os.path.exists(mp4): return 'ya tiene MP4 (se rehará)'
        return 'lista' if c == 'si' else 'lista (sin sonido)'
    def agregar(self, ruta, sel=False):
        for iid, r in self.films.items():
            if os.path.samefile(r, ruta):
                if sel: self.tv.selection_add(iid)
                return
        iid = self.tv.insert('', 'end', text=os.path.basename(ruta), values=(self.estado_de(ruta),)); self.films[iid] = ruta
        if sel: self.tv.selection_add(iid)
    def anadir(self):
        fs = filedialog.askopenfilenames(title='Elige una o varias películas', initialdir=PELIS if os.path.isdir(PELIS) else os.path.expanduser('~'), filetypes=[('Películas HTML', '*.html'), ('Todos los archivos', '*.*')])
        for p in fs: self.agregar(p, sel=True)
    def quitar(self):
        for iid in self.tv.selection(): self.tv.delete(iid); self.films.pop(iid, None)
    def elegir_dest(self):
        d = filedialog.askdirectory(title='¿Dónde guardo los MP4?')
        if d: self.dest = d; self.dest_lbl.configure(text=d); self.refrescar()
    def dest_junto(self): self.dest = None; self.dest_lbl.configure(text='junto a cada película'); self.refrescar()
    def refrescar(self):
        if self.trabajando: return
        for iid, r in self.films.items(): self.tv.set(iid, 'estado', self.estado_de(r))
    def salida(self, ruta):
        _, w, h, _f = CALIDADES[self.cal.get()]
        n = os.path.splitext(os.path.basename(ruta))[0] + ('-vertical.mp4' if h > w and not video.es_vertical(ruta) else '.mp4')
        return os.path.join(self.dest or os.path.dirname(ruta), n)

    # ---------- lo necesario ----------
    def comprobar(self):
        falta = []
        if not importlib.util.find_spec('playwright'): falta.append('Playwright')
        elif not self.chromium(): falta.append('Chromium')
        if not video.ffmpeg_exe(): falta.append('ffmpeg')
        self.q.put(('dep', falta))
    def chromium(self):
        try: return asyncio.run(video.chromium_ok())
        except Exception: return False
    def instalar(self):
        if self.trabajando: return
        self.trabajando = True; self.dep_btn.configure(state='disabled'); self.go.configure(state='disabled')
        def run():
            def paso(cmd):
                self.q.put(('log', '$ ' + ' '.join(['python'] + cmd[1:])))
                try:
                    pr = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, errors='replace', **NOWIN)
                    for line in pr.stdout:
                        line = line.strip()
                        if line and '%' not in line[-6:]: self.q.put(('log', line[:200]))
                    return pr.wait() == 0
                except Exception as e: self.q.put(('log', 'error: %s' % e)); return False
            pip = [sys.executable, '-m', 'pip', 'install', '--upgrade', 'playwright', 'imageio-ffmpeg']
            ok = paso(pip) or paso(pip + ['--user'])   # sin permisos de administrador, en la carpeta del usuario
            ok = paso([sys.executable, '-m', 'playwright', 'install', 'chromium']) and ok
            importlib.invalidate_caches(); self.q.put(('instalado', ok))
        threading.Thread(target=run, daemon=True).start()

    # ---------- convertir ----------
    def convertir(self):
        sel = [i for i in self.tv.selection() if video.compatible(self.films[i]) != 'no'] or ([] if self.tv.selection() else [i for i, r in self.films.items() if self.tv.set(i, 'estado').startswith('lista')])
        if not sel: messagebox.showinfo('Nada que convertir', 'Selecciona al menos una película de la lista (o añádela con «Añadir películas…»).'); return
        for iid in sel:
            mp4 = self.salida(self.films[iid])
            if os.path.exists(mp4) and not messagebox.askyesno('Ya existe', '%s ya existe. ¿Lo reemplazo?' % os.path.basename(mp4)): return
        _, w, h, fps = CALIDADES[self.cal.get()]
        trabajos = [(iid, video.opciones(self.films[iid], self.salida(self.films[iid]), w=w, h=h, fps=fps, audio=self.son.get())) for iid in sel]
        self.trabajando = True; self.cancel.clear(); self.go.configure(state='disabled'); self.stop.configure(state='normal'); self.abrir_btn.configure(state='disabled')
        for iid, _o in trabajos: self.tv.set(iid, 'estado', 'en cola')
        threading.Thread(target=self.trabajar, args=(trabajos,), daemon=True).start()
    def trabajar(self, trabajos):
        hechos = 0
        for n, (iid, o) in enumerate(trabajos):
            if self.cancel.is_set(): self.q.put(('fila', iid, 'cancelada')); continue
            self.q.put(('fila', iid, 'convirtiendo…')); t0 = time.time()
            def prog(d, tot, eta, iid=iid, n=n): self.q.put(('prog', iid, n, len(trabajos), d, tot, eta))
            try:
                out = asyncio.run(video.convertir(o, log=lambda s: self.q.put(('log', s)), progreso=prog, cancel=self.cancel, etapa=lambda s, iid=iid, n=n: self.q.put(('etapa', iid, n, len(trabajos), s))))
                if out: hechos += 1; self.ultimo = out; self.q.put(('fila', iid, 'hecha ✓ (%s)' % mmss(time.time() - t0)))
                else: self.q.put(('fila', iid, 'motor anterior: no se puede'))
            except video.Cancelado: self.q.put(('fila', iid, 'cancelada'))
            except Exception as e:
                if self.cancel.is_set(): self.q.put(('fila', iid, 'cancelada'))
                else: self.q.put(('fila', iid, 'error')); self.q.put(('log', 'error: %s' % e))
        self.q.put(('fin', hechos, len(trabajos)))
    def cancelar(self):
        if self.trabajando: self.cancel.set(); self.estado.configure(text='Cancelando… (termina el lote de fotogramas en curso)'); self.stop.configure(state='disabled')
    def cerrar(self):
        if self.trabajando and not messagebox.askyesno('Salir', 'Hay una conversión en marcha. ¿Cancelarla y salir?'): return
        self.cancel.set(); self.root.destroy()

    # ---------- la cola de mensajes del trabajo (todo lo de la ventana pasa en este hilo) ----------
    def escribir(self, s):
        self.log.configure(state='normal'); self.log.insert('end', s + '\n'); self.log.see('end'); self.log.configure(state='disabled')
    def bombear(self):
        try:
            while True:
                m = self.q.get_nowait(); k = m[0]
                if k == 'log': self.escribir(m[1])
                elif k == 'fila' and self.tv.exists(m[1]): self.tv.set(m[1], 'estado', m[2])
                elif k == 'prog':
                    _, iid, n, N, d, tot, eta = m; f = d / tot if tot else 0
                    self.bar['value'] = 1000 * (n + f) / N
                    if self.tv.exists(iid): self.tv.set(iid, 'estado', 'convirtiendo… %d %%' % (100 * f))
                    self.estado.configure(text='Película %d de %d · %d %% · %s' % (n + 1, N, 100 * f, ('quedan ~' + mmss(eta)) if eta is not None else 'preparando (pintando decorados y sonido)…'))
                elif k == 'etapa':
                    _, iid, n, N, txt = m; self.bar['value'] = 1000 * (n + 1) / N
                    if self.tv.exists(iid): self.tv.set(iid, 'estado', 'sonido…' if 'sonido' in txt and 'Uniendo' not in txt else 'uniendo…')
                    self.estado.configure(text='Película %d de %d · %s' % (n + 1, N, txt))
                elif k == 'dep':
                    falta = m[1]
                    if falta: self.dep_txt.configure(text='Falta instalar: %s. Hace falta una sola vez (unos minutos y ~200 MB).' % ', '.join(falta), foreground='#f0b25a'); self.dep_btn.grid(row=0, column=1, sticky='e'); self.go.configure(state='disabled')
                    else: self.dep_txt.configure(text='Todo listo ✓', foreground='#8fcf8a'); self.dep_btn.grid_forget(); self.go.configure(state='normal' if not self.trabajando else 'disabled')
                elif k == 'instalado':
                    self.trabajando = False; self.dep_btn.configure(state='normal')
                    self.escribir('instalación %s' % ('terminada' if m[1] else 'con errores (mira arriba)')); self.dep_txt.configure(text='Comprobando…', foreground=SUAVE)
                    threading.Thread(target=self.comprobar, daemon=True).start()
                elif k == 'fin':
                    self.trabajando = False; self.go.configure(state='normal'); self.stop.configure(state='disabled'); hechos, tot = m[1], m[2]
                    if self.cancel.is_set(): self.estado.configure(text='Cancelado. %d de %d terminadas.' % (hechos, tot))
                    else: self.bar['value'] = 1000; self.estado.configure(text='Listo: %d de %d películas convertidas.' % (hechos, tot))
                    if self.ultimo and hechos: self.abrir_btn.configure(state='normal')
        except queue.Empty: pass
        self.root.after(100, self.bombear)

def main():
    root = tk.Tk()
    # icono: un fotograma rojo con el triángulo de «play»
    ico = tk.PhotoImage(width=32, height=32); ico.put(ACENTO, to=(0, 0, 32, 32)); ico.put(FONDO, to=(3, 3, 29, 29))
    for x in range(11, 24):
        h = int((24 - x) * .62); ico.put(TINTA, to=(x, 16 - h, x + 1, 16 + h + 1))
    root.iconphoto(True, ico)
    App(root, [a for a in sys.argv[1:] if a.lower().endswith('.html')]); root.mainloop()

if __name__ == '__main__':
    main()
