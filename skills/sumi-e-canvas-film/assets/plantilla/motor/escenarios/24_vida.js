/* =====================================================================
   ESCENARIOS · VIDA: paredes sin dientes, espejos, charcos que reflejan, viento, luz que entra por las ventanas y cielo vivo
   (subidos al motor desde «¡Tiembla, Fermín!» y «Al servicio secreto del estanque» para que todas las películas los tengan)
   · texTri / vplaneC / quad3T: superficies en perspectiva con mapeo exacto por triángulos (sin escalones en los bordes);
   · wallHoles / holeReveal: paredes con huecos (puertas, ventanas) y su jamba;
   · mirrorScene: la sala dibujada otra vez reflejada en un plano horizontal (suelos pulidos, agua quieta);
   · reflejoPx / charcoPx: el reflejo de un sprite pixel y un charco que lo recorta, con brillo, borde mojado y ondas;
   · vientoAt / billViento / banderaViento / farolillo: el viento como función de t (ráfagas) y lo que se mueve con él;
   · luzVentana: el haz de una ventana con su mancha en el suelo y el polvo que flota dentro;
   · nubesVivas / bandada: nubes que cruzan el cielo y pájaros que pasan.
   Todo es función del tiempo t: se puede saltar a cualquier instante.
   ===================================================================== */
/* un triángulo de textura: (s, t) en px de la imagen → (x, y) en pantalla, con un pelo de margen para que no se vean costuras */
function texTri(img, s0, t0, s1, t1, s2, t2, x0, y0, x1, y1, x2, y2, quad) {
  const den = (s1 - s0) * (t2 - t0) - (s2 - s0) * (t1 - t0); if (Math.abs(den) < 1e-6) return;
  const a = ((x1 - x0) * (t2 - t0) - (x2 - x0) * (t1 - t0)) / den, c = ((x2 - x0) * (s1 - s0) - (x1 - x0) * (s2 - s0)) / den;
  const b = ((y1 - y0) * (t2 - t0) - (y2 - y0) * (t1 - t0)) / den, d = ((y2 - y0) * (s1 - s0) - (y1 - y0) * (s2 - s0)) / den;
  const e = x0 - a * s0 - c * t0, f = y0 - b * s0 - d * t0, cx = (x0 + x1 + x2) / 3, cy = (y0 + y1 + y2) / 3, g = .9 / U, grow = (x, y) => { const dx = x - cx, dy = y - cy, l = Math.hypot(dx, dy) || 1; return [x + dx / l * g, y + dy / l * g]; };
  const A = grow(x0, y0), B = grow(x1, y1), C = grow(x2, y2);
  ctx.save(); ctx.beginPath(); if (quad) { ctx.moveTo(quad[0][0], quad[0][1]); for (let k = 1; k < quad.length; k++) ctx.lineTo(quad[k][0], quad[k][1]); } else { ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(C[0], C[1]); } ctx.closePath(); ctx.clip();
  ctx.transform(a, b, c, d, e, f);
  const sx = Math.max(0, Math.floor(Math.min(s0, s1, s2)) - 1), sy = Math.max(0, Math.floor(Math.min(t0, t1, t2)) - 1), sw = Math.min(img.width, Math.ceil(Math.max(s0, s1, s2)) + 2) - sx, sh = Math.min(img.height, Math.ceil(Math.max(t0, t1, t2)) + 2) - sy;
  if (sw > 0 && sh > 0) ctx.drawImage(img, sx, sy, sw, sh, sx, sy, sw, sh);
  ctx.restore();
}
/* la textura prefiltrada a lo ancho (mitad, cuarto…): mipmaps de un solo eje para paredes vistas muy de lado (sin moiré) */
function texMipU(T, k) {
  T.mipU = T.mipU || []; if (T.mipU[k]) return T.mipU[k];
  const src = k === 1 ? T.c : texMipU(T, k - 1), c = mk(Math.max(1, src.width / 2), src.height), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, c.width, c.height); return (T.mipU[k] = c);
}
/* pared en perspectiva sin dientes: cada tira son dos triángulos con su mapeo exacto (filas de la textura continuas entre tiras) */
function vplaneC(T, a, b, y0, y1, o = {}) {
  const flat = Math.abs(a[1] - b[1]) < .5; if (flat) { vplane(T, a, b, y0, y1, o); return; }
  const u0 = o.u0 ?? 0, u1 = o.u1 ?? 1, v0 = o.v0 ?? 0, v1 = o.v1 ?? 1, iw = T.c.width, ih = T.c.height;
  /* con la cámara pegada a la pared casi todo queda fuera de cuadro: las tiras se reparten solo en el trozo que se ve
     (si no, las pocas visibles son anchas y el mapeo afín de cada triángulo deja las hiladas en zigzag) */
  if (!o._vis) {
    const K = FOC * CAM.zoom, dx = b[0] - a[0], dz = b[1] - a[1], fAt = X => { const q = (X - CAM.tx) / K, den = dx - q * dz; return Math.abs(den) < 1e-9 ? -1 : (q * (a[1] - CAM.z) - (a[0] - CAM.x)) / den; };
    const fs = [0, 1, fAt(-SW / 2 - 30), fAt(SW / 2 + 30), Math.abs(dz) > 1e-9 ? (CAM.z + 10.5 - a[1]) / dz : -1].filter(f => f >= 0 && f <= 1).sort((p, q) => p - q), vis = f => { const z = a[1] + dz * f; if (z - CAM.z < 10) return false; const X = PJ(a[0] + dx * f, 0, z)[0]; return X > -SW / 2 - 31 && X < SW / 2 + 31; };
    let f0 = 2, f1 = -1; for (let i = 0; i < fs.length - 1; i++) if (fs[i + 1] - fs[i] > 1e-6 && vis((fs[i] + fs[i + 1]) / 2)) { f0 = Math.min(f0, fs[i]); f1 = Math.max(f1, fs[i + 1]); }
    if (f1 < f0) return;
    vplaneC(T, [a[0] + dx * f0, a[1] + dz * f0], [a[0] + dx * f1, a[1] + dz * f1], y0, y1, { ...o, u0: lerp(u0, u1, f0), u1: lerp(u0, u1, f1), _vis: 1 }); return;
  }
  const za = Math.max(CAM.z + 10, a[1]), zb = Math.max(CAM.z + 10, b[1]), n = o.n ?? clamp(Math.ceil(Math.abs(PJ(a[0], 0, za)[0] - PJ(b[0], 0, zb)[0]) / 26), 2, 80);
  if (o.a !== undefined) ctx.globalAlpha = o.a;
  /* tiras del mismo ancho en PANTALLA (no en el mundo): s es la fracción en pantalla y f la del mundo, f = s·za / (zb − s·(zb − za)) */
  const dA = za - CAM.z, dB = zb - CAM.z, fw = s => s * dA / (dB - s * (dB - dA));
  const ov = .3 / n;   // las tiras se solapan un poco: sin costuras
  for (let i = 0; i < n; i++) {
    const f0 = fw(Math.max(0, i / n - ov)), f1 = fw(Math.min(1, (i + 1) / n + ov)), xa = lerp(a[0], b[0], f0), zA = lerp(a[1], b[1], f0), xb = lerp(a[0], b[0], f1), zB = lerp(a[1], b[1], f1);
    if (Math.min(zA, zB) - CAM.z < 8) continue;
    const p0 = PJ(xa, y0, zA), p1 = PJ(xb, y0, zB), p2 = PJ(xa, y1, zA), p3 = PJ(xb, y1, zB);
    if (Math.max(p0[0], p1[0]) < -SW / 2 - 2 || Math.min(p0[0], p1[0]) > SW / 2 + 2) continue;
    /* muy de lado, una tira estrecha en pantalla abarca muchos texeles a lo ancho: se usa la textura prefiltrada a lo ancho */
    const tx = Math.abs(lerp(u0, u1, f1) - lerp(u0, u1, f0)) * iw, k = Math.min(6, Math.max(0, Math.floor(Math.log2(tx / Math.max(.5, Math.abs(p1[0] - p0[0]) * U * 1.3))))), img = k ? texMipU(T, k) : T.c, sc = img.width / iw;
    const s0 = lerp(u0, u1, f0) * iw * sc, s1 = lerp(u0, u1, f1) * iw * sc, t0 = v0 * ih, t1 = v1 * ih;
    /* primero la tira entera con el mapeo del triángulo de abajo, luego el de arriba encima (su borde diagonal mezcla colores casi iguales) */
    texTri(img, s1, t0, s1, t1, s0, t1, p1[0], p1[1], p3[0], p3[1], p2[0], p2[1], [p0, p1, p3, p2]);
    texTri(img, s0, t0, s1, t0, s0, t1, p0[0], p0[1], p1[0], p1[1], p2[0], p2[1]);
  }
  ctx.globalAlpha = 1;
}
/* pared vertical de a a b con huecos rectangulares: holes = [[u0, u1, yTop, yBot]] en cm desde a (u) */
function wallHoles(T, a, b, y0, y1, holes = [], o = {}) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = u => [lerp(a[0], b[0], u / L), lerp(a[1], b[1], u / L)], v = y => (y - y0) / (y1 - y0), flat = Math.abs(a[1] - b[1]) < .5;
  const piece = (u0, u1, ya, yb) => { if (u1 - u0 < .5 || yb - ya < .5) return; vplaneC(T, at(u0), at(u1), ya, yb, { u0: u0 / L, u1: u1 / L, v0: v(ya), v1: v(yb), n: o.n }); };
  let u = 0; for (const [h0, h1, ht, hb] of holes.slice().sort((p, q) => p[0] - q[0])) { piece(u, h0, y0, y1); piece(h0, h1, y0, ht); piece(h0, h1, hb, y1); u = h1; }
  piece(u, L, y0, y1);
}
/* jamba (grosor del muro) de un hueco en una pared x = const o z = const */
function holeReveal(kind, c, h0, h1, ht, hb, depth, col) {
  const F = (pts, k) => { const P = poly3(pts); if (P) { ctx.fillStyle = cssc(shc(col, k)); ctx.fill(P); } };
  if (kind === 'z') { const z = c, z2 = c + depth; F([[h0, ht, z], [h0, ht, z2], [h0, hb, z2], [h0, hb, z]], -.35); F([[h1, ht, z], [h1, ht, z2], [h1, hb, z2], [h1, hb, z]], -.2); F([[h0, ht, z], [h1, ht, z], [h1, ht, z2], [h0, ht, z2]], -.5); }
  else { const x = c, x2 = c + depth; F([[x, ht, h0], [x2, ht, h0], [x2, hb, h0], [x, hb, h0]], -.3); F([[x, ht, h1], [x2, ht, h1], [x2, hb, h1], [x, hb, h1]], -.15); F([[x, ht, h0], [x2, ht, h0], [x2, ht, h1], [x, ht, h1]], -.45); }
}
/* cuadrilátero 3D con textura (A arriba-izq, B arriba-der, C abajo-der, D abajo-izq): rejilla de triángulos con mapeo exacto
   en cada uno (bóvedas, superficies inclinadas). nu × nv según su tamaño en pantalla */
function quad3T(T, A, B, C, D, o = {}) {
  const iw = T.c.width, ih = T.c.height, P = (u, v) => { const top = [lerp(A[0], B[0], u), lerp(A[1], B[1], u), lerp(A[2], B[2], u)], bot = [lerp(D[0], C[0], u), lerp(D[1], C[1], u), lerp(D[2], C[2], u)]; return [lerp(top[0], bot[0], v), lerp(top[1], bot[1], v), lerp(top[2], bot[2], v)]; };
  const nu = o.nu ?? 8, nv = o.nv ?? 8, u0 = o.u0 ?? 0, u1 = o.u1 ?? 1, v0 = o.v0 ?? 0, v1 = o.v1 ?? 1;
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = P(i / nu, j / nv), b = P((i + 1) / nu, j / nv), c = P((i + 1) / nu, (j + 1) / nv), d = P(i / nu, (j + 1) / nv);
    if (Math.min(a[2], b[2], c[2], d[2]) - CAM.z < 10) continue;
    const pa = PJ(...a), pb = PJ(...b), pc = PJ(...c), pd = PJ(...d);
    if (Math.max(pa[0], pb[0], pc[0], pd[0]) < -SW / 2 || Math.min(pa[0], pb[0], pc[0], pd[0]) > SW / 2 || Math.max(pa[1], pb[1], pc[1], pd[1]) < -520 || Math.min(pa[1], pb[1], pc[1], pd[1]) > 520) continue;
    const s0 = lerp(u0, u1, i / nu) * iw, s1 = lerp(u0, u1, (i + 1) / nu) * iw, t0 = lerp(v0, v1, j / nv) * ih, t1 = lerp(v0, v1, (j + 1) / nv) * ih;
    texTri(T.c, s1, t0, s1, t1, s0, t1, pb[0], pb[1], pc[0], pc[1], pd[0], pd[1], [pa, pb, pc, pd]);
    texTri(T.c, s0, t0, s1, t0, s0, t1, pa[0], pa[1], pb[0], pb[1], pd[0], pd[1]);
  }
}
/* ---------- espejo de agua: la sala se vuelve a dibujar reflejada en el plano y = yP ----------
   La cámara se refleja (CAM.y → 2·yP − CAM.y) y la imagen se voltea alrededor de su horizonte (ty): así cada punto cae
   donde caería su reflejo con la perspectiva correcta. Solo vale para lo que se dibuja con la transformación del lienzo
   (paredes, suelos, bóvedas, sprites con bill); los personajes pixel se reflejan aparte (pxReflect). */
const MIR = { on: 0 };
const T0base = T0;
T0 = function (g = ctx) { if (MIR.on && g === ctx) g.setTransform(U, 0, 0, -U, W / 2 + SHX, H / 2 + SHY + 2 * CAM.ty * U); else T0base(g); };
function mirrorScene(yP, fn) { const cy = CAM.y, D = DLIST; CAM.y = 2 * yP - cy; MIR.on = 1; T0(); DLIST = []; try { fn(); flush(); } finally { DLIST = D; MIR.on = 0; CAM.y = cy; T0(); } }
/* ---------- reflejos ---------- */
/* reflejo de un sprite ya hecho (filas invertidas y onduladas), en px de pantalla; c = lienzo, cell = tamaño de la celda */
function reflejoPx(c, cell, fx, fy, t, o = {}) {
  cell = Math.max(1, Math.round(cell)); const sx = o.flip ? -1 : 1, cx = (c.foot ?? c.width / 2) + .5, sq = o.sq || 1;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = o.a ?? .5;
  for (let r = 0; r < c.height; r++) { const off = Math.round(Math.sin(t * 3.4 + r * .9) * (o.amp ?? .5)) * cell, dy = fy + (c.height - 1 - r) * cell * sq + (o.up ?? 0);
    ctx.save(); ctx.translate(Math.round(fx - cx * cell * sx) + off, Math.round(dy)); ctx.scale(sx, 1); ctx.drawImage(c, 0, r, c.width, 1, 0, 0, c.width * cell, Math.ceil(cell * sq)); ctx.restore(); }
  ctx.restore(); T0();
}
/* quién se refleja: un personaje del elenco en (x, y, z) */
const reflDe = (id, f, x, y, z, flip, a) => ({ c: elencoCanvas(id, f), cell: pxCell(id, z), x, y, z, flip, a });
/* un charco: P = [x, z, rx, rz]; o.sky = [color de arriba, color de abajo] (lo que refleja), o.refl (lista de reflDe), o.rip (instantes
   de las ondas), o.wet (borde mojado), o.y (altura del suelo). Lo que refleja se recorta a la forma del charco. */
function charcoPx(t, P, o = {}) {
  const [x, z, rx, rz] = P, yy = (o.y ?? 0) - .4, pts = Array.from({ length: 30 }, (_, i) => { const a = i / 30 * TAU, w = 1 + .12 * Math.sin(a * 3 + x) + .08 * Math.sin(a * 5 + z); return [x + Math.cos(a) * rx * w, yy, z + Math.sin(a) * rz * w]; }), Q = poly3(pts);
  if (!Q) return; const a = PJ(x, yy, z - rz), b = PJ(x, yy, z + rz), sky = o.sky || [[120, 150, 200], [230, 210, 200]];
  ctx.save(); const g = ctx.createLinearGradient(0, b[1], 0, a[1]); g.addColorStop(0, cssc(sky[0], o.a ?? 1)); g.addColorStop(1, cssc(sky[1], o.a ?? 1)); ctx.fillStyle = g; ctx.fill(Q);
  ctx.clip(Q); if (o.mirror) { ctx.save(); o.mirror(); ctx.restore(); }
  for (const r of o.refl || []) { if (Math.abs(r.x - x) > rx + 40 || r.z - z < -10 || r.z - z > 260) continue; const [fx, fy] = pxFoot(r.x, 0, r.z), up = Math.round((r.y || 0) * PS(r.z) * U); reflejoPx(r.c, r.cell, fx, fy + up, t, { flip: r.flip, a: (r.a ?? 1) * .55, sq: r.sq }); }
  if (o.lights) for (const [lx, ly, lz, col] of o.lights) { const q = PJ(lx, -ly + (o.y ?? 0) * 2, lz), s = PS(lz); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const gr = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 40 * s); gr.addColorStop(0, cssc(col, .7)); gr.addColorStop(1, cssc(col, 0)); ctx.fillStyle = gr; ctx.fillRect(q[0] - 40 * s, q[1] - 60 * s, 80 * s, 120 * s); ctx.restore(); }
  ctx.restore(); T0();
  ctx.save(); ctx.strokeStyle = `rgba(255,246,230,${o.glint ?? .4})`; ctx.lineWidth = Math.max(1, 1.6 * PS(z)); for (let k = 0; k < 2; k++) { const p = PJ(x - rx * (.5 - k * .3), yy - .1, z - rz * (.2 - k * .3)), w = rx * (.3 - k * .1) * PS(z); ctx.beginPath(); ctx.moveTo(p[0] - w, p[1]); ctx.lineTo(p[0] + w, p[1]); ctx.stroke(); }
  ctx.strokeStyle = `rgba(40,36,44,${o.wet ?? .3})`; ctx.lineWidth = Math.max(1, 2 * PS(z)); ctx.stroke(Q);
  for (const r0 of o.rip || []) { const u = (t - r0) / 1.4; if (u < 0 || u > 1) continue; for (const k of [0, .3]) { const v = clamp(u - k); if (v <= 0) continue; const R = poly3(Array.from({ length: 24 }, (_, i) => { const a2 = i / 24 * TAU; return [x + Math.cos(a2) * rx * v, yy - .1, z + Math.sin(a2) * rz * v]; })); if (R) { ctx.strokeStyle = `rgba(240,248,255,${.6 * (1 - v)})`; ctx.lineWidth = Math.max(1, 1.4 * PS(z)); ctx.stroke(R); } } }
  if (o.rain) for (let i = 0; i < 4; i++) { const ph = ((t * 1.3 + hsh(i, x)) % 1), cx = x + (hsh(i, z) - .5) * rx * 1.4, cz = z + (hsh(i + 3, z) - .5) * rz * 1.2, R = poly3(Array.from({ length: 16 }, (_, k) => { const a2 = k / 16 * TAU; return [cx + Math.cos(a2) * 26 * ph, yy - .1, cz + Math.sin(a2) * 10 * ph]; })); if (R) { ctx.strokeStyle = `rgba(230,240,255,${.5 * (1 - ph) * o.rain})`; ctx.lineWidth = 1; ctx.stroke(R); } }
  ctx.restore();
}
/* ---------- viento ---------- */
/* fuerza del viento en x (positiva hacia la derecha): una base, ráfagas lentas que viajan por el escenario y temblor */
const VIENTO = { base: .25, gust: .6, dir: 1 };
function vientoAt(t, x = 0) { return VIENTO.dir * (VIENTO.base + VIENTO.gust * Math.max(0, .5 + .5 * Math.sin(t * .6 - x * .0006) + .5 * N2(t * .4 - x * .0004, 7))) ; }
/* un sprite de pie (árbol, arbusto, junco) que se dobla con el viento: se dibuja en tiras horizontales y cada tira se desplaza
   más cuanto más alta (curva cuadrática) y tiembla un poco; o.amp (cm en la copa), o.k (escala), o.rigid (0…1 el tronco no se mueve) */
function billViento(S, x, y, z, t, o = {}) {
  if (z - CAM.z < 10) return; const s = PS(z) * (o.k ?? 1), p = PJ(x, y, z), b = S.box, wd = (b[2] - b[0]) * s; if (p[0] + b[2] * s < -SW / 2 - 40 || p[0] + b[0] * s > SW / 2 + 40) return;
  const n = o.n ?? 12, hh = b[3] - b[1], w = vientoAt(t, x) * (o.amp ?? 22), fl = Math.sin(t * (2.4 + hsh(x, 1)) + x) * (o.amp ?? 22) * .12;
  if (o.a !== undefined) ctx.globalAlpha = o.a;
  for (let i = 0; i < n; i++) { const v0 = i / n, v1 = (i + 1) / n, sy0 = v0 * S.c.height, sh = S.c.height / n + .6, hgt = 1 - (v0 + v1) / 2, bend = Math.pow(Math.max(0, hgt - (o.rigid ?? .15)), 2) * (w + fl * Math.sin(t * 5 + i));
    ctx.drawImage(S.c, 0, sy0, S.c.width, Math.min(sh, S.c.height - sy0), p[0] + b[0] * s + bend * s, p[1] + (b[1] + v0 * hh) * s, wd, hh / n * s + .6); }
  ctx.globalAlpha = 1;
}
/* bandera o banderín en un mástil (en el plano z): ondea con el viento */
function banderaViento(t, x, y, z, w, h, col, o = {}) { const s = PS(z), n = 10, wv = clamp(.35 + vientoAt(t, x) * .9, .2, 1.4), pts = [];
  for (let i = 0; i <= n; i++) { const u = i / n, wave = Math.sin(t * 6 * wv - u * 5 + x) * h * .18 * u * wv; pts.push(PJ(x + u * w * Math.min(1, wv) * VIENTO.dir, y + wave + (1 - Math.min(1, wv)) * u * h * .6, z)); }
  ctx.fillStyle = cssc(col); ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = n; i >= 0; i--) ctx.lineTo(pts[i][0], pts[i][1] + h * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.beginPath(); for (let i = 0; i <= n; i += 2) { const p = pts[i]; ctx.rect(p[0], p[1], 2 * s, h * s); } ctx.fill(); if (o.pole !== false) { const a = PJ(x, y - 10, z), c = PJ(x, y + (o.pole ?? 300), z); ctx.strokeStyle = 'rgb(70,66,70)'; ctx.lineWidth = Math.max(1, 3 * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); } }
/* farolillo colgado de un hilo: se mece con el viento; o.L (largo del hilo), o.on (luz) */
function farolillo(t, x, y, z, col, o = {}) { const L = o.L ?? 30, ang = Math.sin(t * 1.8 + x * .01) * .12 + vientoAt(t, x) * .18, s = PS(z), top = PJ(x, y, z), bx = x + Math.sin(ang) * L, by = y + Math.cos(ang) * L, p = PJ(bx, by, z), r = (o.r ?? 9) * s;
  ctx.strokeStyle = 'rgba(40,36,40,.8)'; ctx.lineWidth = Math.max(.6, s); ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(p[0], p[1]); ctx.stroke();
  ctx.save(); ctx.translate(p[0], p[1] + r); ctx.rotate(ang); ctx.fillStyle = cssc(col); ctx.beginPath(); ctx.ellipse(0, 0, r * .8, r, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(-r * .25, -r * .3, r * .2, r * .45, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgb(60,50,50)'; ctx.fillRect(-r * .4, -r * 1.1, r * .8, r * .25); ctx.restore();
  if ((o.on ?? 1) > .02) { LGF(p[0], p[1] + r, r * 2.4, col.join(','), .6 * (o.on ?? 1)); LGT(p[0], p[1] + r, r * 9, col.join(','), .18 * (o.on ?? 1)); } }
/* ---------- luz que entra por una ventana ----------
   o.pts: las 4 esquinas del hueco en 3D (arriba-izq, arriba-der, abajo-der, abajo-izq); o.dir: hacia dónde viaja la luz
   ([dx, dy, dz], dy > 0 baja); o.col, o.a (fuerza), o.dust (motas), o.y (altura del suelo). Pinta la mancha en el suelo,
   el haz en el aire (cuatro caras tenues) y el polvo que brilla dentro. */
function luzVentana(t, o) {
  const P = o.pts, d = o.dir, fy = o.y ?? 0, col = o.col || [255, 226, 170], A = (o.a ?? .2) * (1 + .06 * Math.sin(t * .7)), hit = q => { const k = (fy - q[1]) / d[1]; return [q[0] + d[0] * k, fy - .4, q[2] + d[2] * k]; }, F = P.map(hit);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  const Q = poly3(F); if (Q) { const c0 = PJ(...F[3]), c1 = PJ(...F[0]), g = ctx.createLinearGradient(c0[0], c0[1], c1[0], c1[1]); g.addColorStop(0, cssc(col, A * 1.3)); g.addColorStop(1, cssc(col, A * .6)); ctx.fillStyle = g; ctx.fill(Q);
    if (o.bars) { ctx.globalCompositeOperation = 'destination-out'; } }
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, S = poly3([P[i], P[j], F[j], F[i]]); if (!S) continue; const a = PJ(...P[i]), b = PJ(...F[i]), g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, cssc(col, A * .35)); g.addColorStop(1, cssc(col, A * .05)); ctx.fillStyle = g; ctx.fill(S); }
  const n = o.dust ?? 50; for (let i = 0; i < n; i++) { const u = hsh(i, 1), v = hsh(i, 2), w = (hsh(i, 3) + t * .01 * (hsh(i, 4) - .5)) % 1, top = [lerp(P[0][0], P[1][0], u), lerp(P[0][1], P[3][1], v), lerp(P[0][2], P[1][2], u)], k = (fy - top[1]) / d[1] * Math.abs(w),
      q = [top[0] + d[0] * k + Math.sin(t * .4 + i) * 8, top[1] + d[1] * k + Math.sin(t * .3 + i * 2) * 6, top[2] + d[2] * k], p = PJ(...q), s = PS(q[2]), fl = .5 + .5 * Math.sin(t * 2.2 + i * 1.7); if (q[2] - CAM.z < 20) continue; ctx.fillStyle = cssc(col, .5 * fl * Math.min(1, A * 4)); ctx.fillRect(p[0] - 1.3 * s, p[1] - 1.3 * s, 2.6 * s, 2.6 * s); }
  ctx.restore();
}
/* ---------- cielo vivo (en pantalla) ---------- */
/* nubes que cruzan despacio una franja del cielo: o.y0, o.y1 (fracción de H), o.n, o.col, o.a, o.speed (px/s a 1080), o.seed */
function nubesVivas(t, o = {}) { const n = o.n ?? 6, col = o.col || [255, 255, 255], sp = (o.speed ?? 14) * H / 1080, span = W + 700;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if (o.clip) { ctx.beginPath(); ctx.rect(...o.clip); ctx.clip(); }
  for (let i = 0; i < n; i++) { const sd = (o.seed ?? 1) * 31 + i, x = ((hsh(sd, 1) * span + t * sp * (.6 + hsh(sd, 2) * .8)) % span) - 350, y = H * lerp(o.y0 ?? .05, o.y1 ?? .3, hsh(sd, 3)), w = H * (.12 + hsh(sd, 4) * .14) * (o.k ?? 1);
    for (let k = 0; k < 7; k++) { const px = x + (hsh(sd, 10 + k) - .5) * w * 1.6, py = y + (hsh(sd, 20 + k) - .7) * w * .35, r = w * (.25 + hsh(sd, 30 + k) * .3), g = ctx.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, cssc(col, (o.a ?? .5) * .9)); g.addColorStop(.6, cssc(col, (o.a ?? .5) * .45)); g.addColorStop(1, cssc(col, 0)); ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2); }
    if (o.shade) { const g = ctx.createLinearGradient(0, y, 0, y + w * .4); g.addColorStop(0, cssc(o.shade, 0)); g.addColorStop(1, cssc(o.shade, .12)); ctx.fillStyle = g; ctx.fillRect(x - w, y, w * 2, w * .4); } }
  ctx.restore(); T0(); }
/* una bandada que cruza la pantalla entre t0 y t0+dur, en V, aleteando; o.y (fracción de H), o.n, o.col, o.dir */
function bandada(t, t0, dur, o = {}) { const u = (t - t0) / dur; if (u < 0 || u > 1) return; const dir = o.dir ?? 1, n = o.n ?? 7, sz = H * (o.size ?? .012);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.strokeStyle = cssc(o.col || [40, 36, 44], o.a ?? .85); ctx.lineCap = 'round'; ctx.lineWidth = Math.max(1, sz * .22);
  const cx = dir > 0 ? lerp(-W * .1, W * 1.1, u) : lerp(W * 1.1, -W * .1, u), cy = H * (o.y ?? .2) + Math.sin(u * 5) * H * .02;
  for (let i = 0; i < n; i++) { const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1, x = cx - dir * row * sz * 2.6, y = cy + side * row * sz * 1.4 + Math.sin(t * 3 + i) * sz * .3, f = Math.sin(t * 11 + i * 1.7);
    ctx.beginPath(); ctx.moveTo(x - sz, y - sz * .5 * f); ctx.quadraticCurveTo(x - sz * .4, y - sz * .2, x, y); ctx.quadraticCurveTo(x + sz * .4, y - sz * .2, x + sz, y - sz * .5 * f); ctx.stroke(); }
  ctx.restore(); T0(); }
/* ---------- la sombra de una retícula de hierro (invernadero, claraboya, pérgola) en el suelo ----------
   R = {x0, x1, z0, z1, y}: zona del suelo donde cae el sol; o.cw, o.cd (tamaño de cada vidrio proyectado), o.bar (grosor de la
   sombra del hierro), o.dx, o.dz (desplazamiento por la inclinación del sol), o.col, o.a. Cada vidrio es una mancha de luz con
   su propio brillo (unos más limpios que otros) que respira despacio; los huecos entre ellas son la sombra del hierro. */
function sombraReja(t, R, o = {}) {
  const cw = o.cw ?? 110, cd = o.cd ?? 110, bar = o.bar ?? 10, col = o.col || [255, 236, 190], y = (R.y ?? 0) - .3, ox = o.dx ?? 0, oz = o.dz ?? 0;
  ctx.save(); if (o.shade) { const Q = poly3([[R.x0, y, R.z0], [R.x1, y, R.z0], [R.x1, y, R.z1], [R.x0, y, R.z1]]); if (Q) { ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = cssc(o.shadeCol || [190, 196, 214], o.shade); ctx.fill(Q); } }
  ctx.globalCompositeOperation = 'lighter';
  for (let x = R.x0; x < R.x1; x += cw) for (let z = R.z0; z < R.z1; z += cd) { if (z + oz - CAM.z < 30) continue; const i = Math.round(x / cw), j = Math.round(z / cd), k = (o.a ?? .14) * (.55 + .45 * hsh(i, j)) * (.85 + .15 * Math.sin(t * .4 + i * .7 + j)); if (o.mask && !o.mask(x + cw / 2, z + cd / 2)) continue;
    const P = poly3([[x + ox + bar / 2, y, z + oz + bar / 2], [x + ox + cw - bar / 2, y, z + oz + bar / 2], [x + ox + cw - bar / 2, y, z + oz + cd - bar / 2], [x + ox + bar / 2, y, z + oz + cd - bar / 2]]); if (!P) continue; ctx.fillStyle = cssc(col, k); ctx.fill(P); }
  ctx.restore();
}
