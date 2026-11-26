/* =====================================================================
   ESCENARIOS · ESTRUCTURAS CON VOLUMEN Y LUCES CON CUERPO (desde «Agua pasada» v4)
   · cil3: barrote, tubo o pasamanos con volumen (sombreado de cilindro), de un punto 3D a otro;
   · jaula3D: jaula de barrotes o de malla con sus cuatro caras, techo y puerta. Cada barrote entra en la lista de
     profundidad con su propia z, así quien está dentro queda detrás de los de delante y delante de los del fondo;
   · jaulaOcc: los barrotes como oclusores del sol (sombras en rayas en el suelo);
   · escalera3D: escalera recta (huella con bocel, contrahuella, zancas, balaustres y pasamanos). Ordena sus piezas
     peldaño a peldaño y deja un hueco para quien la sube: la barandilla del lado de la cámara queda DELANTE del personaje,
     la del otro lado DETRÁS, y nada se pinta encima del peldaño de abajo. Separada de la pared para que no se peleen;
   · conoLuz / conoVol / volIn: la luz de una lámpara colgada como un cono con su charco en el suelo y el polvo que
     brilla solo dentro (dustPut lo usa igual que los haces del sol).
   Todo es función de t (sin estado): se puede saltar a cualquier instante.
   ===================================================================== */
/* ---------- cilindro de a a b (puntos 3D), radio r en cm ----------
   o: { a: alfa, shine: brillo 0…1, caps: tapas, lt: ±1 lado de la luz (por defecto, arriba a la izquierda) } */
function cil3(a, b, r, col, o = {}) {
  const zm = CAM.z + 10; let A = a, B = b;
  if (A[2] < zm && B[2] < zm) return;
  if (A[2] < zm) { const f = (zm - A[2]) / (B[2] - A[2]); A = [lerp(A[0], B[0], f), lerp(A[1], B[1], f), zm]; }
  if (B[2] < zm) { const f = (zm - a[2]) / (b[2] - a[2]); B = [lerp(a[0], b[0], f), lerp(a[1], b[1], f), zm]; }
  const p = PJ(A[0], A[1], A[2]), q = PJ(B[0], B[1], B[2]), ra = r * PS(A[2]), rb = r * PS(B[2]), px = 1 / U;
  if (Math.max(p[0], q[0]) < -SW / 2 - 40 || Math.min(p[0], q[0]) > SW / 2 + 40 || Math.max(p[1], q[1]) < -540 || Math.min(p[1], q[1]) > 540) return;
  const dx = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dx, dy);
  if (o.a !== undefined) ctx.globalAlpha = o.a;
  if (l < 1e-3) { ctx.fillStyle = cssc(shc(col, -.2)); ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(ra, px * .6), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; return; }
  if (Math.max(ra, rb) < px * .75) { ctx.strokeStyle = cssc(col); ctx.lineWidth = px * 1.2; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.globalAlpha = 1; return; }
  let nx = -dy / l, ny = dx / l; const lt = o.lt ?? 1; if ((nx * -.6 + ny * -.8) * lt < 0) { nx = -nx; ny = -ny; }   // n apunta hacia la luz
  const P = new Path2D(); P.moveTo(p[0] + nx * ra, p[1] + ny * ra); P.lineTo(q[0] + nx * rb, q[1] + ny * rb); P.lineTo(q[0] - nx * rb, q[1] - ny * rb); P.lineTo(p[0] - nx * ra, p[1] - ny * ra); P.closePath();
  const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, rm = (ra + rb) / 2, g = ctx.createLinearGradient(mx + nx * rm, my + ny * rm, mx - nx * rm, my - ny * rm), sh = o.shine ?? 1;
  g.addColorStop(0, cssc(shc(col, -.35))); g.addColorStop(.18, cssc(shc(col, .42 * sh))); g.addColorStop(.34, cssc(col)); g.addColorStop(.78, cssc(shc(col, -.45))); g.addColorStop(1, cssc(shc(col, -.7)));
  ctx.fillStyle = g; ctx.fill(P);
  if (o.caps) { ctx.fillStyle = cssc(shc(col, -.15)); for (const [c, rr] of [[p, ra], [q, rb]]) { ctx.beginPath(); ctx.arc(c[0], c[1], rr, 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = 1;
}
/* ---------- malla de alambre (chain-link) pintada una vez: rombos sobre transparente ---------- */
function mallaTex(w, h, o = {}) {
  const T = tex(w, h, o.d ?? 2), g = T.g, c = o.cell ?? 9, col = o.col || [150, 156, 162];
  g.lineWidth = o.lw ?? .9; g.lineJoin = 'round';
  for (let k = -h; k < w + h; k += c) {
    for (const s of [1, -1]) { g.strokeStyle = cssc(shc(col, s > 0 ? .1 : -.15), .95); g.beginPath(); g.moveTo(k, s > 0 ? 0 : h); for (let y = 0; y <= h; y += c / 2) { const x = k + y + (Math.floor(y / (c / 2)) % 2 ? c * .12 : -c * .12); g.lineTo(x, s > 0 ? y : h - y); } g.stroke(); }
  }
  /* brillo tenue en los cruces */
  g.fillStyle = cssc(shc(col, .5), .5); for (let y = 0; y < h; y += c / 2) for (let x = (Math.floor(y / (c / 2)) % 2) * c / 2; x < w; x += c) g.fillRect(x - .4, y - .4, .8, .8);
  return T;
}
/* ---------- jaula ----------
   B = { x0, x1, z0, z1, y0 (techo, negativo), y1 (suelo, 0 por defecto), dy (desplazamiento vertical: la jaula que cae) }
   o = { r (radio del barrote, 2,2), step (separación, 16), col, frame (color del marco), rails ([0,.5,1] alturas relativas),
         top (techo de barrotes), floor (color de la base o null), mesh (textura de malla: entonces los barrotes son solo
         los postes), sides ({front, back, left, right}: false quita una cara, p. ej. la que va contra la pared),
         door: { side, a, w, open 0…1 } (a y w en cm a lo largo de la cara; gira sobre su borde izquierdo hacia fuera) } */
function jaula3D(put_, B, o = {}) {
  const dy = B.dy ?? 0, y0 = B.y0 + dy, y1 = (B.y1 ?? 0) + dy, r = o.r ?? 2.2, st = o.step ?? 16, col = o.col || [52, 54, 60], fr = o.frame || shc(col, -.15);
  const S = o.sides || {}, rails = o.rails ?? [0, .5, 1], D = o.door, eps = .02;
  const sides = [['front', [B.x0, B.z0], [B.x1, B.z0]], ['back', [B.x0, B.z1], [B.x1, B.z1]], ['left', [B.x0, B.z0], [B.x0, B.z1]], ['right', [B.x1, B.z0], [B.x1, B.z1]]];
  /* la cara de malla: se parte en trozos con su propia z para que quien está dentro quede bien */
  const meshFace = (a, b, key) => put_(key, () => { vplane(o.mesh, [a[0], a[1]], [b[0], b[1]], y0, y1, { a: o.meshA ?? 1 }); });
  for (const [nm, a, b] of sides) {
    if (S[nm] === false) continue;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = u => [lerp(a[0], b[0], u / L), lerp(a[1], b[1], u / L)];
    const keyAt = u => { const p = at(u); return p[1] + (nm === 'front' ? -eps : nm === 'back' ? eps : 0); };
    const hasDoor = D && D.side === nm, d0 = hasDoor ? D.a : -1, d1 = hasDoor ? D.a + D.w : -1;
    /* barrotes (o postes, con malla) */
    const step = o.mesh ? Math.max(st, L / Math.max(1, Math.round(L / 90))) : st;
    for (let u = 0; u <= L + .01; u += step) {
      if (hasDoor && u > d0 + .5 && u < d1 - .5) continue;
      const p = at(Math.min(u, L)); put_(keyAt(Math.min(u, L)), () => cil3([p[0], y1, p[1]], [p[0], y0, p[1]], o.mesh ? r * 1.6 : r, o.mesh ? fr : col, { caps: false }));
    }
    /* malla entre postes */
    if (o.mesh) { const n = Math.max(1, Math.round(L / 60)); for (let k = 0; k < n; k++) { const u0 = k * L / n, u1 = (k + 1) * L / n; if (hasDoor && u1 > d0 && u0 < d1) { if (u0 < d0) meshFace(at(u0), at(d0), keyAt((u0 + d0) / 2)); if (u1 > d1) meshFace(at(d1), at(u1), keyAt((d1 + u1) / 2)); continue; } meshFace(at(u0), at(u1), keyAt((u0 + u1) / 2)); } }
    /* travesaños, en trozos (cada uno con su z) */
    const nseg = nm === 'left' || nm === 'right' ? 4 : 1;
    /* con la puerta abierta, los travesaños no cruzan el hueco (la puerta lleva los suyos y se va con ella) */
    const gap = hasDoor && (D.open ?? 0) > eps, railSeg = (ua, ub, y) => { const p = at(ua), q = at(ub); put_(keyAt((ua + ub) / 2), () => cil3([p[0], y, p[1]], [q[0], y, q[1]], r * 1.25, fr)); };
    for (const f of rails) { const y = lerp(y1 - (f === 0 ? 1.5 : 0), y0, f); for (let k = 0; k < nseg; k++) { const ua = k * L / nseg, ub = (k + 1) * L / nseg;
      if (gap && ub > d0 && ua < d1) { if (ua < d0) railSeg(ua, d0, y); if (ub > d1) railSeg(d1, ub, y); } else railSeg(ua, ub, y); } }
    /* la puerta: gira sobre su borde izquierdo hacia la cámara */
    if (hasDoor) {
      const ang = (D.open ?? 0) * 1.35, h = at(d0), dir = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], out = nm === 'back' ? 1 : nm === 'left' ? -1 : nm === 'right' ? 1 : -1;
      const nrm = nm === 'left' || nm === 'right' ? [out, 0] : [0, out], dp = u => [h[0] + (dir[0] * Math.cos(ang) + nrm[0] * Math.sin(ang)) * u, h[1] + (dir[1] * Math.cos(ang) + nrm[1] * Math.sin(ang)) * u];
      for (let u = 0; u <= D.w + .01; u += st) { const p = dp(u); put_(p[1] - eps * 2, () => cil3([p[0], y1 - 2, p[1]], [p[0], y0 + 4, p[1]], r, col)); }
      for (const f of [.04, .5, .96]) { const y = lerp(y1, y0, f), p = dp(0), q = dp(D.w); put_((p[1] + q[1]) / 2 - eps * 3, () => cil3([p[0], y, p[1]], [q[0], y, q[1]], r * 1.2, fr)); }
      const lk = dp(D.w * .92); put_(lk[1] - eps * 4, () => { const c = PJ(lk[0], lerp(y1, y0, .48), lk[1]), s = PS(lk[1]); ctx.fillStyle = cssc(shc(fr, -.2)); ctx.fillRect(c[0] - 5 * s, c[1] - 7 * s, 10 * s, 14 * s); ctx.fillStyle = cssc(shc(fr, .4)); ctx.fillRect(c[0] - 5 * s, c[1] - 7 * s, 10 * s, 2 * s); });
    }
  }
  /* techo de barrotes (se ve si la cámara está por encima) */
  if (o.top !== false) for (let z = B.z0; z <= B.z1 + .01; z += o.mesh ? (B.z1 - B.z0) / Math.max(1, Math.round((B.z1 - B.z0) / 60)) : st * 2) put_(Math.min(z, B.z1), () => cil3([B.x0, y0, Math.min(z, B.z1)], [B.x1, y0, Math.min(z, B.z1)], r, fr));
  if (o.mesh && o.top !== false) put_(B.z1 + eps, () => { const P = poly3([[B.x0, y0, B.z1], [B.x1, y0, B.z1], [B.x1, y0, B.z0], [B.x0, y0, B.z0]]); if (P && CAM.y < y0) { ctx.save(); ctx.clip(P); hplane(o.mesh, B.x0, B.x1, B.z0, B.z1, y0); ctx.restore(); } });
  /* base de chapa (justo por encima del suelo, antes que todo lo de dentro) */
  if (o.floor) put_(B.z1 + 1, () => { const P = poly3([[B.x0 - 3, y1 - .6, B.z1 + 3], [B.x1 + 3, y1 - .6, B.z1 + 3], [B.x1 + 3, y1 - .6, B.z0 - 3], [B.x0 - 3, y1 - .6, B.z0 - 3]]); if (P) { ctx.fillStyle = cssc(o.floor); ctx.fill(P); } });
}
/* los barrotes como oclusores del sol: rayas de sombra en el suelo y las paredes */
function jaulaOcc(B, o = {}) {
  const st = o.step ?? 16, w = (o.r ?? 2.2) * 1.4, y0 = B.y0 + (B.dy ?? 0), y1 = (B.y1 ?? 0) + (B.dy ?? 0), out = [];
  for (let x = B.x0; x <= B.x1 + .01; x += st) for (const z of [B.z0, B.z1]) out.push({ pts: [[x - w, y0, z], [x + w, y0, z], [x + w, y1, z], [x - w, y1, z]], a: .7 });
  for (let z = B.z0; z <= B.z1 + .01; z += st) for (const x of [B.x0, B.x1]) out.push({ pts: [[x, y0, z - w], [x, y0, z + w], [x, y1, z + w], [x, y1, z - w]], a: .7 });
  return out;
}
/* ---------- escalera recta ----------
   E = { x, z: pie de la escalera (centro del primer peldaño, en el suelo), dir: 'z+' | 'z-' | 'x+' | 'x-' (hacia dónde SUBE),
         w (ancho), rise (altura total, cm), run (largo total), n (peldaños), y (cota del pie, 0),
         rails: { left, right } (pasamanos a cada lado, mirando hacia donde sube), wall: 'left'|'right' (el lado pegado a la pared),
         col: { tread, riser, stringer, rail, post }, openRisers (sin contrahuella: escalera de hierro), r (radio del pasamanos),
         every (un balaustre cada cuántos peldaños) }
   Devuelve { put(put_, actores), pos(u), key(u) }: pos(u) da el punto sobre la huella (u 0 = pie, 1 = arriba) y key(u) la
   clave de profundidad con la que ese personaje debe entrar en la lista (o se le pasa en `actores` como [[u, fn]]). */
function escalera3D(E) {
  const n = E.n, w = E.w, rise = E.rise, run = E.run, y00 = E.y ?? 0, ax = E.dir[0] === 'x', sg = E.dir[1] === '+' ? 1 : -1;
  const C = Object.assign({ tread: [70, 74, 78], riser: [50, 54, 58], stringer: [44, 48, 52], rail: [150, 120, 60], post: [120, 96, 50] }, E.col || {});
  const W2 = w / 2, dS = run / n, dY = rise / n, r = E.r ?? 2.6, every = E.every ?? 2, hr = E.railH ?? 90;
  /* local (s a lo largo, c a lo ancho: c > 0 = izquierda mirando hacia donde sube) → mundo */
  const L2W = (s, c) => ax ? [E.x + sg * s, E.z + sg * c] : [E.x - sg * c, E.z + sg * s];
  const P3 = (s, c, y) => { const q = L2W(s, c); return [q[0], y, q[1]]; };
  const yAt = i => y00 - (i + 1) * dY;                 // cota de la huella del peldaño i
  const sideOn = { left: E.rails?.left ?? E.wall !== 'left', right: E.rails?.right ?? E.wall !== 'right' };
  const stepKey = i => { const q = L2W((i + .5) * dS, 0); return q[1] - (ax ? Math.abs(q[0] - CAM.x) * 1e-3 : 0); };
  /* un lado queda «delante» si está entre la cámara y el eje de la escalera */
  const near = side => { const c = side === 'left' ? W2 : -W2, q = L2W(n * dS / 2, c), m = L2W(n * dS / 2, 0); return ax ? (Math.abs(q[1] - CAM.z) < Math.abs(m[1] - CAM.z)) : ((q[0] - m[0]) * (CAM.x - m[0]) > 0); };
  const box = (s0, s1, c0, c1, ya, yb) => { const a = L2W(s0, c0), b = L2W(s1, c1); return { x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]), y0: ya, y1: yb }; };
  const quad = (pts, col) => { const P = poly3(pts); if (P) { ctx.fillStyle = cssc(col); ctx.fill(P); } };
  function drawStep(i) {
    const s0 = i * dS, s1 = (i + 1) * dS, yt = yAt(i), wallOff = 1.5;
    const c0 = -W2 + (E.wall === 'right' ? wallOff : 0), c1 = W2 - (E.wall === 'left' ? wallOff : 0);
    /* contrahuella (la cara que mira hacia el pie) */
    if (!E.openRisers) quad([P3(s0, c0, yt), P3(s0, c1, yt), P3(s0, c1, yt + dY), P3(s0, c0, yt + dY)], shc(C.riser, -.05));
    /* huella con bocel: una caja fina que sobresale 2 cm */
    box3(box(s0 - 2, s1, c0, c1, yt, yt + 4), { top: C.tread, front: shc(C.tread, -.25), left: shc(C.tread, -.35), right: shc(C.tread, -.3), bottom: shc(C.tread, -.5) });
    if (E.openRisers) { /* chapa estriada: dos rayas claras */ for (const f of [.35, .7]) { const a = PJ(...P3(lerp(s0, s1, f), c0 + 4, yt - .2)), b = PJ(...P3(lerp(s0, s1, f), c1 - 4, yt - .2)); ctx.strokeStyle = cssc(shc(C.tread, .3), .5); ctx.lineWidth = Math.max(.5, PS(L2W(s0, 0)[1]) * 1.2); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } }
  }
  /* la zanca de un lado, en el tramo del peldaño i (plancha inclinada por fuera de la huella) */
  function drawStringer(i, side) {
    const c = side === 'left' ? W2 + 1 : -W2 - 1, s0 = i * dS - 2, s1 = (i + 1) * dS, ya = y00 - (s0 / run) * rise, yb = y00 - (s1 / run) * rise;
    quad([P3(s0, c, ya - 10), P3(s1, c, yb - 10), P3(s1, c, yb + 18), P3(s0, c, ya + 18)], C.stringer);
    const a = PJ(...P3(s0, c, ya - 10)), b = PJ(...P3(s1, c, yb - 10)); ctx.strokeStyle = cssc(shc(C.stringer, .35), .7); ctx.lineWidth = Math.max(.5, 1.2 * PS(L2W(s0, c)[1])); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
  }
  /* barandilla del tramo i: balaustre en el peldaño (cada `every`) y pasamanos hasta el siguiente */
  function drawRail(i, side) {
    const c = side === 'left' ? W2 - 3 : -W2 + 3, sm_ = (i + .5) * dS, yt = yAt(i), sn = (i + 1.5) * dS, ytn = i + 1 < n ? yAt(i + 1) : yt;
    if (i % every === 0 || i === n - 1) cil3(P3(sm_, c, yt), P3(sm_, c, yt - hr), r * .7, C.post);
    if (i === 0 || i === n - 1) cil3(P3(sm_, c, yt + 1), P3(sm_, c, yt - hr - 6), r * 1.5, C.post, { caps: true });
    if (i + 1 < n) cil3(P3(sm_, c, yt - hr), P3(sn, c, ytn - hr), r, C.rail, { shine: 1.2 });
    else { /* el remate de arriba: sigue en horizontal un palmo */ cil3(P3(sm_, c, yt - hr), P3(sm_ + 26, c, yt - hr), r, C.rail); }
    if (i === 0) cil3(P3(sm_ - 22, c, yt - hr + 8), P3(sm_, c, yt - hr), r, C.rail);
  }
  function put_All(put_, actors = []) {
    for (let i = 0; i < n; i++) {
      const k = stepKey(i);
      put_(k + .3, () => drawStep(i));
      for (const side of ['left', 'right']) {
        const nr = near(side), off = nr ? -.2 : .2;
        if (E.wall !== side) put_(k + off * .5, () => drawStringer(i, side));
        if (sideOn[side]) put_(k + off, () => drawRail(i, side));
      }
    }
    for (const [u, f] of actors) put_(key(u), f);
  }
  const iOf = u => clamp(Math.floor(u * n), 0, n - 1);
  function pos(u) { const i = iOf(u), s = (i + .5) * dS, q = L2W(s, 0); return { x: q[0], y: yAt(i), z: q[1], i }; }
  function key(u) { return stepKey(iOf(u)); }
  return { put: put_All, pos, key, n, near };
}
/* ---------- luces con cuerpo: lámparas colgadas (cono) ----------
   L = { x, y (boca de la pantalla, negativa), z, r0 (radio de la boca), rf (radio en el suelo), yf (suelo, 0), col [r,g,b], k (fuerza) }
   conoLuz(L) se llama con el suelo ya pintado: deja el charco de luz, el brillo de la bombilla y registra el volumen para el
   polvo; conoVol(L) pinta el cono en el aire (después de flush, como solShafts). */
const VOLS = [];
function conoLuz(L) {
  const k = L.k ?? 1; if (k < .01) return; VOLS.push(L);
  const yf = L.yf ?? 0, c = PJ(L.x, yf - .3, L.z), s = PS(L.z), rx = L.rf * s * 1.1, ry = rx * clamp(Math.abs(yf - CAM.y) / Math.max(60, L.z - CAM.z) * 1.05, .06, 1);
  if (L.z - CAM.z > 20) { ctx.save(); ctx.globalCompositeOperation = 'screen'; const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], rx); g.addColorStop(0, cssc(L.col, .6 * k)); g.addColorStop(.55, cssc(L.col, .28 * k)); g.addColorStop(1, cssc(L.col, 0));
    ctx.fillStyle = g; ctx.translate(c[0], c[1]); ctx.scale(1, ry / rx); ctx.translate(-c[0], -c[1]); ctx.fillRect(c[0] - rx, c[1] - rx, rx * 2, rx * 2); ctx.restore(); }
  const b = PJ(L.x, L.y + 6, L.z); LGT(b[0], b[1], (L.glow ?? 180) * s, L.col.join(','), .5 * k); LGT(c[0], c[1], L.rf * 1.3 * s, L.col.join(','), .22 * k);
}
function conoVol(L) {
  const k = (L.k ?? 1) * (L.vol ?? .2); if (k < .004 || L.z - CAM.z < 30) return;
  const yf = L.yf ?? 0, ring = (y, R) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * TAU; return PJ(L.x + Math.cos(a) * R, y, L.z + Math.sin(a) * R); });
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (const [f, al] of [[1, .45], [.72, .35], [.45, .3]]) {
    const top = ring(L.y + 2, L.r0 * f), bot = ring(yf, L.rf * f), h = hull2(top.concat(bot)), a = PJ(L.x, L.y, L.z), bb = PJ(L.x, yf, L.z), g = ctx.createLinearGradient(a[0], a[1], bb[0], bb[1]);
    g.addColorStop(0, cssc(L.col, k * al * 1.6)); g.addColorStop(.5, cssc(L.col, k * al * .7)); g.addColorStop(1, cssc(L.col, k * al * .15)); ctx.fillStyle = g; ctx.fill(pPolys([h]));
  }
  ctx.restore();
}
/* ¿el punto p está dentro de un cono? → { k, col } o null (el más fuerte) */
function volIn(p) {
  let best = null;
  for (const L of VOLS) { const yf = L.yf ?? 0, h = (p[1] - L.y) / (yf - L.y); if (h < 0 || h > 1) continue; const R = lerp(L.r0, L.rf, h), d = Math.hypot(p[0] - L.x, p[2] - L.z); if (d > R) continue;
    const kk = (L.k ?? 1) * Math.sqrt(1 - d / R) * (1 - .45 * h); if (!best || kk > best.k) best = { k: kk, col: L.col }; }
  return best;
}
/* ---------- pared por software: perspectiva exacta píxel a píxel ----------
   Una pared vertical vista en escorzo no se puede pintar exacta con transformaciones afines (Canvas 2D no tiene perspectiva):
   en tiras o triángulos, las hiladas de ladrillo y las juntas de azulejo salen en dientes o dobladas. Aquí se pinta columna a
   columna en un búfer de píxeles: en una pared vertical cada columna de pantalla es una columna de la textura escalada, así
   que el mapeo es exacto. Bordes suavizados por cobertura, textura con rip-mapas (prefiltrada a lo ancho y a lo alto por
   separado: sin moiré de lejos ni emborronar las paredes vistas muy de lado) e interpolación vertical. Un solo drawImage. */
const PXBUF = { c: null, g: null, id: null, d: null, w: 0, h: 0 };
/* caché de paredes ya pintadas: en un plano fijo cada pared sale igual en cada cuadro. Se guarda a la segunda vez que se pide
   lo mismo (así una cámara en movimiento no reserva nada) y se reutiliza desde la tercera. Las texturas se dan por fijas, como en texPx. */
const SWC = { m: new Map(), id: 0, px: 0 };
/* los píxeles de la textura (Uint32, RGBA) prefiltrados ku veces a lo ancho y kv a lo alto (se crean al usarse) */
/* cada nivel sale del anterior reduciendo UNA dirección: (ku, kv) de (ku − 1, kv) a lo ancho, o de (0, kv − 1) a lo alto.
   (Antes, con ku y kv a la vez, se reducía también el alto ya reducido y la pared salía con la mitad de arriba estirada.) */
function texPx(T, ku, kv) {
  const key = ku * 16 + kv; T.rip = T.rip || {}; if (T.rip[key]) return T.rip[key];
  let L;
  if (!ku && !kv) { const c = T.c, im = c.getContext('2d').getImageData(0, 0, c.width, c.height); L = { w: c.width, h: c.height, d: new Uint32Array(im.data.buffer) }; }
  else { const S = ku ? texPx(T, ku - 1, kv) : texPx(T, ku, kv - 1), w = ku ? Math.max(1, S.w >> 1) : S.w, h = ku ? S.h : Math.max(1, S.h >> 1), d = new Uint32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i0 = ku ? y * S.w + Math.min(S.w - 1, x * 2) : Math.min(S.h - 1, y * 2) * S.w + x, i1 = ku ? y * S.w + Math.min(S.w - 1, x * 2 + 1) : Math.min(S.h - 1, y * 2 + 1) * S.w + x, p = S.d[i0], q = S.d[i1];
      d[y * w + x] = ((((p >>> 24) + (q >>> 24)) >> 1) << 24 | ((((p >> 16) & 255) + ((q >> 16) & 255)) >> 1) << 16 | ((((p >> 8) & 255) + ((q >> 8) & 255)) >> 1) << 8 | (((p & 255) + (q & 255)) >> 1)) >>> 0; }
    L = { w, h, d }; }
  return (T.rip[key] = L);
}
function vplaneSW(T, a, b, y0, y1, o = {}) {
  const m = ctx.getTransform(); if (Math.abs(m.b) > 1e-6 || Math.abs(m.c) > 1e-6 || o.strips) { vplaneC(T, a, b, y0, y1, o); return; }
  const u0 = o.u0 ?? 0, u1 = o.u1 ?? 1, v0 = o.v0 ?? 0, v1 = o.v1 ?? 1, zm = CAM.z + 12;
  if (a[1] < zm && b[1] < zm) return;
  let A = a, B = b, U0 = u0, U1 = u1;
  if (a[1] < zm) { const f = (zm - a[1]) / (b[1] - a[1]); A = [lerp(a[0], b[0], f), zm]; U0 = lerp(u0, u1, f); }
  if (b[1] < zm) { const f = (zm - a[1]) / (b[1] - a[1]); B = [lerp(a[0], b[0], f), zm]; U1 = lerp(u0, u1, f); }
  const K = FOC * CAM.zoom, dx = B[0] - A[0], dz = B[1] - A[1], ma = m.a, me = m.e, md = m.d, mf = m.f;
  /* columna de pantalla (unidades) → fracción de la pared */
  const fAt = Xu => { const q = (Xu - CAM.tx) / K, den = dx - q * dz; return Math.abs(den) < 1e-12 ? 0 : (q * (A[1] - CAM.z) - (A[0] - CAM.x)) / den; };
  const dev = (x, y, z) => { const p = PJ(x, y, z); return [ma * p[0] + me, md * p[1] + mf]; };
  const c0 = dev(A[0], y0, A[1]), c1 = dev(B[0], y0, B[1]), c2 = dev(A[0], y1, A[1]), c3 = dev(B[0], y1, B[1]);
  const xa = Math.min(c0[0], c1[0]), xb = Math.max(c0[0], c1[0]), bx0 = Math.max(0, Math.floor(xa)), bx1 = Math.min(W, Math.ceil(xb));
  const by0 = Math.max(0, Math.floor(Math.min(c0[1], c1[1], c2[1], c3[1]))), by1 = Math.min(H, Math.ceil(Math.max(c0[1], c1[1], c2[1], c3[1])));
  if (bx1 <= bx0 || by1 <= by0) return;
  const key = `${T._sw || (T._sw = ++SWC.id)}|${A}|${B}|${y0}|${y1}|${U0}|${U1}|${v0}|${v1}|${CAM.x}|${CAM.y}|${CAM.z}|${CAM.zoom}|${CAM.tx}|${CAM.ty}|${ma}|${md}|${me}|${mf}|${W}|${H}`;
  const E = SWC.m.get(key);
  if (E) { SWC.m.delete(key); SWC.m.set(key, E); }
  if (E && E.c) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if (o.a !== undefined) ctx.globalAlpha = o.a; ctx.drawImage(E.c, E.x, E.y); ctx.restore(); return; }
  if (!PXBUF.c || PXBUF.w !== W || PXBUF.h !== H) { PXBUF.c = mk(W, H); PXBUF.g = PXBUF.c.getContext('2d'); PXBUF.id = new ImageData(W, H); PXBUF.d = new Uint32Array(PXBUF.id.data.buffer); PXBUF.w = W; PXBUF.h = H; }
  const out = PXBUF.d, BW = W, iw = T.c.width, ih = T.c.height;
  for (let y = by0; y < by1; y++) out.fill(0, y * BW + bx0, y * BW + bx1);
  for (let X = bx0; X < bx1; X++) {
    const covX = Math.min(X + 1, xb) - Math.max(X, xa); if (covX <= 0) continue;
    const xc = clamp(X + .5, xa + .01, xb - .01), f = clamp(fAt((xc - me) / ma)), f2 = clamp(fAt((xc + 1 - me) / ma)), z = A[1] + dz * f, x = A[0] + dx * f;
    let top = md * PJ(x, y0, z)[1] + mf, bot = md * PJ(x, y1, z)[1] + mf; if (bot < top) { const tt = top; top = bot; bot = tt; }
    const hpx = bot - top; if (hpx < .05) continue;
    /* cuántos texeles caben en un píxel, a lo ancho y a lo alto → nivel del rip-mapa */
    const s = lerp(U0, U1, f), tu = Math.abs(lerp(U0, U1, f2) - s) * iw, tv = (v1 - v0) * ih / hpx;
    const ku = tu > 1.5 ? Math.min(6, Math.floor(Math.log2(tu))) : 0, kv = tv > 1.5 ? Math.min(6, Math.floor(Math.log2(tv))) : 0, L = texPx(T, ku, kv), Lw = L.w, Lh = L.h, D = L.d;
    const col = Math.min(Lw - 1, Math.max(0, Math.floor(s * Lw))), tA = v0 * Lh, tB = (v1 - v0) * Lh;
    const ya = Math.max(by0, Math.floor(top)), yb = Math.min(by1, Math.ceil(bot)), dt = tB / hpx, bi = covX >= .999;
    /* textura muy ampliada en vertical (más de dos píxeles por texel): se calcula una fila de cada dos y se copia */
    const step = tv < .45 ? 2 : 1;
    let tt = tA + ((ya + .5 - top) / hpx) * tB - .5;
    for (let Y = ya; Y < yb; Y += step, tt += dt * step) {
      const r0 = tt < 0 ? 0 : Math.min(Lh - 1, tt | 0), r1 = r0 + 1 < Lh ? r0 + 1 : r0, p = D[r0 * Lw + col], q = D[r1 * Lw + col];
      let px;
      if (p === q || tv >= 1) px = p;
      else { const f8 = tt < 0 ? 0 : ((tt - r0) * 256) | 0, g8 = 256 - f8;
        px = (((p >>> 24) * g8 + (q >>> 24) * f8) >> 8) << 24 | ((((p >> 16) & 255) * g8 + ((q >> 16) & 255) * f8) >> 8) << 16 | ((((p >> 8) & 255) * g8 + ((q >> 8) & 255) * f8) >> 8) << 8 | (((p & 255) * g8 + (q & 255) * f8) >> 8); }
      for (let k = 0; k < step && Y + k < yb; k++) { const yy = Y + k, cy = Math.min(yy + 1, bot) - Math.max(yy, top), cov = bi ? cy : covX * cy;
        out[yy * BW + X] = cov >= .999 ? px >>> 0 : ((((px >>> 24) * Math.max(0, cov)) | 0) << 24 | (px & 0xffffff)) >>> 0; }
    }
  }
  const bw = bx1 - bx0, bh = by1 - by0; PXBUF.g.putImageData(PXBUF.id, 0, 0, bx0, by0, bw, bh);
  if (E) { E.c = mk(bw, bh); E.c.getContext('2d').drawImage(PXBUF.c, bx0, by0, bw, bh, 0, 0, bw, bh); E.x = bx0; E.y = by0; SWC.px += bw * bh; }
  else SWC.m.set(key, { c: null });
  /* como mucho ocho pantallas de píxeles guardados y 400 claves recordadas: se van las que hace más que no se piden */
  const lim = 8 * W * H; if (SWC.px > lim || SWC.m.size > 400) for (const [k, e] of SWC.m) { if (SWC.px <= lim && SWC.m.size <= 400) break; if (e.c) SWC.px -= e.c.width * e.c.height; SWC.m.delete(k); }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); if (o.a !== undefined) ctx.globalAlpha = o.a;
  ctx.drawImage(PXBUF.c, bx0, by0, bw, bh, bx0, by0, bw, bh); ctx.restore();
}
