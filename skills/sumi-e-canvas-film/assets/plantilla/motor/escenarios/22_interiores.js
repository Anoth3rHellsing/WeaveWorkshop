/* =====================================================================
   ESCENARIOS · INTERIORES DETRÁS DE LAS VENTANAS (issue #1)
   No es «interior mapping» fingido: como el motor ya tiene cámara 3D, detrás de cada ventana se pone
   una habitación de verdad (caja con paredes, suelo, techo, muebles y lámpara) proyectada con PJ y
   recortada al hueco. Se dibuja ANTES que la fachada: la fachada lleva el hueco troquelado, así que
   marcos, hierros y macetas de la fachada quedan delante sin hacer nada.
   - interiorAtlas(tipos, o)            pinta una vez las texturas de cada tipo de habitación (2 variantes)
   - interiorWindow(win, tipo, semilla, o)  una ventana: {x0, x1, y0, y1, z} en cm (y hacia abajo; z = plano del vidrio)
     o: night, t, lod, lit / litP (encendida o proporción), litCol (luz de noche, multiplicada), glow ('r,g,b' del brillo), npc (quién pasa)
   - interiorWindows(lista, o)          todas las de la lista que estén en pantalla, con nivel de detalle
   - interiorsOf(S, x, z)               las ventanas que un pintor de fachadas guardó en S.wins → mundo
   Nivel de detalle por ancho del hueco en pantalla (px):
     ≥ INT.LOD_FULL  habitación completa (paredes que se abren con la cámara, jambas, cortina, alguien que pasa)
     ≥ INT.LOD_CARD  fondo y muebles en sus profundidades reales (paralaje correcto, sin paredes laterales)
     menos           un tono plano con el color de la habitación
   En los tres: de día el interior se ve oscuro y el vidrio refleja (más cuanto más de lado se mira, Fresnel);
   de noche las encendidas brillan (se suman a la capa de luz LGF) y las apagadas quedan en penumbra.
   ===================================================================== */
const INT = { atlas: null, LOD_FULL: 54, LOD_CARD: 20, DEPTH: 320, REVEAL: 22, H: 280, SILL: 90 };
const INT_TIPOS = ['salon', 'cocina', 'dormitorio', 'oficina', 'escalera'];
const INT_TIENDAS = ['floristeria', 'colmado', 'libreria', 'electronica', 'lavanderia'];   // interiores de las tiendas de la planta baja
const INT_WALLS = { salon: [[214, 196, 168], [176, 196, 186]], cocina: [[226, 220, 196], [196, 214, 220]], dormitorio: [[206, 184, 196], [188, 198, 214]], oficina: [[214, 214, 206], [200, 190, 170]], escalera: [[198, 182, 160], [180, 186, 176]],
  floristeria: [[150, 176, 140], [214, 206, 180]], colmado: [[226, 214, 180], [200, 214, 200]], libreria: [[120, 90, 70], [80, 96, 86]], electronica: [[200, 204, 210], [60, 64, 74]], lavanderia: [[226, 234, 236], [196, 220, 226]] };

/* ---------- pintores de piezas (en cm, sobre un tex o un spr) ---------- */
function intFrame(g, x, y, w, h, r, inner) {
  g.fillStyle = 'rgb(70,52,40)'; g.fillRect(x - 3, y - 3, w + 6, h + 6);
  g.fillStyle = cssc(inner || pick3(r, [[196, 120, 90], [90, 130, 150], [210, 180, 110], [120, 150, 100]])); g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * .4, y + h * .35); g.lineTo(x + w * .7, y + h * .7); g.lineTo(x + w, y + h * .2); g.lineTo(x + w, y + h); g.fill();
}
function intShelf(g, x, y, w, h, r) {
  g.fillStyle = 'rgb(110,78,54)'; g.fillRect(x, y, w, h);
  const rows = Math.max(2, Math.round(h / 36));
  for (let k = 0; k < rows; k++) { const yy = y + 4 + k * (h - 8) / rows, hh = (h - 8) / rows - 4; g.fillStyle = 'rgb(60,40,28)'; g.fillRect(x + 3, yy, w - 6, hh);
    for (let bx = x + 4; bx < x + w - 6;) { const bw = 2 + r() * 4, bh = hh * (.6 + r() * .38); g.fillStyle = cssc(pick3(r, [[150, 50, 40], [40, 70, 110], [200, 170, 90], [70, 110, 70], [210, 200, 180], [120, 60, 90]])); g.fillRect(bx, yy + hh - bh, bw, bh); bx += bw + .6; } }
}
function intBase(g, w, y, c) { g.fillStyle = cssc(shc(c, -.35)); g.fillRect(0, y, w, 10); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, y, w, 1.2); }
/* pared del fondo (360 × 280; y = 0 es el techo) */
function intBackWall(tipo, c, seed) {
  const T = matPlaster(360, INT.H, { c, seed, d: 1, cracks: 1 }), g = T.g, r = mulberry32(seed * 7 + 3);
  if (tipo === 'salon') { intFrame(g, 60 + r() * 30, 70, 90, 64, r); intShelf(g, 250, 60, 80, 200, r); g.fillStyle = 'rgb(230,200,140)'; g.beginPath(); g.ellipse(200, 96, 9, 12, 0, 0, TAU); g.fill(); }
  else if (tipo === 'cocina') {
    g.fillStyle = cssc(shc(c, -.12)); g.fillRect(20, 30, 320, 76); for (let x = 20; x < 340; x += 64) { g.fillStyle = 'rgba(60,50,40,.35)'; g.fillRect(x, 30, 1.5, 76); g.fillStyle = 'rgb(150,140,120)'; g.fillRect(x + 54, 92, 6, 2); }
    for (let y = 108; y < 170; y += 8) for (let x = 20; x < 340; x += 10) { g.fillStyle = `rgba(${(x / 10 + y / 8) % 2 ? '236,236,228' : '214,222,226'},.9)`; g.fillRect(x, y, 9.4, 7.4); }
    g.fillStyle = 'rgb(176,168,156)'; g.fillRect(14, 170, 332, 10); g.fillStyle = cssc(shc(c, -.2)); g.fillRect(20, 180, 320, 90);
    for (let x = 20; x < 340; x += 64) { g.fillStyle = 'rgba(60,50,40,.4)'; g.fillRect(x, 180, 1.5, 90); }
    for (let k = 0; k < 4; k++) { const px = 60 + k * 26; g.strokeStyle = 'rgb(70,60,50)'; g.lineWidth = 1; g.beginPath(); g.moveTo(px, 110); g.lineTo(px, 124); g.stroke(); g.fillStyle = 'rgb(184,104,58)'; g.beginPath(); g.arc(px, 132, 8 + k % 2 * 3, 0, TAU); g.fill(); }
  }
  else if (tipo === 'dormitorio') { g.fillStyle = 'rgb(150,112,80)'; g.fillRect(20, 40, 100, 230); g.fillStyle = 'rgba(40,28,20,.5)'; g.fillRect(69, 40, 2, 230); g.fillRect(64, 150, 3, 12); g.fillRect(73, 150, 3, 12); intFrame(g, 190, 80, 70, 50, r); intFrame(g, 270, 90, 40, 40, r); }
  else if (tipo === 'oficina') {
    g.fillStyle = 'rgb(176,136,96)'; g.fillRect(60, 60, 150, 90); g.fillStyle = 'rgb(120,90,60)'; g.lineWidth = 3; g.strokeStyle = 'rgb(110,80,52)'; g.strokeRect(60, 60, 150, 90);
    for (let k = 0; k < 9; k++) { g.fillStyle = cssc(pick3(r, [[250, 230, 110], [250, 170, 190], [160, 220, 240], [190, 240, 160]])); g.save(); g.translate(70 + r() * 125, 68 + r() * 70); g.rotate((r() - .5) * .3); g.fillRect(0, 0, 12, 12); g.restore(); }
    g.fillStyle = 'rgb(150,154,160)'; g.fillRect(260, 140, 60, 130); for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(60,64,70,.5)'; g.fillRect(262, 142 + k * 43, 56, 1.5); g.fillStyle = 'rgb(90,94,100)'; g.fillRect(282, 156 + k * 43, 16, 3); }
    g.fillStyle = 'rgb(240,240,236)'; g.beginPath(); g.arc(300, 70, 14, 0, TAU); g.fill(); g.strokeStyle = 'rgb(200,50,40)'; g.lineWidth = 2; g.stroke(); g.strokeStyle = 'rgb(30,30,30)'; g.beginPath(); g.moveTo(300, 70); g.lineTo(300, 61); g.moveTo(300, 70); g.lineTo(306, 72); g.stroke();
  }
  else if (tipo === 'escalera') {
    const st = 'rgb(130,96,70)', N = 12; g.fillStyle = st;
    for (let k = 0; k < N; k++) { const x = 40 + k * 24, y = 270 - (k + 1) * 20; g.fillRect(x, y, 26, 270 - y); g.fillStyle = 'rgba(255,240,220,.25)'; g.fillRect(x, y, 26, 2); g.fillStyle = st; }
    g.strokeStyle = 'rgb(60,44,34)'; g.lineWidth = 4; g.beginPath(); g.moveTo(40, 210); g.lineTo(330, -30); g.stroke(); g.lineWidth = 1.6; for (let k = 0; k < N; k++) { const x = 46 + k * 24; g.beginPath(); g.moveTo(x, 270 - (k + 1) * 20); g.lineTo(x, 210 - k * 20 - (x - 40) * .0); g.stroke(); }
    g.fillStyle = 'rgb(240,220,170)'; g.beginPath(); g.arc(60, 90, 10, 0, TAU); g.fill(); g.fillStyle = 'rgb(232,226,214)'; g.fillRect(320, 150, 8, 12);
  }
  else if (tipo === 'floristeria') { for (let row = 0; row < 3; row++) { const y = 120 + row * 52; g.fillStyle = 'rgb(110,80,56)'; g.fillRect(14, y + 34, 332, 6); for (let x = 22; x < 336; x += 26) { g.fillStyle = 'rgb(150,154,160)'; g.fillRect(x, y + 14, 20, 20); for (let k = 0; k < 7; k++) { g.fillStyle = cssc(pick3(r, [[220, 60, 90], [250, 200, 60], [240, 240, 236], [200, 120, 220], [250, 140, 70], [90, 150, 70]])); g.beginPath(); g.arc(x + 4 + r() * 12, y + 4 + r() * 14, 4 + r() * 3, 0, TAU); g.fill(); } } }
    for (let k = 0; k < 5; k++) { const x = 40 + k * 70; g.strokeStyle = 'rgb(60,50,40)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 40); g.stroke(); g.fillStyle = 'rgb(176,100,60)'; g.fillRect(x - 10, 40, 20, 14); for (let q = 0; q < 6; q++) { g.strokeStyle = 'rgb(70,130,60)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 50); g.quadraticCurveTo(x + (q - 2.5) * 6, 70, x + (q - 2.5) * 9, 90 + r() * 30); g.stroke(); } } }
  else if (tipo === 'colmado') { for (let row = 0; row < 5; row++) { const y = 30 + row * 46; g.fillStyle = 'rgb(176,150,110)'; g.fillRect(14, y + 40, 332, 5); for (let x = 18; x < 342;) { const bw = 8 + r() * 14, bh = 14 + r() * 24; g.fillStyle = cssc(pick3(r, [[200, 60, 50], [230, 160, 40], [70, 120, 180], [240, 220, 120], [90, 150, 80], [236, 236, 230], [150, 60, 110]])); g.fillRect(x, y + 40 - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(x + 2, y + 40 - bh * .7, bw - 4, 3); x += bw + 1.5; } } }
  else if (tipo === 'libreria') { intShelf(g, 10, 10, 340, 262, r); g.strokeStyle = 'rgb(90,64,44)'; g.lineWidth = 4; g.beginPath(); g.moveTo(250, 272); g.lineTo(290, 20); g.moveTo(280, 272); g.lineTo(320, 20); g.stroke(); g.lineWidth = 2.5; for (let k = 0; k < 9; k++) { const y = 260 - k * 28; g.beginPath(); g.moveTo(252 + (272 - y) * .16, y); g.lineTo(282 + (272 - y) * .16, y); g.stroke(); } }
  else if (tipo === 'electronica') { for (let row = 0; row < 3; row++) for (let col = 0; col < 6; col++) { const x = 20 + col * 55, y = 40 + row * 62; g.fillStyle = 'rgb(30,30,34)'; g.fillRect(x, y, 48, 38); const tv = pick3(r, [[90, 150, 210], [120, 190, 160], [210, 120, 90], [70, 90, 160]]); g.fillStyle = cssc(tv); g.fillRect(x + 3, y + 3, 42, 30); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 3, y + 3, 42, 6); }
    for (let k = 0; k < 4; k++) { const x = 40 + k * 80; g.fillStyle = 'rgb(24,24,26)'; g.fillRect(x, 236, 44, 18); g.fillStyle = 'rgb(240,50,40)'; g.font = 'bold 13px monospace'; g.fillText(['07:15', '12:30', '18:45', '23:59'][k], x + 4, 250); } }
  else if (tipo === 'lavanderia') { for (let x = 16; x < 340; x += 8) for (let y = 0; y < 280; y += 8) { g.fillStyle = `rgba(${(x + y) % 16 ? '236,240,242' : '214,224,228'},.6)`; g.fillRect(x, y, 7.4, 7.4); }
    for (let k = 0; k < 4; k++) for (let row = 0; row < 2; row++) { const x = 30 + k * 80, y = 70 + row * 100; g.fillStyle = 'rgb(240,242,242)'; g.fillRect(x, y, 70, 90); g.fillStyle = 'rgb(180,186,190)'; g.fillRect(x, y, 70, 14); g.fillStyle = 'rgb(70,90,110)'; g.beginPath(); g.arc(x + 35, y + 54, 22, 0, TAU); g.fill(); g.fillStyle = cssc(pick3(r, [[220, 80, 80], [80, 120, 200], [240, 220, 120], [236, 236, 236]]), .8); g.beginPath(); g.arc(x + 32, y + 58, 14, 0, TAU); g.fill(); g.strokeStyle = 'rgb(170,176,180)'; g.lineWidth = 4; g.beginPath(); g.arc(x + 35, y + 54, 24, 0, TAU); g.stroke(); } }
  intBase(g, 360, INT.H - 10, c);
  wcTex(g, T.c.width, T.c.height, .25, .2); texShade(T, [92, 96, 116], INT_TIENDAS.includes(tipo) ? .18 : .32);   // el fondo recibe menos luz
  return T;
}
function intSideWall(tipo, c, seed) {
  const T = matPlaster(INT.DEPTH, INT.H, { c: shc(c, -.05), seed: seed + 11, d: .8, cracks: 0 }), g = T.g, r = mulberry32(seed + 5);
  if (tipo === 'salon' || tipo === 'dormitorio') { g.fillStyle = 'rgb(120,86,60)'; g.fillRect(150, 70, 90, 200); g.fillStyle = 'rgb(160,120,86)'; g.fillRect(156, 76, 78, 194); g.fillStyle = 'rgb(220,190,90)'; g.fillRect(222, 170, 5, 5); }
  else if (tipo === 'cocina') { g.fillStyle = 'rgb(232,234,236)'; g.fillRect(170, 60, 70, 210); g.fillStyle = 'rgba(90,96,104,.5)'; g.fillRect(170, 132, 70, 2); g.fillRect(230, 80, 3, 40); g.fillRect(230, 150, 3, 50); }
  else if (tipo === 'oficina') { intFrame(g, 120, 80, 80, 56, r, [70, 110, 150]); }
  if (tipo !== 'escalera') { g.fillStyle = 'rgb(214,214,210)'; g.fillRect(40, 200, 70, 50); for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(120,120,120,.6)'; g.fillRect(44 + k * 8.4, 204, 3, 42); } }   // radiador
  intBase(g, INT.DEPTH, INT.H - 10, c);
  wcTex(g, T.c.width, T.c.height, .25, .2); texShade(T, [104, 106, 124], .2);
  return T;
}
function intFloor(tipo, seed) {
  const T = tipo === 'colmado' || tipo === 'floristeria' ? matHydraulic(360, INT.DEPTH, { seed, d: .5 }) : tipo === 'cocina' ? matQuarry(360, INT.DEPTH, { seed, d: .5 }) : tipo === 'oficina' ? matWash(360, INT.DEPTH, [150, 140, 128], { seed, d: .5 }) : matWood(360, INT.DEPTH, { seed, d: .5, plank: 16, c: tipo === 'escalera' ? [120, 82, 56] : [156, 110, 70] });
  if (tipo === 'salon' || tipo === 'dormitorio') { const g = T.g, r = mulberry32(seed); g.fillStyle = cssc(pick3(r, [[150, 60, 50], [70, 90, 120], [170, 140, 90]]), .85); g.fillRect(80, 90, 200, 140); g.strokeStyle = 'rgba(240,220,180,.5)'; g.lineWidth = 3; g.strokeRect(90, 100, 180, 120); }
  return texShade(T, [90, 90, 110], .28);
}
function intCeiling(c, seed) { const T = matWash(360, INT.DEPTH, shc(c, .18), { seed: seed + 2, d: .4 }); return texShade(T, [120, 122, 140], .3); }
/* muebles: un sprite en cm con la base en y = 0 */
function intMid(tipo, seed) {
  const r = mulberry32(seed * 3 + 1);
  if (INT_TIENDAS.includes(tipo)) {   /* mostrador con caja registradora */
    const S = spr([-110, -130, 110, 2], 1.1), g = S.g, c = tipo === 'libreria' ? [110, 80, 56] : tipo === 'electronica' ? [70, 72, 80] : pick3(r, [[150, 104, 70], [200, 196, 186], [120, 140, 120]]);
    g.fillStyle = cssc(shc(c, -.15)); g.fillRect(-100, -92, 200, 92); g.fillStyle = cssc(shc(c, .15)); g.fillRect(-106, -98, 212, 8); g.fillStyle = 'rgba(0,0,0,.18)'; for (let x = -90; x < 100; x += 40) g.fillRect(x, -84, 2, 80);
    g.fillStyle = 'rgb(60,62,68)'; g.fillRect(40, -122, 40, 24); g.fillStyle = 'rgb(120,200,150)'; g.fillRect(44, -118, 18, 8); g.fillStyle = 'rgb(200,200,196)'; g.fillRect(36, -100, 48, 4);
    if (tipo === 'floristeria') for (let k = 0; k < 9; k++) { g.fillStyle = cssc(pick3(r, [[220, 60, 90], [250, 200, 60], [240, 240, 236], [200, 120, 220]])); g.beginPath(); g.arc(-80 + r() * 60, -104 - r() * 14, 5, 0, TAU); g.fill(); }
    if (tipo === 'libreria') for (let k = 0; k < 4; k++) { g.fillStyle = cssc(pick3(r, [[150, 50, 40], [40, 70, 110], [200, 170, 90]])); g.fillRect(-80 + k * 16, -112, 14, 14 - k * 2); }
    return S;
  }
  if (tipo === 'salon') { const S = spr([-110, -95, 110, 2], 1.1), g = S.g, c = pick3(r, [[150, 70, 60], [70, 100, 120], [120, 130, 80], [180, 150, 110]]);
    g.fillStyle = cssc(shc(c, -.25)); g.fillRect(-100, -86, 200, 50); g.fillStyle = cssc(c); g.fillRect(-106, -50, 212, 40); g.fillRect(-110, -70, 22, 64); g.fillRect(88, -70, 22, 64);
    g.fillStyle = cssc(shc(c, .15)); g.fillRect(-84, -46, 80, 14); g.fillRect(4, -46, 80, 14); g.fillStyle = 'rgb(50,36,28)'; g.fillRect(-100, -10, 6, 10); g.fillRect(94, -10, 6, 10);
    g.fillStyle = cssc(pick3(r, [[230, 200, 90], [220, 120, 110]])); g.fillRect(-60, -78, 26, 24); return S; }
  if (tipo === 'cocina') { const S = spr([-80, -80, 80, 2], 1.1), g = S.g; g.fillStyle = 'rgb(150,104,70)'; g.fillRect(-64, -76, 128, 8); g.fillRect(-58, -68, 6, 68); g.fillRect(52, -68, 6, 68);
    for (const x of [-78, 62]) { g.fillStyle = 'rgb(110,76,52)'; g.fillRect(x, -96 + 20, 16, 6); g.fillRect(x + 2, -70, 3, 70); g.fillRect(x + 11, -70, 3, 70); g.fillRect(x, -76, 16, 6); }
    g.fillStyle = 'rgb(236,236,230)'; g.beginPath(); g.ellipse(-20, -78, 14, 4, 0, 0, TAU); g.fill(); g.fillStyle = 'rgb(200,60,50)'; g.beginPath(); g.arc(20, -84, 7, 0, TAU); g.fill(); return S; }
  if (tipo === 'dormitorio') { const S = spr([-95, -110, 95, 2], 1.1), g = S.g, c = pick3(r, [[220, 214, 200], [190, 200, 220], [230, 200, 190]]);
    g.fillStyle = 'rgb(120,86,60)'; g.fillRect(-90, -108, 180, 60); g.fillStyle = cssc(c); g.fillRect(-84, -56, 168, 46); g.fillStyle = 'rgb(250,248,240)'; g.fillRect(-74, -70, 60, 18); g.fillRect(14, -70, 60, 18);
    g.fillStyle = cssc(shc(c, -.2)); g.fillRect(-86, -30, 172, 22); g.fillStyle = 'rgb(90,64,46)'; g.fillRect(-90, -10, 8, 10); g.fillRect(82, -10, 8, 10); return S; }
  if (tipo === 'oficina') { const S = spr([-80, -130, 80, 2], 1.1), g = S.g; g.fillStyle = 'rgb(176,150,120)'; g.fillRect(-70, -76, 140, 6); g.fillStyle = 'rgb(130,110,90)'; g.fillRect(-66, -70, 6, 70); g.fillRect(60, -70, 6, 70); g.fillRect(20, -70, 40, 50);
    g.fillStyle = 'rgb(40,40,46)'; g.fillRect(-30, -122, 56, 38); g.fillStyle = 'rgb(120,170,200)'; g.fillRect(-26, -118, 48, 30); g.fillStyle = 'rgb(40,40,46)'; g.fillRect(-4, -84, 8, 8);
    g.fillStyle = 'rgb(50,52,60)'; g.fillRect(-40, -60, 40, 44); g.fillRect(-24, -16, 8, 16); S.screen = [-26, -118, 48, 30]; return S; }
  return null;
}
function intNear(seed, tipo) {
  const r = mulberry32(seed * 5 + 9);
  if (tipo === 'floristeria' || tipo === 'colmado') {   /* cubos de flores o cajas de fruta junto al vidrio */
    const S = spr([-60, -70, 60, 2], 1.1), g = S.g;
    for (let k = 0; k < 3; k++) { const x = -50 + k * 36; if (tipo === 'colmado') { g.fillStyle = 'rgb(150,110,70)'; g.fillRect(x, -30, 32, 30); for (let q = 0; q < 6; q++) { g.fillStyle = cssc(pick3(r, [[220, 60, 50], [240, 170, 40], [120, 170, 60]])); g.beginPath(); g.arc(x + 5 + (q % 3) * 11, -32 - (q / 3 | 0) * 7, 6, 0, TAU); g.fill(); } }
      else { g.fillStyle = 'rgb(140,146,152)'; g.fillRect(x, -26, 28, 26); for (let q = 0; q < 8; q++) { g.strokeStyle = 'rgb(70,130,60)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 14, -26); g.lineTo(x + 2 + r() * 24, -50 - r() * 16); g.stroke(); g.fillStyle = cssc(pick3(r, [[220, 60, 90], [250, 200, 60], [240, 240, 236], [200, 120, 220]])); g.beginPath(); g.arc(x + 2 + r() * 24, -54 - r() * 14, 5, 0, TAU); g.fill(); } } }
    return S;
  }
  if (tipo === 'libreria') { const S = spr([-60, -80, 60, 2], 1.1), g = S.g; g.fillStyle = 'rgb(110,80,56)'; g.fillRect(-56, -74, 112, 6); g.fillRect(-50, -68, 6, 68); g.fillRect(44, -68, 6, 68); for (let k = 0; k < 7; k++) { g.fillStyle = cssc(pick3(r, [[150, 50, 40], [40, 70, 110], [200, 170, 90], [70, 110, 70], [210, 200, 180]])); g.fillRect(-52 + k * 15, -84, 13, 10); } return S; }
  if (tipo === 'electronica' || tipo === 'lavanderia') return null;
  if (r() < .5) { const S = spr([-30, -110, 30, 2], 1), g = S.g; g.fillStyle = 'rgb(176,100,60)'; g.beginPath(); g.moveTo(-16, -30); g.lineTo(16, -30); g.lineTo(12, 0); g.lineTo(-12, 0); g.fill();
    for (let k = 0; k < 9; k++) { const a = -PI / 2 + (k - 4) * .32, l = 50 + r() * 40; g.strokeStyle = cssc(pick3(r, [[60, 120, 60], [80, 140, 70], [50, 100, 60]])); g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -30); g.quadraticCurveTo(Math.cos(a) * l * .4, -30 + Math.sin(a) * l * .7, Math.cos(a) * l * .7, -30 + Math.sin(a) * l); g.stroke(); }
    return S; }
  const S = spr([-26, -170, 26, 2], 1), g = S.g; g.fillStyle = 'rgb(50,46,44)'; g.fillRect(-2, -150, 4, 150); g.fillRect(-14, -4, 28, 4); g.fillStyle = 'rgb(236,214,170)'; g.beginPath(); g.moveTo(-20, -142); g.lineTo(20, -142); g.lineTo(12, -170); g.lineTo(-12, -170); g.fill(); S.glow = [0, -150]; return S;
}
function intLamp(seed) { const r = mulberry32(seed + 41), S = spr([-26, -2, 26, 80], 1), g = S.g, c = pick3(r, [[60, 60, 64], [190, 110, 60], [230, 226, 214]]);
  g.strokeStyle = 'rgb(40,40,40)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 54); g.stroke(); g.fillStyle = cssc(c); g.beginPath(); g.moveTo(-22, 76); g.lineTo(22, 76); g.lineTo(8, 54); g.lineTo(-8, 54); g.fill(); g.fillStyle = 'rgb(255,236,190)'; g.beginPath(); g.ellipse(0, 76, 16, 3, 0, 0, TAU); g.fill(); return S; }
function intCurtain(seed) { const r = mulberry32(seed + 77), S = spr([0, -250, 70, 2], .8), g = S.g, c = pick3(r, [[200, 120, 120], [220, 210, 180], [120, 150, 170], [180, 160, 200], [150, 170, 120]]);
  for (let x = 0; x < 70; x += 10) { const gr = g.createLinearGradient(x, 0, x + 10, 0); gr.addColorStop(0, cssc(shc(c, -.18))); gr.addColorStop(.5, cssc(shc(c, .12))); gr.addColorStop(1, cssc(shc(c, -.18))); g.fillStyle = gr; g.fillRect(x, -250, 10.4, 252); }
  g.fillStyle = 'rgba(40,30,30,.35)'; g.fillRect(0, -250, 70, 4); return S; }

/* ---------- el atlas ---------- */
function interiorAtlas(tipos = INT_TIPOS, o = {}) {
  INT.atlas = {};
  for (const tp of tipos) { INT.atlas[tp] = INT_WALLS[tp].map((c, v) => { const s = (o.seed ?? 900) + tipos.indexOf(tp) * 37 + v * 11;
    const A = { tipo: tp, c, back: intBackWall(tp, c, s), side: intSideWall(tp, c, s), floor: intFloor(tp, s), ceil: intCeiling(c, s), mid: intMid(tp, s), near: tp === 'escalera' || tp === 'cocina' ? null : intNear(s, tp), lamp: tp === 'escalera' ? null : intLamp(s), curtains: [intCurtain(s), intCurtain(s + 1)] };
    A.avg = shc(c, -.25);   // tono para el nivel de detalle más bajo
    return A; }); }
  INT.tipos = tipos.filter(tp => !INT_TIENDAS.includes(tp));   // las tiendas solo se piden por su nombre
  INT.npc = typeof NPCS !== 'undefined' ? NPCS : [];
  return INT.atlas;
}

/* ---------- utilidades por ventana ---------- */
const intH = (s, k) => hsh(s * 1.618 + k, k * 7.3 + .5);
function intLit(seed, night) { return intH(seed, 3) < lerp(.14, .46, clamp(night)); }
/* rectángulo del hueco en pantalla (unidades) y su ancho en px */
function intRect(w) { const a = PJ(w.x0, w.y0, w.z), b = PJ(w.x1, w.y1, w.z); return { x: a[0], y: a[1], w: b[0] - a[0], h: b[1] - a[1], px: (b[0] - a[0]) * U }; }
/* cuánto refleja el vidrio: poco de frente, mucho de lado (Fresnel aproximado) */
function intFresnel(w) { const cx = (w.x0 + w.x1) / 2 - CAM.x, cy = (w.y0 + w.y1) / 2 - CAM.y, cz = w.z - CAM.z, c = cz / Math.hypot(cx, cy, cz); return Math.pow(1 - c, 2); }
function intReflect(R, w, seed, night, F) {
  const a = (night ? .05 : .1) + (night ? .16 : .45) * F; if (a < .01) return;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  const gr = ctx.createLinearGradient(0, R.y, 0, R.y + R.h); const sky = night ? [40, 50, 80] : [196, 214, 230], low = night ? [20, 24, 36] : [120, 134, 150];
  gr.addColorStop(0, cssc(sky, a)); gr.addColorStop(1, cssc(low, a * .55)); ctx.fillStyle = gr; ctx.fillRect(R.x, R.y, R.w, R.h);
  /* una franja de brillo que corre con la cámara (el reflejo se mueve al revés que la pared) */
  const ph = ((((w.x0 - CAM.x) * .0016 + intH(seed, 5)) % 1) + 1) % 1, sx = R.x + (ph * 1.8 - .4) * R.w, sw = R.w * .16;
  ctx.globalAlpha = night ? .08 : .12 + .22 * F; ctx.fillStyle = night ? 'rgb(120,130,170)' : 'rgb(236,244,250)';
  ctx.beginPath(); ctx.moveTo(sx, R.y + R.h); ctx.lineTo(sx + sw, R.y + R.h); ctx.lineTo(sx + sw + R.w * .35, R.y); ctx.lineTo(sx + R.w * .35, R.y); ctx.fill();
  ctx.restore();
}
function intEmit(R, col, a) { if (a <= .005 || !lcb) return; LUSE[1] = LDIRTY[1] = 1; lcb.fillStyle = `rgba(${col},${a})`; lcb.fillRect(R.x, R.y, R.w, R.h); }
function intMullion(w, night, kind) {
  if (kind === 'none') return;
  ctx.fillStyle = night ? 'rgb(70,70,78)' : (kind && kind.col) || 'rgb(232,228,218)';
  if (kind && kind.v) {   /* escaparate: montantes verticales y un travesaño alto (montante de luz) */
    const n = kind.v, zz = w.z + (kind.dz || 0); for (let k = 1; k < n; k++) { const x = lerp(w.x0, w.x1, k / n), a = PJ(x - 2.5, w.y0, zz), b = PJ(x + 2.5, w.y1, zz); ctx.fillRect(a[0], a[1], Math.max(.8, b[0] - a[0]), b[1] - a[1]); }
    if (kind.top) { const a = PJ(w.x0, w.y0 + kind.top - 2.5, zz), b = PJ(w.x1, w.y0 + kind.top + 2.5, zz); ctx.fillRect(a[0], a[1], b[0] - a[0], Math.max(.8, b[1] - a[1])); }
    return;
  }
  const ym = (w.y0 + w.y1) / 2, a = PJ(w.x0, ym - 2.2, w.z), b = PJ(w.x1, ym + 2.2, w.z);
  ctx.fillRect(a[0], a[1], b[0] - a[0], Math.max(.8, b[1] - a[1]));
}

/* ---------- una ventana ---------- */
function interiorWindow(w, tipo, seed, o = {}) {
  if (!INT.atlas) return 0;
  if (w.z - CAM.z < 30) return 0;
  const R = intRect(w); if (R.x + R.w < -SW / 2 || R.x > SW / 2 || R.y + R.h < -520 || R.y > 520) return 0;
  const night = clamp(o.night ?? 0), tp = tipo || INT.tipos[(intH(seed, 1) * INT.tipos.length) | 0], A = INT.atlas[tp][intH(seed, 2) < .5 ? 0 : 1];
  const lit = o.lit ?? (o.litP !== undefined ? intH(seed, 3) < o.litP : intLit(seed, night)), lod = o.lod && o.lod !== 'auto' ? o.lod : R.px >= INT.LOD_FULL ? 'full' : R.px >= INT.LOD_CARD ? 'card' : 'flat';
  const F = intFresnel(w), dim = lit ? (night ? (o.litCol || [252, 200, 136]) : [196, 186, 170]) : (night ? [26, 30, 48] : [156, 158, 168]);
  if (o.stats) o.stats[lod] = (o.stats[lod] || 0) + 1;
  if (lod === 'flat') {
    ctx.fillStyle = cssc(mixc(A.avg, [0, 0, 0], 0)); ctx.fillRect(R.x, R.y, R.w, R.h);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = cssc(dim); ctx.fillRect(R.x, R.y, R.w, R.h); ctx.restore();
    intReflect(R, w, seed, night, F);
    if (lit && night) { if (o.litRects) o.litRects.push(R); intEmit(R, o.glow || '255,196,128', .12 * night); LGF(R.x + R.w / 2, R.y + R.h / 2, R.w * 1.6, o.glow || '255,180,110', .16 * night); }
    return 1;
  }
  const ww = w.x1 - w.x0, rw = Math.max(ww + 60, o.shop ? (o.room ?? ww + 120) : Math.min(o.room ?? 330, 420)), cx = (w.x0 + w.x1) / 2, rx0 = cx - rw / 2 + (intH(seed, 6) - .5) * 40, rx1 = rx0 + rw;
  const RV = o.reveal ?? INT.REVEAL, fy = w.y1 + (o.sill ?? INT.SILL), cy = fy - (o.h ?? INT.H), z0 = w.z + RV, z1 = z0 + (o.depth ?? INT.DEPTH) * (.85 + intH(seed, 7) * .3), zm = lerp(z0, z1, .62);
  ctx.save(); ctx.beginPath(); ctx.rect(R.x, R.y, R.w, R.h); ctx.clip();
  ctx.fillStyle = cssc(A.avg); ctx.fillRect(R.x, R.y, R.w, R.h);
  /* la caja: fondo, y solo las caras que dan hacia la cámara */
  vplane(A.back, [rx0, z1], [rx1, z1], cy, fy, { n: 1 });
  if (lod === 'full') {
    const sn = k => Math.max(2, Math.min(10, Math.ceil(Math.abs(PJ(k, 0, z0)[0] - PJ(k, 0, z1)[0]) * U / 10)));
    if (CAM.x > rx0) vplane(A.side, [rx0, z0], [rx0, z1], cy, fy, { n: sn(rx0) });
    if (CAM.x < rx1) vplane(A.side, [rx1, z1], [rx1, z0], cy, fy, { n: sn(rx1) });
    if (CAM.y > cy) hplane(A.ceil, rx0, rx1, z0, z1, cy);
    if (CAM.y < fy) hplane(A.floor, rx0, rx1, z0, z1, fy);
  }
  /* muebles a su profundidad real: el paralaje sale solo */
  const mx = cx + (intH(seed, 8) - .5) * (rw - 200) * .6;
  const lamp = A.lamp && intH(seed, 18) < .65, lx = mx + (intH(seed, 19) - .5) * 120;
  if (lamp) bill(A.lamp, lx, cy, zm - 40);
  /* en las tiendas, alguien atiende detrás del mostrador */
  if (o.shop && lod === 'full' && INT.npc.length && intH(seed, 20) < .8) { const id = o.keeper || INT.npc[(intH(seed, 21) * INT.npc.length) | 0]; pxDraw(id, { blink: o.t !== undefined && (o.t * .4 + seed) % 1 < .05 }, mx + 30, -fy, zm + 40); }
  if (A.mid) bill(A.mid, mx, fy, zm);
  if (lod === 'full' && !o.shop) {
    /* alguien que pasa de vez en cuando (sin estado: función de t) */
    const npc = o.npc || INT.npc; if (o.t !== undefined && npc.length) { const per = 26 + intH(seed, 9) * 30, ph = ((o.t + intH(seed, 10) * per) % per), dur = 5;
      if (ph < dur) { const u = ph / dur, dir = intH(seed, 11) < .5 ? 1 : -1, x = dir > 0 ? lerp(rx0 - 40, rx1 + 40, u) : lerp(rx1 + 40, rx0 - 40, u), id = npc[(intH(seed, 12) * npc.length) | 0], st = Math.floor(o.t * 5);
        pxDraw(id, { legL: st % 2, legR: (st + 1) % 2 }, x, -fy, lerp(z0, zm, .55), { flip: dir < 0 }); } }
  }
  if (lod === 'full' && A.near && (o.shop || intH(seed, 13) < .55)) bill(A.near, intH(seed, 14) < .5 ? rx0 + 60 : rx1 - 60, fy, lerp(z0, zm, .35));
  /* luz: de día el interior es oscuro; de noche las encendidas brillan */
  ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = cssc(dim); ctx.fillRect(R.x, R.y, R.w, R.h); ctx.globalCompositeOperation = 'source-over';
  if (A.mid && A.mid.screen && (lit || night > .5)) { const s = A.mid.screen, p = PJ(mx + s[0], fy + s[1], zm), q = PJ(mx + s[0] + s[2], fy + s[1] + s[3], zm); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(120,180,230,${.35 + .5 * night})`; ctx.fillRect(p[0], p[1], q[0] - p[0], q[1] - p[1]); ctx.globalCompositeOperation = 'source-over'; }
  if (lit) { const p = lamp ? PJ(lx, cy + 72, zm - 40) : PJ(cx, cy + 120, zm); ctx.globalCompositeOperation = 'screen'; const gr = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], R.w * .95); gr.addColorStop(0, `rgba(${o.glow || '255,206,140'},${night ? .42 : .22})`); gr.addColorStop(1, `rgba(${o.glow || '255,214,150'},0)`); ctx.fillStyle = gr; ctx.fillRect(R.x, R.y, R.w, R.h); ctx.globalCompositeOperation = 'source-over'; }
  /* alguna casa con la tele puesta: parpadeo azul (función de t) */
  if (lit && night && !o.shop && o.t !== undefined && intH(seed, 17) < .2) { const fl = .5 + .5 * N2(o.t * 3.1 + seed, 7.7); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(110,150,255,${(.1 + .16 * fl) * night})`; ctx.fillRect(R.x, R.y, R.w, R.h); ctx.globalCompositeOperation = 'source-over'; }
  if (lod === 'full') {
    /* cortina justo detrás del vidrio, y el grosor del muro (jambas) */
    const cur = intH(seed, 15); if (o.curtains !== false && cur < .6) { const S = A.curtains[cur < .3 ? 0 : 1], left = intH(seed, 16) < .5; bill(S, left ? w.x0 - 18 : w.x1 - 52, w.y1 + 6, w.z + 6, { a: night && !lit ? .7 : .95 }); }
    const jc = o.wall ? shc(o.wall, -.1) : [190, 180, 164], jd = shc(jc, -.3), Z = w.z, ZR = w.z + RV;
    if (CAM.x > w.x0) { const P = poly3([[w.x0, w.y0, Z], [w.x0, w.y0, ZR], [w.x0, w.y1, ZR], [w.x0, w.y1, Z]]); if (P) { ctx.fillStyle = cssc(night ? shc(jd, -.5) : jd); ctx.fill(P); } }
    if (CAM.x < w.x1) { const P = poly3([[w.x1, w.y0, Z], [w.x1, w.y0, ZR], [w.x1, w.y1, ZR], [w.x1, w.y1, Z]]); if (P) { ctx.fillStyle = cssc(night ? shc(jd, -.5) : jd); ctx.fill(P); } }
    if (CAM.y > w.y0) { const P = poly3([[w.x0, w.y0, Z], [w.x1, w.y0, Z], [w.x1, w.y0, ZR], [w.x0, w.y0, ZR]]); if (P) { ctx.fillStyle = cssc(night ? shc(jc, -.6) : shc(jc, -.45)); ctx.fill(P); } }
    if (CAM.y < w.y1) { const P = poly3([[w.x0, w.y1, Z], [w.x1, w.y1, Z], [w.x1, w.y1, ZR], [w.x0, w.y1, ZR]]); if (P) { ctx.fillStyle = cssc(night ? shc(jc, -.4) : shc(jc, .1)); ctx.fill(P); } }
  }
  intReflect(R, w, seed, night, F);
  intMullion(w, night, o.mullion);
  ctx.restore();
  if (lit && night) { if (o.litRects) o.litRects.push(R); intEmit(R, o.glow || '255,190,120', .08 * night); LGF((R.x + R.w / 2), (R.y + R.h / 2), R.w * 1.5, o.glow || '255,180,110', .2 * night); }
  return 1;
}
/* todas las ventanas de una lista (las que están en pantalla), con contadores por nivel de detalle */
function interiorWindows(list, o = {}) { const st = o.stats || { full: 0, card: 0, flat: 0 }, lr = []; let n = 0; for (const W_ of list) n += interiorWindow(W_, W_.tipo, W_.seed, { ...o, wall: W_.wall || o.wall, stats: st, litRects: lr }); st.n = n; st.lit = lr; return st; }
/* velo de noche que respeta las ventanas encendidas (se ven con su detalle; lo que tienen delante, hierros y macetas, queda a contraluz) */
function interiorNightVeil(col, a, rects) { if (a <= .005) return; ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = clamp(a); ctx.fillStyle = `rgb(${col})`; const P = new Path2D(); P.rect(-SW, -600, SW * 2, 1200); for (const R of rects || []) P.rect(R.x, R.y, R.w, R.h); ctx.fill(P, 'evenodd'); ctx.restore(); }
/* noche por capas: el velo y la luz de las ventanas van ENTRE el fondo y lo que pasa delante.
   Con un solo velo al final, un coche o un vecino delante de una ventana encendida quedaba fuera del velo
   justo en ese rectángulo (y la luz de la ventana encima de él): parecía papel con luz.
   - put(zCorte, nightLayerSplit) en la lista de profundidad: guarda el fondo y deja el lienzo vacío;
   - al terminar el cuadro, nightLayerCompose(col, a, rects): fondo + velo con huecos + capa LGF,
     y encima el primer plano con su propio velo (sin huecos). */
const NIGHTL = { bg: null, fg: null, on: 0 };
function nightLayerSplit() {
  if (!NIGHTL.bg || NIGHTL.bg.width !== cv.width || NIGHTL.bg.height !== cv.height) { NIGHTL.bg = mk(cv.width, cv.height); NIGHTL.fg = mk(cv.width, cv.height); }
  const g = NIGHTL.bg.getContext('2d'); g.globalCompositeOperation = 'copy'; g.drawImage(cv, 0, 0);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height); ctx.restore(); NIGHTL.on = 1;
}
function nightLayerCompose(col, a, rects) {
  if (!NIGHTL.on) { interiorNightVeil(col, a, rects); lightsComp(1); return; }
  NIGHTL.on = 0;
  const f = NIGHTL.fg.getContext('2d'); f.globalCompositeOperation = 'copy'; f.globalAlpha = 1; f.drawImage(cv, 0, 0);
  f.globalCompositeOperation = 'multiply'; f.globalAlpha = clamp(a); f.fillStyle = `rgb(${col})`; f.fillRect(0, 0, cv.width, cv.height); f.globalAlpha = 1;   // el mismo velo que el fondo…
  f.globalCompositeOperation = 'destination-in'; f.drawImage(cv, 0, 0);   // …solo donde hay algo pintado (el lienzo aún tiene el primer plano sin velo)
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'copy'; ctx.drawImage(NIGHTL.bg, 0, 0); ctx.restore(); T0();
  interiorNightVeil(col, a, rects); lightsComp(1);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(NIGHTL.fg, 0, 0); ctx.restore(); T0();
}
/* las ventanas que un pintor de fachadas guardó en S.wins ([x, y, w, h] en cm del sprite) → rectángulos en el mundo */
function interiorsOf(S, x, z, o = {}) { const ins = o.inset ?? 2; return (S.wins || []).map((q, i) => ({ x0: x + q[0] + ins, x1: x + q[0] + q[2] - ins, y0: q[1] + ins, y1: q[1] + q[3] - ins, z, seed: (o.seed ?? 0) + i * 13 + x * .01, tipo: o.tipo, wall: S.wall })); }
