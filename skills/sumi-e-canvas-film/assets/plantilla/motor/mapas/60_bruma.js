/* =====================================================================
   MAPAS DE ALMAGRE · EL PASEO DE LA BRUMA Y BRASA Y BRUMA (zona compartida entre películas)
   El paseo de tablas que baja del parque del Invernadero al mar. A un lado, Brasa y Bruma (dos estrellas en la Guía Brújula):
   tejado de cobre, chimenea, el rótulo con sus dos estrellas y la sala a la vista por los ventanales; al otro, su terraza
   sobre el agua, con farolillos. Por la mañana sube la bruma del mar (de ahí el nombre).
   Planta del paseo (cm, la cámara mira hacia +z):
     · el paseo de tablas: x −2400…2400, z 250…1000 (se anda en z 450…850), y 0; farolas en z 960;
     · Brasa y Bruma: fachada en z 1100, de x −1100 a 300, dos plantas (alero en y −560, cumbrera del tejado de cobre en −780),
       chimenea en x −850; la puerta en x −420…−220 bajo el toldo; ventanales de la sala a los dos lados;
     · la terraza: tarima en x 420…1900, z 1080…1420, a 30 cm, con barandilla al mar, cuatro mesas y cuerdas de farolillos;
     · el mar: desde z 1500 hasta el horizonte, con la bruma por encima.
   drawBruma(t, o): o.hour (6…24), o.mist (0…1 la bruma; por defecto, de mañana), o.items(put, t), o.fx(t).
   LA SALA (drawBrasaSala): el comedor, x −600…600, z 150…900, techo y −340; boiserie oscura y papel de damasco, suelo de
   espiga, ventanales al mar en la pared del fondo (x −520…80), la puerta de vaivén de la cocina con su ojo de buey a la derecha
   del fondo (x 300…440), seis mesas con mantel, velas y copas, la lámpara de araña en el centro y el atril del maître.
   drawBrasaSala(t, o): o.hour, o.items(put, t), o.fx(t).
   Personajes: en el paseo y 0 (z 450…850); en la sala y 0 (z 300…620).
   ===================================================================== */
const BRU = { ZF: 1100, X0: -1100, X1: 300, EAVE: -560, RIDGE: -780, DOOR: [-420, -220], CHIM: -850, TER: { x0: 420, x1: 1900, z0: 1080, z1: 1420, y: -30 }, SEA: 1500,
  LAMPS: [-1700, -500, 700, 1900], MESAS: [[620, 1200], [980, 1300], [1340, 1190], [1700, 1300]] };
const SALA_B = { X0: -600, X1: 600, ZF: 150, ZB: 900, Y0: -340, WIN: [-520, 80], PUERTA: [300, 440], MESAS: [[-380, 420], [0, 400], [380, 440], [-300, 680], [80, 700], [-520, 560]] };
const BRX = {};
/* ---------- pintar una vez ---------- */
function brumaPaint() {
  BRX.deck = matWood(1200, 760, { seed: 961, c: [150, 116, 82], plank: 26 }); texShade(BRX.deck, [190, 160, 130], .15);
  BRX.brick = matBrick(1400, 560, { seed: 962 }); texShade(BRX.brick, [170, 120, 100], .15);
  BRX.terr = matWood(1500, 340, { seed: 963, c: [176, 140, 100], plank: 22 });
  /* el rótulo: Brasa y Bruma con sus dos estrellas, en latón sobre verde botella */
  { const T = tex(520, 110, 1.6), g = T.g; g.fillStyle = 'rgb(28,52,44)'; g.fillRect(0, 0, 520, 110); g.strokeStyle = 'rgb(206,170,96)'; g.lineWidth = 5; g.strokeRect(6, 6, 508, 98);
    g.fillStyle = 'rgb(226,192,120)'; g.font = 'italic 700 50px "Playfair Display", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Brasa y Bruma', 260, 48, 470);
    for (const x of [236, 284]) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -PI / 2 + k * PI / 5, r = k % 2 ? 6 : 14; g.lineTo(x + Math.cos(a) * r, 90 + Math.sin(a) * r); } g.closePath(); g.fill(); } BRX.sign = T; }
  /* la sala por dentro, tal como se ve por los ventanales: luz cálida, manteles y una lámpara */
  { const T = tex(400, 260, 1), g = T.g, L = g.createLinearGradient(0, 0, 0, 260); L.addColorStop(0, 'rgb(120,70,44)'); L.addColorStop(1, 'rgb(230,170,100)'); g.fillStyle = L; g.fillRect(0, 0, 400, 260);
    for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(255,248,230,.85)'; g.fillRect(20 + i * 96, 170, 70, 24); g.fillStyle = 'rgba(70,40,30,.6)'; g.fillRect(28 + i * 96, 194, 6, 50); g.fillRect(76 + i * 96, 194, 6, 50); g.fillStyle = 'rgb(255,220,140)'; g.fillRect(52 + i * 96, 156, 4, 14); }
    g.fillStyle = 'rgba(255,230,160,.8)'; g.beginPath(); g.arc(200, 40, 26, 0, TAU); g.fill(); BRX.salaVista = T; }
  /* la sala de verdad */
  BRX.suelo = matParquet(1200, 750, { seed: 964 }); texShade(BRX.suelo, [150, 100, 70], .2);
  BRX.papel = (() => { const T = tex(1200, 340, 1.2), g = T.g; g.fillStyle = 'rgb(96,30,36)'; g.fillRect(0, 0, 1200, 340); g.fillStyle = 'rgba(170,90,70,.35)';
    for (let y = 20; y < 210; y += 46) for (let x = (y / 46 % 2) * 30; x < 1200; x += 60) { g.beginPath(); g.ellipse(x, y, 10, 16, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x, y - 22); g.lineTo(x + 6, y); g.lineTo(x, y + 22); g.lineTo(x - 6, y); g.fill(); }
    const W_ = matWood(1200, 130, { seed: 965, c: [70, 40, 28], plank: 130 }); g.drawImage(W_.c, 0, 210, 1200, 130); g.fillStyle = 'rgb(196,150,74)'; g.fillRect(0, 206, 1200, 5); return T; })();
  BRX.techo = matPlaster(1200, 750, { seed: 966, c: [236, 222, 200] });
}
/* una línea en el mundo, con su grosor en cm */
function bruLinea(a, b, w, c) { const p = PJ(...a), q = PJ(...b); ctx.strokeStyle = typeof c === 'string' ? c : cssc(c); ctx.lineWidth = Math.max(1, w * PS((a[2] + b[2]) / 2)); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
const bruPoly = (pts, c) => { const P = poly3(pts); if (P) { ctx.fillStyle = typeof c === 'string' ? c : cssc(c); ctx.fill(P); } return P; };
/* la luz de la hora: [hora, cielo arriba, cielo abajo, mar, noche 0…1] */
const BRU_SKY = [[6, [120, 140, 190], [250, 200, 170], [90, 120, 150], .3], [9, [120, 178, 228], [214, 232, 240], [70, 130, 170], 0], [17, [110, 170, 226], [230, 236, 240], [70, 130, 170], 0],
  [19.5, [90, 90, 150], [250, 170, 130], [80, 90, 130], .2], [21, [20, 26, 60], [60, 60, 110], [24, 34, 60], .8], [25, [12, 16, 40], [30, 36, 70], [14, 20, 40], .9]];
function bruLuz(h) { let i = 0; while (i < BRU_SKY.length - 2 && h > BRU_SKY[i + 1][0]) i++; const A = BRU_SKY[i], B = BRU_SKY[i + 1], u = sm(clamp((h - A[0]) / (B[0] - A[0])));
  return { top: mixc(A[1], B[1], u), bot: mixc(A[2], B[2], u), mar: mixc(A[3], B[3], u), noche: lerp(A[4], B[4], u) }; }
/* ---------- el paseo ---------- */
function drawBruma(t, o = {}) {
  lightsBegin(); T0();
  const h = o.hour ?? 10, L = bruLuz(h), N = L.noche, mist = o.mist ?? clamp(1 - (h - 6) / 4) * .9 + .15, hz = PJ(0, 0, 1e6)[1];
  /* cielo y mar */
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const top = toPx([0, hz])[1], sk = ctx.createLinearGradient(0, 0, 0, top); sk.addColorStop(0, cssc(L.top)); sk.addColorStop(1, cssc(L.bot)); ctx.fillStyle = sk; ctx.fillRect(0, 0, W, top + 2);
  const shore = toPx(PJ(0, 0, BRU.SEA))[1], ms = ctx.createLinearGradient(0, top, 0, shore); ms.addColorStop(0, cssc(shc(L.mar, .15))); ms.addColorStop(1, cssc(shc(L.mar, -.15))); ctx.fillStyle = ms; ctx.fillRect(0, top, W, Math.max(1, shore - top + 2)); ctx.restore(); T0();
  if (N > .4) for (let i = 0; i < 40; i++) { const p = [(hsh(i, 1) - .5) * SW, hsh(i, 2) * (hz + 500) - 500]; if (p[1] > hz - 10) continue; ctx.fillStyle = `rgba(255,255,240,${(N - .4) * (.4 + .6 * Math.abs(Math.sin(t + i)))})`; ctx.fillRect(p[0], p[1], 2, 2); }
  for (let k = 0; k < 5; k++) { const z = lerp(9000, BRU.SEA + 200, ((t / 8 + k / 5) % 1)), a = .25 * Math.sin(((t / 8 + k / 5) % 1) * PI); ctx.strokeStyle = `rgba(250,252,255,${a})`; ctx.lineWidth = Math.max(.8, 2 * PS(z)); ctx.beginPath(); for (let x = CAM.x - 6000; x <= CAM.x + 6000; x += 300) { const p = PJ(x, 0, z + Math.sin(x * .002 + t) * 30); x === CAM.x - 6000 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); } ctx.stroke(); }
  /* los árboles del parque, a la izquierda, al fondo */
  if (typeof PKX !== 'undefined' && PKX.trees) for (let k = 0; k < 4; k++) bill(PKX.trees[k % PKX.trees.length], -2600 - k * 520, 0, 1400 + k * 140, { a: .9 });
  /* el paseo de tablas, su canto y las farolas */
  for (let k = Math.floor((CAM.x - 4800) / 1200); k * 1200 < CAM.x + 4800; k++) hplane(BRX.deck, k * 1200, k * 1200 + 1200, 250, 1000, 0);
  bruPoly([[-6000, 0, 1000], [6000, 0, 1000], [6000, 14, 1000], [-6000, 14, 1000]], [96, 72, 52]);
  BRU.LAMPS.forEach(x => put(960, () => { bruLinea([x, 0, 960], [x, -360, 960], 8, [40, 46, 50]); bruLinea([x, -360, 960], [x + 40, -380, 960], 5, [40, 46, 50]); const p = PJ(x + 46, -372, 960), s = PS(960);
    ctx.fillStyle = N > .3 ? 'rgb(255,226,160)' : 'rgb(220,214,190)'; ctx.beginPath(); ctx.arc(p[0], p[1], 9 * s, 0, TAU); ctx.fill(); if (N > .2) LGT(p[0], p[1] + 120 * s, 300 * s, '255,214,150', N * .9); }));
  /* Brasa y Bruma */
  put(BRU.ZF + 300, () => bruFachada(t, N));
  /* la terraza, con su barandilla al mar, las mesas y los farolillos */
  put(BRU.TER.z0, () => bruTerraza(t, N));
  /* la bruma del mar: bandas blancas que se arrastran despacio, más espesas lejos (cada una en su profundidad: detrás del restaurante) */
  if (mist > .02) for (let i = 0; i < 6; i++) { const z = lerp(BRU.SEA + 200, 4000, i / 5); put(z, () => { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const y = toPx(PJ(0, -40, z))[1], h_ = 40 * U * (1 + i * .2);
    const g = ctx.createLinearGradient(0, y - h_, 0, y + h_); g.addColorStop(0, 'rgba(240,244,248,0)'); g.addColorStop(.5, `rgba(240,244,248,${mist * .3})`); g.addColorStop(1, 'rgba(240,244,248,0)'); ctx.fillStyle = g; ctx.fillRect(0, y - h_, W, 2 * h_); ctx.restore(); T0(); }); }
  if (o.items) o.items(put, t);
  flush();
  if (o.fx) o.fx(t);
  if (N > .05) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = cssc(mixc([255, 255, 255], [90, 100, 160], N * .8)); ctx.fillRect(0, 0, W, H); ctx.restore(); T0(); }
  lightsComp(0); lightsComp(1);
}
/* la fachada: ladrillo, alero blanco, tejado de cobre con su verdín, chimenea con humo, ventanales de la sala, la puerta bajo el toldo y el rótulo */
function bruFachada(t, N) {
  const { ZF, X0, X1, EAVE, RIDGE, DOOR, CHIM } = BRU, D = 420;
  /* el costado que se ve (si la cámara está a la derecha) */
  if (CAM.x > X1) bruPoly([[X1, EAVE, ZF], [X1, EAVE, ZF + D], [X1, 0, ZF + D], [X1, 0, ZF]], [120, 70, 56]);
  vplane(BRX.brick, [X0, ZF], [X1, ZF], EAVE, 0);
  /* tejado de cobre: el faldón delantero (y su verdín) */
  const R = bruPoly([[X0 - 40, EAVE - 6, ZF - 30], [X1 + 40, EAVE - 6, ZF - 30], [X1 + 40, RIDGE, ZF + D / 2], [X0 - 40, RIDGE, ZF + D / 2]], [184, 104, 60]);
  if (R) { ctx.save(); ctx.clip(R); for (let x = X0 - 40; x < X1 + 40; x += 46) bruLinea([x, EAVE - 6, ZF - 30], [x, RIDGE, ZF + D / 2], 3, [150, 80, 46]); for (let i = 0; i < 14; i++) { const x = X0 + hsh(i, 31) * (X1 - X0), p = PJ(x, lerp(EAVE, RIDGE, .3 + hsh(i, 32) * .5), ZF + 60), s = PS(ZF); ctx.fillStyle = 'rgba(110,190,160,.35)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 40 * s, 14 * s, 0, 0, TAU); ctx.fill(); } ctx.restore(); }
  bruPoly([[X0 - 46, EAVE - 14, ZF - 34], [X1 + 46, EAVE - 14, ZF - 34], [X1 + 46, EAVE + 6, ZF - 34], [X0 - 46, EAVE + 6, ZF - 34]], [236, 230, 214]);
  /* la chimenea y su humo (el binchotan) */
  box3({ x0: CHIM - 50, x1: CHIM + 50, y0: RIDGE - 120, y1: EAVE, z0: ZF + 80, z1: ZF + 160 }, { front: [130, 70, 54], right: [100, 54, 42], left: [100, 54, 42], top: [60, 40, 36] });
  for (let i = 0; i < 6; i++) { const u = ((t * .25 + i / 6) % 1), p = PJ(CHIM + Math.sin(u * 5 + i) * 40 + u * 120, RIDGE - 140 - u * 500, ZF + 120), s = PS(ZF + 120); ctx.fillStyle = `rgba(200,200,205,${.35 * (1 - u)})`; ctx.beginPath(); ctx.arc(p[0], p[1], (30 + u * 70) * s, 0, TAU); ctx.fill(); }
  /* los ventanales de la sala (planta baja) y las ventanas de arriba */
  for (const [a, b] of [[X0 + 80, X0 + 420], [DOOR[1] + 80, X1 - 80]]) { vplane(BRX.salaVista, [a, ZF - 1], [b, ZF - 1], -300, -60, { n: 1 }); bruPoly([[a, -300, ZF - 2], [b, -300, ZF - 2], [b, -60, ZF - 2], [a, -60, ZF - 2]], 'rgba(255,240,210,.12)');
    for (const x of [a, (a + b) / 2, b]) bruLinea([x, -300, ZF - 3], [x, -60, ZF - 3], 6, [40, 60, 50]); bruLinea([a, -300, ZF - 3], [b, -300, ZF - 3], 7, [40, 60, 50]); bruLinea([a, -60, ZF - 3], [b, -60, ZF - 3], 9, [236, 230, 214]);
    const c = PJ((a + b) / 2, -180, ZF), s = PS(ZF); LGT(c[0], c[1], 240 * s, '255,200,130', .35 + N * .4); }
  for (let x = X0 + 120; x < X1 - 60; x += 220) bruPoly([[x, -500, ZF - 1], [x + 110, -500, ZF - 1], [x + 110, -380, ZF - 1], [x, -380, ZF - 1]], N > .4 ? 'rgb(240,200,130)' : 'rgb(70,90,100)');
  /* la puerta, el toldo y el rótulo */
  bruPoly([[DOOR[0], -250, ZF - 2], [DOOR[1], -250, ZF - 2], [DOOR[1], 0, ZF - 2], [DOOR[0], 0, ZF - 2]], [40, 60, 50]);
  bruPoly([[DOOR[0] + 14, -236, ZF - 3], [DOOR[1] - 14, -236, ZF - 3], [DOOR[1] - 14, -10, ZF - 3], [DOOR[0] + 14, -10, ZF - 3]], N > .3 ? 'rgb(240,190,120)' : 'rgb(160,120,80)');
  bruLinea([(DOOR[0] + DOOR[1]) / 2, -236, ZF - 4], [(DOOR[0] + DOOR[1]) / 2, -10, ZF - 4], 4, [40, 60, 50]);
  bruPoly([[DOOR[0] - 50, -270, ZF - 2], [DOOR[1] + 50, -270, ZF - 2], [DOOR[1] + 70, -230, ZF - 110], [DOOR[0] - 70, -230, ZF - 110]], [28, 52, 44]);
  for (let x = DOOR[0] - 70; x < DOOR[1] + 70; x += 30) bruLinea([x, -230, ZF - 110], [x, -214, ZF - 112], 5, [206, 170, 96]);
  vplane(BRX.sign, [DOOR[0] - 150, ZF - 4], [DOOR[1] + 150, ZF - 4], -420, -330, { n: 1 });
  /* macetas con boj a los lados de la puerta */
  for (const x of [DOOR[0] - 60, DOOR[1] + 60]) { box3({ x0: x - 22, x1: x + 22, y0: -50, y1: 0, z0: ZF - 50, z1: ZF - 10 }, { front: [80, 80, 84], top: [60, 60, 64] }); const p = PJ(x, -80, ZF - 30), s = PS(ZF); ctx.fillStyle = 'rgb(60,110,60)'; ctx.beginPath(); ctx.arc(p[0], p[1], 34 * s, 0, TAU); ctx.fill(); }
}
/* la terraza: tarima, barandilla, mesas con mantel y las cuerdas de farolillos */
function bruTerraza(t, N) {
  const T = BRU.TER, y = T.y;
  box3({ x0: T.x0, x1: T.x1, y0: y, y1: 0, z0: T.z0, z1: T.z1 }, { front: [120, 92, 64], left: [100, 76, 54], right: [100, 76, 54] }); hplane(BRX.terr, T.x0, T.x1, T.z0, T.z1, y);
  for (let x = T.x0; x <= T.x1; x += 100) bruLinea([x, y, T.z1], [x, y - 100, T.z1], 5, [236, 232, 220]); bruLinea([T.x0, y - 100, T.z1], [T.x1, y - 100, T.z1], 6, [236, 232, 220]);
  const postes = [[T.x0 + 20, T.z0 + 20], [T.x1 - 20, T.z0 + 20], [T.x0 + 20, T.z1 - 20], [T.x1 - 20, T.z1 - 20]];
  for (const [x, z] of postes) bruLinea([x, y, z], [x, y - 300, z], 6, [60, 56, 52]);
  BRU.MESAS.forEach(([x, z], i) => { bruMesa(x, z, y); });
  /* farolillos: dos cuerdas en arco, de poste a poste */
  for (const [A, B] of [[postes[0], postes[1]], [postes[2], postes[3]]]) { const P = []; for (let k = 0; k <= 12; k++) { const u = k / 12; P.push([lerp(A[0], B[0], u), y - 300 + Math.sin(u * PI) * 60, lerp(A[1], B[1], u)]); }
    ctx.strokeStyle = 'rgba(40,40,40,.7)'; ctx.lineWidth = 1; ctx.beginPath(); P.forEach((q, k) => { const p = PJ(...q); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke();
    P.forEach((q, k) => { if (k % 2) return; const p = PJ(q[0], q[1] + 14, q[2]), s = PS(q[2]), c = ['255,214,120', '255,150,120', '255,236,180'][k % 3]; ctx.fillStyle = `rgba(${c},${.65 + .35 * N})`; ctx.beginPath(); ctx.arc(p[0], p[1], 8 * s, 0, TAU); ctx.fill(); if (N > .2) LGT(p[0], p[1], 90 * s, c, N * .6); }); }
}
/* una mesa redonda con mantel, dos sillas de forja, una vela y dos copas */
function bruMesa(x, z, y = 0) {
  for (const dx of [-60, 60]) { box3({ x0: x + dx - 18, x1: x + dx + 18, y0: y - 46, y1: y - 40, z0: z - 14, z1: z + 18 }, { front: [50, 50, 54], top: [70, 70, 74] }); bruLinea([x + dx, y - 40, z], [x + dx, y, z], 3, [50, 50, 54]); bruLinea([x + dx + (dx > 0 ? 16 : -16), y - 46, z + 10], [x + dx + (dx > 0 ? 16 : -16), y - 96, z + 14], 3, [50, 50, 54]); }
  /* el pie de hierro, el faldón corto del mantel (con su sombra) y el sobre */
  bruLinea([x, y - 58, z], [x, y, z], 6, [46, 44, 48]); { const b = PJ(x, y, z), s = PS(z); ctx.fillStyle = 'rgb(46,44,48)'; ctx.beginPath(); ctx.ellipse(b[0], b[1], 22 * s, 6 * s, 0, 0, TAU); ctx.fill(); }
  bruPoly([[x - 46, y - 76, z], [x + 46, y - 76, z], [x + 44, y - 56, z], [x - 44, y - 56, z]], [222, 216, 202]);
  const c = PJ(x, y - 76, z), s = PS(z); ctx.fillStyle = 'rgb(248,245,236)'; ctx.beginPath(); ctx.ellipse(c[0], c[1], 46 * s, 16 * s, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(160,150,130,.5)'; ctx.lineWidth = Math.max(1, s); ctx.beginPath(); ctx.ellipse(c[0], c[1], 46 * s, 16 * s, 0, 0, PI); ctx.stroke();
  const v = PJ(x, y - 90, z); ctx.fillStyle = 'rgb(250,246,236)'; ctx.fillRect(v[0] - 2 * s, v[1], 4 * s, 12 * s); ctx.fillStyle = 'rgb(255,214,120)'; ctx.beginPath(); ctx.arc(v[0], v[1] - 2 * s, 2.5 * s, 0, TAU); ctx.fill(); LGT(v[0], v[1], 60 * s, '255,200,130', .4);
  for (const dx of [-24, 24]) { const q = PJ(x + dx, y - 86, z - 4); ctx.strokeStyle = 'rgba(220,236,240,.8)'; ctx.lineWidth = Math.max(1, 1.5 * s); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + 10 * s); ctx.stroke(); ctx.beginPath(); ctx.ellipse(q[0], q[1], 4 * s, 2 * s, 0, 0, TAU); ctx.stroke(); }
}
/* ---------- la sala ---------- */
function drawBrasaSala(t, o = {}) {
  lightsBegin(); T0();
  const S = SALA_B, h = o.hour ?? 13, L = bruLuz(h), N = L.noche;
  hplane(BRX.techo, S.X0, S.X1, S.ZF, S.ZB, S.Y0); hplane(BRX.suelo, S.X0, S.X1, S.ZF, S.ZB, 0);
  vplane(BRX.papel, [S.X0, S.ZB], [S.X1, S.ZB], S.Y0, 0); vplane(BRX.papel, [S.X0, S.ZF], [S.X0, S.ZB], S.Y0, 0); vplane(BRX.papel, [S.X1, S.ZB], [S.X1, S.ZF], S.Y0, 0);
  /* los ventanales del fondo: el mar y el cielo de la hora */
  { const [a, b] = S.WIN, z = S.ZB - 1, P = bruPoly([[a, -290, z], [b, -290, z], [b, -70, z], [a, -70, z]], L.bot); if (P) { ctx.save(); ctx.clip(P); const sea = PJ(0, -150, z)[1]; ctx.fillStyle = cssc(L.mar); ctx.fillRect(-SW, sea, SW * 2, 1000); ctx.fillStyle = 'rgba(240,244,248,.25)'; ctx.fillRect(-SW, sea - 12, SW * 2, 24); ctx.restore(); }
    for (let x = a; x <= b; x += (b - a) / 4) bruLinea([x, -290, z - 1], [x, -70, z - 1], 7, [60, 40, 30]); bruLinea([a, -180, z - 1], [b, -180, z - 1], 5, [60, 40, 30]);
    for (const [xa, xb] of [[a - 60, a + 20], [b - 20, b + 60]]) bruPoly([[xa, -320, z - 3], [xb, -320, z - 3], [xb, -40, z - 3], [xa, -40, z - 3]], [110, 24, 34]);
    const c = PJ((a + b) / 2, -180, z), s = PS(z); LGT(c[0], c[1], 400 * s, L.bot.map(Math.round).join(','), .25 * (1 - N)); }
  /* la puerta de vaivén de la cocina, con su ojo de buey y la luz de los fogones */
  { const [a, b] = S.PUERTA, z = S.ZB - 1; bruPoly([[a - 10, -250, z], [b + 10, -250, z], [b + 10, 0, z], [a - 10, 0, z]], [60, 40, 30]); for (const [xa, xb] of [[a, (a + b) / 2 - 2], [(a + b) / 2 + 2, b]]) bruPoly([[xa, -236, z - 1], [xb, -236, z - 1], [xb, -4, z - 1], [xa, -4, z - 1]], [150, 154, 160]);
    for (const xc of [(a * 3 + b) / 4, (a + b * 3) / 4]) { const c = PJ(xc, -160, z - 2), s = PS(z); ctx.fillStyle = 'rgb(255,214,150)'; ctx.beginPath(); ctx.arc(c[0], c[1], 14 * s, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgb(196,150,74)'; ctx.lineWidth = Math.max(1, 3 * s); ctx.stroke(); LGT(c[0], c[1], 120 * s, '255,190,120', .5); }
    const r = PJ((a + b) / 2, -270, z - 2), s = PS(z); ctx.fillStyle = 'rgb(28,52,44)'; ctx.fillRect(r[0] - 46 * s, r[1] - 12 * s, 92 * s, 24 * s); ctx.fillStyle = 'rgb(226,192,120)'; ctx.font = `700 ${Math.max(6, Math.round(16 * s))}px "Josefin Sans", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('COCINA', r[0], r[1]); }
  /* la lámpara de araña del centro */
  put(600, () => { const c = PJ(0, -250, 560), s = PS(560); bruLinea([0, S.Y0, 560], [0, -250, 560], 2, [196, 150, 74]); ctx.strokeStyle = 'rgb(196,150,74)'; ctx.lineWidth = Math.max(1, 2 * s); ctx.beginPath(); ctx.ellipse(c[0], c[1], 60 * s, 14 * s, 0, 0, TAU); ctx.stroke();
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, p = PJ(Math.cos(a) * 60, -262, 560 + Math.sin(a) * 60); ctx.fillStyle = 'rgb(255,236,180)'; ctx.beginPath(); ctx.arc(p[0], p[1], 3 * s, 0, TAU); ctx.fill(); } LGT(c[0], c[1], 520 * s, '255,214,150', .55); });
  /* las mesas */
  for (const [x, z] of S.MESAS) put(z, () => bruMesa(x, z));
  /* el atril del maître, junto a la entrada */
  put(260, () => { box3({ x0: 380, x1: 440, y0: -110, y1: 0, z0: 240, z1: 270 }, { front: [80, 46, 32], top: [110, 64, 42], left: [64, 38, 26] }); const p = PJ(410, -112, 255), s = PS(255); ctx.fillStyle = 'rgb(246,240,226)'; ctx.fillRect(p[0] - 18 * s, p[1] - 4 * s, 36 * s, 6 * s); });
  if (o.items) o.items(put, t);
  flush();
  if (o.fx) o.fx(t);
  if (N > .3) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgb(210,196,200)'; ctx.fillRect(0, 0, W, H); ctx.restore(); T0(); }
  lightsComp(0); lightsComp(1);
}
