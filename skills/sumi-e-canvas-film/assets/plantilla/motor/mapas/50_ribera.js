/* =====================================================================
   MAPAS DE ALMAGRE · LA RIBERA (zona compartida entre películas)
   La orilla del río Almagre, a las afueras del pueblo: la casita de Tito sobre pilotes, el sauce, el huerto, el puente y el molino.
   Planta (cm, la cámara mira hacia +z; el prado está en y 0):
     · el prado de acá: z 150…1350 (ORI.BANK), con el sendero que va del puente a la escalera de la casita;
     · el río: z 1350…2330 (ORI.FAR), agua en y 35 (ORI.WL); con crecida sube hasta y −25 y tapa el prado;
     · la casita de Tito: x 300…900, z 1100…1500, suelo en y −120 sobre pilotes; porche z 960…1100 con escalera a la izquierda
       (x 330…430); puerta x 530…620; ventanas x 340…470 y 730…860; chimenea a la derecha;
     · el sauce en (−800, z 1220), el banco de carpintero en (−560, z 860), el huerto de ciruelos a la izquierda (x −2600…−1600),
       el horno de barro en (1500, z 820) y el tendedero de la casa a un poste en (1750, z 1180);
     · el puente de madera en x −1900…−1640, de z 1250 a 2420 (tablero en y 0 en las orillas y −70 en medio: oriBridgeY(z));
     · la otra orilla: el molino en (2750, z 2750) con su rueda en el agua (2440, z 2400), chopos en z 3100…3500, campos y,
       al fondo, las colinas y los tejados de Almagre con la torre del Ayuntamiento.
   drawRibera(t, o):
     · luz y tiempo: o.hour (6 amanecer … 13 … 18,5 atardecer … 22 noche), o.mist (niebla sobre el río 0…1), o.storm (0…1),
       o.wind (0…1; por defecto = storm), o.flash (0…1 relámpago), o.rain (0…1; por defecto = storm);
     · el río: o.flood (0…1: el agua sube y cubre el prado), o.fish (peces que saltan), o.debris (ramas y tablas que baja el agua);
     · la casa: o.house ('ok' | 'gone' | 'new' | 'build'), o.build (0…1 la obra de la casa nueva), o.hpos ({dx, dy, roll, snap}: la casa
       arrastrada), o.lit (ventanas 0…1), o.shut (contraventanas 0…1), o.smoke, o.sign (letrero de la casa nueva);
     · lo de Tito: o.lanterns ({n, k, garland}), o.scarves (n bufandas tendidas), o.birdhouses (n en el banco), o.hung (n en el sauce),
       o.oven (fuego 0…1), o.plums (ciruelas en los árboles 0…1), o.shake ([x, z, k]: un ciruelo que se sacude), o.mud (barro y restos 0…1),
       o.fireflies (0…1), o.bunting (banderines en la casa nueva);
     · ganchos: o.items(put, t), o.fx0(t) (antes de la noche), o.fx(t) (encima de todo).
   Personajes: en el prado y 0 (z 300…1300); en el porche y 120 (z 980…1090; la barandilla mide 45); en la escalera y 40, 80 (x 380, z 935 y 905); en el puente y = −oriBridgeY(z) (x −1770).
   ===================================================================== */
const ORI = { BANK: 1350, FAR: 2330, WL: 35, HOUSE: { x0: 300, x1: 900, z0: 1100, z1: 1500, floor: -120, eave: -380, ridge: -560, cx: 600, cz: 1300 },
  PORCH: { z0: 960, z1: 1100 }, STEPS: { x0: 330, x1: 430, z0: 880, z1: 960 }, DOOR: { x0: 530, x1: 620 }, WINS: [[340, 470], [730, 860]],
  WILLOW: { x: -800, z: 1220 }, BENCH: { x: -560, z: 860 }, PLUMS: [[-2500, 840], [-2080, 560], [-1640, 760]], OVEN: { x: 1500, z: 820 },
  LINE: { a: [905, -330, 990], b: [1750, -330, 1180] }, BRIDGE: { x0: -1900, x1: -1640, z0: 1250, z1: 2420, top: -70 },
  MILL: { x: 2750, z: 2750, wheel: { x: 2440, z: 2400, r: 170 } } };
const ORX = { emit: [] };
const oriBridgeY = z => { const u = clamp((z - ORI.BRIDGE.z0) / (ORI.BRIDGE.z1 - ORI.BRIDGE.z0)); return ORI.BRIDGE.top * Math.sin(u * PI); };
/* ---------- la luz del día: [hora, cielo arriba, cielo abajo, tinte (multiply), noche 0…1] ---------- */
const ORI_SKY = [[5.5, [40, 46, 90], [150, 110, 140], [130, 130, 180], .7], [6.5, [112, 122, 182], [255, 198, 164], [255, 230, 214], .2], [8, [120, 178, 228], [214, 232, 240], [255, 255, 255], 0],
  [16, [110, 170, 226], [222, 236, 244], [255, 255, 255], 0], [18, [98, 112, 170], [255, 186, 124], [255, 218, 186], .1], [19.3, [52, 54, 106], [216, 122, 110], [196, 170, 196], .45],
  [21, [14, 18, 46], [46, 56, 100], [92, 104, 168], .85], [24.5, [10, 12, 34], [30, 38, 74], [80, 92, 156], .9]];
function oriLight(h, storm = 0) {
  let i = 0; while (i < ORI_SKY.length - 2 && h > ORI_SKY[i + 1][0]) i++;
  const A = ORI_SKY[i], B = ORI_SKY[i + 1], u = sm(clamp((h - A[0]) / (B[0] - A[0]))), m = (a, b) => mixc(a, b, u);
  const L = { top: m(A[1], B[1]), bot: m(A[2], B[2]), tint: m(A[3], B[3]), night: lerp(A[4], B[4], u) };
  if (storm > 0) { const k = storm * .85; L.top = mixc(L.top, shc([60, 66, 80], -L.night * .6), k); L.bot = mixc(L.bot, shc([110, 114, 124], -L.night * .6), k); L.tint = mixc(L.tint, shc([170, 176, 190], -L.night * .5), storm * .6); L.night = Math.max(L.night, storm * .35); }
  return L;
}
/* ---------- pintores (una vez) ---------- */
/* tablas verticales de una pared: ren 0 = azul viejo desconchado · 1 = de colores (la casa nueva, pintada por Beige) */
function oriBoards(ren) {
  const w = 600, h = 440, T = tex(w, h, 1.3), g = T.g, r = mulberry32(ren ? 521 : 520), PW = 30;
  const COLS = ren ? [[236, 120, 140], [250, 196, 90], [120, 196, 150], [110, 160, 226], [196, 150, 226], [250, 160, 110]] : [[150, 172, 182], [140, 162, 172], [158, 178, 186]];
  for (let x = 0, k = 0; x < w; x += PW, k++) { const c = shc(ren ? COLS[k % COLS.length] : pick3(r, COLS), (r() - .5) * .08), gr = g.createLinearGradient(x, 0, x + PW, 0);
    gr.addColorStop(0, cssc(shc(c, .08))); gr.addColorStop(.8, cssc(c)); gr.addColorStop(1, cssc(shc(c, -.16))); g.fillStyle = gr; g.fillRect(x, 0, PW, h);
    for (let i = 0; i < 6; i++) { const xx = x + 3 + r() * (PW - 6); g.strokeStyle = `rgba(60,50,40,${.06 + r() * .1})`; g.lineWidth = .6; g.beginPath(); g.moveTo(xx, 0); for (let y = 0; y <= h; y += 20) g.lineTo(xx + Math.sin(y * .03 + i) * 1.2, y); g.stroke(); }
    g.fillStyle = 'rgba(40,30,24,.55)'; g.fillRect(x + PW - 1.2, 0, 1.2, h);
    for (const y of [24, h - 24]) { g.fillStyle = 'rgba(60,50,44,.7)'; g.beginPath(); g.arc(x + PW / 2, y, 1.4, 0, TAU); g.fill(); }
    if (!ren) for (let i = 0; i < 4; i++) { const y = r() * h, hh = 10 + r() * 40; g.fillStyle = `rgba(176,140,100,${.4 + r() * .3})`; g.beginPath(); g.ellipse(x + r() * PW, y, 3 + r() * 6, hh / 2, 0, 0, TAU); g.fill(); } }
  /* el zócalo húmedo y el verdín de abajo */
  const gb = g.createLinearGradient(0, h - 90, 0, h); gb.addColorStop(0, 'rgba(60,80,50,0)'); gb.addColorStop(1, `rgba(60,80,50,${ren ? .18 : .4})`); g.fillStyle = gb; g.fillRect(0, h - 90, w, 90);
  wcTex(g, T.c.width, T.c.height, .25, .2);
  return T;
}
/* el sauce llorón: tronco torcido y cortinas de ramas finas que casi tocan el suelo */
function oriWillow() {
  const S = spr([-560, -820, 560, 8], .62), g = S.g, r = mulberry32(531);
  g.strokeStyle = 'rgb(92,70,52)'; g.lineCap = 'round'; g.lineWidth = 60; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-30, -200, 40, -340, 10, -520); g.stroke();
  g.lineWidth = 24; for (const [a, b] of [[-220, -640], [200, -620], [-60, -720], [120, -700]]) { g.beginPath(); g.moveTo(10, -460); g.quadraticCurveTo(a * .4, -560, a, b); g.stroke(); }
  g.strokeStyle = 'rgba(60,44,34,.5)'; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const x = -22 + r() * 44; g.beginPath(); g.moveTo(x, -10); g.quadraticCurveTo(x + (r() - .5) * 20, -200, x + (r() - .5) * 10, -400); g.stroke(); }
  const G = [[96, 140, 70], [120, 164, 84], [80, 120, 60], [140, 180, 96]];
  for (let i = 0; i < 70; i++) { const x = (r() - .5) * 900, y = -600 - r() * 200 + Math.abs(x) * .25; wcWash(g, ellP(x, y, 80 + r() * 60, 50 + r() * 40, 14), pick3(r, G), .5, { reserve: false, seed: i, amt: 4, edge: false }); }
  for (let i = 0; i < 260; i++) { const x0 = (r() - .5) * 980, y0 = -620 + Math.abs(x0) * .3 - r() * 120, L = 380 + r() * 300 - Math.abs(x0) * .2, c = pick3(r, G);
    g.strokeStyle = cssc(shc(c, (r() - .5) * .3), .55 + r() * .3); g.lineWidth = 1.5 + r() * 2.5; g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0 + x0 * .06, y0 + L * .3, x0 + x0 * .1, y0 + L * .7, x0 + x0 * .12 + (r() - .5) * 20, Math.min(-16, y0 + L)); g.stroke(); }
  wcTex(g, S.c.width, S.c.height, .3, .25); return S;
}
/* ciruelo con fruta (las ciruelas van en otro sprite para poder quitarlas) */
function oriPlum(seed) {
  const S = spr([-260, -440, 260, 6], .8), g = S.g, r = mulberry32(540 + seed), F = spr([-260, -440, 260, 6], .8), f = F.g;
  g.strokeStyle = 'rgb(96,70,54)'; g.lineCap = 'round'; g.lineWidth = 22; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-12, -120, 6, -220); g.stroke();
  g.lineWidth = 10; for (const [a, b] of [[-120, -320], [110, -330], [0, -380]]) { g.beginPath(); g.moveTo(6, -210); g.lineTo(a, b); g.stroke(); }
  for (let i = 0; i < 26; i++) { const x = (r() - .5) * 420, y = -300 + (r() - .5) * 200 + Math.abs(x) * .2; wcWash(g, ellP(x, y, 60 + r() * 40, 44 + r() * 30, 14), pick3(r, [[70, 120, 64], [92, 140, 72], [56, 100, 54]]), .6, { reserve: false, seed: i + seed * 9, amt: 3, edge: false }); }
  for (let i = 0; i < 40; i++) { const x = (r() - .5) * 380, y = -320 + (r() - .5) * 160 + Math.abs(x) * .2; f.fillStyle = cssc(pick3(r, [[128, 60, 140], [104, 44, 120], [150, 76, 156]])); f.beginPath(); f.ellipse(x, y, 7, 8, 0, 0, TAU); f.fill(); f.fillStyle = 'rgba(255,255,255,.4)'; f.beginPath(); f.arc(x - 2, y - 3, 2, 0, TAU); f.fill(); }
  wcTex(g, S.c.width, S.c.height, .3, .25); S.fruit = F; return S;
}
/* chopo (álamo) de la otra orilla: alto y estrecho */
function oriPoplar(seed) { const S = spr([-120, -1300, 120, 6], .35), g = S.g, r = mulberry32(550 + seed); g.strokeStyle = 'rgb(110,96,80)'; g.lineWidth = 16; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -1100); g.stroke();
  for (let i = 0; i < 30; i++) { const y = -200 - r() * 1050, w = 90 * Math.sin(clamp((-y - 150) / 1100) * PI) + 20; wcWash(g, ellP((r() - .5) * 30, y, w, 70 + r() * 40, 12), pick3(r, [[96, 140, 70], [120, 160, 84], [80, 120, 62]]), .55, { reserve: false, seed: i + seed * 7, amt: 3, edge: false }); }
  return S; }
/* el molino: base de piedra, cuerpo de madera, tejado de teja y la rueda aparte (gira) */
function oriMill() {
  const S = spr([-420, -900, 420, 6], .55), g = S.g, r = mulberry32(560);
  g.fillStyle = 'rgb(150,140,126)'; g.fillRect(-380, -300, 760, 300); for (let y = -300; y < 0; y += 40) for (let x = -380 + ((y / 40) % 2 ? 0 : 30); x < 380; x += 60) { g.fillStyle = cssc(shc([160, 150, 136], (r() - .5) * .2)); g.fillRect(x + 2, y + 2, 56, 36); }
  g.fillStyle = 'rgb(178,128,84)'; g.fillRect(-340, -620, 680, 320); for (let x = -340; x < 340; x += 34) { g.fillStyle = 'rgba(80,50,30,.4)'; g.fillRect(x, -620, 2, 320); }
  g.fillStyle = 'rgb(160,70,54)'; g.beginPath(); g.moveTo(-400, -600); g.lineTo(0, -880); g.lineTo(400, -600); g.closePath(); g.fill(); g.strokeStyle = 'rgba(90,30,24,.6)'; g.lineWidth = 4; for (let k = 1; k < 7; k++) { const y = -600 - k * 40; g.beginPath(); g.moveTo(-400 + k * 57, y); g.lineTo(400 - k * 57, y); g.stroke(); }
  for (const [x, y] of [[-200, -520], [140, -520], [-30, -760]]) { g.fillStyle = 'rgb(60,50,46)'; g.fillRect(x, y, 80, 90); g.strokeStyle = 'rgb(240,230,210)'; g.lineWidth = 6; g.strokeRect(x, y, 80, 90); g.beginPath(); g.moveTo(x + 40, y); g.lineTo(x + 40, y + 90); g.moveTo(x, y + 45); g.lineTo(x + 80, y + 45); g.stroke(); }
  g.fillStyle = 'rgb(90,64,44)'; g.fillRect(40, -260, 110, 260);
  wcTex(g, S.c.width, S.c.height, .3, .25); return S;
}
/* las colinas del fondo con Almagre: tejados, la torre del reloj del Ayuntamiento y la cúpula del teatro */
function oriHills() {
  const S = spr([-9000, -2600, 9000, 20], .08), g = S.g, r = mulberry32(570);
  for (const [base, c, amp] of [[-1500, [150, 170, 190], 900], [-800, [120, 150, 130], 600]]) { g.fillStyle = cssc(c); g.beginPath(); g.moveTo(-9000, 20); for (let x = -9000; x <= 9000; x += 200) g.lineTo(x, base - amp * (.5 + .5 * Math.sin(x * .0004 + base)) * (.6 + .4 * Math.sin(x * .0011))); g.lineTo(9000, 20); g.closePath(); g.fill(); }
  /* el pueblo: casitas de colores en la ladera */
  /* (cada casa se asienta en su trozo de ladera: de arriba abajo, y la tierra de la de delante tapa los cimientos de la de detrás;
     antes las de arriba quedaban flotando sobre la colina) */
  const casas = []; for (let i = 0; i < 70; i++) { const x = -3600 + r() * 7600, y = -700 - r() * 300 - Math.max(0, 1 - Math.abs(x) / 3000) * 300, w = 160 + r() * 200, h = 160 + r() * 160;
    casas.push({ x, y, w, h, c: pick3(r, [[240, 220, 190], [236, 196, 150], [230, 230, 220], [220, 180, 160], [200, 210, 220]]), t: pick3(r, [[170, 80, 60], [150, 70, 54], [180, 100, 70]]) }); }
  casas.sort((a, b) => a.y - b.y);
  for (const { x, y, w, h, c, t: tc } of casas) {
    g.fillStyle = 'rgb(120,150,130)'; g.beginPath(); g.moveTo(x - 40, y - 4); g.lineTo(x + w + 40, y - 4); g.lineTo(x + w + 320, y + 900); g.lineTo(x - 320, y + 900); g.closePath(); g.fill();
    g.fillStyle = cssc(c); g.fillRect(x, y - h, w, h);
    g.fillStyle = cssc(tc); g.beginPath(); g.moveTo(x - 20, y - h); g.lineTo(x + w / 2, y - h - 90); g.lineTo(x + w + 20, y - h); g.closePath(); g.fill();
    g.fillStyle = 'rgba(60,60,80,.5)'; for (let k = 0; k < 2; k++) g.fillRect(x + 30 + k * (w - 90), y - h + 50, 30, 40); }
  /* la torre del reloj */
  g.fillStyle = 'rgb(236,198,146)'; g.fillRect(-180, -2000, 360, 1200); g.fillStyle = 'rgb(120,70,60)'; g.beginPath(); g.moveTo(-220, -2000); g.lineTo(0, -2400); g.lineTo(220, -2000); g.closePath(); g.fill();
  g.fillStyle = 'rgb(252,248,236)'; g.beginPath(); g.arc(0, -1750, 110, 0, TAU); g.fill(); g.strokeStyle = 'rgb(60,50,40)'; g.lineWidth = 16; g.beginPath(); g.moveTo(0, -1750); g.lineTo(0, -1830); g.moveTo(0, -1750); g.lineTo(60, -1750); g.stroke();
  wcTex(g, S.c.width, S.c.height, .3, .2); return S;
}
/* juncos y espadañas de la orilla */
function oriReeds(seed) { const S = spr([-160, -260, 160, 4], .9), g = S.g, r = mulberry32(580 + seed);
  for (let i = 0; i < 26; i++) { const x = (r() - .5) * 280, h = 120 + r() * 130, bend = (r() - .5) * 40; g.strokeStyle = cssc(pick3(r, [[96, 130, 70], [120, 150, 80], [80, 110, 60]])); g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + bend * .3, -h * .5, x + bend, -h); g.stroke();
    if (r() < .35) { g.fillStyle = 'rgb(110,74,48)'; g.beginPath(); g.ellipse(x + bend, -h + 14, 5, 18, bend * .004, 0, TAU); g.fill(); } }
  for (let i = 0; i < 14; i++) { const x = (r() - .5) * 300, h = 60 + r() * 80; g.fillStyle = cssc(pick3(r, [[110, 150, 80], [90, 130, 70]]), .9); g.beginPath(); g.moveTo(x - 6, 0); g.quadraticCurveTo(x, -h, x + (r() - .5) * 30, -h); g.quadraticCurveTo(x + 2, -h * .4, x + 6, 0); g.fill(); }
  return S; }
/* el horno de barro: cúpula, boca oscura y chimenea corta */
function oriOven() { const S = spr([-180, -260, 180, 4], 1), g = S.g;
  g.fillStyle = 'rgb(150,140,128)'; g.fillRect(-170, -70, 340, 70); for (let x = -170; x < 170; x += 42) { g.strokeStyle = 'rgba(80,70,60,.6)'; g.lineWidth = 2; g.strokeRect(x, -70, 42, 35); g.strokeRect(x + 21, -35, 42, 35); }
  g.fillStyle = 'rgb(206,140,96)'; g.beginPath(); g.ellipse(0, -70, 150, 150, 0, PI, TAU); g.fill(); const sh = g.createLinearGradient(-150, 0, 150, 0); sh.addColorStop(0, 'rgba(255,230,200,.25)'); sh.addColorStop(1, 'rgba(90,40,20,.35)'); g.fillStyle = sh; g.beginPath(); g.ellipse(0, -70, 150, 150, 0, PI, TAU); g.fill();
  g.fillStyle = 'rgb(40,24,18)'; g.beginPath(); g.ellipse(0, -70, 56, 62, 0, PI, TAU); g.fill(); g.fillStyle = 'rgb(170,110,76)'; g.fillRect(70, -250, 40, 80);
  return S; }
/* nubes de acuarela (blancas) y de tormenta (se oscurecen al pintarlas con un tinte) */
function oriCloud(seed, dark) { const S = spr([-1300, -700, 1300, 120], .2), g = S.g, r = mulberry32(590 + seed), top = dark ? [92, 96, 112] : [250, 250, 252], bot = dark ? [54, 58, 72] : [200, 206, 222];
  for (let i = 0; i < 18; i++) { const x = (r() - .5) * 1500, y = -200 - r() * 180 + Math.abs(x) * .12, rx = 150 + r() * 190; wcWash(g, ellP(x, y, rx, rx * .55, 18), top, .6, { reserve: false, seed: i + seed, amt: 6, edge: false, mode: 'source-over' }); }
  for (let i = 0; i < 9; i++) { const x = (r() - .5) * 1500; wcWash(g, ellP(x, -60, 230, 56, 18), bot, .5, { reserve: false, seed: i + 40 + seed, amt: 6, edge: false, mode: 'source-over' }); }
  return S; }
function oriPaint() {
  ORX.grass = matGrass(1400, 1300, { seed: 501, c: [100, 142, 66] }); ORX.grassFar = matGrass(1600, 1600, { seed: 502, c: [118, 156, 78], d: .45 });
  ORX.deck = matWood(620, 150, { seed: 504, c: [168, 124, 82], plank: 15, scratch: 30 }); texShade(ORX.deck, [90, 70, 60], .15);
  ORX.wall = [oriBoards(0), oriBoards(1)]; ORX.willow = oriWillow(); ORX.plum = [1, 2, 3].map(oriPlum); ORX.poplar = [1, 2].map(oriPoplar);
  ORX.mill = oriMill(); ORX.hills = oriHills(); ORX.reeds = [1, 2].map(oriReeds); ORX.oven = oriOven(); ORX.clouds = [1, 2, 3].map(i => oriCloud(i)); ORX.cloudsDark = [4, 5, 6].map(i => oriCloud(i, true));
  { const S = spr([-300, -120, 300, 120], .5); const gr = S.g.createRadialGradient(0, 0, 0, 0, 0, 280); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); S.g.fillStyle = gr; S.g.save(); S.g.scale(1, .4); S.g.fillRect(-300, -300, 600, 600); S.g.restore(); ORX.fog = S; }
}
/* ---------- utilería viva ---------- */
/* un farolillo de papel en (x, y, z) del mundo: col, encendido k (0…1), balanceo sw */
const ORI_LCOL = [[236, 80, 80], [250, 170, 70], [250, 220, 90], [236, 110, 170], [90, 190, 190], [150, 120, 220]];
function oriLantern(x, y, z, col, k, sw = 0, emit = true) {
  const p = PJ(x, y, z), s = PS(z), R = 13 * s; if (z - CAM.z < 20) return;
  ctx.strokeStyle = 'rgba(40,30,30,.8)'; ctx.lineWidth = Math.max(.5, .8 * s); ctx.beginPath(); ctx.moveTo(p[0], p[1] - R * 2.2); ctx.lineTo(p[0] + sw * R, p[1] - R); ctx.stroke();
  const c = [p[0] + sw * R, p[1]], body = () => { ctx.fillStyle = cssc(mixc(shc(col, -.15), shc(col, .3), k)); ctx.beginPath(); ctx.ellipse(c[0], c[1], R * 1.05, R, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = cssc(shc(col, -.35), .5); ctx.lineWidth = Math.max(.5, .6 * s); for (const dx of [-.5, 0, .5]) { ctx.beginPath(); ctx.ellipse(c[0], c[1], Math.abs(dx) * R * 1.05 + .1, R, 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = 'rgb(40,34,34)'; ctx.fillRect(c[0] - R * .45, c[1] - R * 1.05, R * .9, R * .22); ctx.fillRect(c[0] - R * .45, c[1] + R * .85, R * .9, R * .22);
    if (k > .05) { const g = ctx.createRadialGradient(c[0], c[1], 0, c[0], c[1], R); g.addColorStop(0, cssc(shc(col, .75), .85 * k)); g.addColorStop(.7, cssc(shc(col, .35), .35 * k)); g.addColorStop(1, cssc(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c[0], c[1], R * 1.05, R, 0, 0, TAU); ctx.fill(); } };
  body();
  if (k > .05 && emit) { ORX.emit.push(body); LGT(c[0], c[1], 90 * s, col.join(','), .55 * k); LGF(c[0], c[1], 24 * s, '255,240,200', .35 * k); }
}
/* catenaria entre dos puntos (para el tendedero y la guirnalda): n puntos */
function oriSag(A, B, sag, n) { const P = []; for (let i = 0; i <= n; i++) { const u = i / n; P.push([lerp(A[0], B[0], u), lerp(A[1], B[1], u) + sag * 4 * u * (1 - u), lerp(A[2], B[2], u)]); } return P; }
/* el humo de la chimenea o del horno (px): bocanadas que suben y se tuercen con el viento */
function oriSmoke(t, x, y, z, k, wind = 0) {
  if (k < .02) return; const s = PS(z) * U; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  for (let i = 0; i < 12; i++) { const ph = ((t * .22 + i / 12) % 1), p = toPx(PJ(x + ph * (60 + wind * 400), y - ph * 320, z)), r = (16 + ph * 60) * s;
    const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); g.addColorStop(0, `rgba(230,230,236,${.35 * k * (1 - ph)})`); g.addColorStop(1, 'rgba(230,230,236,0)'); ctx.fillStyle = g; ctx.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r); }
  ctx.restore(); T0();
}
/* una casita de pájaro (x, y = altura de la base, z) */
const ORI_BH = [[236, 120, 120], [120, 180, 230], [250, 210, 90], [140, 200, 130], [210, 150, 230], [250, 160, 100]];
function oriBirdhouse(x, y, z, i, s0 = 1) { const s = PS(z) * s0, p = PJ(x, y, z), c = ORI_BH[i % ORI_BH.length];
  ctx.fillStyle = cssc(c); ctx.fillRect(p[0] - 14 * s, p[1] - 30 * s, 28 * s, 30 * s); ctx.fillStyle = cssc(shc(c, -.2)); ctx.fillRect(p[0] + 10 * s, p[1] - 30 * s, 4 * s, 30 * s);
  ctx.fillStyle = 'rgb(150,70,54)'; ctx.beginPath(); ctx.moveTo(p[0] - 19 * s, p[1] - 28 * s); ctx.lineTo(p[0], p[1] - 46 * s); ctx.lineTo(p[0] + 19 * s, p[1] - 28 * s); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgb(40,30,28)'; ctx.beginPath(); ctx.arc(p[0], p[1] - 18 * s, 5 * s, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgb(120,90,60)'; ctx.fillRect(p[0] - 1 * s, p[1] - 10 * s, 2 * s, 6 * s); }
/* el puente de madera: tablero arqueado, barandillas y pilas en el agua */
function oriBridge(t, wl) {
  const B = ORI.BRIDGE, xm = (B.x0 + B.x1) / 2, n = 16;
  for (let i = n - 1; i >= 0; i--) { const za = lerp(B.z0, B.z1, i / n), zb = lerp(B.z0, B.z1, (i + 1) / n), ya = oriBridgeY(za), yb = oriBridgeY(zb);
    put(za, () => {
      if (i % 4 === 2) for (const x of [B.x0 + 20, B.x1 - 20]) { const a = PJ(x, ya, za), b = PJ(x, za < ORI.BANK || za > ORI.FAR ? 0 : wl + 30, za); /* en tierra, hasta el prado (no a través de él) */ ctx.strokeStyle = 'rgb(80,60,44)'; ctx.lineWidth = Math.max(1, 16 * PS(za)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      const T = poly3([[B.x0, ya, za], [B.x1, ya, za], [B.x1, yb, zb], [B.x0, yb, zb]]); if (T) { ctx.fillStyle = i % 2 ? 'rgb(170,126,84)' : 'rgb(160,118,78)'; ctx.fill(T); ctx.strokeStyle = 'rgba(70,46,30,.6)'; ctx.lineWidth = 1; ctx.stroke(T); }
      for (const [x, sx] of [[B.x0, -1], [B.x1, 1]]) { if ((CAM.x - x) * sx > 0) { const F = poly3([[x, ya, za], [x, yb, zb], [x, yb + 18, zb], [x, ya + 18, za]]); if (F) { ctx.fillStyle = 'rgb(120,86,58)'; ctx.fill(F); } } }
      for (const x of [B.x0 + 8, B.x1 - 8]) { const a = PJ(x, ya, za), b = PJ(x, ya - 90, za), c = PJ(x, yb - 90, zb); ctx.strokeStyle = 'rgb(130,94,64)'; ctx.lineWidth = Math.max(1, 6 * PS(za)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.lineWidth = Math.max(1, 4 * PS(za)); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
    }); }
}
/* ---------- la casita de Tito (geometría viva: se puede arrastrar, romper y reconstruir) ---------- */
function oriHouse(t, o, wl) {
  const Hs = ORI.HOUSE, mode = o.house ?? 'ok', hp = o.hpos || {}, dx = hp.dx ?? 0, dy = hp.dy ?? 0, roll = hp.roll ?? 0, snap = clamp(hp.snap ?? 0);
  const u = mode === 'build' ? clamp(o.build ?? 0) : mode === 'gone' ? -1 : 1, isNew = mode === 'new' || mode === 'build', wind = o.wind ?? o.storm ?? 0;
  const W = (x, y, z) => [x + dx, y + dy, z], P3 = (x, y, z) => PJ(x + dx, y + dy, z), Q = pts => poly3(pts.map(p => W(...p)));
  const wallT = ORX.wall[isNew ? 1 : 0], paint = isNew ? clamp((u - .82) / .14) : 0;
  /* los pilotes (con la crecida, los de delante se tuercen y se parten) */
  const stilts = []; for (const x of [Hs.x0 + 20, Hs.cx, Hs.x1 - 20]) for (const z of [ORI.PORCH.z0 + 6, Hs.z0, 1300, Hs.z1 - 10]) stilts.push([x, z]);
  const drawStilts = (only) => { for (const [x, z] of stilts) { if (only && !only(z)) continue; const y1 = z > ORI.BANK - 60 ? wl + 60 : 6, broken = mode === 'gone' || snap > .5; const top = broken ? lerp(-40, -70, hsh(x, z)) : Hs.floor;
      const lean = snap * (z < 1200 ? .35 : .1) * (hsh(x, z + 3) > .5 ? 1 : -1), a = P3(x, top, z), b = P3(x + lean * 120, y1, z), s = PS(z);
      if (mode === 'gone' || snap > .5) { const a2 = PJ(x, top, z), b2 = PJ(x, y1, z); ctx.strokeStyle = 'rgb(76,58,44)'; ctx.lineWidth = Math.max(1, 14 * s); ctx.beginPath(); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
        ctx.fillStyle = 'rgb(200,170,120)'; ctx.beginPath(); ctx.moveTo(a2[0] - 7 * s, a2[1]); ctx.lineTo(a2[0] - 2 * s, a2[1] - 10 * s); ctx.lineTo(a2[0] + 3 * s, a2[1] - 4 * s); ctx.lineTo(a2[0] + 7 * s, a2[1] - 12 * s); ctx.lineTo(a2[0] + 7 * s, a2[1]); ctx.fill(); continue; }
      ctx.strokeStyle = isNew ? 'rgb(120,92,66)' : 'rgb(86,66,50)'; ctx.lineWidth = Math.max(1, 14 * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } };
  if (mode === 'gone') {
    /* cada tocón en su profundidad (juntos en una sola, los de detrás se pintaban encima de los juncos de la orilla) */
    for (const z of new Set(stilts.map(s => s[1]))) put(z, () => drawStilts(zz => zz === z));
    /* la escalera, maciza hasta el suelo: tres peldaños de obra que ya no llevan a ninguna parte (antes, tablas en el aire) */
    put(ORI.STEPS.z0, () => { const S = ORI.STEPS; for (let k = 0; k < 3; k++) box3({ x0: S.x0, x1: S.x1, y0: -40 * (k + 1), y1: 0, z0: S.z0 + k * 27, z1: S.z1 }, { front: [118, 88, 62], top: [150, 114, 80], left: [96, 72, 52], right: [96, 72, 52] }); });
    return;
  }
  const floatMode = !!o.hpos;   // arrastrada: todo en una sola pieza, con giro de pantalla
  const tops = [];   // piezas: [z, fn]
  const fl = Hs.floor, uw = mode === 'build' ? clamp((u - .3) / .3) : 1, ur = mode === 'build' ? clamp((u - .6) / .2) : 1, ufl = mode === 'build' ? clamp((u - .12) / .18) : 1;
  const eaveY = lerp(fl, Hs.eave, uw);
  tops.push([Hs.z1, () => drawStilts(z => z > Hs.z0 + 1)]);
  if (mode === 'build' && uw < 1) tops.push([ORI.PORCH.z0 - 4, () => drawStilts(z => z < Hs.z0 - 1)]);   // en obra, los pilotes de delante ya están puestos
  /* el suelo de la casa (el canto que se ve) y la tarima del porche */
  if (ufl > 0) tops.push([Hs.z0 + 2, () => { const F = Q([[Hs.x0 - 10, fl, ORI.PORCH.z0], [Hs.x1 + 10, fl, ORI.PORCH.z0], [Hs.x1 + 10, fl + 22, ORI.PORCH.z0], [Hs.x0 - 10, fl + 22, ORI.PORCH.z0]]); if (F) { ctx.fillStyle = 'rgb(110,80,56)'; ctx.fill(F); }
    hplane(ORX.deck, Hs.x0 - 10 + dx, lerp(Hs.x0, Hs.x1 + 10, ufl) + dx, ORI.PORCH.z0, Hs.z1, fl + dy); }]);
  /* las paredes: lateral (si se ve), frontal con su hastial; la obra sube de abajo arriba */
  if (uw > 0) tops.push([Hs.z0 + 1, () => {
    if (CAM.x < Hs.x0 + dx) vplane(wallT, [Hs.x0 + dx, Hs.z1], [Hs.x0 + dx, Hs.z0], eaveY + dy, fl + dy, { v0: 1 - uw * .6 });
    if (CAM.x > Hs.x1 + dx) vplane(wallT, [Hs.x1 + dx, Hs.z0], [Hs.x1 + dx, Hs.z1], eaveY + dy, fl + dy, { v0: 1 - uw * .6 });
    vplane(wallT, [Hs.x0 + dx, Hs.z0], [Hs.x1 + dx, Hs.z0], eaveY + dy, fl + dy, { v0: 1 - uw * .6 });
    if (mode === 'build' && paint < 1) { const F = Q([[Hs.x0, eaveY, Hs.z0 - 1], [Hs.x1, eaveY, Hs.z0 - 1], [Hs.x1, fl, Hs.z0 - 1], [Hs.x0, fl, Hs.z0 - 1]]); if (F) { ctx.fillStyle = `rgba(196,160,112,${1 - paint})`; ctx.fill(F); } }
    if (ur > 0) { ctx.save(); const G = Q([[Hs.x0, Hs.eave, Hs.z0], [Hs.x1, Hs.eave, Hs.z0], [Hs.cx, lerp(Hs.eave, Hs.ridge, ur), Hs.z0]]); if (G) { ctx.clip(G); vplane(wallT, [Hs.x0 + dx, Hs.z0], [Hs.x1 + dx, Hs.z0], Hs.ridge + dy, Hs.eave + dy, { v0: 0, v1: .41 });
      if (mode === 'build' && paint < 1) { ctx.fillStyle = `rgba(196,160,112,${1 - paint})`; ctx.fill(G); } } ctx.restore(); }
    if (uw < 1) return;
    /* la puerta, las ventanas (con su luz), las jardineras y el letrero */
    const D = ORI.DOOR, door = Q([[D.x0, -330, Hs.z0 - 1], [D.x1, -330, Hs.z0 - 1], [D.x1, fl, Hs.z0 - 1], [D.x0, fl, Hs.z0 - 1]]);
    if (door) { ctx.fillStyle = isNew ? 'rgb(90,150,120)' : 'rgb(110,78,56)'; ctx.fill(door); ctx.strokeStyle = 'rgb(60,40,30)'; ctx.lineWidth = Math.max(1, 3 * PS(Hs.z0)); ctx.stroke(door); const k = P3(D.x1 - 18, -220, Hs.z0 - 2); ctx.fillStyle = 'rgb(230,200,90)'; ctx.beginPath(); ctx.arc(k[0], k[1], 3 * PS(Hs.z0), 0, TAU); ctx.fill(); }
    const lit = clamp(o.lit ?? 0), shut = clamp(o.shut ?? 0);
    for (const [x0, x1] of ORI.WINS) { const y0 = -320, y1 = -200, z = Hs.z0 - 1, G = Q([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]]); if (!G) continue;
      ctx.fillStyle = lit > .02 ? cssc(mixc([60, 66, 80], [255, 210, 140], lit)) : 'rgb(60,72,86)'; ctx.fill(G);
      if (lit > .02) { const gl = () => { ctx.fillStyle = `rgba(255,214,150,${.42 * lit * (1 - shut * .9)})`; ctx.fill(G); }; if (!floatMode) ORX.emit.push(gl); else gl(); const c = P3((x0 + x1) / 2, (y0 + y1) / 2, z); LGT(c[0], c[1], 220 * PS(z), '255,200,130', .35 * lit * (1 - shut * .7)); }
      const c1 = Q([[x0, y0, z - 1], [x0 + 28, y0, z - 1], [x0 + 16, y1, z - 1], [x0, y1, z - 1]]), c2 = Q([[x1 - 28, y0, z - 1], [x1, y0, z - 1], [x1, y1, z - 1], [x1 - 16, y1, z - 1]]);
      ctx.fillStyle = isNew ? 'rgba(250,240,250,.9)' : 'rgba(240,230,210,.85)'; if (c1) ctx.fill(c1); if (c2) ctx.fill(c2);
      const a = P3(x0, y0, z), b = P3(x1, y1, z), s = PS(z); ctx.strokeStyle = 'rgb(240,236,226)'; ctx.lineWidth = Math.max(1, 6 * s); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.beginPath(); ctx.moveTo((a[0] + b[0]) / 2, a[1]); ctx.lineTo((a[0] + b[0]) / 2, b[1]); ctx.moveTo(a[0], (a[1] + b[1]) / 2); ctx.lineTo(b[0], (a[1] + b[1]) / 2); ctx.stroke();
      /* las contraventanas: abiertas a los lados o cerradas */
      const sw = (x1 - x0) / 2, sc = isNew ? 'rgb(236,110,120)' : 'rgb(96,120,140)';
      for (const [hx, dir] of [[x0, -1], [x1, 1]]) { const open = 1 - shut, xa = hx, xb = hx + dir * sw * (2 * open - 1) * .98; const S = Q([[Math.min(xa, xb), y0 - 6, z - 2], [Math.max(xa, xb), y0 - 6, z - 2], [Math.max(xa, xb), y1 + 6, z - 2], [Math.min(xa, xb), y1 + 6, z - 2]]); if (S) { ctx.fillStyle = sc; ctx.fill(S); ctx.strokeStyle = 'rgba(40,30,30,.5)'; ctx.lineWidth = 1; ctx.stroke(S); } }
      /* la jardinera con geranios */
      const J = Q([[x0 - 8, y1 + 6, z - 14], [x1 + 8, y1 + 6, z - 14], [x1 + 4, y1 + 30, z - 14], [x0 - 4, y1 + 30, z - 14]]); if (J) { ctx.fillStyle = 'rgb(150,90,60)'; ctx.fill(J); }
      for (let i = 0; i < 6; i++) { const q = P3(lerp(x0, x1, (i + .5) / 6), y1 + 2 - hsh(i, x0) * 8, z - 16); ctx.fillStyle = ['rgb(236,70,90)', 'rgb(250,240,240)', 'rgb(236,110,170)'][i % 3]; ctx.beginPath(); ctx.arc(q[0], q[1], 5 * PS(z), 0, TAU); ctx.fill(); ctx.fillStyle = 'rgb(80,130,70)'; ctx.fillRect(q[0] - 4 * PS(z), q[1] + 3 * PS(z), 8 * PS(z), 3 * PS(z)); } }
    if (isNew && (o.sign ?? true) && paint > .5) { const a = P3(Hs.cx - 170, -440, Hs.z0 - 3), b = P3(Hs.cx + 170, -380, Hs.z0 - 3), s = PS(Hs.z0); ctx.fillStyle = 'rgb(250,244,226)'; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.strokeStyle = 'rgb(120,80,50)'; ctx.lineWidth = Math.max(1, 3 * s); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
      ctx.fillStyle = 'rgb(176,64,70)'; ctx.font = `${Math.max(4, 20 * s)}px "Bebas Neue", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('CASA DE TITO · HECHA POR TODOS', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 1 * s); }
  }]);
  /* el tejado: dos faldones de teja (o su cara de abajo si la cámara está más baja) y la chimenea */
  if (ur > 0) tops.push([Hs.z0, () => { const rY = lerp(Hs.eave, Hs.ridge, ur), z0 = Hs.z0 - 24, z1 = Hs.z1 + 20, col = isNew ? [206, 76, 70] : [150, 92, 70];
    for (const [ex, side] of [[Hs.x0 - 34, -1], [Hs.x1 + 34, 1]]) { const ey = Hs.eave + 16, F = Q([[Hs.cx, rY, z0], [ex, ey, z0], [ex, ey, z1], [Hs.cx, rY, z1]]); if (!F) continue;
      const camAbove = (ex - Hs.cx) * ((CAM.y - dy) - rY) - (ey - rY) * ((CAM.x - dx) - Hs.cx); const top = side < 0 ? camAbove > 0 : camAbove < 0;
      ctx.fillStyle = top ? cssc(shc(col, side > 0 ? -.12 : .04)) : 'rgb(96,70,52)'; ctx.fill(F);
      if (top) { ctx.strokeStyle = cssc(shc(col, -.35), .7); ctx.lineWidth = 1; for (let k = 1; k < 7; k++) { const v = k / 7, a = P3(lerp(Hs.cx, ex, v), lerp(rY, ey, v), z0), b = P3(lerp(Hs.cx, ex, v), lerp(rY, ey, v), z1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
        if (!isNew) for (let k = 0; k < 6; k++) { const q = P3(lerp(Hs.cx, ex, .3 + hsh(k, side) * .6), lerp(rY, ey, .3 + hsh(k, side) * .6), lerp(z0, z1, hsh(k, side + 4))); ctx.fillStyle = 'rgba(90,130,70,.55)'; ctx.beginPath(); ctx.ellipse(q[0], q[1], 14 * PS(z0), 6 * PS(z0), 0, 0, TAU); ctx.fill(); } }
      /* el canto del hastial */
      const a = P3(Hs.cx, rY, z0), b = P3(ex, ey, z0); ctx.strokeStyle = isNew ? 'rgb(250,240,226)' : 'rgb(110,80,60)'; ctx.lineWidth = Math.max(1, 12 * PS(z0)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    if (ur >= 1) { box3({ x0: 760 + dx, x1: 830 + dx, y0: -640 + dy, y1: -460 + dy, z0: 1380, z1: 1440 }, { front: [170, 110, 80], top: [120, 80, 60], right: [140, 90, 66], left: [150, 98, 70] }); if (o.smoke) oriSmoke(t, 795 + dx, -650 + dy, 1410, o.smoke, wind); }
  }]);
  /* el porche: su tejadillo (la cara de abajo), postes, barandilla, escalera y los farolillos del alero */
  if (uw >= 1) {
    tops.push([Hs.z0 - 2, () => { const F = Q([[Hs.x0 - 10, -380, Hs.z0], [Hs.x1 + 10, -380, Hs.z0], [Hs.x1 + 10, -334, ORI.PORCH.z0 - 6], [Hs.x0 - 10, -334, ORI.PORCH.z0 - 6]]); if (F) { ctx.fillStyle = isNew ? 'rgb(206,170,120)' : 'rgb(120,92,66)'; ctx.fill(F); ctx.strokeStyle = 'rgba(60,40,30,.4)'; ctx.lineWidth = 1; ctx.stroke(F); } }]);
    tops.push([ORI.PORCH.z0 - 4, () => { const z = ORI.PORCH.z0 + 4, s = PS(z);
      for (const x of [Hs.x0, Hs.cx - 120, Hs.cx + 120, Hs.x1]) { const a = P3(x, fl, z), b = P3(x, -334, z); ctx.strokeStyle = isNew ? 'rgb(250,244,230)' : 'rgb(130,100,72)'; ctx.lineWidth = Math.max(1, 9 * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      const rl = isNew ? 'rgb(250,244,230)' : 'rgb(140,108,78)'; ctx.strokeStyle = rl; ctx.lineWidth = Math.max(1, 5 * s); const r0 = P3(ORI.STEPS.x1, fl - 45, z), r1 = P3(Hs.x1, fl - 45, z); ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]); ctx.stroke();
      ctx.lineWidth = Math.max(1, 3 * s); for (let x = ORI.STEPS.x1 + 30; x < Hs.x1; x += 40) { const a = P3(x, fl, z), b = P3(x, fl - 45, z); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      /* los farolillos del alero */
      const L = o.lanterns; if (L) for (let i = 0; i < 7; i++) { const x = Hs.x0 + 30 + i * 90, sw = Math.sin(t * (1.2 + wind * 3) + i) * (.15 + wind * .8); oriLantern(x + dx, -318 + dy, ORI.PORCH.z0 - 2, ORI_LCOL[i % 6], i < (L.n ?? 7) ? (L.k ?? 1) : 0, sw, !floatMode); }
      if (o.bunting && isNew) { const P = oriSag([Hs.x0 - 10, -372, ORI.PORCH.z0 - 4], [Hs.x1 + 10, -372, ORI.PORCH.z0 - 4], 26, 12); for (let i = 0; i < 12; i++) { const a = P3(...P[i]), b = P3(...P[i + 1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 16 * s]; ctx.fillStyle = cssc(ORI_LCOL[i % 6]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(m[0], m[1]); ctx.closePath(); ctx.fill(); } }
      drawStilts(z => z < Hs.z0 - 1); }]);
    if (!floatMode) tops.push([ORI.STEPS.z0 - 2, () => { const S = ORI.STEPS; for (let k = 0; k < 3; k++) box3({ x0: S.x0, x1: S.x1, y0: -40 * (k + 1), y1: -40 * k, z0: S.z0 + k * 27, z1: S.z1 }, { front: isNew ? [214, 170, 120] : [118, 88, 62], top: isNew ? [236, 196, 146] : [150, 114, 80], left: [96, 72, 52] }); }]);
  }
  if (floatMode) { const c = P3(Hs.cx, -250, Hs.z0); put(Hs.z0 + (hp.dz ?? 0), () => { ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(roll); ctx.translate(-c[0], -c[1]); for (const [, f] of tops.sort((a, b) => b[0] - a[0])) { f(); T0(); ctx.translate(c[0], c[1]); ctx.rotate(roll); ctx.translate(-c[0], -c[1]); ctx.globalAlpha = 1; } ctx.restore(); }); }
  else for (const [z, f] of tops) put(z, f);
}
/* ---------- el agua del río (y la crecida sobre el prado) ---------- */
function oriWater(t, o, L, wl) {
  const fl = clamp(o.flood ?? 0), X0 = CAM.x - 9000, X1 = CAM.x + 9000, P = poly3([[X0, wl, ORI.FAR], [X1, wl, ORI.FAR], [X1, wl, ORI.BANK - 10], [X0, wl, ORI.BANK - 10]]); if (!P) return;
  const col0 = mixc(mixc(L.bot, [70, 120, 130], .45), [130, 104, 70], fl), col1 = mixc(mixc(L.top, [40, 80, 96], .5), [104, 82, 56], fl);
  ctx.save(); ctx.clip(P); const a = PJ(0, wl, ORI.FAR)[1], b = PJ(0, wl, ORI.BANK)[1], gr = ctx.createLinearGradient(0, a, 0, b); gr.addColorStop(0, cssc(col0)); gr.addColorStop(1, cssc(col1)); ctx.fillStyle = gr; ctx.fillRect(-SW, a - 10, SW * 2, b - a + 40);
  /* reflejos de la otra orilla: el molino y los chopos, temblando */
  if (fl < .6) { ctx.globalAlpha = .3 * (1 - fl); billMirror(ORX.mill, ORI.MILL.x, ORI.MILL.z, .35 * (1 - fl), { y: wl }); for (let i = 0; i < 9; i++) billMirror(ORX.poplar[i % 2], -3000 + i * 800, 3200 + (i % 3) * 120, .25, { y: wl }); ctx.globalAlpha = 1; }
  /* la corriente: rayas claras que bajan hacia la derecha (más rápidas con la crecida) */
  const v = 60 + fl * 420; ctx.strokeStyle = cssc(mixc([240, 248, 255], [250, 236, 206], fl), .35 + fl * .4);
  for (let i = 0; i < 70; i++) { const z = ORI.BANK + 20 + hsh(i, 1) * (ORI.FAR - ORI.BANK - 40), Lx = 6000, x = X0 + 3000 + ((hsh(i, 2) * Lx + t * v * (.6 + hsh(i, 3) * .8)) % Lx), p = PJ(x, wl, z), q = PJ(x + 60 + hsh(i, 4) * 120, wl, z);
    ctx.lineWidth = Math.max(.6, 2 * PS(z)); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
  if (fl > .2) for (let i = 0; i < 26; i++) { const z = ORI.BANK + 40 + hsh(i, 91) * (ORI.FAR - ORI.BANK - 80), x = X0 + 3000 + ((hsh(i, 92) * 7000 + t * v * 1.1) % 7000), s = PS(z); ctx.strokeStyle = `rgba(255,252,240,${.7 * fl})`; ctx.lineWidth = Math.max(1, 3 * s); ctx.beginPath();
    for (let k = 0; k <= 8; k++) { const p = PJ(x + k * 30, wl - Math.sin(k / 8 * PI) * 14, z); k ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } ctx.stroke(); }
  /* hojas que bajan; con la crecida, ramas y tablas */
  for (let i = 0; i < 14; i++) { const z = ORI.BANK + 60 + hsh(i, 11) * 800, x = X0 + 4000 + ((hsh(i, 12) * 9000 + t * v * .7) % 9000), p = PJ(x, wl, z), s = PS(z);
    if (o.debris && i % 2) { ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.sin(t + i) * .3); ctx.fillStyle = i % 4 === 1 ? 'rgb(150,110,70)' : 'rgb(96,74,52)'; ctx.fillRect(-60 * s, -5 * s, 120 * s, 10 * s); ctx.restore(); }
    else { ctx.fillStyle = cssc(pick3(() => hsh(i, 13), [[220, 160, 60], [190, 110, 50], [150, 170, 80]])); ctx.beginPath(); ctx.ellipse(p[0], p[1], 8 * s, 3.4 * s, Math.sin(t + i), 0, TAU); ctx.fill(); } }
  /* peces que saltan (cada uno con su periodo) */
  if (o.fish) for (let i = 0; i < 3; i++) { const per = 5 + i * 1.7, ph = ((t + i * 2.3) % per), x = -400 + i * 900 + Math.floor((t + i * 2.3) / per) * 137 % 600, z = 1650 + i * 180; if (ph > 1.2) continue;
    const u = ph / .7; if (u <= 1) { const p = PJ(x + u * 80, wl - Math.sin(u * PI) * 50, z), s = PS(z); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate((u - .5) * 2); ctx.fillStyle = 'rgb(200,210,214)'; ctx.beginPath(); ctx.ellipse(0, 0, 14 * s, 5 * s, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-12 * s, 0); ctx.lineTo(-22 * s, -6 * s); ctx.lineTo(-22 * s, 6 * s); ctx.fill(); ctx.restore(); }
    const ra = ph - .1; if (ra > 0) for (const xx of [x, x + 80]) { const c = PJ(xx, wl, z), r = (10 + ra * 60) * PS(z); ctx.strokeStyle = `rgba(255,255,255,${.5 * (1 - ra / 1.1)})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(c[0], c[1], r, r * .25, 0, 0, TAU); ctx.stroke(); } }
  ctx.restore();
  /* el canto de tierra de la otra orilla */
  const F = poly3([[X0, -2, ORI.FAR], [X1, -2, ORI.FAR], [X1, wl + 30, ORI.FAR], [X0, wl + 30, ORI.FAR]]); if (F) { ctx.fillStyle = 'rgb(110,88,64)'; ctx.fill(F); }
}
/* la lluvia (px, inclinada con el viento) y sus salpicaduras en el prado y en el río */
function oriRain(t, k, wind) {
  if (k < .01) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineCap = 'round'; const sl = .15 + wind * .5;
  for (const [n, sp, len, a, w] of [[120, 1000, 26, .2, .9], [80, 1400, 40, .28, 1.2], [30, 2000, 70, .34, 1.7]]) { ctx.strokeStyle = `rgba(200,212,236,${a * k})`; ctx.lineWidth = w * U * 1.3; ctx.beginPath();
    for (let i = 0; i < n * k; i++) { const x = (hsh(i, sp) * (W + 300) + t * sp * sl * U) % (W + 300) - 150, y = ((hsh(i, sp + 1) * H + t * sp * U) % (H + 100)) - 50; ctx.moveTo(x, y); ctx.lineTo(x - len * sl * U, y + len * U); } ctx.stroke(); }
  ctx.restore(); T0();
  ctx.strokeStyle = `rgba(230,236,250,${.5 * k})`; ctx.lineWidth = 1;
  for (let i = 0; i < 60 * k; i++) { const per = .5 + hsh(i, 3) * .4, ph = ((t + hsh(i, 4) * per) % per) / per, z = 300 + hsh(i, 5) * 2000, x = CAM.x + (hsh(i, 6) - .5) * 2 * (SW / 2) / PS(z), c = PJ(x, z > ORI.BANK ? ORI.WL : 0, z), r = (4 + ph * 14) * PS(z);
    ctx.globalAlpha = 1 - ph; ctx.beginPath(); ctx.ellipse(c[0], c[1], r, r * .3, 0, 0, TAU); ctx.stroke(); }
  ctx.globalAlpha = 1;
}
/* el relámpago: un rayo quebrado en el cielo y el destello de toda la pantalla */
function oriFlash(t, k, seed) {
  if (k < .02) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (k > .4) { const x0 = W * (.2 + hsh(seed, 1) * .6); ctx.strokeStyle = `rgba(240,240,255,${k})`; ctx.lineWidth = 3 * U; ctx.shadowColor = 'rgba(200,210,255,.9)'; ctx.shadowBlur = 20 * U; ctx.beginPath(); ctx.moveTo(x0, 0); let x = x0, y = 0; for (let i = 0; i < 9; i++) { x += (hsh(seed, i + 2) - .5) * 80 * U; y += H * .045; ctx.lineTo(x, y); } ctx.stroke(); }
  ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(200,210,240,${.55 * k})`; ctx.fillRect(0, 0, W, H); ctx.restore(); T0();
}
/* ---------- la Ribera entera ---------- */
function drawRibera(t, o = {}) {
  lightsBegin(); T0(); ORX.emit = [];
  const h = o.hour ?? 12, storm = clamp(o.storm ?? 0), wind = o.wind ?? storm, L = oriLight(h, storm), fl = clamp(o.flood ?? 0), wl = lerp(ORI.WL, -25, sm(fl)), hz = PJ(0, 0, 1e6)[1];
  /* el cielo, el sol o la luna, las estrellas, las nubes */
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const top = toPx([0, hz])[1], sk = ctx.createLinearGradient(0, 0, 0, top); sk.addColorStop(0, cssc(L.top)); sk.addColorStop(1, cssc(L.bot)); ctx.fillStyle = sk; ctx.fillRect(0, 0, W, Math.max(1, top + 4));
  if (L.night > .4) for (let i = 0; i < 120; i++) { const x = hsh(i, 1) * W, y = hsh(i, 2) * top * .9; ctx.fillStyle = `rgba(255,255,240,${(L.night - .4) * (.4 + .6 * Math.abs(Math.sin(t * .8 + i))) * (1 - storm)})`; ctx.fillRect(x, y, 1.6 * U, 1.6 * U); }
  ctx.restore(); T0();
  if (h > 5.8 && h < 19.6) { const u = (h - 6) / 13, sp = PJ(CAM.x * .1 + lerp(-9000, 9000, u), -9000 - Math.sin(u * PI) * 16000, 60000), R = 70, g = ctx.createRadialGradient(sp[0], sp[1], 0, sp[0], sp[1], R * 4);
    g.addColorStop(0, cssc(mixc([255, 252, 230], [255, 200, 140], 1 - Math.sin(u * PI)), .9 * (1 - storm))); g.addColorStop(1, 'rgba(255,230,180,0)'); ctx.fillStyle = g; ctx.fillRect(sp[0] - R * 4, sp[1] - R * 4, R * 8, R * 8); }
  else if (L.night > .5 && storm < .5) { const mp = PJ(CAM.x * .1 + 3000, -26000, 60000); ctx.fillStyle = 'rgba(240,240,226,.95)'; ctx.beginPath(); ctx.arc(mp[0], mp[1], 26, 0, TAU); ctx.fill(); ctx.fillStyle = cssc(L.top); ctx.beginPath(); ctx.arc(mp[0] + 10, mp[1] - 6, 22, 0, TAU); ctx.fill(); }
  if (storm > .02) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const g = ctx.createLinearGradient(0, 0, 0, toPx([0, hz])[1]); g.addColorStop(0, `rgba(40,42,56,${.85 * storm})`); g.addColorStop(1, `rgba(80,84,100,${.3 * storm})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, toPx([0, hz])[1] + 2); ctx.restore(); T0(); }
  for (let i = 0; i < 7; i++) { const z = 30000 + i * 5000, x = ((hsh(i, 1) * 70000 + t * (50 + wind * 900)) % 70000) - 35000 + CAM.x * .6, y = -16000 - hsh(i, 2) * 9000 - i * 900;
    if (storm < .98) { ctx.globalAlpha = .9 * (1 - storm); bill(ORX.clouds[i % 3], x, y, z, { k: 14 }); }
    if (storm > .02) { ctx.globalAlpha = storm; bill(ORX.cloudsDark[i % 3], x, y + 3000, z, { k: 18 }); } ctx.globalAlpha = 1; }
  /* el fondo: colinas con Almagre, campos y la otra orilla */
  bill(ORX.hills, 0, 0, 16000, { k: 1.4 });
  for (let k = Math.floor((CAM.x - 9000) / 1600); k * 1600 < CAM.x + 9000; k++) hplane(ORX.grassFar, k * 1600, k * 1600 + 1600, ORI.FAR, 16000, 0);
  for (let i = 0; i < 8; i++) { const z0 = 4200 + i * 600, P = poly3([[CAM.x - 12000, -.5, z0 + 560], [CAM.x + 12000, -.5, z0 + 560], [CAM.x + 12000, -.5, z0], [CAM.x - 12000, -.5, z0]]); if (P) { ctx.fillStyle = cssc([[196, 180, 110], [140, 170, 90], [210, 196, 130], [120, 156, 84]][i % 4], .55); ctx.fill(P); } }
  for (let i = 0; i < 14; i++) { const x = -5200 + i * 760 + hsh(i, 5) * 200, z = 3100 + (i % 3) * 170; put(z, () => oriSway(ORX.poplar[i % 2], x, z, wind * .6, t + i)); }
  put(ORI.MILL.z, () => { bill(ORX.mill, ORI.MILL.x, 0, ORI.MILL.z); if (L.night > .5) { const p = PJ(ORI.MILL.x - 160, -470, ORI.MILL.z - 2); ORX.emit.push(() => { ctx.fillStyle = 'rgba(255,214,140,.85)'; ctx.fillRect(p[0], p[1], 80 * PS(ORI.MILL.z), 90 * PS(ORI.MILL.z)); }); LGT(p[0], p[1], 200 * PS(ORI.MILL.z), '255,200,130', .5); } });
  put(ORI.MILL.wheel.z, () => { const Wh = ORI.MILL.wheel, c = PJ(Wh.x, wl - Wh.r + 40, Wh.z), s = PS(Wh.z), R = Wh.r * s, a = t * (.6 + fl * 2.4); ctx.strokeStyle = 'rgb(96,70,50)'; ctx.lineWidth = Math.max(1, 10 * s); ctx.beginPath(); ctx.arc(c[0], c[1], R, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(c[0], c[1], R * .25, 0, TAU); ctx.stroke();
    for (let k = 0; k < 12; k++) { const an = a + k * TAU / 12; ctx.lineWidth = Math.max(1, 5 * s); ctx.beginPath(); ctx.moveTo(c[0] + Math.cos(an) * R * .25, c[1] + Math.sin(an) * R * .25); ctx.lineTo(c[0] + Math.cos(an) * R, c[1] + Math.sin(an) * R); ctx.stroke(); ctx.fillStyle = 'rgb(120,90,62)'; ctx.save(); ctx.translate(c[0] + Math.cos(an) * R, c[1] + Math.sin(an) * R); ctx.rotate(an); ctx.fillRect(-4 * s, -18 * s, 34 * s, 36 * s); ctx.restore(); }
    const wy = PJ(Wh.x, wl, Wh.z)[1]; ctx.fillStyle = 'rgba(240,248,255,.6)'; for (let k = 0; k < 8; k++) { const ph = (t * 1.6 + k / 8) % 1; ctx.beginPath(); ctx.arc(c[0] - R + ph * R * 2, wy - Math.sin(ph * PI) * 10 * s, 5 * s * (1 - ph), 0, TAU); ctx.fill(); } });
  /* el río */
  oriWater(t, o, L, wl);
  /* el prado de acá y el sendero */
  for (let k = Math.floor((CAM.x - 7000) / 1400); k * 1400 < CAM.x + 7000; k++) { hplane(ORX.grass, k * 1400, k * 1400 + 1400, 150, ORI.BANK, 0); if (CAM.z + 12 < 150) hplane(ORX.grass, k * 1400, k * 1400 + 1400, 150 - (ORI.BANK - 150), 156, 0); }
  { const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20, x = lerp(-1770, 380, u), z = lerp(1250, 900, u) - Math.sin(u * PI) * 160; pts.push([x, z]); }
    const Lp = pts.map(([x, z]) => [x - 55, -.4, z]), Rp = pts.map(([x, z]) => [x + 55, -.4, z + 30]).reverse(), P = poly3(Lp.concat(Rp)); if (P) { ctx.fillStyle = 'rgba(176,150,110,.85)'; ctx.fill(P); }
    ctx.fillStyle = 'rgba(120,100,76,.6)'; for (let i = 0; i < 90; i++) { const [x, z] = pts[Math.floor(hsh(i, 7) * 20)], p = PJ(x + (hsh(i, 8) - .5) * 90, 0, z + (hsh(i, 9) - .5) * 40), s = PS(z); ctx.beginPath(); ctx.ellipse(p[0], p[1], 3 * s, 1.6 * s, 0, 0, TAU); ctx.fill(); } }
  /* la orilla: juncos, piedras y flores del prado */
  for (let i = 0; i < 18; i++) { const x = -3400 + i * 420 + hsh(i, 21) * 160; if (x > 260 && x < 960) continue; if (x > -1960 && x < -1580) continue; const z = ORI.BANK - 20 - hsh(i, 22) * 40; put(z, () => oriSway(ORX.reeds[i % 2], x, z, wind * .8, t * 1.3 + i, { y: Math.min(0, wl) })); }
  for (let i = 0; i < 9; i++) { const x = -3000 + i * 700 + hsh(i, 23) * 300, z = 2400 + hsh(i, 24) * 120; put(z, () => oriSway(ORX.reeds[i % 2], x, z, wind * .8, t * 1.3 + i, { k: .9 })); }
  for (let i = 0; i < 70; i++) { const x = -3500 + hsh(i, 31) * 7000, z = 250 + hsh(i, 32) * 1050; if (fl > .3 && z > lerp(ORI.BANK, 700, fl)) continue; put(z, () => { const p = PJ(x, 0, z), s = PS(z); ctx.fillStyle = ['rgb(250,240,240)', 'rgb(250,214,80)', 'rgb(236,130,170)', 'rgb(170,150,236)'][i % 4]; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; ctx.beginPath(); ctx.arc(p[0] + Math.cos(a) * 3 * s, p[1] - 8 * s + Math.sin(a) * 3 * s, 2.4 * s, 0, TAU); ctx.fill(); } ctx.fillStyle = 'rgb(250,220,90)'; ctx.beginPath(); ctx.arc(p[0], p[1] - 8 * s, 1.8 * s, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgb(80,120,60)'; ctx.lineWidth = Math.max(.5, s); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0], p[1] - 6 * s); ctx.stroke(); }); }
  /* la crecida sobre el prado: una lámina de agua que avanza (va a la lista en la orilla: lo que está encima se ve) */
  if (fl > .02) put(ORI.BANK + 1, () => { const zf = lerp(ORI.BANK, 560, sm(fl)), X0 = CAM.x - 6000, X1 = CAM.x + 6000, pts = []; for (let x = X0; x <= X1; x += 200) pts.push([x, Math.min(-1, wl), zf + Math.sin(x * .004 + t * 1.5) * 30]); const P = poly3(pts.concat([[X1, Math.min(-1, wl), ORI.BANK + 10], [X0, Math.min(-1, wl), ORI.BANK + 10]]));
    if (P) { ctx.fillStyle = cssc(mixc([150, 126, 90], L.bot, .25), .9); ctx.fill(P); ctx.save(); ctx.clip(P); ctx.strokeStyle = 'rgba(250,244,226,.75)';
      for (let i = 0; i < 40; i++) { const z = lerp(zf, ORI.BANK, hsh(i, 81)), x = X0 + 2000 + ((hsh(i, 82) * 8000 + t * 380) % 8000), p = PJ(x, Math.min(-1, wl), z), q = PJ(x + 140, Math.min(-1, wl), z); ctx.lineWidth = Math.max(.6, 2 * PS(z)); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } ctx.restore();
      ctx.strokeStyle = 'rgba(250,246,236,.85)'; ctx.lineWidth = 2.2; ctx.beginPath(); pts.forEach((q, i) => { const p = PJ(...q); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke(); } });
  /* el barro y los restos después */
  /* charcos en el barro (tras la tormenta): reflejan el cielo de la hora, el sauce y a quien pase (o.refl) */
  if ((o.mud ?? 0) > .05) for (const [x, z, w] of [[-1300, 700, 170], [-420, 760, 140], [300, 690, 200], [1250, 740, 160], [-880, 1010, 140], [2560, 1250, 150]]) put(z + 30, () => charcoPx(t, [x, z, w * o.mud, w * .3 * o.mud], { sky: [L.top, L.bot], mirror: () => { if (ORX.willow) billMirror(ORX.willow, ORI.WILLOW.x, ORI.WILLOW.z, .45); }, refl: o.refl, rain: o.rain ?? 0, glint: .35, wet: .4 }));
  if ((o.mud ?? 0) > .01) for (let i = 0; i < 26; i++) { const x = -1800 + hsh(i, 41) * 3600, z = 650 + hsh(i, 42) * 650; put(z, () => { const p = PJ(x, -.5, z), s = PS(z); ctx.fillStyle = `rgba(96,76,54,${.75 * o.mud})`; ctx.beginPath(); ctx.ellipse(p[0], p[1], (80 + hsh(i, 43) * 160) * s, (14 + hsh(i, 44) * 20) * s, 0, 0, TAU); ctx.fill();
    if (i % 3 === 0) { ctx.fillStyle = `rgba(150,170,180,${.6 * o.mud})`; ctx.beginPath(); ctx.ellipse(p[0] + 20 * s, p[1], 50 * s, 8 * s, 0, 0, TAU); ctx.fill(); } if (i % 4 === 1) { ctx.save(); ctx.translate(p[0], p[1] - 4 * s); ctx.rotate((hsh(i, 45) - .5) * .8); ctx.fillStyle = `rgba(110,80,56,${o.mud})`; ctx.fillRect(-50 * s, -4 * s, 100 * s, 8 * s); ctx.restore(); } }); }
  /* el sauce (con casitas de pájaro colgadas y la guirnalda de farolillos), el huerto, el banco, el horno, el tendedero */
  put(ORI.WILLOW.z, () => { oriSway(ORX.willow, ORI.WILLOW.x, ORI.WILLOW.z, wind, t);
    for (let i = 0; i < (o.hung ?? 0); i++) { const x = ORI.WILLOW.x - 240 + i * 110, y = -300 - (i % 2) * 60, z = ORI.WILLOW.z - 80, p = PJ(x, y - 50, z), q = PJ(x, y - 120, z); ctx.strokeStyle = 'rgba(60,50,40,.7)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); oriBirdhouse(x, y, z, i + 2, .9); } });
  if (o.lanterns && o.lanterns.garland && (o.house ?? 'ok') !== 'gone' && !o.hpos) put(ORI.PORCH.z0 + 60, () => { const P = oriSag([300, -330, ORI.PORCH.z0], [-640, -420, ORI.WILLOW.z - 70], 60, 7); ctx.strokeStyle = 'rgba(40,34,30,.7)'; ctx.lineWidth = Math.max(1, PS(1000)); ctx.beginPath(); P.forEach((q, i) => { const p = PJ(...q); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke();
    for (let i = 1; i < 7; i++) oriLantern(P[i][0], P[i][1] + 24, P[i][2], ORI_LCOL[(i + 3) % 6], i + 7 <= (o.lanterns.n ?? 13) ? (o.lanterns.k ?? 1) : 0, Math.sin(t * (1.2 + wind * 3) + i) * (.15 + wind * .8)); });
  ORI.PLUMS.forEach(([x, z], i) => put(z, () => { const sh = o.shake && Math.abs(o.shake[0] - x) < 10 ? o.shake[2] : 0; oriSway(ORX.plum[i], x, z, wind * .5 + sh, t * (sh ? 9 : 1)); if ((o.plums ?? 1) > .01) oriSway(ORX.plum[i].fruit, x, z, wind * .5 + sh, t * (sh ? 9 : 1), { a: o.plums ?? 1 }); }));
  put(ORI.BENCH.z, () => { const B = ORI.BENCH, pata = (dxx, dz, c) => { const a = PJ(B.x + dxx, -74, B.z + dz), b = PJ(B.x + dxx, 0, B.z + dz); ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, 8 * PS(B.z + dz)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
    for (const dxx of [-115, 115]) pata(dxx, 36, 'rgb(92,66,46)');   // las patas de atrás, antes que el tablero (que las tapa por arriba)
    box3({ x0: B.x - 130, x1: B.x + 130, y0: -86, y1: -74, z0: B.z - 40, z1: B.z + 40 }, { front: [150, 110, 76], top: [186, 146, 104], left: [130, 96, 66], right: [130, 96, 66] });
    for (const dxx of [-115, 115]) pata(dxx, -36, 'rgb(110,80,56)');
    for (let i = 0; i < (o.birdhouses ?? 0); i++) oriBirdhouse(B.x - 100 + (i % 6) * 40, -86, B.z - 10 + Math.floor(i / 6) * 25, i, .8);
    for (let i = 0; i < 16; i++) { const p = PJ(B.x + (hsh(i, 51) - .5) * 300, -.5, B.z - 60 + hsh(i, 52) * 120), s = PS(B.z); ctx.fillStyle = 'rgba(236,206,150,.8)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 5 * s, 2 * s, hsh(i, 53) * 3, 0, TAU); ctx.fill(); } });
  put(ORI.OVEN.z, () => { bill(ORX.oven, ORI.OVEN.x, 0, ORI.OVEN.z); const k = o.oven ?? 0; if (k > .02) { const p = PJ(ORI.OVEN.x, -110, ORI.OVEN.z - 2), s = PS(ORI.OVEN.z); const fire = () => { const g = ctx.createRadialGradient(p[0], p[1] + 20 * s, 0, p[0], p[1] + 20 * s, 60 * s); g.addColorStop(0, `rgba(255,230,140,${k})`); g.addColorStop(.6, `rgba(255,120,40,${.8 * k})`); g.addColorStop(1, 'rgba(255,80,20,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p[0], p[1] + 30 * s, 52 * s, 56 * s, 0, PI, TAU); ctx.fill(); }; fire(); ORX.emit.push(fire); LGT(p[0], p[1], 260 * s, '255,150,60', .6 * k); oriSmoke(t, ORI.OVEN.x + 90, -250, ORI.OVEN.z, k * .8, wind); } });
  if ((o.house ?? 'ok') !== 'gone' && !o.hpos && (o.house !== 'build' || (o.build ?? 0) > .98)) put(ORI.LINE.b[2], () => { const A = ORI.LINE.a, B = ORI.LINE.b, a = PJ(B[0], 0, B[2]), b = PJ(B[0], B[1] - 20, B[2]); ctx.strokeStyle = 'rgb(110,84,60)'; ctx.lineWidth = Math.max(1, 8 * PS(B[2])); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    const P = oriSag(A, B, 40, 14); ctx.strokeStyle = 'rgba(230,226,214,.9)'; ctx.lineWidth = 1; ctx.beginPath(); P.forEach((q, i) => { const p = PJ(...q); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke();
    const n = o.scarves ?? 0, SC = [[214, 56, 60], [80, 130, 220], [250, 200, 70], [90, 170, 110], [236, 120, 170], [150, 110, 210]];
    for (let i = 0; i < n; i++) { const q = P[2 + i * 2], s = PS(q[2]), c = SC[i % 6], wv = Math.sin(t * (2 + wind * 6) + i) * (8 + wind * 30), top = PJ(...q), bot = PJ(q[0] + wv + wind * 30, q[1] + 80, q[2]);
      ctx.fillStyle = cssc(c); ctx.beginPath(); ctx.moveTo(top[0] - 12 * s, top[1]); ctx.lineTo(top[0] + 12 * s, top[1]); ctx.quadraticCurveTo(bot[0] + 20 * s, (top[1] + bot[1]) / 2, bot[0] + 12 * s, bot[1]); ctx.lineTo(bot[0] - 12 * s, bot[1]); ctx.quadraticCurveTo(bot[0] - 6 * s, (top[1] + bot[1]) / 2, top[0] - 12 * s, top[1]); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = Math.max(1, 2 * s); for (const v of [.35, .6]) { const y = lerp(top[1], bot[1], v), x = lerp(top[0], bot[0], v); ctx.beginPath(); ctx.moveTo(x - 11 * s, y); ctx.lineTo(x + 11 * s, y); ctx.stroke(); }
      for (let f = 0; f < 4; f++) { ctx.fillStyle = cssc(c); ctx.fillRect(bot[0] - 11 * s + f * 7 * s, bot[1], 2 * s, 8 * s); } } });
  /* el puente y la casa */
  oriBridge(t, wl);
  oriHouse(t, { ...o, wind }, wl);
  if (o.items) o.items(put, t);
  flush();
  /* la niebla de la mañana sobre el agua */
  if ((o.mist ?? 0) > .01) for (let i = 0; i < 10; i++) { const z = lerp(ORI.FAR + 300, ORI.BANK + 250, i / 9), x = ((hsh(i, 61) * 7000 + t * 30) % 7000) - 3500 + CAM.x; bill(ORX.fog, x, wl - 10, z, { a: o.mist * .32, k: 2.4 + hsh(i, 62) * 1.6 }); } ctx.globalAlpha = 1;
  /* luciérnagas */
  if ((o.fireflies ?? 0) > .01) for (let i = 0; i < 40; i++) { const z = 400 + hsh(i, 71) * 1600, x = (hsh(i, 72) - .5) * 4000 + Math.sin(t * .4 + i) * 80, y = -40 - hsh(i, 73) * 160 + Math.sin(t * .7 + i * 2) * 20, b = Math.max(0, Math.sin(t * 2 + i * 1.7)); if (b < .1) continue; const p = PJ(x, y, z); ORX.emit.push(() => { ctx.fillStyle = `rgba(230,255,140,${b * o.fireflies})`; ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(.8, 2.2 * PS(z)), 0, TAU); ctx.fill(); }); LGF(p[0], p[1], 16 * PS(z), '220,255,120', .4 * b * o.fireflies); }
  if (o.fx0) o.fx0(t);
  oriRain(t, o.rain ?? storm, wind);
  /* la luz de la hora: un tinte multiplicado y, encima, lo que brilla */
  { const tn = L.tint; if (tn[0] + tn[1] + tn[2] < 762) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = cssc(tn); ctx.fillRect(0, 0, W, H); ctx.restore(); T0(); } }
  for (const f of ORX.emit) { f(); T0(); ctx.globalAlpha = 1; }
  lightsComp(0);
  if (o.fx) o.fx(t);
  lightsComp(1);
  oriFlash(t, o.flash ?? 0, Math.floor(t * 3));
}
/* dibujar un sprite que se mece (árboles, juncos, colgajos): cizalla desde la base, k = fuerza */
function oriSway(S, x, z, k, t, o = {}) {
  if (z - CAM.z < 10) return; const s = PS(z) * (o.k ?? 1), p = PJ(x, o.y ?? 0, z), b = S.box; if (p[0] + b[2] * s < -SW / 2 - 200 || p[0] + b[0] * s > SW / 2 + 200) return;
  const sh = (k ?? 0) * (.04 + .05 * Math.sin(t * 1.7)) + Math.sin(t * .9) * .006;
  ctx.save(); if (o.a !== undefined) ctx.globalAlpha = o.a; ctx.translate(p[0], p[1]); ctx.transform(1, 0, -sh, 1, 0, 0); ctx.drawImage(S.c, b[0] * s, b[1] * s, (b[2] - b[0]) * s, (b[3] - b[1]) * s); ctx.restore();
}
