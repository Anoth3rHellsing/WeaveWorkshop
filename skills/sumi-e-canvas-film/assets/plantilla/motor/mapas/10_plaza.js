/* =====================================================================
   MAPAS DE ALMAGRE · LA PLAZA MAYOR Y EL AYUNTAMIENTO (zona compartida entre películas)
   Planta (cm, la cámara mira hacia +z):
     · el Ayuntamiento en z 1800, x −900…900: cuerpo de dos plantas (1300 de alto), torre del reloj al centro
       (x −200…200, hasta 2250 con la veleta), balcón central en el primer piso (y −640, sale hasta z 1700),
       puerta grande en planta baja y escalinata de tres peldaños (z 1660…1800);
     · fachadas vecinas con volumen e interiores (motor 23_fachadas) a los lados, x ±1100…±4600, más atrás (z 2220);
     · suelo de adoquín de x −4600 a 4600, z 150…1800, con un anillo de losas alrededor de la fuente;
     · la fuente en (0, z 1000): pilón octogonal de radio 230 y 50 de alto, columna con taza a 170;
     · el quiosco de música en (−1500, z 1250): plataforma octogonal (radio 260, 70 de alto), 8 columnas, tejado de zinc;
     · naranjos en alcorques, bancos mirando a la fuente, faroles de hierro.
   drawPlaza(t, o): o.ren (0 abandonada … 1 renovada), o.water (0…1 agua de la fuente; por defecto = ren), o.night (0…1),
     o.fiesta (guirnaldas de papel picado), o.flag (bandera en el balcón), o.items(put, t), o.fx(t), o.lit (ventanas encendidas 0…1),
     o.lampRot ([ángulo por farola], para doblarlas), o.balcony(t) y o.kiosco(t) (lo que pasa en el balcón y en el quiosco), o.hour,
     o.snow (0…1: nieve en el suelo, la fuente helada, gorros de nieve en el quiosco, los naranjos, los bancos, los faroles y la cornisa;
     llamar antes a plazaNievePaint() en la carga), o.wet (0…1: charcos tras la lluvia que reflejan cielo, farolas y a quien pase en o.refl),
     o.rain (ondas de las gotas en los charcos). Los naranjos se mecen con el viento (VIENTO) y por el cielo pasan nubes y pájaros.
   Personajes: de pie en el adoquín (y 0) entre z 400 y 900; en el balcón, y 640 en z 1720; en el quiosco, y 70.
   ===================================================================== */
const PZ = { ZA: 1800, X0: -4600, X1: 4600, Z0: 150, FU: { x: 0, z: 1000, r: 230, h: 50 }, KI: { x: -1500, z: 1250, r: 260, h: 70, col: 320 },
  BAL: { x0: -170, x1: 170, y: -640, z0: 1700 }, DOOR: { x0: -120, x1: 120, h: 340 },
  TREES: [[-2600, 760], [-2300, 1450], [2400, 720], [2650, 1420], [-800, 1550], [850, 1560]],
  BENCHES: [[-560, 760, .55], [560, 760, -.55], [-380, 1300, 2.6], [380, 1300, -2.6], [-1900, 620, 0], [1900, 620, 0]],
  LAMPS: [[-1000, 600], [1000, 600], [-2000, 1150], [2000, 1150], [-600, 1700], [600, 1700]] };
const PZX = {};
/* ---------- pintores ---------- */
function paintCobble(w, h, seed) {
  const T = tex(w, h, 1.1), g = T.g, r = mulberry32(seed); g.fillStyle = 'rgb(120,110,100)'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 18) { const off = (y / 18) % 2 ? 0 : 11; for (let x = -off; x < w; x += 22) { const c = shc([168, 156, 140], (r() - .5) * .22); g.fillStyle = cssc(c); g.beginPath(); g.roundRect(x + 1.2, y + 1.2, 19.6, 15.6, 5); g.fill(); g.fillStyle = 'rgba(255,250,240,.18)'; g.fillRect(x + 3, y + 2.5, 12, 3); } }
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, rr = 40 + r() * 120, rg = g.createRadialGradient(x, y, 0, x, y, rr); rg.addColorStop(0, `rgba(${r() < .5 ? '90,80,70' : '210,200,184'},.22)`); rg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = rg; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  return T;
}
/* el Ayuntamiento: ren 0 = desconchado y con letras caídas; ren 1 = recién pintado, con jardineras */
function paintAyto(ren) {
  const S = spr([-1000, -2300, 1000, 0], .62), g = S.g, r = mulberry32(ren ? 211 : 212);
  const wall = ren ? [236, 198, 146] : [184, 166, 140], trim = ren ? [250, 240, 220] : [200, 192, 178], stone = ren ? [206, 190, 166] : [160, 150, 136];
  wcWash(g, rectP(-900, -1300, 1800, 1300), wall, .95, { reserve: false, mode: 'source-over', amt: .6, seed: 3, edge: false, step: 40 });
  g.fillStyle = cssc(stone); g.fillRect(-900, -380, 1800, 380); g.strokeStyle = cssc(shc(stone, -.25)); g.lineWidth = 3; for (let y = -380; y < 0; y += 64) { g.beginPath(); g.moveTo(-900, y); g.lineTo(900, y); g.stroke(); for (let x = -900 + ((y / 64) % 2 ? 0 : 60); x < 900; x += 120) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 64); g.stroke(); } }
  /* la torre del reloj */
  wcWash(g, rectP(-200, -2000, 400, 720), shc(wall, -.04), .95, { reserve: false, mode: 'source-over', amt: .5, seed: 4, edge: false, step: 30 });
  g.fillStyle = cssc(trim); g.fillRect(-220, -2010, 440, 30); g.fillRect(-930, -1330, 1860, 46); g.fillRect(-920, -1290, 1840, 14); g.fillRect(-900, -400, 1800, 22);
  g.fillStyle = ren ? 'rgb(120,70,60)' : 'rgb(110,90,80)'; g.beginPath(); g.moveTo(-230, -1990); g.lineTo(0, -2240); g.lineTo(230, -1990); g.closePath(); g.fill();
  g.fillStyle = cssc(trim); g.beginPath(); g.arc(0, -1650, 130, 0, TAU); g.fill(); g.fillStyle = ren ? 'rgb(252,248,236)' : 'rgb(214,206,190)'; g.beginPath(); g.arc(0, -1650, 112, 0, TAU); g.fill();
  g.strokeStyle = 'rgb(60,50,46)'; g.lineWidth = 6; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; g.beginPath(); g.moveTo(Math.sin(a) * 92, -1650 - Math.cos(a) * 92); g.lineTo(Math.sin(a) * 104, -1650 - Math.cos(a) * 104); g.stroke(); }
  g.fillStyle = 'rgb(70,56,50)'; for (const x of [-120, 120]) { g.beginPath(); g.roundRect(x - 40, -1430, 80, 120, [40, 40, 0, 0]); g.fill(); }   // ventanucos de la torre
  /* el rótulo bajo la cornisa */
  g.fillStyle = ren ? 'rgb(150,110,40)' : 'rgb(120,104,84)'; g.font = '700 64px "Playfair Display", serif'; g.textAlign = 'center'; const txt = ren ? 'AYUNTAMIENTO  DE  ALMAGRE' : 'AYUN AMIEN O  DE  ALMA RE'; g.fillText(txt, 0, -1190);
  /* ventanas: dos plantas, arcos arriba; la central del primer piso es la puerta del balcón */
  S.wins = [];
  for (const [yb, h] of [[-470, 240], [-830, 260]]) for (let i = 0; i < 6; i++) {
    const X = i < 3 ? -760 + i * 200 : 360 + (i - 3) * 200, top = yb - h; g.fillStyle = cssc(trim); g.beginPath(); g.roundRect(X - 64, top - 14, 128, h + 30, [64, 64, 4, 4]); g.fill();
    g.fillStyle = 'rgb(54,60,72)'; g.beginPath(); g.roundRect(X - 50, top, 100, h, [50, 50, 0, 0]); g.fill(); g.fillStyle = 'rgba(200,214,236,.25)'; g.beginPath(); g.moveTo(X - 40, top + 60); g.lineTo(X - 10, top + 20); g.lineTo(X - 10, top + 50); g.lineTo(X - 40, top + 90); g.closePath(); g.fill();
    g.strokeStyle = cssc(trim); g.lineWidth = 6; g.beginPath(); g.moveTo(X, top + 10); g.lineTo(X, yb); g.moveTo(X - 50, top + h * .45); g.lineTo(X + 50, top + h * .45); g.stroke();
    S.wins.push([X - 50, top, 100, h]);
    if (ren) { g.fillStyle = 'rgb(130,80,50)'; g.fillRect(X - 60, yb + 6, 120, 26); for (let k = 0; k < 9; k++) { g.fillStyle = k % 3 ? 'rgb(214,40,56)' : 'rgb(70,130,64)'; g.beginPath(); g.arc(X - 50 + k * 12.5, yb + 2 - (k % 2) * 8, 9, 0, TAU); g.fill(); } }
    else if (r() < .3) { g.fillStyle = 'rgb(150,120,90)'; for (let k = 0; k < 3; k++) { g.save(); g.translate(X, top + h * .5 + (k - 1) * 40); g.rotate((r() - .5) * .3); g.fillRect(-58, -12, 116, 24); g.restore(); } } }
  /* puerta del balcón y puerta grande */
  g.fillStyle = cssc(trim); g.beginPath(); g.roundRect(-110, -970, 220, 330, [110, 110, 0, 0]); g.fill(); g.fillStyle = ren ? 'rgb(96,56,40)' : 'rgb(90,72,62)'; g.beginPath(); g.roundRect(-92, -952, 184, 312, [92, 92, 0, 0]); g.fill();
  g.fillStyle = 'rgba(200,214,236,.25)'; g.fillRect(-80, -870, 70, 210); g.fillRect(10, -870, 70, 210);
  g.fillStyle = cssc(stone); g.beginPath(); g.roundRect(-150, -380, 300, 380, [150, 150, 0, 0]); g.fill(); g.fillStyle = ren ? 'rgb(110,64,44)' : 'rgb(96,78,66)'; g.beginPath(); g.roundRect(-120, -350, 240, 350, [120, 120, 0, 0]); g.fill();
  g.strokeStyle = 'rgba(40,24,18,.6)'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -350); g.lineTo(0, 0); for (let y = -300; y < 0; y += 70) { g.moveTo(-110, y); g.lineTo(110, y); } g.stroke();
  g.fillStyle = 'rgb(214,176,96)'; for (const x of [-22, 22]) { g.beginPath(); g.arc(x, -170, 9, 0, TAU); g.fill(); }
  /* desgaste: grietas, manchas de humedad y desconchones; o pintura fresca */
  if (!ren) { g.strokeStyle = 'rgba(70,56,48,.55)'; g.lineWidth = 3; for (let k = 0; k < 14; k++) { let x = -880 + r() * 1760, y = -1280 + r() * 1100; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { x += (r() - .5) * 60; y += 20 + r() * 40; g.lineTo(x, y); } g.stroke(); }
    for (let k = 0; k < 10; k++) { const x = -880 + r() * 1700, y = -1250 + r() * 1000, w = 60 + r() * 140, h = 40 + r() * 90; g.fillStyle = 'rgba(206,196,180,.9)'; g.beginPath(); g.ellipse(x, y, w / 2, h / 2, r(), 0, TAU); g.fill(); }
    g.save(); g.globalCompositeOperation = 'multiply'; for (let k = 0; k < 8; k++) { const x = -880 + r() * 1760, sg = g.createLinearGradient(0, -1290, 0, -600); sg.addColorStop(0, 'rgba(90,80,70,.5)'); sg.addColorStop(1, 'rgba(90,80,70,0)'); g.fillStyle = sg; g.fillRect(x, -1290, 30 + r() * 60, 700); } g.restore(); }
  wcTex(g, S.c.width, S.c.height, .25, .2);
  return S;
}
/* naranjo en su alcorque: ren 0 seco y sin fruta; ren 1 frondoso con naranjas y azahar */
function paintNaranjo(seed, ren) {
  const S = spr([-260, -560, 260, 4], .7), g = S.g, r = mulberry32(seed);
  g.fillStyle = 'rgb(120,104,90)'; g.beginPath(); g.ellipse(0, -6, 120, 22, 0, 0, TAU); g.fill(); g.fillStyle = 'rgb(90,70,52)'; g.beginPath(); g.ellipse(0, -10, 100, 14, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgb(84,64,48)'; g.lineCap = 'round'; g.lineWidth = 22; g.beginPath(); g.moveTo(0, -10); g.bezierCurveTo(6, -120, -8, -220, 0, -280); g.stroke(); g.lineWidth = 9; for (const a of [-1, 1]) { g.beginPath(); g.moveTo(0, -250); g.quadraticCurveTo(a * 70, -310, a * 120, -360); g.stroke(); }
  const greens = ren ? [[56, 120, 60], [76, 140, 66], [96, 156, 72], [44, 100, 52]] : [[120, 116, 70], [140, 120, 76], [110, 96, 64]];
  const n = ren ? 60 : 16; for (let i = 0; i < n; i++) { const x = (r() - .5) * 400, y = -330 - r() * 200 + Math.abs(x) * .35, rr = 40 + r() * 60; wcWash(g, wob(ellP(x, y, rr, rr * .8, 18), rr * .2, i + seed, .03, true, 12), pick3(r, greens), ren ? .75 : .5, { reserve: false, mode: 'source-over', amt: 1.5, seed: i, edge: true, edgeA: .2 }); }
  if (ren) for (let i = 0; i < 22; i++) { const x = (r() - .5) * 360, y = -300 - r() * 190 + Math.abs(x) * .3; g.fillStyle = 'rgb(250,140,30)'; g.beginPath(); g.arc(x, y, 11, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,220,150,.8)'; g.beginPath(); g.arc(x - 3, y - 3, 3.5, 0, TAU); g.fill(); }
  if (ren) for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(255,255,250,.9)'; g.beginPath(); g.arc((r() - .5) * 380, -330 - r() * 180, 3.5, 0, TAU); g.fill(); }
  wcTex(g, S.c.width, S.c.height, .2, .2);
  return S;
}
function paintBenchPZ() { const S = spr([-110, -90, 110, 2], 2), g = S.g; g.fillStyle = 'rgb(36,34,36)'; for (const x of [-90, 80]) { g.fillRect(x, -44, 10, 44); g.fillRect(x - 6, -90, 8, 50); }
  for (let k = 0; k < 3; k++) { g.fillStyle = k % 2 ? 'rgb(150,100,62)' : 'rgb(166,112,70)'; g.fillRect(-104, -50 + k * 6, 208, 5); } for (let k = 0; k < 3; k++) { g.fillStyle = 'rgb(156,104,64)'; g.fillRect(-104, -88 + k * 12, 208, 8); } return S; }
function paintFarolPZ() { const S = spr([-40, -430, 40, 2], 1.6), g = S.g; g.fillStyle = 'rgb(30,30,34)'; g.fillRect(-16, -30, 32, 30); g.fillRect(-6, -360, 12, 330); g.fillRect(-12, -300, 24, 10);
  g.beginPath(); g.moveTo(-22, -360); g.lineTo(22, -360); g.lineTo(14, -420); g.lineTo(-14, -420); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,236,190,.85)'; g.fillRect(-14, -412, 28, 46); g.fillStyle = 'rgb(30,30,34)'; g.fillRect(-1, -412, 2, 46); g.beginPath(); g.moveTo(-26, -420); g.lineTo(26, -420); g.lineTo(0, -440); g.closePath(); g.fill(); return S; }
function paintWeeds(seed) { const S = spr([-60, -50, 60, 2], 2), g = S.g, r = mulberry32(seed); for (let i = 0; i < 26; i++) { const x = (r() - .5) * 100, h = 14 + r() * 40; g.strokeStyle = cssc(pick3(r, [[110, 130, 60], [140, 140, 70], [90, 110, 54]])); g.lineWidth = 2; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + (r() - .5) * 20, -h * .6, x + (r() - .5) * 30, -h); g.stroke(); } return S; }
function paintTrashPZ(seed) { const S = spr([-40, -24, 40, 2], 2), g = S.g, r = mulberry32(seed); for (let i = 0; i < 3; i++) { g.fillStyle = pick3(r, ['rgb(220,214,200)', 'rgb(120,140,160)', 'rgb(180,60,50)']); g.save(); g.translate((r() - .5) * 50, -6); g.rotate(r() * 3); g.fillRect(-10, -6, 20, 12); g.restore(); } return S; }
function plazaPaint() {
  PZX.cob = paintCobble(1200, 900, 220); texShade(PZX.cob, [150, 140, 150], .25);
  PZX.ring = paintCobble(600, 600, 221);
  PZX.ayto = [paintAyto(0), paintAyto(1)];
  PZX.tree = PZ.TREES.map((_, i) => [paintNaranjo(230 + i, 0), paintNaranjo(230 + i, 1)]);
  PZX.bench = paintBenchPZ(); PZX.farol = paintFarolPZ();
  PZX.weeds = [0, 1, 2].map(i => paintWeeds(240 + i)); PZX.trash = [0, 1].map(i => paintTrashPZ(250 + i));
  PZX.stone = matConcrete(600, 120, { seed: 260, c: [196, 186, 170] });
  if (typeof facadeStreet === 'function') { PZX.sides = streetSpanPZ(271, PZ.X0, -1100).concat(streetSpanPZ(273, 1100, PZ.X1)).map(facadePaint); }
}
/* tramo de fachadas que no se mete en el hueco del Ayuntamiento */
function streetSpanPZ(seed, x0, x1) { const L = facadeStreet(seed, x0, x1, { z: PZ.ZA + 420, styles: ['brownstone', 'brownstone', 'tenement', 'loft'] }).filter(B => B.x < x1 - 380); const B = L[L.length - 1]; if (B && B.x + B.w > x1) B.w = x1 - B.x; return L; }
/* ---------- piezas vivas ---------- */
const octo = (cx, cz, r, y, a0 = PI / 8) => Array.from({ length: 8 }, (_, i) => { const a = a0 + i / 8 * TAU; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; });
/* la fuente: caras de atrás, agua (o fondo seco), columna, chorros y caras de delante */
function plazaFountain(t, ren, water) {
  const F = PZ.FU, out = octo(F.x, F.z, F.r, 0), outT = octo(F.x, F.z, F.r, -F.h), inn = octo(F.x, F.z, F.r - 26, -F.h), stoneC = mixc([150, 142, 130], [222, 212, 196], ren);
  const faces = []; for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, mz = (out[i][2] + out[j][2]) / 2; faces.push({ i, j, back: mz > F.z }); }
  const wall = (f, k) => { const P = poly3([outT[f.i], outT[f.j], out[f.j], out[f.i]]); if (P) { ctx.fillStyle = cssc(shc(stoneC, k)); ctx.fill(P); } };
  for (const f of faces) if (f.back) wall(f, -.2);
  /* el interior del pilón */
  const P = poly3(inn); if (P) { ctx.fillStyle = cssc(mixc([120, 112, 100], [90, 110, 120], water)); ctx.fill(P); }
  if (water > .02) waterPlane(t, { pts: inn.map(p => [p[0], p[2]]), y: -F.h + 12 - 10 * water, sky: [[200, 226, 236], [110, 160, 176]], tint: [90, 150, 170], tintA: .3, rings: [[Math.floor(t / .7) * .7, F.x + 60, F.z - 40, .5], [Math.floor(t / .9) * .9 + .3, F.x - 70, F.z + 30, .5]], glitter: true, zg0: F.z - F.r, zg1: F.z + F.r, edge: false });
  else { ctx.save(); if (P) ctx.clip(P); ctx.strokeStyle = 'rgba(70,60,50,.5)'; ctx.lineWidth = 1; for (let k = 0; k < 12; k++) { const a = PJ(F.x + (hsh(k, 1) - .5) * 300, -F.h + 10, F.z + (hsh(k, 2) - .5) * 300), b = PJ(F.x + (hsh(k, 3) - .5) * 300, -F.h + 10, F.z + (hsh(k, 4) - .5) * 300); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    for (let k = 0; k < 14; k++) { const p = PJ(F.x + (hsh(k, 5) - .5) * 320, -F.h + 10, F.z + (hsh(k, 6) - .5) * 320); ctx.fillStyle = k % 2 ? 'rgb(150,110,60)' : 'rgb(120,90,50)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 6 * PS(F.z), 3 * PS(F.z), k, 0, TAU); ctx.fill(); } ctx.restore(); }
  /* borde de piedra (la corona) */
  for (let i = 0; i < 8; i++) { const j = (i + 1) % 8, Q = poly3([outT[i], outT[j], inn[j], inn[i]]); if (Q) { ctx.fillStyle = cssc(shc(stoneC, .15)); ctx.fill(Q); } }
  /* la columna y la taza */
  const s = PS(F.z), b = PJ(F.x, -F.h, F.z), c = PJ(F.x, -170, F.z); ctx.fillStyle = cssc(shc(stoneC, -.08)); ctx.fillRect(b[0] - 16 * s, c[1], 32 * s, b[1] - c[1]);
  ctx.fillStyle = cssc(shc(stoneC, .08)); ctx.beginPath(); ctx.ellipse(c[0], c[1], 74 * s, 16 * s, 0, 0, TAU); ctx.fill(); ctx.fillStyle = cssc(shc(stoneC, -.15)); ctx.beginPath(); ctx.ellipse(c[0], c[1] + 4 * s, 70 * s, 22 * s, 0, 0, PI); ctx.fill();
  const tp = PJ(F.x, -230, F.z); ctx.fillStyle = cssc(stoneC); ctx.beginPath(); ctx.ellipse(tp[0], tp[1], 12 * s, 26 * s, 0, 0, TAU); ctx.fill();
  /* los chorros: arcos de gotas que caen en la taza y de la taza al pilón */
  if (water > .02) { ctx.save(); ctx.globalAlpha = water; ctx.strokeStyle = 'rgba(220,240,250,.8)'; ctx.lineWidth = Math.max(1, 2.2 * s);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, ex = Math.cos(a) * 150, ez = Math.sin(a) * 150 * .9; const y0 = -170, y1 = -F.h + 12; ctx.beginPath(); for (let u = 0; u <= 1.001; u += .1) { const p = PJ(F.x + Math.cos(a) * 66 + ex * u, y0 - 50 * u + (y1 - y0 + 50) * u * u, F.z + Math.sin(a) * 60 + ez * u); u ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); }
    for (let k = 0; k < 30; k++) { const ph = (t * 1.3 + hsh(k, 7)) % 1, a = hsh(k, 8) * TAU, p = PJ(F.x + Math.cos(a) * (10 + ph * 50), -240 - Math.sin(ph * PI) * 50 + ph * 70, F.z + Math.sin(a) * (10 + ph * 40)); ctx.fillStyle = `rgba(230,245,255,${1 - ph})`; ctx.fillRect(p[0] - 1.5 * s, p[1] - 1.5 * s, 3 * s, 3 * s); }
    ctx.restore(); }
  for (const f of faces) if (!f.back) wall(f, -.06);
}
/* el quiosco de música (ren: de oxidado a blanco y verde; fiesta: guirnalda de bombillas) */
function plazaKiosco(t, ren, o = {}) {
  const K = PZ.KI, base = octo(K.x, K.z, K.r, 0), top = octo(K.x, K.z, K.r, -K.h), cols = octo(K.x, K.z, K.r - 20, -K.h), roofB = octo(K.x, K.z, K.r + 30, -K.h - K.col), apex = [K.x, -K.h - K.col - 190, K.z];
  const wallC = mixc([150, 130, 110], [244, 238, 226], ren), roofC = mixc([120, 86, 64], [70, 130, 100], ren), ironC = mixc([110, 80, 60], [60, 110, 90], ren);
  const order = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => (base[b][2] + base[(b + 1) % 8][2]) - (base[a][2] + base[(a + 1) % 8][2]));
  for (const i of order) { const j = (i + 1) % 8, P = poly3([top[i], top[j], base[j], base[i]]); if (P) { ctx.fillStyle = cssc(shc(wallC, -.15 - (base[i][2] + base[j][2] > 2 * K.z ? .1 : 0))); ctx.fill(P); } }
  { const P = poly3(top); if (P) { ctx.fillStyle = cssc(shc(wallC, .05)); ctx.fill(P); } }
  if (o.items) o.items();
  /* columnas y barandilla */
  ctx.strokeStyle = cssc(ironC); for (let i = 0; i < 8; i++) { const a = PJ(cols[i][0], -K.h, cols[i][2]), b = PJ(cols[i][0], -K.h - K.col, cols[i][2]); ctx.lineWidth = Math.max(1, 7 * PS(cols[i][2])); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    const j = (i + 1) % 8, c = PJ(cols[i][0], -K.h - 70, cols[i][2]), d = PJ(cols[j][0], -K.h - 70, cols[j][2]); ctx.lineWidth = Math.max(1, 3 * PS(cols[i][2])); ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke(); }
  /* el tejado: ocho faldones hasta la punta */
  for (const i of order) { const j = (i + 1) % 8, P = poly3([roofB[i], roofB[j], apex]); if (P) { ctx.fillStyle = cssc(shc(roofC, (i % 2 ? -.08 : .04) - (roofB[i][2] > K.z ? .15 : 0))); ctx.fill(P); } }
  ctx.strokeStyle = cssc(shc(wallC, .1)); ctx.lineWidth = Math.max(1, 4 * PS(K.z)); ctx.beginPath(); roofB.concat([roofB[0]]).forEach((p, i) => { const q = PJ(...p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke();
  if (o.bulbs) for (let i = 0; i < 8; i++) for (let k = 0; k < 4; k++) { const j = (i + 1) % 8, u = k / 4, p = PJ(lerp(roofB[i][0], roofB[j][0], u), roofB[i][1] + 10 + Math.sin(u * PI) * 16, lerp(roofB[i][2], roofB[j][2], u)), s = PS(K.z); ctx.fillStyle = ['rgb(255,220,140)', 'rgb(255,140,170)', 'rgb(140,220,255)'][(i + k) % 3]; ctx.beginPath(); ctx.arc(p[0], p[1], 4 * s, 0, TAU); ctx.fill(); LGF(p[0], p[1], 30 * s, '255,214,160', .5 * (o.night ?? 0) + .15); }
}
/* papel picado: cuerdas entre farolas con banderitas de colores que ondean */
function papelPicado(t, a, b, y, sag, n = 16) {
  const pts = []; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([lerp(a[0], b[0], u), y + Math.sin(u * PI) * sag, lerp(a[1], b[1], u)]); }
  const P = pts.map(p => PJ(...p)); ctx.strokeStyle = 'rgb(60,50,50)'; ctx.lineWidth = 1; ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke();
  for (let i = 0; i < n; i++) { const p = P[i], q = P[i + 1], s = PS(pts[i][2]), w = Math.sin(t * 3 + i) * 3 * s; ctx.fillStyle = ['rgb(236,90,120)', 'rgb(250,200,70)', 'rgb(90,180,220)', 'rgb(120,200,110)', 'rgb(200,120,230)'][i % 5]; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.lineTo((p[0] + q[0]) / 2 + w, (p[1] + q[1]) / 2 + 26 * s); ctx.closePath(); ctx.fill(); }
}
/* la bandera de Almagre en el asta del balcón: rojo almagre con un sol dorado */
function plazaFlag(t, x, y, z, k = 1) {
  const s = PS(z), b = PJ(x, y, z), top = PJ(x, y - 260 * k, z); ctx.strokeStyle = 'rgb(60,56,52)'; ctx.lineWidth = Math.max(1, 3 * s); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
  const W_ = 150 * k * s, H_ = 90 * k * s, P = []; const wv = typeof vientoAt === 'function' ? clamp(.4 + vientoAt(t, x) * .8, .3, 1.4) : 1; for (let i = 0; i <= 10; i++) { const u = i / 10; P.push([top[0] + u * W_ * Math.min(1, wv), top[1] + Math.sin(t * 4 * wv - u * 5) * 8 * s * u * wv + (1 - Math.min(1, wv)) * u * H_ * .5]); }
  ctx.fillStyle = 'rgb(176,64,44)'; ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); for (let i = 10; i >= 0; i--) ctx.lineTo(P[i][0], P[i][1] + H_); ctx.closePath(); ctx.fill();
  const m = P[5]; ctx.fillStyle = 'rgb(250,206,80)'; ctx.beginPath(); ctx.arc(m[0], m[1] + H_ / 2, 16 * k * s, 0, TAU); ctx.fill();
}
/* ---------- la plaza entera ---------- */
/* ---------- la nieve (o.snow): el suelo nevado con el camino pisado, la fuente helada y los gorros de nieve ---------- */
function plazaNievePaint() { if (PZX.snowT) return; const T = tex(1200, 1000, .8), g = T.g, r = mulberry32(240); g.fillStyle = 'rgb(236,242,250)'; g.fillRect(0, 0, 1200, 1000);
  for (let i = 0; i < 90; i++) { const x = r() * 1200, y = r() * 1000, rx = 60 + r() * 200, gr = g.createRadialGradient(x, y, 0, x, y, rx); gr.addColorStop(0, `rgba(${r() < .6 ? '180,198,228' : '255,255,255'},${.25 + r() * .25})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - rx, y - rx, rx * 2, rx * 2); }
  for (let i = 0; i < 26; i++) { const x = r() * 1200, y = r() * 1000, a = r() * TAU; for (let k = 0; k < 7; k++) { g.fillStyle = 'rgba(150,170,206,.28)'; g.beginPath(); g.ellipse(x + Math.cos(a) * k * 22 + (k % 2 ? 5 : -5), y + Math.sin(a) * k * 22, 4, 7, a, 0, TAU); g.fill(); } }
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(255,255,255,${.4 + r() * .6})`; g.fillRect(r() * 1200, r() * 1000, 1.2, 1.2); }
  PZX.snowT = T; }
function pzNieveCap(x, y, z, w, h = 8) { const p = PJ(x, y, z), s = PS(z); ctx.fillStyle = 'rgb(246,250,255)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], w * s, h * s, 0, PI, TAU); ctx.fill(); ctx.fillStyle = 'rgba(170,196,226,.5)'; ctx.fillRect(p[0] - w * s, p[1] - 1 * s, w * 2 * s, 2 * s); }
function pzNieveFuente(t, k) { const F = PZ.FU, inn = octo(F.x, F.z, F.r - 26, -F.h + 4), rim = octo(F.x, F.z, F.r - 12, -F.h - 2), P = poly3(inn); ctx.save(); ctx.globalAlpha = k;
  if (P) { ctx.fillStyle = 'rgb(200,226,244)'; ctx.fill(P); ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.2; ctx.stroke(P); } const R = poly3(rim); if (R) { ctx.strokeStyle = 'rgb(248,252,255)'; ctx.lineWidth = Math.max(2, 18 * PS(F.z)); ctx.stroke(R); }
  pzNieveCap(F.x, -172, F.z, 78, 12); const s = PS(F.z); for (let i = 0; i < 9; i++) { const a = PJ(F.x - 70 + i * 17, -166, F.z - 30); ctx.fillStyle = 'rgba(214,238,252,.9)'; ctx.beginPath(); ctx.moveTo(a[0] - 3 * s, a[1]); ctx.lineTo(a[0] + 3 * s, a[1]); ctx.lineTo(a[0], a[1] + (14 + (i % 3) * 10) * s); ctx.fill(); } ctx.restore(); }
function pzNieveKiosco(k) { const K = PZ.KI, roofB = octo(K.x, K.z, K.r + 30, -K.h - K.col), apex = [K.x, -K.h - K.col - 190, K.z], cut = roofB.map(p => [lerp(p[0], apex[0], .3), lerp(p[1], apex[1], .3), lerp(p[2], apex[2], .3)]);
  const order = [0, 1, 2, 3, 4, 5, 6, 7].sort((a, b) => (roofB[b][2] + roofB[(b + 1) % 8][2]) - (roofB[a][2] + roofB[(a + 1) % 8][2])); ctx.save(); ctx.globalAlpha = k;
  for (const i of order) { const j = (i + 1) % 8, P = poly3([cut[i], cut[j], apex]); if (P) { ctx.fillStyle = roofB[i][2] > K.z ? 'rgb(214,226,240)' : 'rgb(246,250,255)'; ctx.fill(P); } } ctx.restore(); }
function drawPlaza(t, o = {}) {
  lightsBegin(); T0();
  const ren = clamp(o.ren ?? 1), water = clamp(o.water ?? ren * 2 - 1), N = clamp(o.night ?? 0), Z = PZ.ZA;
  /* cielo */
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const sk = ctx.createLinearGradient(0, 0, 0, H * .7); sk.addColorStop(0, cssc(mixc([120, 170, 220], [14, 18, 40], N))); sk.addColorStop(1, cssc(mixc([236, 226, 210], [50, 50, 90], N))); ctx.fillStyle = sk; ctx.fillRect(0, 0, W, H); ctx.restore(); T0();
  if (N > .3) for (let i = 0; i < 80; i++) { const p = PJ(CAM.x + (hsh(i, 1) - .5) * 30000, -3000 - hsh(i, 2) * 6000, 20000); ctx.fillStyle = `rgba(255,255,240,${(N - .3) * (.4 + .6 * hsh(i, 3))})`; ctx.fillRect(p[0], p[1], 1.6, 1.6); }
  if (N < .7) { nubesVivas(t, { y0: .02, y1: .2, n: 5, a: .45 * (1 - N), seed: 3, col: mixc([255, 255, 255], [120, 110, 150], N) }); if (ren > .5) bandada(t, Math.floor(t / 24) * 24 + 4, 9, { y: .14, n: 5, a: .6 * (1 - N) }); }
  if (typeof CAX !== 'undefined' && CAX.skyline) bill(CAX.skyline, 0, 0, 9000, { a: .7 });
  /* el suelo de adoquín y el anillo de la fuente */
  /* con la cámara por detrás de z 150 el adoquín sigue hasta sus pies (la franja de delante, con la misma escala de textura) */
  const pzFloor = (T, y, o2) => { const D = Z + 520 - PZ.Z0; for (let k = Math.floor(PZ.X0 / 1200); k * 1200 < PZ.X1; k++) { hplane(T, k * 1200, k * 1200 + 1200, PZ.Z0, Z + 520, y, o2); if (CAM.z + 12 < PZ.Z0) hplane(T, k * 1200, k * 1200 + 1200, PZ.Z0 - D, PZ.Z0 + 6, y, o2); } };
  pzFloor(PZX.cob, 0);
  { const R = PZ.FU.r + 170, P = poly3(octo(PZ.FU.x, PZ.FU.z, R, -.5)); if (P) { ctx.fillStyle = cssc(mixc([150, 140, 126], [200, 186, 160], ren), .9); ctx.fill(P); ctx.strokeStyle = 'rgba(80,70,60,.4)'; ctx.lineWidth = 1.5; ctx.stroke(P); } }
  /* charcos tras la lluvia (o.wet 0…1): reflejan el cielo, el Ayuntamiento como mancha cálida y las farolas encendidas */
  const WET = clamp(o.wet ?? 0); if (WET > .02) { const zq = Math.min(PZ.Z0, CAM.z - 100); const Qg = poly3([[PZ.X0, -.2, zq], [PZ.X1, -.2, zq], [PZ.X1, -.2, Z], [PZ.X0, -.2, Z]]); if (Qg) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = cssc([170, 176, 196], .45 * WET); ctx.fill(Qg); ctx.restore(); } }
  const aytoMirror = () => { if (ren < 1) billMirror(PZX.ayto[0], 0, Z, .55); if (ren > 0) billMirror(PZX.ayto[1], 0, Z, .55 * ren); };
  if (WET > .02) for (const [x, z, rx, rz] of [[-620, 560, 330, 70], [420, 700, 260, 54], [-200, 1380, 300, 50], [1500, 900, 380, 70], [-2000, 1000, 320, 60], [980, 400, 200, 40], [-1300, 320, 240, 44]]) put(z + 40, () => charcoPx(t, [x, z, rx * WET, rz * WET], { mirror: aytoMirror, sky: [mixc([150, 190, 230], [20, 26, 60], N), mixc([226, 210, 190], [60, 56, 90], N)], refl: o.refl, rain: o.rain, glint: .3 + .2 * (1 - N), lights: N > .1 ? PZ.LAMPS.map(([lx, lz]) => [lx, 400, lz, [255, 210, 140]]) : null }));
  const SN = clamp(o.snow ?? 0); if (SN > 0 && PZX.snowT) pzFloor(PZX.snowT, -.3, { a: SN * .92 });
  /* el Ayuntamiento, la escalinata y el balcón */
  put(Z + 1, () => { for (const [x, vis] of [[-900, CAM.x < -900], [900, CAM.x > 900]]) if (vis) { const P = poly3([[x, -1300, Z], [x, -1300, Z + 420], [x, 0, Z + 420], [x, 0, Z]]); if (P) { ctx.fillStyle = cssc(mixc([150, 136, 116], [196, 160, 120], ren)); ctx.fill(P); } } });
  put(Z + .5, () => { if (ren < 1) bill(PZX.ayto[0], 0, 0, Z); if (ren > 0) bill(PZX.ayto[1], 0, 0, Z, { a: ren }); ctx.globalAlpha = 1;
    /* el reloj (parado a las 4:20 si está abandonado) */
    const c = PJ(0, -1650, Z - 2), s = PS(Z), hh = ren > .5 ? (o.hour ?? 10) + t / 3600 : 4.33, mm = ren > .5 ? ((o.hour ?? 10) % 1) * 60 + t / 60 : 20; ctx.strokeStyle = 'rgb(40,32,30)'; ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(1, 9 * s); ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(c[0] + Math.sin(hh / 12 * TAU) * 56 * s, c[1] - Math.cos(hh / 12 * TAU) * 56 * s); ctx.stroke();
    ctx.lineWidth = Math.max(1, 6 * s); ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(c[0] + Math.sin(mm / 60 * TAU) * 88 * s, c[1] - Math.cos(mm / 60 * TAU) * 88 * s); ctx.stroke(); ctx.lineCap = 'butt';
    if (N > .1) { const L = o.lit ?? .7; for (const [i, q] of (PZX.ayto[1].wins || []).entries()) if (hsh(i, 21) < L) { const a = PJ(q[0], q[1], Z - 1), b = PJ(q[0] + q[2], q[1] + q[3], Z - 1); ctx.fillStyle = `rgba(255,206,130,${.85 * N})`; ctx.beginPath(); ctx.roundRect(a[0], a[1], b[0] - a[0], b[1] - a[1], [(b[0] - a[0]) / 2, (b[0] - a[0]) / 2, 0, 0]); ctx.fill(); LGF((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) * 2, '255,190,120', .35 * N); }
      const cl = PJ(0, -1650, Z - 3); LGF(cl[0], cl[1], 160 * s, '255,240,200', .5 * N * ren); } });
  for (let k = 0; k < 3; k++) put(Z - 40 - k * 46, () => box3({ x0: -260 + k * 30, x1: 260 - k * 30, y0: -(3 - k) * 18, y1: 0, z0: Z - 46 - k * 46, z1: Z - k * 46 }, { front: mixc([170, 160, 146], [214, 204, 188], ren), top: mixc([186, 176, 160], [232, 224, 208], ren), left: [150, 140, 126], right: [150, 140, 126] }));
  put(PZ.BAL.z0 - 1, () => { const B = PZ.BAL; box3({ x0: B.x0, x1: B.x1, y0: B.y - 14, y1: B.y + 6, z0: B.z0, z1: Z }, { front: mixc([176, 166, 150], [240, 232, 214], ren), bottom: [130, 120, 108], top: mixc([186, 176, 160], [236, 226, 210], ren) });
    const s = PS(B.z0); ctx.strokeStyle = 'rgb(40,38,40)'; ctx.lineWidth = Math.max(1, 2.5 * s); const a = PJ(B.x0, B.y - 14, B.z0), b = PJ(B.x1, B.y - 14, B.z0), h = 45 * s; ctx.beginPath(); ctx.moveTo(a[0], a[1] - h); ctx.lineTo(b[0], b[1] - h); for (let x = B.x0; x <= B.x1; x += 22) { const p = PJ(x, B.y - 14, B.z0); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - h); } ctx.stroke();
    if (SN > 0) { ctx.globalAlpha = SN; pzNieveCap(0, B.y - 14, B.z0 + 2, (B.x1 - B.x0) / 2 + 10, 7); ctx.globalAlpha = 1; }
    if (o.flag ?? ren > .5) plazaFlag(t, B.x1 - 10, B.y - 14, B.z0 + 10, .8); if (o.balcony) o.balcony(t); });
  if (SN > 0) put(Z - .2, () => { const a = PJ(-900, -1304, Z - 1), b = PJ(900, -1280, Z - 1); ctx.fillStyle = cssc([246, 250, 255], SN); ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); for (let i = 0; i < 30; i++) { const q = PJ(-880 + i * 60, -1280, Z - 1), s = PS(Z); ctx.fillStyle = cssc([214, 238, 252], .9 * SN); ctx.beginPath(); ctx.moveTo(q[0] - 3 * s, q[1]); ctx.lineTo(q[0] + 3 * s, q[1]); ctx.lineTo(q[0], q[1] + (12 + (i % 4) * 9) * s); ctx.fill(); } });
  /* las fachadas vecinas */
  if (PZX.sides) facadesDraw(PZX.sides, t, { night: N, lod: 'auto', litP: .4 });
  /* la fuente y el quiosco */
  put(PZ.FU.z, () => { plazaFountain(t, ren, water); if (SN > 0) pzNieveFuente(t, SN); });
  put(PZ.KI.z, () => { plazaKiosco(t, ren, { bulbs: o.fiesta, night: N, items: o.kiosco ? () => o.kiosco(t) : null }); if (SN > 0) pzNieveKiosco(SN); });
  /* naranjos, bancos, faroles, hierbajos y basura */
  PZ.TREES.forEach(([x, z], i) => put(z, () => { if (ren < 1) billViento(PZX.tree[i][0], x, 0, z, t, { amp: 8, rigid: .35 }); if (ren > 0) billViento(PZX.tree[i][1], x, 0, z, t, { a: ren, amp: 12, rigid: .35 }); ctx.globalAlpha = 1;
    if (SN > 0) { ctx.globalAlpha = SN; for (const [dx, dy, w] of [[-120, -470, 90], [40, -530, 110], [150, -460, 80], [-40, -420, 70]]) pzNieveCap(x + dx, dy, z - 2, w, 22); ctx.globalAlpha = 1; } }));
  PZ.BENCHES.forEach(([x, z, rot], i) => put(z, () => { bill(PZX.bench, x, 0, z, { sx: Math.cos(rot) < 0 ? -1 : 1 }); if (SN > 0) { ctx.globalAlpha = SN; pzNieveCap(x, -50, z - 1, 104, 6); pzNieveCap(x, -88, z - 1, 102, 4); ctx.globalAlpha = 1; } }));
  PZ.LAMPS.forEach(([x, z], i) => put(z, () => { const rot = o.lampRot ? o.lampRot[i] || 0 : 0; bill(PZX.farol, x, 0, z, rot ? { rot, px: 0, py: 0 } : {}); if (SN > 0 && !rot) { ctx.globalAlpha = SN; pzNieveCap(x, -420, z - 1, 20, 8); ctx.globalAlpha = 1; } if (N > .05) { const p = PJ(x, -390, z), s = PS(z); LGT(p[0], p[1], 300 * s, '255,214,150', .55 * N); LGT(p[0], PJ(x, 0, z)[1], 240 * s, '255,200,140', .3 * N); } }));
  if (ren < 1) for (let i = 0; i < 26; i++) { const x = (hsh(i, 31) - .5) * 6000, z = 300 + hsh(i, 32) * 1400; if (Math.hypot(x - PZ.FU.x, (z - PZ.FU.z) * 1.4) < 300) continue; put(z, () => bill(i % 4 === 3 ? PZX.trash[i % 2] : PZX.weeds[i % 3], x, 0, z, { a: 1 - ren })); }
  if (o.fiesta) put(560, () => { papelPicado(t, PZ.LAMPS[0], PZ.LAMPS[4], -380, 60); papelPicado(t, PZ.LAMPS[1], PZ.LAMPS[5], -380, 60); papelPicado(t, PZ.LAMPS[0], PZ.LAMPS[1], -390, 80, 22); });
  if (o.items) o.items(put, t);
  flush();
  if (o.fx) o.fx(t);
  /* noche: velo y luces encima */
  if (N > .01) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = cssc(mixc([255, 255, 255], [70, 78, 130], N)); ctx.fillRect(0, 0, W, H); ctx.restore(); T0(); }
  lightsComp(0); lightsComp(1);
}
