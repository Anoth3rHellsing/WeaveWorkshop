/* =====================================================================
   ESCENARIOS · VERTICAL (9:16) Y CLIPS PARA MÓVIL
   Si el lienzo es más alto que ancho (Reels, Shorts, TikTok), la película se dibuja igual, en 3D y a resolución
   completa, pero cada plano se reencuadra: la ventana vertical se desliza dentro del encuadre 16:9 original
   (nunca sale de él, así no aparece decorado sin construir) y busca dónde está la acción: la ventana que reúne a más
   personajes, con ventaja para quien habla. En una pelea se ve el grupo; en una conversación de dos que no caben
   juntos, corta de uno a otro como plano y contraplano.
     · pxBlit anota dónde se dibuja cada sprite de personaje (en pantalla, sin el desplazamiento) y pxDraw quién es;
     · camSet desplaza la imagen (CAM.tx) hacia el encuadre elegido, con las posiciones del pase anterior;
     · en un corte de plano (otros personajes u otra cámara) el fotograma se dibuja dos veces para no
       encuadrar con las posiciones de la escena anterior;
     · quién habla sale de la lista de diálogos que la película pasa a dlgDraw.
   CLIP = {t0, t1, title, film} (lo pone herramientas/video.py): rótulo de gancho al principio y tarjeta final.
   ===================================================================== */
const VERT = { reg: {}, prev: {}, pts: [], prevPts: [], T: 0, TY: 0, k: 1, tx0: 0, ty0: 0, S: [], ci: 0, t: 0, snap: false, cam0: null, camPrev: null, speaker: null, D: null };
/* portrait(): el lienzo es vertical (diálogos, rótulos y clips se miden por el ancho). vertOn(): además hay que reencuadrar,
   porque la película está pensada en 16:9. Una película hecha en vertical (FILM.vertical = true) se compone para 9:16 y no se toca. */
const portrait = () => W < H * .9;
let VNAT = null;
function vertNativo() { if (VNAT !== null) return VNAT; try { return VNAT = !!FILM.vertical; } catch (e) { return false; } }
const vertOn = () => portrait() && !vertNativo();
let CLIP = null;
const pxDrawH = pxDraw;
pxDraw = function (id, f, x, y, z, o = {}) { if (vertOn() && !o.noVert) VERT.reg[id] = [x, y, z]; return pxDrawH(id, f, x, y, z, o); };
const pxBlitH = pxBlit;
pxBlit = function (c, fx, fy, cell, o = {}) { if (vertOn() && !o.noVert) { const h = c.height * Math.max(1, Math.round(cell)) * (o.sq || 1) / U / VERT.k; VERT.pts.push({ x: ((fx - W / 2 - SHX) / U - VERT.T) / VERT.k + VERT.tx0, y: ((fy - H / 2 - SHY) / U - VERT.TY) / VERT.k + VERT.ty0, h }); } return pxBlitH(c, fx, fy, cell, o); };
const camSetH = camSet;
camSet = function (o) {
  camSetH(o); if (!vertOn()) return;
  if (!VERT.cam0) VERT.cam0 = [CAM.x, CAM.z, CAM.zoom];
  vertReframe();
};
/* elige dónde poner la ventana vertical; HW = medio ancho del encuadre 16:9 original en unidades de pantalla.
   Primero, cuánto alejarse: lo justo para que quepan todos (en una pelea, los dos que se pegan), sin que los sprites
   bajen de VERT_ALTO unidades de alto ni pasar de 0,35; en un plano general (sprites pequeños) no se aleja nada.
   Luego, dónde: cada ventana posible puntúa por personajes dentro (+1,5 si está quien habla, +0,5 si acaba de hablar,
   +0,4 si es casi la de antes, para que no salte de un lado a otro) y se centra en lo que abarca su grupo.
   Las posiciones se guardan «en crudo» (sin desplazamiento ni alejamiento). */
const VERT_ALTO = 90;
function vertReframe() {
  const hw = SW / 2, HW = 1000 * 16 / 9 / 2, ww = hw * 1.6;
  const Q = VERT.prevPts.filter(p => Math.abs(p.x) <= HW + 40).sort((a, b) => a.x - b.x), P = Q.map(p => p.x);
  let spk = null; const S = VERT.speaker && VERT.prev[VERT.speaker.who];
  if (S && S[2] - CAM.z > 15) { const x = (S[0] - CAM.x) * PS(S[2]) + CAM.tx; if (Math.abs(x) <= HW + 40) spk = x; }
  VERT.tx0 = CAM.tx; VERT.ty0 = VERT.TY = CAM.ty; VERT.k = 1; VERT.T = CAM.tx;
  const st = VERT.S[VERT.ci] || (VERT.S[VERT.ci] = {}); VERT.ci++;
  let g = null;
  if (P.length || spk !== null) {
    let k = 1;
    if (P.length > 1) { const hs = Q.map(p => p.h).sort((a, b) => a - b), hm = hs[hs.length >> 1]; k = clamp(ww / (P[P.length - 1] - P[0] + 180), clamp(VERT_ALTO / hm, .35, 1), 1); }
    if (spk !== null && !P.some(x => Math.abs(x - spk) < 30)) P.push(spk), P.sort((a, b) => a - b);
    const wk = ww / k, L = Math.max(0, HW - hw / k), bon = VERT.speaker && VERT.speaker.live ? 1.5 : .5, last = st.g ? st.g.c : 0;
    let best = null;
    for (let i = 0; i < P.length; i++) {
      let j = i; while (j + 1 < P.length && P[j + 1] - P[i] <= wk) j++;
      const c = clamp((P[i] + P[j]) / 2, -L, L), inS = spk !== null && spk >= P[i] - 1 && spk <= P[j] + 1;
      const sc = (j - i + 1) + (inS ? bon : 0) + (Math.abs(c - last) < hw * .4 / k ? .9 : 0) - Math.abs(c) * 1e-4;
      if (!best || sc > best.sc) best = { sc, c };
    }
    /* al alejarse, el grupo se queda a la misma altura que en el plano original (el centro entre la cabeza más alta y el pie más bajo) */
    const W0 = Q.filter(p => Math.abs(p.x - best.c) <= wk / 2 + 40), ym = W0.length ? (Math.min(...W0.map(p => p.y - p.h)) + Math.max(...W0.map(p => p.y))) / 2 : (st.g ? st.g.ym : 0);
    g = { c: best.c, lk: Math.log(k), ym };
  }
  vertSmooth(st, g, hw);
  const k = Math.exp(st.b.lk), c = clamp(st.b.c, -Math.max(0, HW - hw / k), Math.max(0, HW - hw / k));
  if (k < .999) { CAM.zoom *= k; CAM.ty = VERT.ty0 * k + st.b.ym * (1 - k); VERT.TY = CAM.ty; }
  CAM.tx = -(c - VERT.tx0) * k; VERT.k = k; VERT.T = CAM.tx;
}
/* la cámara no salta a cada fotograma: el encuadre elegido (g) solo cambia si se mueve más que una zona muerta (los pasos, los
   saltitos y la boca al hablar no la mueven) y como mucho una vez cada 0,4 s (1,2 s si es un corte a otro grupo), y la cámara lo sigue con dos suavizados encadenados (arranca y frena suave).
   Si el encuadre nuevo queda lejos (de un personaje a otro que no cabe con él), corta en vez de barrer: un barrido rápido
   marea más que un corte. Es función del tiempo transcurrido, no de los fotogramas; en un corte de la película o un salto
   de la línea de tiempo se coloca de golpe. */
function vertSmooth(st, g, hw) {
  if (VERT.redo && st.old) Object.assign(st, st.old); else st.old = { t: st.t, gt: st.gt, g: st.g, a: st.a && { ...st.a }, b: st.b && { ...st.b } };
  const t = VERT.t, dt = t - (st.t ?? -1e9); st.t = t; let cut = false;
  if (dt < 0 || dt > .5) st.gt = -1e9;
  const far = g && st.b && Math.abs(g.c - st.b.c) > hw * 1.2 / Math.exp(g.lk);
  if (g && (!st.g || Math.abs(g.c - st.g.c) > 40 || Math.abs(g.lk - st.g.lk) > .08 || Math.abs(g.ym - st.g.ym) > 40) && (VERT.snap || !st.g || t - st.gt >= (far ? 1.2 : .4))) { cut = far; st.g = g; st.gt = t; }
  if (!st.g) st.g = { c: 0, lk: 0, ym: 0 };
  if (VERT.snap || cut || !st.b || dt < 0 || dt > .5) { st.a = { ...st.g }; st.b = { ...st.g }; return; }
  const e = 1 - Math.exp(-dt / .28);
  for (const q of ['c', 'lk', 'ym']) { st.a[q] += (st.g[q] - st.a[q]) * e; st.b[q] += (st.a[q] - st.b[q]) * e; }
}
/* ¿hubo corte? otra cámara ('cam': se recoloca de golpe) u otros personajes ('pts': alguien aparece o se va; se redibuja con
   las posiciones nuevas, pero la cámara sigue suave) respecto al fotograma anterior */
function vertCut() {
  const a = VERT.cam0, b = VERT.camPrev; if (!a || !b) return 'cam';
  if (Math.abs(a[0] - b[0]) > 220 || Math.abs(a[1] - b[1]) > 220 || Math.abs(Math.log(a[2] / b[2])) > .15) return 'cam';
  const p = VERT.pts.map(o => o.x).sort((x, y) => x - y), q = VERT.prevPts.map(o => o.x).sort((x, y) => x - y);
  if (p.length !== q.length) return 'pts';
  for (let i = 0; i < p.length; i++) if (Math.abs(p[i] - q[i]) > 160) return 'pts';
  return false;
}
/* quién habla: la línea en curso; entre dos líneas seguidas se mantiene (0,6 s antes y 1,2 s después), así la cámara no
   se aleja y se acerca en cada pausa */
function vertSpeaker(t) { const D = VERT.D; if (!D) return null; let d = D.find(q => t >= q.t - .3 && t < q.end); if (d) return { who: d.who, live: true }; d = D.find(q => t >= q.t - .6 && t < q.end + 1.2); return d ? { who: d.who, live: false } : null; }
/* ---------- planos que no se reencuadran (títulos): el 16:9 entero, centrado, sobre su propia imagen difuminada ----------
   Se encajan los capítulos llamados «Títulos» y los tramos de FILM.vertFit = [[t0, t1], …]. El difuminado sale de reducir
   la imagen y volver a ampliarla (sin ctx.filter, que no se usa en cada fotograma). */
function vertFitNow(t) {
  for (const [a, b] of FILM.vertFit || []) if (t >= a && t < b) return true;
  const C = FILM.CHAPTERS || [];
  for (let i = 0; i < C.length; i++) if (/^t[ií]tulos$/i.test(C[i][1]) && t >= C[i][0] && t < (C[i + 1] ? C[i + 1][0] : FILM.DUR)) return true;
  return false;
}
let VFIT = null;
function vertFitDraw(t, ticks) {
  const H0 = H, U0 = U, SW0 = SW, h = Math.round(W * 9 / 16);
  H = h; U = H / 1000; SW = W / U;
  try { drawFrameH(t, ticks); } finally { H = H0; U = U0; SW = SW0; }
  if (!VFIT || VFIT.width !== W || VFIT.height !== h) { VFIT = mk(W, h); VFIT.small = mk(Math.ceil(W / 28), Math.ceil(h / 28)); }
  const g = VFIT.getContext('2d'); g.clearRect(0, 0, W, h); g.drawImage(cv, 0, 0, W, h, 0, 0, W, h);
  VFIT.small.getContext('2d').drawImage(VFIT, 0, 0, VFIT.small.width, VFIT.small.height);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  const bw = H0 * 16 / 9; ctx.drawImage(VFIT.small, (W - bw) / 2, 0, bw, H0); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(0, 0, W, H0);
  ctx.drawImage(VFIT, 0, Math.round((H0 - h) / 2)); ctx.restore(); T0();
}
const drawFrameH = drawFrame;
drawFrame = function (t, ticks) {
  if (vertOn() && vertFitNow(t)) { VERT.T = VERT.tx0 = VERT.TY = VERT.ty0 = 0; VERT.k = 1; vertFitDraw(t, ticks); VERT.camPrev = null; VERT.prev = {}; VERT.prevPts = []; }
  else if (vertOn()) {
    VERT.speaker = vertSpeaker(t); VERT.reg = {}; VERT.pts = []; VERT.cam0 = null; VERT.T = VERT.tx0 = VERT.TY = VERT.ty0 = 0; VERT.k = 1; VERT.t = t; VERT.ci = 0; VERT.snap = false;
    drawFrameH(t, ticks);
    const cut = vertCut();
    if (cut) { VERT.prev = VERT.reg; VERT.prevPts = VERT.pts; VERT.reg = {}; VERT.pts = []; VERT.cam0 = null; VERT.T = VERT.tx0 = VERT.TY = VERT.ty0 = 0; VERT.k = 1; VERT.ci = 0; VERT.snap = cut === 'cam'; VERT.redo = true; drawFrameH(t, 0); VERT.snap = VERT.redo = false; }
    VERT.prev = VERT.reg; VERT.prevPts = VERT.pts; VERT.camPrev = VERT.cam0;
  } else drawFrameH(t, ticks);
  if (CLIP) clipDraw(t);
};
/* ---------- rótulos de un clip ---------- */
/* una caja de pixel art centrada: las nb primeras líneas en grande (el título), el resto en pequeño (la película) */
function clipBox(lines, nb, y, p, cols, a) {
  const sz = i => i < nb ? 2 : 1, w = Math.max(...lines.map((s, i) => s.length * 6 * p * sz(i))) + 16 * p, h = lines.reduce((s, _, i) => s + (i < nb ? 20 : 13) * p, 0) + 12 * p, x = Math.round((W - w) / 2);
  const g = ctx; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = a;
  g.fillStyle = 'rgba(0,0,0,.92)'; g.fillRect(x, y, w, h); g.fillStyle = '#fff'; const bd = p * 2; g.fillRect(x, y, w, bd); g.fillRect(x, y + h - bd, w, bd); g.fillRect(x, y, bd, h); g.fillRect(x + w - bd, y, bd, h);
  let yy = y + 7 * p; lines.forEach((s, i) => { pxText(g, s, x + 8 * p, yy, p * sz(i), cols[i] || '#fff'); yy += (i < nb ? 20 : 13) * p; });
  g.restore(); T0();
}
function clipDraw(t) {
  const C = CLIP, v = portrait(), p = Math.max(2, Math.round(Math.min(H / 260, W / (v ? 170 : 300)))), maxc = Math.floor((W * .92 - 16 * p) / (12 * p)), film = C.film ? dlgWrap(C.film, maxc * 2) : [], y = Math.round(H * (v ? .1 : .08));
  if (C.title && t < C.t0 + 3.2) { const L = dlgWrap(C.title.toUpperCase(), maxc); clipBox(L.concat(film), L.length, y, p, L.map(() => '#ffd84a'), clamp((C.t0 + 3.2 - t) / .4)); }
  if (C.t1 && t > C.t1 - 2.4) {
    const L = dlgWrap('EPISODIO COMPLETO', maxc); clipBox(L.concat(film), L.length, y, p, L.map(() => '#7af0d0'), clamp((t - (C.t1 - 2.4)) / .3));
    if (t > C.t1 - .45) fadeTo('#000', (t - (C.t1 - .45)) / .45);
  }
}
