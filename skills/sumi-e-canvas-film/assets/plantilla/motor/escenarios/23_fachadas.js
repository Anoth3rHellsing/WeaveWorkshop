/* =====================================================================
   ESCENARIOS · FACHADAS CON VOLUMEN Y TIENDAS (fase B + C del plan de la calle)
   Una fachada deja de ser un cartón: la pared es un plano con los huecos troquelados y todo lo que
   sobresale es geometría (cornisas con ménsulas, impostas, dinteles y alféizares, pilastras, pilares,
   escalinatas, escaleras de incendio de hierro, toldos y rótulos). Cada pieza proyecta su sombra
   sobre la pared con el mismo sol, y los edificios se retranquean para que se vean las esquinas.
   La planta baja son tiendas de verdad: escaparate hundido con su interior (22_interiores.js),
   rótulo con las marcas de Almagre, toldo de lona y género en la acera.
   - facadeStreet(semilla, x0, x1, o)  → lista de edificios (estilo, pisos, retranqueo, tienda…)
   - facadePaint(B)                     pinta una vez la pared (con huecos) y los rótulos
   - facadeDraw(B, t, o)                manda sus piezas a la lista de profundidad (put)
   - facadesDraw(lista, t, o) / facadesMirror(lista, a) / facadeSides(lista)
     o: night, lod, stats, litRects, frontZ y, para las ventanas, tipo (habitación fija: 'oficina'), litP, litCol, glow, npc (ver interiorWindow)
   Estilos: 'tenement' (ladrillo, escalera de incendios, cornisa con ménsulas), 'brownstone' (piedra
   parda, escalinata, ventanas con frontón), 'loft' (hierro fundido, pilastras, ventanales), 'deco'
   (estuco, pilares que suben sobre la cornisa, antepechos de color).
   ===================================================================== */
const FAC = { SUN: [.5, .8], SH: .3, GH: 360, D: .7, DEEP: 900, assets: null };
const FAC_STYLES = {
  tenement: { floors: [3, 5], FL: 300, mat: 'brick', walls: [[150, 76, 60], [128, 70, 58], [170, 96, 72], [118, 64, 56]], win: [90, 160], cols: 190, cornice: { d: 42, h: 34, brackets: true }, escape: .8, shop: .9, tower: .45 },
  brownstone: { floors: [2, 3], FL: 320, mat: 'stone', walls: [[122, 86, 70], [140, 100, 80], [110, 80, 66]], win: [96, 190], cols: 200, cornice: { d: 34, h: 30, brackets: true }, escape: 0, shop: 0, stoop: true, pediment: true },
  loft: { floors: [4, 5], FL: 340, mat: 'stucco', walls: [[214, 206, 186], [176, 182, 178], [196, 180, 158]], win: [120, 210], cols: 230, pair: true, cornice: { d: 56, h: 46, brackets: false, dentil: true }, escape: .3, shop: 1, pilasters: true },
  deco: { floors: [4, 6], FL: 300, mat: 'stucco', walls: [[220, 206, 178], [200, 196, 186], [206, 176, 160]], win: [80, 150], cols: 160, cornice: null, escape: 0, shop: 1, piers: true },
};
const FAC_SHOPS = [
  { tipo: 'floristeria', sign: 'Floristería Inés', col: [70, 120, 80], awning: [[90, 140, 90], [236, 232, 220]], props: 'flores', keeper: 'ines' },
  { tipo: 'colmado', sign: 'Colmado La Esquina', col: [46, 96, 70], awning: [[200, 60, 50], [240, 232, 214]], props: 'fruta', keeper: 'anselmo' },
  { tipo: 'libreria', marca: 'sobremesa', col: [40, 60, 52], awning: [[60, 80, 70], [210, 196, 160]], props: 'pizarra' },
  { tipo: 'electronica', marca: 'kronotek', col: [24, 24, 28], awning: null, props: null },
  { tipo: 'lavanderia', sign: 'Lavandería Burbuja', col: [40, 110, 160], awning: [[60, 130, 190], [236, 240, 244]], props: null },
];

/* ---------- distribución de la calle ---------- */
function facadeStreet(seed, x0, x1, o = {}) {
  const r = mulberry32(seed), out = [], styles = o.styles || ['tenement', 'tenement', 'brownstone', 'loft', 'deco', 'tenement'];
  let x = x0, k = 0, lastZ = 0, lastSt = '', lastShop = '', deck = [];
  while (x < x1) {
    let st = styles[(r() * styles.length) | 0]; if (st === lastSt && st !== 'tenement') st = 'tenement'; lastSt = st;
    const S = FAC_STYLES[st], nf = S.floors[0] + ((r() * (S.floors[1] - S.floors[0] + 1)) | 0);
    const w = Math.round((st === 'brownstone' ? 520 : 640) + r() * 360), sb = [0, 18, 40, 70][(r() * 4) | 0], z = (o.z ?? 1400) + (sb === lastZ && r() < .6 ? [0, 18, 40, 70][(r() * 4) | 0] : sb);
    const GH = S.stoop ? 330 : FAC.GH, h = GH + nf * S.FL + 40;
    const B = { i: k++, seed: seed * 31 + k * 7, style: st, S, x, w, z, nf, GH, h, wall: S.walls[(r() * S.walls.length) | 0] };
    if (r() < S.shop) { if (!deck.length) { deck = FAC_SHOPS.slice().sort(() => r() - .5); if (deck[0].tipo === lastShop) deck.push(deck.shift()); }   // baraja: salen todas antes de repetir
      B.shop = { ...deck.shift() }; lastShop = B.shop.tipo; } else B.shop = null;
    B.escape = r() < S.escape; B.tower = r() < (S.tower || 0); B.awn = B.shop && B.shop.awning && r() < .8;
    out.push(B); x += w; lastZ = z - (o.z ?? 1400);
  }
  return out;
}

/* ---------- piezas compartidas (se pintan una vez) ---------- */
function facAssets() {
  if (FAC.assets) return FAC.assets;
  const A = {};
  A.brick = matBrick(300, 240, { seed: 73, soot: 0, wash: .4, whitewash: false, d: FAC.D });
  /* depósito de agua de las azoteas de Almagre (madera, aros de hierro, techo cónico, patas) */
  { const S = spr([-120, -520, 120, 2], .8), g = S.g, wood = [128, 92, 62];
    g.fillStyle = 'rgb(46,40,40)'; for (const x of [-90, -30, 30, 90]) g.fillRect(x - 5, -170, 10, 170); g.strokeStyle = 'rgb(46,40,40)'; g.lineWidth = 4; g.beginPath(); g.moveTo(-90, -40); g.lineTo(90, -140); g.moveTo(90, -40); g.lineTo(-90, -140); g.stroke();
    g.fillStyle = 'rgb(60,52,50)'; g.fillRect(-110, -180, 220, 12);
    const gr = g.createLinearGradient(-100, 0, 100, 0); gr.addColorStop(0, cssc(shc(wood, -.3))); gr.addColorStop(.4, cssc(shc(wood, .1))); gr.addColorStop(1, cssc(shc(wood, -.35))); g.fillStyle = gr; g.fillRect(-100, -400, 200, 222);
    for (let x = -100; x < 100; x += 12) { g.fillStyle = 'rgba(40,26,18,.25)'; g.fillRect(x, -400, 1.2, 222); }
    g.fillStyle = 'rgb(40,36,36)'; for (const y of [-390, -330, -260, -200]) g.fillRect(-102, y, 204, 5);
    g.fillStyle = cssc(shc(wood, -.4)); g.beginPath(); g.moveTo(-112, -398); g.lineTo(0, -500); g.lineTo(112, -398); g.fill(); g.fillStyle = 'rgb(46,40,40)'; g.fillRect(-3, -520, 6, 24);
    A.tower = S; }
  /* género en la acera */
  { const S = spr([-70, -80, 70, 2], 1.1), g = S.g, r = mulberry32(3); for (let k = 0; k < 4; k++) { const x = -64 + k * 33; g.fillStyle = 'rgb(130,136,142)'; g.fillRect(x, -30, 28, 30); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 2, -28, 4, 26);
      for (let q = 0; q < 9; q++) { const fx = x + 3 + r() * 22, fy = -46 - r() * 26; g.strokeStyle = 'rgb(70,130,60)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 14, -30); g.lineTo(fx, fy); g.stroke(); g.fillStyle = cssc(pick3(r, [[220, 60, 90], [250, 200, 60], [240, 240, 236], [200, 120, 220], [250, 140, 70]])); g.beginPath(); g.arc(fx, fy, 5, 0, TAU); g.fill(); } }
    A.flores = S; }
  { const S = spr([-80, -70, 80, 2], 1.1), g = S.g, r = mulberry32(5); for (let k = 0; k < 3; k++) { const x = -76 + k * 52; g.fillStyle = 'rgb(150,110,70)'; g.fillRect(x, -36, 48, 36); g.fillStyle = 'rgba(60,40,24,.4)'; g.fillRect(x, -24, 48, 2); g.fillRect(x, -12, 48, 2);
      for (let q = 0; q < 8; q++) { g.fillStyle = cssc(pick3(r, [[220, 60, 50], [240, 170, 40], [120, 170, 60], [240, 220, 90]])); g.beginPath(); g.arc(x + 6 + (q % 4) * 12, -40 - (q / 4 | 0) * 8, 6.5, 0, TAU); g.fill(); } }
    A.fruta = S; }
  { const S = spr([-36, -110, 36, 2], 1.4), g = S.g; g.fillStyle = 'rgb(90,64,44)'; g.beginPath(); g.moveTo(-30, 0); g.lineTo(-18, -106); g.lineTo(18, -106); g.lineTo(30, 0); g.lineTo(24, 0); g.lineTo(14, -96); g.lineTo(-14, -96); g.lineTo(-24, 0); g.fill();
    g.fillStyle = 'rgb(40,46,44)'; g.fillRect(-15, -94, 30, 56); g.fillStyle = 'rgb(240,236,220)'; g.font = '8px "Caveat", cursive'; g.fillText('Hoy:', -12, -82); g.fillText('poesía', -12, -70); g.fillText('2x1 ☕', -12, -58); A.pizarra = S; }
  return FAC.assets = A;
}
/* rótulo de una tienda: marca de Almagre (marcaLogo) o letras pintadas */
function facSign(shop, w) {
  const T = tex(w, 46, 2), g = T.g, c = shop.col;
  g.fillStyle = cssc(c); g.fillRect(0, 0, w, 46); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 0, w, 3); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 43, w, 3);
  if (shop.marca && typeof marcaLogo === 'function') marcaLogo(g, shop.marca, w / 2, 23, 32, { dark: true });
  else { g.fillStyle = 'rgb(246,238,214)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 24px "Playfair Display", Georgia, serif'; g.fillText(shop.sign || '', w / 2, 25, w - 20); }
  return T;
}

/* ---------- pintar un edificio: la pared con sus huecos ---------- */
function facadePaint(B) {
  const A = facAssets(), S = B.S, r = mulberry32(B.seed), w = B.w, h = B.h, T = tex(w, h, FAC.D), g = T.g, wall = B.wall;
  g.fillStyle = cssc(wall); g.fillRect(0, 0, w, h);
  if (S.mat === 'brick') { g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = g.createPattern(A.brick.c, 'repeat'); g.setTransform(1, 0, 0, 1, r() * 100, r() * 100); g.fillRect(-200, -200, T.c.width + 400, T.c.height + 400); g.restore(); g.save(); g.globalAlpha = .45; g.fillStyle = cssc(wall); g.fillRect(0, 0, w, h); g.restore(); }
  else if (S.mat === 'stone') { wcWash(g, rectP(0, 0, w, h), wall, .7, { reserve: false, amt: 2, seed: B.seed, edge: false, step: 40 }); g.strokeStyle = cssc(shc(wall, -.18), .5); g.lineWidth = 1; for (let y = 0; y < h; y += 46) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }
  else wcWash(g, rectP(0, 0, w, h), wall, .6, { reserve: false, amt: 2, seed: B.seed, edge: false, step: 40, bloom: shc(wall, -.12) });
  /* ventanas: posiciones en cm con y hacia abajo desde el techo (convertidas a y del mundo al final) */
  const [ww, wh] = S.win, cols = Math.max(2, Math.floor(w / S.cols)), gap = w / cols; B.wins = []; B.bays = [];
  for (let f = 0; f < B.nf; f++) for (let c = 0; c < cols; c++) {
    const yb = h - B.GH - f * S.FL - (S.FL - wh) * .45, yt = yb - wh;   // en coordenadas de la textura (0 = techo)
    const cx = gap * (c + .5), xs = S.pair ? [cx - ww * .52, cx + ww * .52] : [cx];
    for (const xc of xs) B.wins.push({ x0: xc - ww / 2, x1: xc + ww / 2, ty0: yt, ty1: yb, f, c });
    if (f === 0) B.bays.push(cx);
  }
  if (S.piers) for (const W_ of B.wins) if (W_.f > 0 || !B.shop) { g.fillStyle = cssc(shc(mixc(wall, [70, 112, 116], .45), -.05)); g.fillRect(W_.x0 - 4, W_.ty1 + 8, W_.x1 - W_.x0 + 8, S.FL - (W_.ty1 - W_.ty0) - 26); }   // antepechos de color
  /* manchas de humedad y bajante */
  g.save(); g.globalCompositeOperation = 'multiply'; for (let k = 0; k < 4; k++) { const x = r() * w, ll = 120 + r() * 300, sg = g.createLinearGradient(0, 0, 0, ll); sg.addColorStop(0, 'rgba(70,64,70,.3)'); sg.addColorStop(1, 'rgba(70,64,70,0)'); g.fillStyle = sg; g.fillRect(x, 0, 20 + r() * 40, ll); } g.restore();
  g.fillStyle = 'rgba(60,60,66,.8)'; g.fillRect(w - 16, 0, 7, h);
  /* planta baja */
  const shop = B.shop; if (shop) { const m = 50; shop.x0 = m; shop.x1 = w - m; shop.ty0 = h - 300; B.signT = facSign(shop, shop.x1 - shop.x0 + 30); }
  if (S.stoop) { B.door = { x0: w * .25 - 55, x1: w * .25 + 55, ty0: h - B.GH + 10, ty1: h - 110 }; B.wins.push({ x0: w * .62 - 50, x1: w * .62 + 50, ty0: h - B.GH + 40, ty1: h - 140, f: -1 }, { x0: w * .62 - 50, x1: w * .62 + 50, ty0: h - 70, ty1: h - 14, f: -2, low: true }); }
  if (!shop && !S.stoop) { B.door = { x0: w / 2 - 55, x1: w / 2 + 55, ty0: h - 270, ty1: h }; }
  wcTex(g, T.c.width, T.c.height, .3, .25);
  /* troquelar: ventanas, escaparate, puerta (los interiores se ven por ahí) */
  g.save(); g.globalCompositeOperation = 'destination-out';
  for (const W_ of B.wins) g.fillRect(W_.x0, W_.ty0, W_.x1 - W_.x0, W_.ty1 - W_.ty0);
  if (shop) g.fillRect(shop.x0, shop.ty0, shop.x1 - shop.x0, 300);
  g.restore();
  if (B.door) { const D = B.door; g.fillStyle = 'rgb(66,42,32)'; g.fillRect(D.x0, D.ty0, D.x1 - D.x0, D.ty1 - D.ty0); g.fillStyle = 'rgba(255,214,150,.45)'; g.fillRect(D.x0 + 10, D.ty0 + 10, D.x1 - D.x0 - 20, 40); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(D.x0 + 12, D.ty0 + 60, (D.x1 - D.x0) / 2 - 16, D.ty1 - D.ty0 - 76); g.fillRect((D.x0 + D.x1) / 2 + 4, D.ty0 + 60, (D.x1 - D.x0) / 2 - 16, D.ty1 - D.ty0 - 76); }
  texShadeKeep(T, [132, 150, 172], .2);
  B.T = T;
  /* ventanas → mundo */
  const toW = q => ({ x0: B.x + q.x0, x1: B.x + q.x1, y0: q.ty0 - h, y1: q.ty1 - h, z: B.z, seed: B.seed + q.x0 * .1 + q.ty0 * .01, wall, low: q.low });
  B.winsW = B.wins.map(toW);
  if (shop) B.shopW = { x0: B.x + shop.x0 + 6, x1: B.x + shop.x1 - 6, y0: -276, y1: -42, z: B.z, seed: B.seed + 99, wall };
  return B;
}

/* ---------- geometría: cajas con sus caras visibles y la sombra sobre la pared ---------- */
const facLight = (c, k) => cssc(shc(c, k));
function facBox(x0, x1, y0, y1, z0, z1, c, night) {   /* z0 delante, z1 pegado a la pared */
  const n = night ? -.55 : 0, F = (pts, k) => { const P = poly3(pts); if (P) { ctx.fillStyle = facLight(c, k + n); ctx.fill(P); } };
  if (CAM.y < y0) F([[x0, y0, z1], [x1, y0, z1], [x1, y0, z0], [x0, y0, z0]], .22);
  if (CAM.y > y1) F([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], -.42);
  if (CAM.x < x0) F([[x0, y0, z1], [x0, y0, z0], [x0, y1, z0], [x0, y1, z1]], -.18);
  if (CAM.x > x1) F([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], -.3);
  F([[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], 0);
}
/* sombra de una pieza de profundidad d sobre la pared (barrido hacia abajo a la derecha) */
function facShadowRect(P, x0, x1, y0, y1, d, z) { const ox = FAC.SUN[0] * d, oy = FAC.SUN[1] * d, pts = [[x0, y0], [x1, y0], [x1 + ox, y0 + oy], [x1 + ox, y1 + oy], [x0 + ox, y1 + oy], [x0, y1]].map(([x, y]) => PJ(x, y, z)); P.moveTo(...pts[0]); for (const p of pts) P.lineTo(...p); P.closePath(); }

/* ---------- dibujar un edificio (manda sus piezas a la lista de profundidad) ---------- */
function facadeDraw(B, t, o = {}) {
  const x0 = B.x, x1 = B.x + B.w, Z = B.z, S = B.S, night = clamp(o.night ?? 0), A = facAssets();
  const a = PJ(x0, -B.h - 600, Z), b = PJ(x1, 0, Z); if (b[0] < -SW / 2 - 200 || a[0] > SW / 2 + 200) return;
  const k = PS(Z) * U, fine = k > .5, trim = shc(B.wall, S.mat === 'brick' ? .35 : -.12), stone = S.mat === 'brick' ? [206, 196, 176] : trim;
  /* 1 · lo que se ve por los huecos (detrás de la pared) */
  put(Z + 500, () => {
    const st = o.stats, t0 = o.ms ? performance.now() : 0;
    for (const W_ of B.winsW) interiorWindow(W_, o.tipo || null, W_.seed, { night, t, lod: o.lod, stats: st, wall: B.wall, litRects: o.litRects, litP: o.litP, litCol: o.litCol, glow: o.glow, npc: o.npc, mullion: S.style === 'loft' ? { v: 2 } : undefined, sill: W_.low ? 0 : undefined });
    if (B.shopW) {
      const sh = B.shop, W_ = B.shopW;
      const lr = [];
      interiorWindow(W_, sh.tipo, W_.seed, { shop: true, keeper: sh.keeper, night, t, lod: o.lod, stats: st, wall: B.wall, litRects: lr, litP: night > .5 ? .85 : .9, reveal: 44, sill: 42, h: 330, depth: 520, curtains: false, mullion: { v: 3, top: 46, dz: 44, col: 'rgb(60,56,52)' } });
      /* lo encendido que queda fuera del velo de noche empieza bajo el toldo (si no, el toldo se ve a medias) */
      if (o.litRects) for (const R of lr) { const yb = B.awn ? Math.max(R.y, PJ(W_.x0, -206, Z - 130)[1]) : R.y; if (R.y + R.h > yb) o.litRects.push({ ...R, y: yb, h: R.y + R.h - yb }); }
      /* el hueco del escaparate: zócalo, dintel y jambas hundidas */
      const zr = Z + 44, sx0 = x0 + sh.x0, sx1 = x0 + sh.x1;
      facBox(sx0, sx1, -42, 0, zr - 2, zr + 2, shc(sh.col, .1), night); facBox(sx0, sx1, -300, -276, zr - 2, zr + 2, shc(sh.col, -.1), night);
      for (const [xa, vis] of [[sx0, CAM.x > sx0], [sx1, CAM.x < sx1]]) if (vis) { const P = poly3([[xa, -300, Z], [xa, -300, zr], [xa, 0, zr], [xa, 0, Z]]); if (P) { ctx.fillStyle = facLight(B.wall, night ? -.75 : -.3); ctx.fill(P); } }
      { const P = poly3([[sx0, -300, Z], [sx1, -300, Z], [sx1, -300, zr], [sx0, -300, zr]]); if (P && CAM.y > -300) { ctx.fillStyle = facLight(B.wall, night ? -.8 : -.5); ctx.fill(P); } }
      if (night > .3) { const m = PJ((sx0 + sx1) / 2, -40, Z - 60); LGF(m[0], m[1], (sx1 - sx0) * .75 * PS(Z), '255,196,130', .3 * night); }   // el escaparate alumbra la acera
    }
    if (o.ms) o.ms.int += performance.now() - t0;
  });
  /* 2 · la pared y las sombras de todo lo que sobresale */
  put(Z + .5, () => {
    vplane(B.T, [x0, Z], [x1, Z], -B.h, 0, { n: 1 });
    const P = new Path2D();
    if (S.cornice) facShadowRect(P, x0, x1, -B.h, -B.h + S.cornice.h, S.cornice.d, Z);
    for (let f = 1; f <= B.nf; f++) { const y = -B.GH - (f - 1) * S.FL + 6; if (f > 1 || !B.shop) facShadowRect(P, x0, x1, y - 10, y, 7, Z); }
    if (fine) for (const W_ of B.winsW) { facShadowRect(P, W_.x0 - 10, W_.x1 + 10, W_.y0 - 16, W_.y0, 8, Z); facShadowRect(P, W_.x0 - 8, W_.x1 + 8, W_.y1, W_.y1 + 7, 10, Z); }
    if (S.pilasters || S.piers) for (const px of facPiers(B)) facShadowRect(P, px - (S.piers ? 20 : 15), px + (S.piers ? 20 : 15), S.piers ? -B.h - 70 : -B.h + 40, S.piers ? -B.GH : B.shop ? -352 : 0, S.piers ? 20 : 14, Z);
    if (B.shop) { facShadowRect(P, x0 + B.shop.x0 - 15, x0 + B.shop.x1 + 15, -352, -304, 6, Z); if (B.awn) facShadowRect(P, x0 + B.shop.x0 - 15, x0 + B.shop.x1 + 15, -300, -232, 130, Z); }
    if (B.escape) facEscape(B, true, night);
    ctx.fillStyle = `rgba(28,22,40,${night ? .18 : FAC.SH})`; ctx.fill(P);
  });
  /* 3 · relieve: impostas, dinteles y alféizares, pilastras o pilares, cornisa */
  put(Z - 2, () => {
    for (let f = 1; f <= B.nf; f++) { const y = -B.GH - (f - 1) * S.FL + 6; if (f > 1 || !B.shop) facBox(x0, x1, y - 10, y, Z - 7, Z, trim, night); }
    if (fine) for (const W_ of B.winsW) {
      if (S.pediment && !W_.low) { const P = poly3([[W_.x0 - 14, W_.y0 - 14, Z - 9], [(W_.x0 + W_.x1) / 2, W_.y0 - 54, Z - 9], [W_.x1 + 14, W_.y0 - 14, Z - 9]]); if (P) { ctx.fillStyle = facLight(stone, night ? -.6 : .05); ctx.fill(P); } }
      facBox(W_.x0 - 10, W_.x1 + 10, W_.y0 - 16, W_.y0, Z - 8, Z, stone, night);
      facBox(W_.x0 - 8, W_.x1 + 8, W_.y1, W_.y1 + 7, Z - 10, Z, stone, night);
    }
    if (S.pilasters || S.piers) for (const px of facPiers(B)) S.piers ? facBox(px - 20, px + 20, -B.h - 70, -B.GH, Z - 20, Z, shc(B.wall, .08), night) : facBox(px - 15, px + 15, -B.h + 40, B.shop ? -352 : 0, Z - 14, Z, shc(B.wall, -.06), night);
    if (S.cornice) { const C = S.cornice; facBox(x0 - 8, x1 + 8, -B.h - 6, -B.h + C.h * .45, Z - C.d, Z, trim, night); facBox(x0, x1, -B.h + C.h * .45, -B.h + C.h, Z - C.d * .55, Z, shc(trim, -.08), night);
      if (C.brackets && fine) for (let x = x0 + 20; x < x1 - 10; x += 64) facBox(x, x + 12, -B.h + C.h, -B.h + C.h + 26, Z - C.d * .5, Z, trim, night);
      if (C.dentil && fine) for (let x = x0 + 6; x < x1 - 6; x += 22) facBox(x, x + 11, -B.h + C.h * .45, -B.h + C.h * .45 + 10, Z - C.d * .7, Z - C.d * .55, trim, night); }
    else if (S.piers) facBox(x0, x1, -B.h - 10, -B.h + 6, Z - 10, Z, shc(B.wall, .12), night);
    if (B.shop) facBox(x0 + B.shop.x0 - 15, x0 + B.shop.x1 + 15, -352, -304, Z - 6, Z, B.shop.col, night);
  });
  /* rótulo (encendido de noche) */
  if (B.shop && B.signT) put(Z - 6.5, () => { const sx0 = x0 + B.shop.x0 - 15, sx1 = x0 + B.shop.x1 + 15; vplane(B.signT, [sx0, Z - 6.2], [sx1, Z - 6.2], -350, -306, { n: 1 });
    if (night > .3) { const p = PJ(sx0, -350, Z - 6.2), q = PJ(sx1, -306, Z - 6.2); if (o.litRects) o.litRects.push({ x: p[0], y: p[1], w: q[0] - p[0], h: q[1] - p[1] }); LGF((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (q[0] - p[0]) * .7, '255,214,170', .18 * night); } });
  /* escalinata de piedra parda */
  if (S.stoop) put(Math.min(Z - 100, o.frontZ ?? 1e9), () => { const D = B.door, dx0 = x0 + D.x0 - 30, dx1 = x0 + D.x1 + 30; for (let s = 0; s < 6; s++) facBox(dx0, dx1, -(6 - s) * 18, 0, Z - (s + 1) * 30, Z - s * 30, shc(B.wall, -.05 + s * .02), night);
    ctx.strokeStyle = night ? 'rgb(20,18,22)' : 'rgb(36,32,34)'; ctx.lineWidth = Math.max(1, 2.4 * PS(Z) ); ctx.beginPath(); for (const xx of [dx0 + 4, dx1 - 4]) { const p = PJ(xx, -100, Z - 10), q = PJ(xx, -12, Z - 190), p2 = PJ(xx, -10, Z - 190); ctx.moveTo(...p); ctx.lineTo(...q); ctx.lineTo(...p2); } ctx.stroke(); });
  /* escalera de incendios de hierro */
  if (B.escape) put(Z - 60, () => facEscape(B, false, night));
  /* toldo de lona a rayas */
  if (B.awn) put(Math.min(Z - 130, o.frontZ ?? 1e9), () => facAwning(B, night));
  /* género en la acera y pizarra */
  if (B.shop && B.shop.props && A[B.shop.props]) put(Math.min(Z - 70, o.frontZ ?? 1e9), () => bill(A[B.shop.props], x0 + (B.shop.props === 'pizarra' ? B.shop.x1 - 30 : B.shop.x0 + 70), 0, Z - 70));
  /* azotea: tela asfáltica y el pretil (solo se ve desde arriba) */
  if (CAM.y < -B.h) put(Z + FAC.DEEP - 20, () => { const P = poly3([[x0, -B.h, Z], [x1, -B.h, Z], [x1, -B.h, Z + FAC.DEEP], [x0, -B.h, Z + FAC.DEEP]]); if (P) { ctx.fillStyle = facLight([96, 92, 96], night ? -.6 : 0); ctx.fill(P); }
    const Q = poly3([[x0, -B.h, Z + 30], [x1, -B.h, Z + 30], [x1, -B.h, Z + FAC.DEEP], [x0, -B.h, Z + FAC.DEEP]]); if (Q) { ctx.fillStyle = 'rgba(40,36,44,.18)'; ctx.fill(Q); } });
  /* azotea: depósito de agua y chimeneas */
  if (B.tower) put(Z + 420, () => bill(A.tower, x0 + B.w * (.3 + hsh(B.seed, 4) * .4), -B.h, Z + 420));
  if (S.mat !== 'stucco') put(Z + 150, () => { for (let c = 0; c < 2; c++) { const cx = x0 + B.w * (.2 + c * .5 + hsh(B.seed, c) * .1); facBox(cx, cx + 46, -B.h - 90, -B.h, Z + 120, Z + 170, shc(B.wall, -.1), night); } });
}
function facPiers(B) { const S = B.S, out = []; if (S.piers) { const cols = Math.max(2, Math.floor(B.w / S.cols)), gap = B.w / cols; for (let c = 0; c <= cols; c++) out.push(B.x + c * gap); } else if (S.pilasters) { const cols = Math.max(2, Math.floor(B.w / S.cols)), gap = B.w / cols; for (let c = 0; c <= cols; c++) out.push(B.x + Math.min(B.w - 15, Math.max(15, c * gap))); } return out; }
/* escalera de incendios: plataformas por piso, barandillas, tramos en zigzag y escalera colgante. shadow = su sombra sobre la pared */
function facEscape(B, shadow, night) {
  const S = B.S, Z = B.z, ex0 = B.x + B.w * .14, ex1 = ex0 + Math.min(B.w * .62, 440), D = 110, P = new Path2D();
  const pt = (x, y, z) => shadow ? PJ(x + FAC.SUN[0] * (Z - z), y + FAC.SUN[1] * (Z - z), Z) : PJ(x, y, z);
  const L = (a, b) => { const p = pt(...a), q = pt(...b); P.moveTo(p[0], p[1]); P.lineTo(q[0], q[1]); };
  const plats = []; for (let f = 1; f <= B.nf; f++) plats.push(-B.GH - (f - 1) * S.FL - 30);
  for (const [i, py] of plats.entries()) {
    const zf = Z - D;
    if (!shadow) facBox(ex0, ex1, py, py + 6, zf, zf + 5, [40, 38, 42], night);   // canto delantero; el piso es una reja
    for (let x = ex0 + 8; x < ex1; x += 13) L([x, py + 3, zf], [x, py + 3, Z]);
    L([ex0, py - 90, zf], [ex1, py - 90, zf]); L([ex0, py - 45, zf], [ex1, py - 45, zf]);
    for (let x = ex0; x <= ex1 + 1; x += 18) L([x, py, zf], [x, py - 90, zf]);
    for (const x of [ex0, ex1]) { L([x, py - 90, zf], [x, py - 90, Z]); L([x, py - 45, zf], [x, py - 45, Z]); }
    if (i < plats.length - 1) { const up = plats[i + 1], lx0 = i % 2 ? ex1 - 50 : ex0 + 50, lx1 = i % 2 ? ex0 + 70 : ex1 - 70, zs = Z - 34; L([lx0, py, zs], [lx1, up, zs]); L([lx0, py - 80, zs], [lx1, up - 80, zs]); for (let s = 1; s < 14; s++) { const u = s / 14; L([lerp(lx0, lx1, u), lerp(py, up, u), zs - 10], [lerp(lx0, lx1, u), lerp(py, up, u), zs + 10]); } }
  }
  const dl = ex1 - 60; L([dl, plats[0], Z - D + 10], [dl, plats[0] + 150, Z - D + 10]); L([dl + 30, plats[0], Z - D + 10], [dl + 30, plats[0] + 150, Z - D + 10]); for (let y = plats[0]; y < plats[0] + 150; y += 16) L([dl, y, Z - D + 10], [dl + 30, y, Z - D + 10]);
  ctx.save(); ctx.lineCap = 'round';
  if (shadow) { ctx.strokeStyle = `rgba(28,22,40,${night ? .12 : .32})`; ctx.lineWidth = Math.max(1, 3.2 * PS(Z)); }
  else { ctx.strokeStyle = night ? 'rgb(16,15,18)' : 'rgb(34,32,36)'; ctx.lineWidth = Math.max(1, 2.4 * PS(Z - 60)); }
  ctx.stroke(P); ctx.restore();
}
function facAwning(B, night) {
  const sh = B.shop, x0 = B.x + sh.x0 - 15, x1 = B.x + sh.x1 + 15, Z = B.z, yb = -300, yf = -232, zf = Z - 130, n = Math.max(4, Math.round((x1 - x0) / 34)), [c1, c2] = sh.awning, dk = night ? -.1 : 0;
  for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n), c = i % 2 ? c2 : c1, P = poly3([[a, yb, Z - 1], [b, yb, Z - 1], [b, yf, zf], [a, yf, zf]]); if (P) { ctx.fillStyle = facLight(c, (CAM.y < yf ? .12 : -.25) + dk); ctx.fill(P); } }
  for (let i = 0; i < n; i++) { const a = lerp(x0, x1, i / n), b = lerp(x0, x1, (i + 1) / n), c = i % 2 ? c2 : c1, pts = [[a, yf, zf], [b, yf, zf]]; for (let s = 0; s <= 6; s++) { const u = s / 6; pts.push([lerp(b, a, u), yf + 20 + Math.sin(u * PI) * 6, zf]); } const P = poly3(pts); if (P) { ctx.fillStyle = facLight(c, -.05 + dk); ctx.fill(P); } }
  for (const [xx, vis] of [[x0, CAM.x < x0], [x1, CAM.x > x1]]) if (vis) { const P = poly3([[xx, yb, Z - 1], [xx, yf, zf], [xx, yf + 20, zf]]); if (P) { ctx.fillStyle = facLight(c1, -.35 + dk); ctx.fill(P); } }
}
/* paredes laterales que deja ver un retranqueo o un edificio más alto */
function facadeSides(list, o = {}) {
  const night = clamp(o.night ?? 0);
  for (let i = 0; i < list.length - 1; i++) {
    const L_ = list[i], R_ = list[i + 1], bx = R_.x, side = (Bd, x, zFrom, zTo, yTop, yBot, vis) => { if (!vis) return; put(zFrom + .3, () => { const P = poly3([[x, yTop, zFrom], [x, yTop, zTo], [x, yBot, zTo], [x, yBot, zFrom]]); if (P) { ctx.fillStyle = facLight(Bd.wall, night ? -.8 : -.42); ctx.fill(P); } }); };
    if (L_.z < R_.z) side(L_, bx, L_.z, R_.z, -L_.h, 0, CAM.x > bx);
    if (R_.z < L_.z) side(R_, bx, R_.z, L_.z, -R_.h, 0, CAM.x < bx);
    if (L_.h > R_.h) side(L_, bx, Math.max(L_.z, R_.z), L_.z + FAC.DEEP, -L_.h, -R_.h, CAM.x > bx);
    if (R_.h > L_.h) side(R_, bx, Math.max(L_.z, R_.z), R_.z + FAC.DEEP, -R_.h, -L_.h, CAM.x < bx);
  }
}
function facadesDraw(list, t, o = {}) { for (const B of list) facadeDraw(B, t, o); facadeSides(list, o); }
/* en los charcos: la pared de cada edificio reflejada (una imagen por edificio) */
function facadesMirror(list, a = .55) { ctx.save(); ctx.globalAlpha = a; for (const B of list) { const p = PJ(B.x, 0, B.z), q = PJ(B.x + B.w, 0, B.z); if (q[0] < -SW / 2 || p[0] > SW / 2) continue; vplane(B.T, [B.x, B.z], [B.x + B.w, B.z], B.h, 0, { n: 1 }); } ctx.restore(); }
