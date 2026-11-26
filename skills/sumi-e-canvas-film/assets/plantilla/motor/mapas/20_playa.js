/* =====================================================================
   MAPAS DE ALMAGRE · LA PLAYA (zona compartida entre películas)
   Planta (cm, la cámara mira al mar, hacia +z):
     · el paseo marítimo de tablas: z 150…420, a 40 cm sobre la arena (y −40), con barandilla y farolas en z 410;
     · la arena seca de z 420 a 1550 (y 0) y la mojada hasta la orilla, que va y viene alrededor de z 1700;
     · el mar desde la orilla hasta el horizonte; un cabo a la derecha (x 5000…14000, z 9000) con el faro en x 8200;
     · el muelle de madera en x −1800…−1600, de z 1450 a 3600, sobre pilotes (tablero en y −120);
     · la torre del socorrista en (900, z 1150; patas de ±110 × ±80, plataforma a 3 m, escalera a la derecha hacia z 975);
       el chiringuito «La Ola» en (−900, z 900; caseta x ±240, z 840…1020, tejado que vuela hasta z 770); palmeras en el paseo.
   drawPlaya(t, o): o.ren (0 sucia y rota … 1 renovada), o.sunset (0 mediodía … 1 atardecer), o.items(put, t), o.fx(t), o.umbrellas,
     o.tide (0 … 1: el mar se retira hasta 36 m y deja el fondo al aire, con charcas, estrellas y peces que saltan; «Solo se nada dos veces»).
   Personajes: en la arena y 0 (z 600…1400), en el paseo y 40 (z 200…400), en el agua y 30 (z 1750…1900).
   ===================================================================== */
const PY = { ZB0: 150, ZB1: 420, BY: -40, ZW: 1700, ZS: 1550, TOWER: { x: 900, z: 1150 }, BAR: { x: -900, z: 900 }, PIER: { x0: -1800, x1: -1600, z0: 1450, z1: 3600, y: -120 },
  PALMS: [[-1500, 300], [1600, 320], [-3200, 330], [3300, 300]], LAMPS: [[-2400, 410], [-600, 410], [1200, 410], [2800, 410]],
  UMB: [[-300, 1000, 0], [300, 1250, 1], [1500, 900, 2], [-1300, 1300, 3], [2300, 1200, 0], [-2400, 1000, 1]] };
const PYX = {};
/* la orilla: z de la línea del agua en x (va y viene con un periodo de ~6 s) */
const pyShore = (x, t) => PY.ZW + Math.sin(x * .0016 + 1.3) * 40 + Math.sin(t * 1.05 + x * .0004) * 55;
function paintSand(w, h, seed, wet) { const T = tex(w, h, .9), g = T.g, r = mulberry32(seed); g.fillStyle = wet ? 'rgb(196,170,128)' : 'rgb(238,214,166)'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < w * h / 60; i++) { g.fillStyle = `rgba(${r() < .5 ? '170,140,100' : '255,246,220'},${r() * .35})`; g.fillRect(r() * w, r() * h, 1.2, 1.2); }
  for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * h; g.strokeStyle = 'rgba(180,150,110,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 60, y - 10, x + 120, y); g.stroke(); }
  return T; }
function paintPalm(seed) { const S = spr([-320, -820, 320, 4], .6), g = S.g, r = mulberry32(seed); g.strokeStyle = 'rgb(130,100,70)'; g.lineCap = 'round';
  for (let k = 0; k < 24; k++) { const u = k / 24, x = Math.sin(u * 1.6) * 60, y = -u * 640; g.lineWidth = 26 - u * 10; g.beginPath(); g.moveTo(Math.sin((k - 1) / 24 * 1.6) * 60, -(k - 1) / 24 * 640); g.lineTo(x, y); g.stroke(); g.strokeStyle = k % 2 ? 'rgb(120,90,62)' : 'rgb(140,110,78)'; }
  const tx = Math.sin(1.6) * 60, ty = -640; for (let k = 0; k < 9; k++) { const a = -PI / 2 + (k - 4) * .42 + (r() - .5) * .1, L = 240 + r() * 60; g.strokeStyle = 'rgb(60,120,60)'; g.lineWidth = 5; g.beginPath(); g.moveTo(tx, ty); const ex = tx + Math.cos(a) * L, ey = ty + Math.sin(a) * L * .5 + 120; g.quadraticCurveTo(tx + Math.cos(a) * L * .5, ty - 60, ex, ey); g.stroke();
    for (let q = 2; q < 16; q++) { const u = q / 16, px = lerp(tx, ex, u), py = lerp(ty - 40 * Math.sin(u * PI), ey, u); g.strokeStyle = cssc(pick3(r, [[70, 140, 70], [90, 160, 80], [50, 110, 60]])); g.lineWidth = 3; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a + 1.3) * 40 * (1 - u * .5), py + 40); g.moveTo(px, py); g.lineTo(px + Math.cos(a - 1.3) * 40 * (1 - u * .5), py + 40); g.stroke(); } }
  for (const [dx, dy] of [[-14, 4], [12, 8], [0, 14]]) { g.fillStyle = 'rgb(110,80,40)'; g.beginPath(); g.arc(tx + dx, ty + dy, 13, 0, TAU); g.fill(); }
  wcTex(g, S.c.width, S.c.height, .2, .2); return S; }
/* ---------- la torre y el chiringuito, con volumen (antes eran recortes planos: de lado se veían de cartón) ---------- */
/* la cabina de la torre: franjas rojas y blancas y la ventana corrida (ren 0: gris, con un cristal roto) */
function paintTowerCabPY(ren) { const T = tex(200, 135, 1.6), g = T.g, wood = ren ? 'rgb(240,240,234)' : 'rgb(150,140,124)', red = ren ? 'rgb(214,50,50)' : 'rgb(130,110,96)';
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? red : wood; g.fillRect(i * 33.4, 0, 34, 135); }
  g.fillStyle = 'rgb(220,214,200)'; g.fillRect(14, 16, 172, 54); g.fillStyle = ren ? 'rgb(52,70,88)' : 'rgb(46,50,54)'; g.fillRect(20, 22, 160, 42);
  g.fillStyle = 'rgba(200,230,255,.35)'; g.beginPath(); g.moveTo(30, 22); g.lineTo(60, 22); g.lineTo(36, 64); g.lineTo(20, 64); g.closePath(); g.fill(); g.fillRect(100, 22, 6, 42);
  g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 128, 200, 7);
  if (!ren) { g.strokeStyle = 'rgba(30,26,22,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(120, 22); g.lineTo(140, 44); g.lineTo(132, 64); g.moveTo(140, 44); g.lineTo(170, 40); g.stroke(); g.fillStyle = 'rgba(70,60,50,.5)'; g.fillRect(40, 80, 50, 40); }
  else { g.fillStyle = 'rgb(255,255,255)'; g.fillRect(84, 84, 32, 32); g.fillStyle = 'rgb(214,50,50)'; g.fillRect(96, 88, 8, 24); g.fillRect(88, 96, 24, 8); }   // la cruz de primeros auxilios
  wcTex(g, 200, 135, .15, .2); return T; }
/* la fachada del chiringuito: tablas azules y blancas, el mostrador abierto con sus estantes (ren 0: persiana cerrada y pintada) */
function paintBarFrontPY(ren) { const T = tex(480, 250, 1.4), g = T.g, r = mulberry32(ren ? 303 : 304);
  g.fillStyle = ren ? 'rgb(90,170,200)' : 'rgb(120,130,130)'; g.fillRect(0, 0, 480, 250); g.fillStyle = ren ? 'rgb(250,246,236)' : 'rgb(170,166,156)'; for (let x = 0; x < 480; x += 40) g.fillRect(x, 0, 6, 250);
  g.fillStyle = 'rgba(0,0,0,.12)'; for (let x = 0; x < 480; x += 40) g.fillRect(x + 6, 0, 2, 250);
  g.fillStyle = 'rgb(120,84,56)'; g.fillRect(30, 40, 420, 130);
  if (ren) { const L = g.createLinearGradient(0, 48, 0, 160); L.addColorStop(0, 'rgb(250,226,176)'); L.addColorStop(1, 'rgb(214,170,120)'); g.fillStyle = L; g.fillRect(38, 48, 404, 114);
    for (const y of [86, 124]) { g.fillStyle = 'rgb(150,106,70)'; g.fillRect(38, y, 404, 6); }
    for (let i = 0; i < 26; i++) { const x = 46 + i * 15 + r() * 4, y = i < 13 ? 86 : 124, h = 18 + r() * 14, c = pick3(r, [[60, 140, 70], [214, 80, 50], [240, 190, 60], [90, 150, 210], [236, 236, 230], [150, 60, 120]]); g.fillStyle = cssc(c); g.fillRect(x, y - h, 9, h); g.fillRect(x + 3, y - h - 5, 3, 5); }
    g.fillStyle = 'rgb(40,40,44)'; g.fillRect(56, 132, 70, 26); g.fillStyle = 'rgb(240,236,226)'; g.font = '700 9px "Space Mono", monospace'; g.fillText('HELADOS', 62, 149);
    g.fillStyle = 'rgb(240,240,236)'; g.fillRect(330, 130, 90, 30); g.fillStyle = 'rgba(80,170,220,.8)'; for (let k = 0; k < 4; k++) g.fillRect(336 + k * 21, 136, 15, 18); }
  else { g.fillStyle = 'rgb(110,112,110)'; g.fillRect(38, 48, 404, 114); g.strokeStyle = 'rgb(90,92,90)'; g.lineWidth = 2; for (let y = 52; y < 160; y += 8) { g.beginPath(); g.moveTo(38, y); g.lineTo(442, y); g.stroke(); }
    g.fillStyle = 'rgb(60,60,70)'; g.font = '700 30px "Caveat", cursive'; g.textAlign = 'center'; g.fillText('CERRADO', 240, 116); g.fillStyle = 'rgba(200,60,140,.55)'; g.font = '700 22px "Caveat", cursive'; g.fillText('PEPE + LOLI', 330, 150); g.textAlign = 'left'; }
  wcTex(g, 480, 250, .15, .2); return T; }
/* el lado del chiringuito: las mismas tablas y, abierto, la pizarra con lo del día */
function paintBarSidePY(ren) { const T = tex(180, 250, 1.4), g = T.g;
  g.fillStyle = ren ? 'rgb(90,170,200)' : 'rgb(120,130,130)'; g.fillRect(0, 0, 180, 250); g.fillStyle = ren ? 'rgb(250,246,236)' : 'rgb(170,166,156)'; for (let x = 0; x < 180; x += 40) g.fillRect(x, 0, 6, 250);
  if (ren) { g.fillStyle = 'rgb(120,84,56)'; g.fillRect(40, 60, 100, 120); g.fillStyle = 'rgb(36,44,40)'; g.fillRect(46, 66, 88, 108); g.fillStyle = 'rgb(236,236,226)'; g.font = '700 13px "Caveat", cursive'; g.textAlign = 'center';
    ['HOY', 'Sardinas', 'Horchata', 'Polos', 'Café'].forEach((s_, i) => g.fillText(s_, 90, 84 + i * 20)); g.textAlign = 'left'; }
  wcTex(g, 180, 250, .15, .2); return T; }
/* el letrero de «La Ola» sobre el tejado */
function paintBarSignPY(ren) { const T = tex(400, 60, 1.6), g = T.g; g.fillStyle = ren ? 'rgb(250,246,236)' : 'rgb(150,146,136)'; g.fillRect(0, 0, 400, 60); g.strokeStyle = ren ? 'rgb(30,110,160)' : 'rgb(90,90,90)'; g.lineWidth = 4; g.strokeRect(4, 4, 392, 52);
  g.fillStyle = ren ? 'rgb(30,110,160)' : 'rgb(90,90,90)'; g.font = '700 34px "Pacifico", cursive'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('La Ola', 200, 30, 360); return T; }
function paintUmbPY(c) { const S = spr([-130, -230, 130, 4], 1.2), g = S.g; g.strokeStyle = 'rgb(220,220,214)'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -200); g.stroke();
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgb(250,248,240)' : cssc(c); g.beginPath(); g.moveTo(0, -224); g.lineTo(-120 + i * 30, -170); g.lineTo(-90 + i * 30, -170); g.closePath(); g.fill(); }
  g.fillStyle = cssc(c); g.beginPath(); for (let i = 0; i <= 8; i++) g.lineTo(-120 + i * 30, -170 + (i % 2) * 6); g.lineTo(120, -166); g.lineTo(-120, -166); g.fill(); return S; }
function paintTrashPY(seed) { const S = spr([-60, -40, 60, 2], 2), g = S.g, r = mulberry32(seed); for (let i = 0; i < 4; i++) { const k = (r() * 3) | 0; g.save(); g.translate((r() - .5) * 90, -8); g.rotate((r() - .5) * 1.4);
    if (k === 0) { g.fillStyle = 'rgba(120,180,140,.8)'; g.fillRect(-14, -5, 28, 10); g.fillRect(14, -3, 6, 6); } else if (k === 1) { g.fillStyle = 'rgb(60,60,66)'; g.beginPath(); g.ellipse(0, -8, 22, 14, 0, 0, TAU); g.fill(); } else { g.fillStyle = 'rgb(220,214,196)'; g.fillRect(-10, -8, 20, 14); } g.restore(); } return S; }
function paintCape() { const S = spr([-5000, -1400, 5000, 2], .1), g = S.g, r = mulberry32(310); g.fillStyle = 'rgb(110,140,120)'; g.beginPath(); g.moveTo(-5000, 0); for (let x = -5000; x <= 5000; x += 200) g.lineTo(x, -300 - Math.max(0, 900 - Math.abs(x - 1500) * .3) - r() * 60); g.lineTo(5000, 0); g.closePath(); g.fill();
  g.fillStyle = 'rgb(176,160,130)'; g.fillRect(-5000, -60, 10000, 60); return S; }
function paintLighthouse() { const S = spr([-90, -760, 90, 2], .5), g = S.g; for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? 'rgb(214,60,50)' : 'rgb(250,248,240)'; const y0 = -i * 90, w0 = 70 - i * 6, w1 = 70 - (i + 1) * 6; g.beginPath(); g.moveTo(-w0, y0); g.lineTo(w0, y0); g.lineTo(w1, y0 - 90); g.lineTo(-w1, y0 - 90); g.closePath(); g.fill(); }
  g.fillStyle = 'rgb(40,40,46)'; g.fillRect(-40, -700, 80, 14); g.fillStyle = 'rgb(255,236,170)'; g.fillRect(-28, -690, 56, 40); g.fillStyle = 'rgb(214,60,50)'; g.beginPath(); g.moveTo(-46, -690); g.lineTo(46, -690); g.lineTo(0, -750); g.closePath(); g.fill(); return S; }
function paintClouds(seed) { const c = mk(1400, 400), g = c.getContext('2d'), r = mulberry32(seed); for (let i = 0; i < 9; i++) { const x = r() * 1400, y = 60 + r() * 220, w = 120 + r() * 220; for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(x + (k - 3) * w * .2, y - Math.sin(k / 5 * PI) * w * .12, w * .22, w * .14, 0, 0, TAU); g.fill(); } } return c; }
function playaPaint() {
  PYX.sand = paintSand(1200, 1200, 320, false); PYX.wet = paintSand(1200, 400, 321, true); PYX.deck = matWood(1200, 270, { seed: 322, c: [176, 136, 92], plank: 30 }); texShade(PYX.deck, [200, 170, 140], .15);
  PYX.palm = [0, 1].map(i => paintPalm(330 + i)); 
  PYX.cab = [0, 1].map(paintTowerCabPY); PYX.barF = [0, 1].map(paintBarFrontPY); PYX.barS = [0, 1].map(paintBarSidePY); PYX.barSign = [0, 1].map(paintBarSignPY);
  PYX.umb = [[220, 60, 60], [40, 130, 200], [250, 190, 40], [60, 170, 120]].map(paintUmbPY); PYX.trash = [0, 1, 2].map(i => paintTrashPY(340 + i));
  PYX.cape = paintCape(); PYX.light = paintLighthouse(); PYX.clouds = paintClouds(350); PYX.farol = typeof paintFarolPZ === 'function' ? paintFarolPZ() : null;
}
/* una línea en el mundo, con su grosor en cm */
function pyLinea(a, b, w, c) { const p = PJ(...a), q = PJ(...b); ctx.strokeStyle = typeof c === 'string' ? c : cssc(c); ctx.lineWidth = Math.max(1, w * PS((a[2] + b[2]) / 2)); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
/* la torre del socorrista, de verdad: cuatro patas abiertas con sus cruces, la plataforma con barandilla, la cabina de franjas
   con su tejado y la escalera de mano a la derecha, con dos largueros y peldaños. ren: de gris y rota (0) a blanca y roja (1) */
function pyTorre3(t, ren) {
  const X = PY.TOWER.x, Z = PY.TOWER.z, wood = mixc([150, 140, 124], [236, 236, 230], ren), woodD = shc(wood, -.18), red = mixc([130, 110, 96], [214, 50, 50], ren), k = ren > .5 ? 1 : 0, P = -300;
  const pata = (sx, sz) => pyLinea([X + sx * 110, 0, Z + sz * 80], [X + sx * 78, P, Z + sz * 56], 12, sz > 0 ? woodD : wood);
  const cruz = (sz) => { const z0 = Z + sz * 76, z1 = Z + sz * 60; pyLinea([X - 106, -40, z0], [X + 82, P + 30, z1], 6, sz > 0 ? woodD : wood); pyLinea([X + 106, -40, z0], [X - 82, P + 30, z1], 6, sz > 0 ? woodD : wood); };
  /* detrás: las patas y la cruz del fondo; de lado, las cruces del costado que se ve */
  pata(-1, 1); pata(1, 1); cruz(1);
  const lado = CAM.x < X ? -1 : 1; pyLinea([X + lado * 108, -40, Z - 78], [X + lado * 80, P + 30, Z + 56], 6, woodD); pyLinea([X + lado * 108, -40, Z + 78], [X + lado * 80, P + 30, Z - 56], 6, woodD);
  pata(-1, -1); pata(1, -1); cruz(-1);
  /* la plataforma y la barandilla de delante */
  box3({ x0: X - 122, x1: X + 122, y0: P - 14, y1: P + 8, z0: Z - 82, z1: Z + 82 }, { front: shc(wood, -.06), top: shc(wood, .05), left: woodD, right: woodD, bottom: woodD });
  /* la cabina, con su tejado a cuatro aguas */
  box3({ x0: X - 100, x1: X + 100, y0: P - 140, y1: P - 14, z0: Z - 60, z1: Z + 60 }, { front: PYX.cab[k], left: red, right: red });
  const R0 = P - 140, R1 = P - 192, q = pts => { const F = poly3(pts); if (F) ctx.fill(F); };
  ctx.fillStyle = cssc(shc(red, -.12)); if (CAM.x < X - 100) q([[X - 132, R0, Z + 86], [X - 132, R0, Z - 86], [X - 96, R1, Z - 52], [X - 96, R1, Z + 52]]); if (CAM.x > X + 100) q([[X + 132, R0, Z - 86], [X + 132, R0, Z + 86], [X + 96, R1, Z + 52], [X + 96, R1, Z - 52]]);
  ctx.fillStyle = cssc(red); q([[X - 132, R0, Z - 86], [X + 132, R0, Z - 86], [X + 96, R1, Z - 52], [X - 96, R1, Z - 52]]);
  ctx.fillStyle = cssc(shc(red, -.3)); q([[X - 132, R0, Z - 86], [X + 132, R0, Z - 86], [X + 132, R0 + 8, Z - 86], [X - 132, R0 + 8, Z - 86]]);
  for (const x of [-120, -60, 60, 120]) pyLinea([X + x, P - 14, Z - 80], [X + x, P - 64, Z - 80], 5, wood); pyLinea([X - 122, P - 64, Z - 80], [X + 122, P - 64, Z - 80], 5, wood); pyLinea([X - 122, P - 40, Z - 80], [X + 122, P - 40, Z - 80], 3, wood);
  /* la escalera de mano: dos largueros (que pasan la plataforma para agarrarse) y nueve peldaños */
  const A = (xx, u) => [X + xx, lerp(0, P - 46, u), lerp(Z - 176, Z - 74, u)];
  for (let i = 1; i <= 9; i++) { const u = i / 10.5; pyLinea(A(126, u), A(166, u), 5, wood); }
  pyLinea(A(126, 0), A(126, 1), 7, wood); pyLinea(A(166, 0), A(166, 1), 7, wood);
  if (!k) pyLinea([X - 40, P - 120, Z - 61], [X + 10, P - 60, Z - 61], 3, 'rgba(60,50,40,.7)');
}
/* el chiringuito «La Ola», de verdad: la caseta de tablas con su mostrador, el tejado de cañizo que vuela por delante sobre dos
   postes, el letrero y, abierto, tres taburetes. Se pinta todo junto, de atrás adelante */
function pyChiringuito3(t, ren) {
  const X = PY.BAR.x, Z = PY.BAR.z, k = ren > .5 ? 1 : 0, wood = mixc([110, 106, 100], [150, 104, 66], ren), paja = mixc([150, 140, 120], [214, 182, 120], ren), F0 = Z - 60, FR = Z - 130;
  box3({ x0: X - 240, x1: X + 240, y0: -250, y1: 0, z0: F0, z1: Z + 120 }, { front: PYX.barF[k], left: PYX.barS[k], right: PYX.barS[k], top: shc(paja, -.2) });
  if (k) box3({ x0: X - 196, x1: X + 196, y0: -92, y1: -80, z0: F0 - 26, z1: F0 }, { front: shc(wood, -.15), top: shc(wood, .15), left: wood, right: wood });
  for (const sx of [-1, 1]) pyLinea([X + sx * 262, 0, FR + 6], [X + sx * 262, -262, FR + 6], 12, shc(wood, -.1));
  /* el tejado: de cañizo, más alto detrás, con un flequillo de paja que cuelga por delante */
  const RA = -312, RB = -262, q = (pts, c) => { const F = poly3(pts); if (F) { ctx.fillStyle = cssc(c); ctx.fill(F); } };
  q([[X - 286, RA, Z + 140], [X + 286, RA, Z + 140], [X + 286, RB, FR], [X - 286, RB, FR]], paja);
  if (CAM.x < X - 286) q([[X - 286, RA, Z + 140], [X - 286, RB, FR], [X - 286, RB + 14, FR], [X - 286, RA + 14, Z + 140]], shc(paja, -.25));
  if (CAM.x > X + 286) q([[X + 286, RB, FR], [X + 286, RA, Z + 140], [X + 286, RA + 14, Z + 140], [X + 286, RB + 14, FR]], shc(paja, -.25));
  ctx.lineCap = 'round'; for (let i = 0; i < 72; i++) { const x = X - 284 + i * 8, l = 30 + hsh(i, 91) * 22, sw = Math.sin(t * 1.6 + i * .7) * 3; pyLinea([x, RB, FR], [x + sw, RB + l, FR - 2], 3.5, shc(paja, (hsh(i, 92) - .5) * .3)); } ctx.lineCap = 'butt';
  vplane(PYX.barSign[k], [X - 170, FR - 4], [X + 170, FR - 4], RB - 56, RB - 6, { n: 1 });
  if (k) for (const dx of [-130, 0, 130]) { const x = X + dx, z = F0 - 70; pyLinea([x, 0, z], [x, -62, z], 5, 'rgb(80,80,86)'); const c = PJ(x, -64, z), s = PS(z); ctx.fillStyle = 'rgb(214,70,60)'; ctx.beginPath(); ctx.ellipse(c[0], c[1], 20 * s, 6 * s, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgb(160,40,36)'; ctx.fillRect(c[0] - 20 * s, c[1], 40 * s, 4 * s); }
}
/* el muelle de madera sobre pilotes (ren 0: tablas que faltan) */
function pyPier(t, ren) {
  const P = PY.PIER, n = 18; for (let i = n - 1; i >= 0; i--) { const z0 = lerp(P.z0, P.z1, i / n), z1 = lerp(P.z0, P.z1, (i + 1) / n);
    for (const x of [P.x0 + 10, P.x1 - 10]) { const a = PJ(x, P.y, z0), b = PJ(x, 60, z0); ctx.strokeStyle = 'rgb(90,70,52)'; ctx.lineWidth = Math.max(1, 8 * PS(z0)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    if (ren < .5 && hsh(i, 41) < .3) continue;
    const Q = poly3([[P.x0, P.y, z1], [P.x1, P.y, z1], [P.x1, P.y, z0], [P.x0, P.y, z0]]); if (Q) { ctx.fillStyle = cssc(mixc([130, 110, 90], [186, 146, 100], ren)); ctx.fill(Q); }
    const F = poly3([[P.x0, P.y, z0], [P.x1, P.y, z0], [P.x1, P.y + 14, z0], [P.x0, P.y + 14, z0]]); if (F) { ctx.fillStyle = 'rgb(110,84,60)'; ctx.fill(F); }
    for (const x of [P.x0, P.x1]) { const a = PJ(x, P.y, z0), b = PJ(x, P.y - 90, z0), c = PJ(x, P.y - 90, z1); ctx.strokeStyle = 'rgb(120,96,70)'; ctx.lineWidth = Math.max(1, 3 * PS(z0)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); } }
}
/* gaviotas: uves que planean (función de t) */
function pyGulls(t, n = 7) { ctx.strokeStyle = 'rgba(250,250,250,.95)'; ctx.lineCap = 'round'; for (let i = 0; i < n; i++) { const z = 3000 + hsh(i, 1) * 5000, x = ((hsh(i, 2) * 12000 + t * (80 + hsh(i, 3) * 60)) % 12000) - 6000 + CAM.x, y = -900 - hsh(i, 4) * 900 + Math.sin(t * .7 + i) * 60, p = PJ(x, y, z), s = PS(z) * 40, f = Math.sin(t * 6 + i * 2) * .5;
  ctx.lineWidth = Math.max(1, s * .12); ctx.beginPath(); ctx.moveTo(p[0] - s, p[1] - s * (.3 + f * .4)); ctx.quadraticCurveTo(p[0] - s * .4, p[1] - s * .5, p[0], p[1]); ctx.quadraticCurveTo(p[0] + s * .4, p[1] - s * .5, p[0] + s, p[1] - s * (.3 + f * .4)); ctx.stroke(); } ctx.lineCap = 'butt'; }
/* el fondo del mar al aire cuando baja la marea: charcas que brillan, estrellas, conchas y peces que saltan (TD = cuánto se retiró) */
function pySeabed(t, TD) {
  for (let i = 0; i < 26; i++) { const z = PY.ZW + 80 + hsh(i, 41) * (TD - 120), x = CAM.x + (hsh(i, 42) - .5) * 5000; if (z > PY.ZW + TD - 60) continue;
    const P = poly3(Array.from({ length: 10 }, (_, k) => { const a = k / 10 * TAU, r = (60 + hsh(i, 43) * 140) * (1 + .2 * Math.sin(a * 3 + i)); return [x + Math.cos(a) * r * 1.8, -.5, z + Math.sin(a) * r * .7]; }));
    if (P) { ctx.fillStyle = 'rgba(120,190,200,.75)'; ctx.fill(P); ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1; ctx.stroke(P); } }
  for (let i = 0; i < 40; i++) { const z = PY.ZW + 40 + hsh(i, 44) * (TD - 80), x = CAM.x + (hsh(i, 45) - .5) * 4000; if (z > PY.ZW + TD - 40) continue; const p = PJ(x, 0, z), s = PS(z), k = i % 4;
    if (k === 0) { ctx.fillStyle = 'rgb(236,120,80)'; ctx.beginPath(); for (let a = 0; a < 10; a++) { const r = (a % 2 ? 4 : 10) * s, an = a / 10 * TAU - PI / 2; ctx.lineTo(p[0] + Math.cos(an) * r, p[1] + Math.sin(an) * r * .5); } ctx.closePath(); ctx.fill(); }
    else if (k === 1) { ctx.fillStyle = 'rgb(250,236,220)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 6 * s, 3 * s, 0, PI, 0); ctx.fill(); }
    else { const per = 1.6 + hsh(i, 46), ph = ((t + hsh(i, 47) * per) % per) / per, up = ph < .3 ? Math.sin(ph / .3 * PI) * 30 * s : 0, q = [p[0], p[1] - up];
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(ph < .3 ? (ph / .3 - .5) * 2.4 : (i % 2 ? .2 : -.2)); ctx.fillStyle = k === 2 ? 'rgb(200,210,220)' : 'rgb(250,170,70)'; ctx.beginPath(); ctx.ellipse(0, 0, 9 * s, 4 * s, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-8 * s, 0); ctx.lineTo(-14 * s, -4 * s); ctx.lineTo(-14 * s, 4 * s); ctx.closePath(); ctx.fill(); ctx.restore(); } }
}
function drawPlaya(t, o = {}) {
  lightsBegin(); T0();
  const ren = clamp(o.ren ?? 1), SU = clamp(o.sunset ?? 0), hz = PJ(0, 0, 1e6)[1], TD = clamp(o.tide ?? 0) * 3600;
  /* cielo, sol y nubes */
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const top = toPx([0, hz])[1], sk = ctx.createLinearGradient(0, 0, 0, top); sk.addColorStop(0, cssc(mixc([90, 160, 220], [60, 60, 120], SU))); sk.addColorStop(.7, cssc(mixc([170, 210, 240], [240, 140, 120], SU))); sk.addColorStop(1, cssc(mixc([236, 240, 236], [255, 200, 130], SU))); ctx.fillStyle = sk; ctx.fillRect(0, 0, W, Math.max(1, top + 2)); ctx.globalAlpha = .8 - SU * .3; ctx.drawImage(PYX.clouds, ((-CAM.x * .02 + t * 4) % 1400) - 1400, 0, 1400 * W / 1400, 400 * H / 900); ctx.drawImage(PYX.clouds, ((-CAM.x * .02 + t * 4) % 1400), 0, W, 400 * H / 900); ctx.restore(); T0();
  const sun = PJ(CAM.x * .2 + 1800 - SU * 600, lerp(-14000, -1200, SU), 60000), sr = lerp(60, 90, SU); { const g = ctx.createRadialGradient(sun[0], sun[1], 0, sun[0], sun[1], sr * 4); g.addColorStop(0, cssc(mixc([255, 255, 230], [255, 220, 150], SU), .9)); g.addColorStop(1, 'rgba(255,230,180,0)'); ctx.fillStyle = g; ctx.fillRect(sun[0] - sr * 4, sun[1] - sr * 4, sr * 8, sr * 8); ctx.fillStyle = cssc(mixc([255, 252, 236], [255, 160, 90], SU)); ctx.beginPath(); ctx.arc(sun[0], sun[1], sr * .4, 0, TAU); ctx.fill(); }
  /* gaviotas que cruzan, cada tanto */
  bandada(t, Math.floor(t / 18) * 18 + 3, 10, { y: .2 + hsh(Math.floor(t / 18), 2) * .1, n: 4, col: mixc([60, 66, 80], [40, 30, 40], SU), dir: hsh(Math.floor(t / 18), 3) < .5 ? 1 : -1, size: .01 });
  /* el cabo con el faro */
  bill(PYX.cape, 9500, 0, 9000); bill(PYX.light, 8200, -330, 9000);
  if (SU > .3) { const p = PJ(8200, -1000, 9000), a = t * .9; ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(255,236,170,${(SU - .3) * .3})`; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(p[0] + Math.cos(a) * 900, p[1] - 30 + Math.sin(a) * 40); ctx.lineTo(p[0] + Math.cos(a + .08) * 900, p[1] + 30 + Math.sin(a) * 40); ctx.closePath(); ctx.fill(); ctx.restore(); }
  /* el mar: degradado hacia el horizonte, reflejo del sol y crestas que avanzan */
  { const sh = PJ(0, 0, PY.ZW + 200 + TD)[1]; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); const a = toPx([0, hz])[1], b = toPx([0, sh])[1] + 40, gr = ctx.createLinearGradient(0, a, 0, b); gr.addColorStop(0, cssc(mixc([60, 110, 170], [110, 80, 120], SU))); gr.addColorStop(.6, cssc(mixc([50, 150, 180], [170, 110, 120], SU))); gr.addColorStop(1, cssc(mixc([90, 200, 200], [220, 150, 120], SU))); ctx.fillStyle = gr; ctx.fillRect(0, a, W, b - a); ctx.restore(); T0(); }
  for (let i = 0; i < 60; i++) { const z = 2500 + hsh(i, 1) * 30000, x = sun[0] / PS(z) + CAM.x + (hsh(i, 2) - .5) * z * .08, p = PJ(x, 0, z); if (Math.sin(t * 2 + i * 1.7) < .3) continue; ctx.fillStyle = cssc(mixc([255, 255, 240], [255, 200, 140], SU), .7); ctx.fillRect(p[0] - 12 * PS(z) * 10, p[1], 24 * PS(z) * 10, Math.max(.6, PS(z) * 6)); }
  for (let k = 0; k < 4; k++) { const ph = (t / 6 + k / 4) % 1, z = lerp(5200 + TD, PY.ZW + 60 + TD, ph), a = Math.sin(ph * PI) * .5; ctx.strokeStyle = `rgba(250,252,255,${a})`; ctx.lineWidth = Math.max(.8, 3 * PS(z)); ctx.beginPath(); for (let x = CAM.x - 6000; x <= CAM.x + 6000; x += 200) { const p = PJ(x, 0, z + Math.sin(x * .002 + k) * 40); x === CAM.x - 6000 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1]); } ctx.stroke(); }
  /* arena mojada, la orilla que va y viene y su espuma */
  for (let k = Math.floor((CAM.x - 6000) / 1200); k * 1200 < CAM.x + 6000; k++) hplane(PYX.wet, k * 1200, k * 1200 + 1200, PY.ZS, PY.ZW + 120 + TD, 0);
  if (TD > 1) pySeabed(t, TD);
  { const pts = []; for (let x = CAM.x - 6000; x <= CAM.x + 6000; x += 150) pts.push([x, 0, pyShore(x, t) + TD]); const back = [[CAM.x + 6000, 0, PY.ZW + 400 + TD], [CAM.x - 6000, 0, PY.ZW + 400 + TD]], P = poly3(pts.concat(back)); if (P) { ctx.fillStyle = cssc(mixc([110, 200, 200], [230, 160, 130], SU), .85); ctx.fill(P); }
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.4; ctx.beginPath(); pts.forEach((q, i) => { const p = PJ(...q); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.2; ctx.beginPath(); pts.forEach((q, i) => { const p = PJ(q[0], 0, q[2] + 40 + Math.sin(t * 2 + q[0] * .01) * 10); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }); ctx.stroke(); }
  for (let k = Math.floor((CAM.x - 6000) / 1200); k * 1200 < CAM.x + 6000; k++) hplane(PYX.sand, k * 1200, k * 1200 + 1200, PY.ZB1, PY.ZS + 10, 0);
  /* el paseo marítimo (tablas, canto, barandilla) */
  for (let k = Math.floor((CAM.x - 4000) / 1200); k * 1200 < CAM.x + 4000; k++) { hplane(PYX.deck, k * 1200, k * 1200 + 1200, PY.ZB0, PY.ZB1, PY.BY); if (CAM.z + 12 < PY.ZB0) hplane(PYX.deck, k * 1200, k * 1200 + 1200, PY.ZB0 - (PY.ZB1 - PY.ZB0), PY.ZB0 + 6, PY.BY); const F = poly3([[k * 1200, PY.BY, PY.ZB1], [k * 1200 + 1200, PY.BY, PY.ZB1], [k * 1200 + 1200, 0, PY.ZB1], [k * 1200, 0, PY.ZB1]]); if (F) { ctx.fillStyle = 'rgb(140,104,70)'; ctx.fill(F); } }
  if (ren < 1) for (let i = 0; i < 12; i++) { const x = (hsh(i, 51) - .5) * 8000, z = lerp(PY.ZB0 + 40, PY.ZB1 - 40, hsh(i, 52)), P = poly3([[x, PY.BY - .5, z + 30], [x + 120, PY.BY - .5, z + 30], [x + 120, PY.BY - .5, z], [x, PY.BY - .5, z]]); if (P) { ctx.fillStyle = `rgba(40,30,24,${(1 - ren) * .9})`; ctx.fill(P); } }
  /* la barandilla solo si la cámara está antes de ella (si no, sus postes salen gigantes delante) */
  if (CAM.z < PY.ZB1 - 20) put(PY.ZB1 - 8, () => { ctx.strokeStyle = cssc(mixc([110, 100, 90], [250, 248, 240], ren)); for (let x = Math.floor((CAM.x - 4000) / 160) * 160; x < CAM.x + 4000; x += 160) { if (ren < .5 && hsh(x, 61) < .25) continue; const a = PJ(x, PY.BY, PY.ZB1 - 8), b = PJ(x, PY.BY - 100, PY.ZB1 - 8); ctx.lineWidth = Math.max(1, 5 * PS(PY.ZB1)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    for (const y of [-100, -60]) { ctx.lineWidth = Math.max(1, 4 * PS(PY.ZB1)); ctx.beginPath(); let on = false; for (let x = CAM.x - 4000; x < CAM.x + 4000; x += 160) { const p = PJ(x, PY.BY + y, PY.ZB1 - 8), gap = ren < .5 && hsh(Math.floor(x / 160), 62 + y) < .2; if (gap) { on = false; continue; } on ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); on = true; } ctx.stroke(); } });
  PY.LAMPS.forEach(([x, z]) => put(z, () => { if (PYX.farol) bill(PYX.farol, x, PY.BY, z); if (SU > .4) { const p = PJ(x, PY.BY - 390, z); LGT(p[0], p[1], 260 * PS(z), '255,214,150', (SU - .4) * .9); } }));
  /* el muelle, las palmeras, la torre, el chiringuito, sombrillas y basura */
  put(PY.PIER.z0, () => pyPier(t, ren));
  PY.PALMS.forEach(([x, z], i) => put(z, () => billViento(PYX.palm[i % 2], x, PY.BY, z, t, { amp: 30, rigid: .25, n: 16 })));
  put(PY.TOWER.z, () => { if (ren > .5) banderaViento(t, PY.TOWER.x + 60, -600, PY.TOWER.z, 90, 50, [230, 70, 60], { pole: 180 }); pyTorre3(t, ren);
    if (ren > .5) { const p = PJ(PY.TOWER.x - 100, -490, PY.TOWER.z), s = PS(PY.TOWER.z), q = PJ(PY.TOWER.x - 100, -620, PY.TOWER.z); ctx.strokeStyle = 'rgb(60,60,60)'; ctx.lineWidth = Math.max(1, 2 * s); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); ctx.fillStyle = 'rgb(70,190,90)'; ctx.beginPath(); ctx.moveTo(q[0], q[1]); for (let i = 0; i <= 6; i++) ctx.lineTo(q[0] + i * 10 * s, q[1] + Math.sin(t * 5 - i) * 3 * s); ctx.lineTo(q[0] + 60 * s, q[1] + 36 * s); ctx.lineTo(q[0], q[1] + 36 * s); ctx.closePath(); ctx.fill(); } });
  put(PY.BAR.z, () => { pyChiringuito3(t, ren); if (ren > .5 && SU > .3) { const p = PJ(PY.BAR.x, -150, PY.BAR.z - 10); LGT(p[0], p[1], 300 * PS(PY.BAR.z), '255,200,130', .5 * SU); } });
  if (o.umbrellas ?? ren > .5) PY.UMB.forEach(([x, z, c]) => put(z, () => { const T = poly3([[x - 60, -.5, z + 40], [x + 60, -.5, z + 40], [x + 60, -.5, z - 60], [x - 60, -.5, z - 60]]); if (T) { ctx.fillStyle = ['rgba(240,120,150,.9)', 'rgba(90,170,230,.9)', 'rgba(250,220,90,.9)', 'rgba(120,210,150,.9)'][c]; ctx.fill(T); } bill(PYX.umb[c], x, 0, z, { a: o.umbrellas !== undefined ? 1 : clamp((ren - .5) * 2) }); }));
  if (ren < 1) for (let i = 0; i < 18; i++) { const x = (hsh(i, 71) - .5) * 7000, z = 600 + hsh(i, 72) * 1000; put(z, () => bill(PYX.trash[i % 3], x, 0, z, { a: 1 - ren })); }
  if (o.items) o.items(put, t);
  flush();
  pyGulls(t);
  if (o.fx) o.fx(t);
  if (SU > .01) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = cssc(mixc([255, 255, 255], [250, 190, 170], SU)); ctx.fillRect(0, 0, W, H); ctx.restore(); T0(); }
  lightsComp(0); lightsComp(1);
}
