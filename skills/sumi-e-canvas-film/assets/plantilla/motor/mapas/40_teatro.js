/* =====================================================================
   MAPAS DE ALMAGRE · EL TEATRO PRINCIPAL (zona compartida entre películas; estreno en «¡Tic, tac, talento!»)
   Un teatro a la italiana entero, en dos vistas, con su caja de efectos de espectáculo.
   VISTA HACIA EL ESCENARIO (drawTeatro) · planta (cm), la cámara mira hacia +z:
     · la sala: suelo de moqueta (y 0) de z −300 a 1160; paredes de damasco en x ±1900; techo pintado en y −1350 con la araña en (0, −1050, 700);
       butacas de terciopelo en 7 filas (z 300…960, cada 110) y dos bloques (x −1500…−180 y 180…1500, pasillo central);
       palcos dorados a los dos lados (dos pisos, y −420 y −760, z 900…1340), con público dentro;
     · el foso de la orquesta: z 1160…1390, fondo en y 60, barandilla de latón; el piano cabe en (−520, z 1290);
     · la mesa del jurado: x −1520…−1120, z 1110 (tres sillas, mirando al escenario de tres cuartos);
     · el escenario: suelo de tablas en y −110 (1,10 m sobre la sala), de z 1400 (proscenio, con candilejas) a z 2700;
       embocadura dorada (hueco x −1000…1000, de y −110 a −910) con el reloj del espectáculo en el escudo (0, −1045)
       y el aplausómetro en el pilar izquierdo; telón de terciopelo en z 1420 (dos hojas) y bambalina con flecos;
       patas negras en z 1650, 1950, 2300; dos varas de focos en y −880 (z 1750 y 2250); pantalla LED de fondo en z 2700.
     · los actores pisan el escenario en y 110 (altura sobre la sala), entre z 1550 y 2450.
   ENTRE BAMBALINAS (drawBastidores), el escenario visto desde el fondo hacia el telón cerrado (otra planta: suelo en y 0):
     el revés del telón en z 1100 (x −1000…1000) con la luz de la sala colándose por debajo; las patas y el peine de cuerdas con sacos (derecha);
     la mesa del regidor con su flexo y las luces de aviso (−1150, z 800); el espejo de camerino con bombillas (−1350, z 500);
     el burro de vestuario (1180, z 620); la mesa de utilería (900, z 900); luces de trabajo azules. La gente pisa y 0 entre z 400 y 1000.
   VISTA HACIA LA SALA (drawPlatea), el contraplano desde el escenario: el público de cara (filas en z 300…1000),
     el anfiteatro (y −470, z 1000…1450), los palcos, la cabina de los cañones y la araña.
   drawTeatro(t, o): o.curtain (0 cerrado … 1 abierto), o.house (luz de sala 0…1), o.wash ({col, k}: luz de escenario),
     o.screen (programa de la pantalla: 'off' 'logo' 'llamas' 'corazon' 'luna' 'estrellas' 'dojo' 'disco' 'ecualizador' 'jardin' 'fiesta'
       o una función (g, w, h, t)), o.clock (segundos que le quedan al número, o null), o.applause (0…1+), o.chase (bombillas que corren),
     o.foot (candilejas 0…1), o.spots ([[x, z, r, col, k]]: manchas de luz en el escenario), o.follow ([x, z, r, k]: el cañón de seguimiento),
     o.movers (k: cabezas móviles), o.fog (humo bajo 0…1), o.haze (bruma 0…1), o.mirror (bola de espejos 0…1), o.lasers (0…1),
     o.piano (estado del piano de la mansión, si está el módulo) , o.audience (true o lista), o.jury(put) , o.ghostLight, o.items(put, t), o.fx(t)
   La caja de efectos (en px o en el mundo, para cualquier película): teBeam, tePool, teFollow, teMovers, teLasers, teMirror, teConfetti,
     teSparks, teFire, teFog, teStreamers, teScreen.
   ===================================================================== */
const TE = { SY: -110, ZS: 1400, ZB: 2700, PX: 1000, PT: -910, HX: 1900, ZBACK: -300, CEIL: -1350, CZ: 1420,
  PIT: { z0: 1160, z1: 1390, y: 60 }, ROWS: [300, 410, 520, 630, 740, 850, 960], JURY: { x0: -1520, x1: -1120, z: 1110 },
  BOX: { x: 1640, z0: 900, z1: 1340, ys: [-420, -760] }, CHAND: { x: 0, y: -1050, z: 700 }, LEGS: [1650, 1950, 2300], TRUSS: [1750, 2250], CLOCK: { x: 0, y: -1045, r: 95 },
  CYC: { x0: -1100, x1: 1100, y0: -1000, y1: -110 } };
const TEX = {};
/* ---------- materiales y sprites (una vez) ---------- */
function teDamask(w, h, seed, base) {
  const T = tex(w, h, .8), g = T.g, r = mulberry32(seed); g.fillStyle = cssc(base); g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 80) for (let x = (y / 80 % 2) * 40; x < w; x += 80) { g.fillStyle = cssc(shc(base, .1), .55); g.beginPath(); g.moveTo(x, y - 30); g.quadraticCurveTo(x + 22, y - 6, x, y + 30); g.quadraticCurveTo(x - 22, y - 6, x, y - 30); g.fill(); g.beginPath(); g.ellipse(x, y, 8, 8, 0, 0, TAU); g.fill(); }
  for (let i = 0; i < w * h / 400; i++) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '255,220,200'},${r() * .08})`; g.fillRect(r() * w, r() * h, 2, 2); }
  g.fillStyle = 'rgba(30,10,10,.5)'; g.fillRect(0, h - 60, w, 60); g.fillStyle = 'rgb(196,150,70)'; g.fillRect(0, h - 64, w, 6); g.fillRect(0, 0, w, 6);   // zócalo y moldura
  return T;
}
function teCarpet(w, h) { const T = tex(w, h, .6), g = T.g, r = mulberry32(901); g.fillStyle = 'rgb(120,28,40)'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 60) for (let x = 0; x < w; x += 60) { g.strokeStyle = 'rgba(214,160,80,.25)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 30, y + 10); g.lineTo(x + 50, y + 30); g.lineTo(x + 30, y + 50); g.lineTo(x + 10, y + 30); g.closePath(); g.stroke(); }
  for (let i = 0; i < w * h / 300; i++) { g.fillStyle = `rgba(0,0,0,${r() * .12})`; g.fillRect(r() * w, r() * h, 2, 2); } return T; }
function teBoards(w, h) { const T = tex(w, h, .7), g = T.g, r = mulberry32(902); for (let x = 0; x < w; x += 24) { const c = shc([110, 76, 50], (r() - .5) * .25); g.fillStyle = cssc(c); g.fillRect(x, 0, 24, h); g.fillStyle = 'rgba(30,18,10,.6)'; g.fillRect(x, 0, 1.4, h); for (let y = r() * 200; y < h; y += 180 + r() * 200) g.fillRect(x, y, 24, 1.2); }
  for (let i = 0; i < 60; i++) { g.fillStyle = cssc(pick3(r, [[250, 210, 60], [240, 240, 240], [90, 200, 250], [240, 90, 90]]), .7); g.fillRect(r() * w, r() * h, 10, 2.5); }   // marcas de cinta de los ensayos
  return T; }
/* el telón: una tela de terciopelo con pliegues verticales (se pinta con luz y sombra en cada cuadro) */
function teVelvet() { const T = tex(400, 400, 1), g = T.g, r = mulberry32(903); g.fillStyle = 'rgb(150,20,34)'; g.fillRect(0, 0, 400, 400); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${r() < .5 ? '60,0,10' : '255,120,130'},${r() * .06})`; g.fillRect(r() * 400, r() * 400, 1, 3); } return T; }
/* la embocadura: marco dorado con molduras, columnas, el escudo con el reloj y el hueco recortado */
function teFrame() {
  const S = spr([-1320, -1220, 1320, 8], .45), g = S.g, gold = (y0, y1) => { const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, 'rgb(250,214,120)'); gr.addColorStop(.45, 'rgb(196,146,60)'); gr.addColorStop(1, 'rgb(130,90,34)'); return gr; };
  /* pared de alrededor (rojo oscuro) y el marco */
  g.fillStyle = 'rgb(96,20,30)'; g.fillRect(-1320, -1220, 2640, 1228);
  g.fillStyle = gold(-1200, 0); g.fillRect(-1240, -1160, 2480, 1168);
  /* columnas con estrías */
  for (const sx of [-1, 1]) { const x0 = sx < 0 ? -1200 : 1040; g.fillStyle = 'rgb(236,226,200)'; g.fillRect(x0, -1000, 160, 1000); for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(160,140,110,.6)'; g.fillRect(x0 + 18 + k * 24, -960, 8, 900); }
    g.fillStyle = gold(-1060, -980); g.fillRect(x0 - 16, -1060, 192, 70); g.fillRect(x0 - 16, -60, 192, 60);
    for (let k = 0; k < 3; k++) { g.strokeStyle = 'rgb(120,80,30)'; g.lineWidth = 6; g.beginPath(); g.arc(x0 + 40 + k * 40, -1030, 16, 0, PI); g.stroke(); } }
  /* friso con hojas */
  for (let x = -1000; x < 1000; x += 60) { g.fillStyle = 'rgba(120,80,30,.55)'; g.beginPath(); g.ellipse(x + 30, -960, 22, 10, -.5, 0, TAU); g.fill(); }
  g.fillStyle = 'rgb(120,80,30)'; g.fillRect(-1240, -1166, 2480, 10); g.fillRect(-1010, -925, 2020, 14);
  /* el escudo con el reloj: lo dibuja teClock encima; aquí la cartela y las volutas */
  g.fillStyle = gold(-1200, -900); g.beginPath(); g.moveTo(-230, -930); g.quadraticCurveTo(-260, -1110, -120, -1170); g.lineTo(120, -1170); g.quadraticCurveTo(260, -1110, 230, -930); g.closePath(); g.fill();
  for (const sx of [-1, 1]) { g.strokeStyle = 'rgb(140,96,40)'; g.lineWidth = 10; g.beginPath(); g.arc(sx * 290, -1000, 50, sx < 0 ? 0 : PI, sx < 0 ? PI * 1.5 : PI * 2.5); g.stroke(); g.beginPath(); g.arc(sx * 330, -1040, 26, 0, TAU); g.stroke(); }
  g.fillStyle = 'rgb(96,20,30)'; g.font = '700 46px "Playfair Display", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (const [s, x] of [['TEATRO', -640], ['PRINCIPAL', 640]]) g.fillText(s, x, -1060);
  /* el hueco */
  g.globalCompositeOperation = 'destination-out'; g.fillRect(-1000, -910, 2000, 920); g.globalCompositeOperation = 'source-over';
  /* sombra interior del hueco */
  const sh = g.createLinearGradient(0, -910, 0, -860); sh.addColorStop(0, 'rgba(0,0,0,.5)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = sh; g.fillRect(-1000, -910, 2000, 50);
  return S;
}
function teSeatBack() { const S = spr([-34, -104, 34, 2], 2), g = S.g; g.fillStyle = 'rgb(60,18,24)'; g.beginPath(); g.roundRect(-30, -100, 60, 100, 12); g.fill();
  const gr = g.createLinearGradient(-30, 0, 30, 0); gr.addColorStop(0, 'rgb(150,28,40)'); gr.addColorStop(.5, 'rgb(186,44,56)'); gr.addColorStop(1, 'rgb(120,20,32)'); g.fillStyle = gr; g.beginPath(); g.roundRect(-26, -96, 52, 70, 10); g.fill();
  g.fillStyle = 'rgb(196,150,70)'; g.fillRect(-30, -28, 60, 4); g.fillStyle = 'rgb(240,220,170)'; g.fillRect(-6, -40, 12, 8); return S; }
function teSeatFront() { const S = spr([-34, -100, 34, 2], 2), g = S.g; const gr = g.createLinearGradient(-30, 0, 30, 0); gr.addColorStop(0, 'rgb(130,24,36)'); gr.addColorStop(.5, 'rgb(176,40,52)'); gr.addColorStop(1, 'rgb(110,18,30)');
  g.fillStyle = gr; g.beginPath(); g.roundRect(-28, -98, 56, 56, 10); g.fill(); g.fillStyle = 'rgb(150,30,42)'; g.beginPath(); g.roundRect(-30, -48, 60, 22, 6); g.fill(); g.fillStyle = 'rgb(60,40,30)'; g.fillRect(-32, -60, 6, 60); g.fillRect(26, -60, 6, 60); g.fillStyle = 'rgb(196,150,70)'; g.fillRect(-32, -62, 6, 4); g.fillRect(26, -62, 6, 4); return S; }
function teChandelier() { const S = spr([-260, -40, 260, 380], .9), g = S.g; g.strokeStyle = 'rgb(196,150,70)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, -40); g.lineTo(0, 120); g.stroke();
  for (let tier = 0; tier < 3; tier++) { const ry = 120 + tier * 70, rx = 230 - tier * 60; g.strokeStyle = 'rgb(214,170,80)'; g.lineWidth = 6; g.beginPath(); g.ellipse(0, ry, rx, rx * .22, 0, 0, TAU); g.stroke();
    for (let k = 0; k < 14 - tier * 3; k++) { const a = k / (14 - tier * 3) * TAU, x = Math.cos(a) * rx, y = ry + Math.sin(a) * rx * .22; for (let d = 0; d < 4; d++) { g.fillStyle = `rgba(230,240,255,${.75 - d * .12})`; g.beginPath(); g.ellipse(x, y + 12 + d * 14, 4, 7, 0, 0, TAU); g.fill(); } g.fillStyle = 'rgb(255,236,190)'; g.beginPath(); g.arc(x, y - 8, 6, 0, TAU); g.fill(); } }
  g.fillStyle = 'rgba(230,240,255,.8)'; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(0, 320 + k * 8, 10 - k, 14, 0, 0, TAU); g.fill(); } return S; }
function teSconce() { const S = spr([-30, -70, 30, 10], 2), g = S.g; g.fillStyle = 'rgb(196,150,70)'; g.fillRect(-4, -20, 8, 30); g.beginPath(); g.moveTo(-24, -24); g.quadraticCurveTo(0, 0, 24, -24); g.lineTo(18, -20); g.quadraticCurveTo(0, -6, -18, -20); g.fill();
  g.fillStyle = 'rgb(250,232,190)'; for (const x of [-20, 20]) { g.beginPath(); g.moveTo(x - 8, -24); g.lineTo(x + 8, -24); g.lineTo(x + 5, -50); g.lineTo(x - 5, -50); g.closePath(); g.fill(); } return S; }
function teRing() { const S = spr([-60, -60, 60, 60], 2), g = S.g, gr = g.createRadialGradient(0, 0, 0, 0, 0, 60); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(-60, -60, 120, 120); return S; }
/* las siluetas del público (de espaldas, en la vista hacia el escenario): cabezas y hombros variados */
function teHeads() { const out = []; for (let v = 0; v < 8; v++) { const S = spr([-36, -70, 36, 2], 2), g = S.g, r = mulberry32(950 + v); g.fillStyle = 'rgb(16,10,16)';
  const w = 26 + r() * 10, hh = 30 + r() * 26; g.beginPath(); g.roundRect(-w, -hh * .5, w * 2, hh * .5 + 2, 10); g.fill(); g.beginPath(); g.ellipse(0, -hh * .5 - 14, 16 + r() * 8, 16 + r() * 10, 0, 0, TAU); g.fill();
  if (v % 3 === 0) { g.fillRect(-14, -hh * .5 - 46, 28, 22); g.fillRect(-22, -hh * .5 - 26, 44, 5); }   // sombrero
  if (v % 4 === 1) { g.beginPath(); g.moveTo(-6, -hh * .5 - 28); g.lineTo(0, -hh * .5 - 46); g.lineTo(6, -hh * .5 - 28); g.fill(); }   // antena, rabito, coleta…
  out.push(S); } return out; }
function teatroPaint() {
  TEX.wall = teDamask(1600, 1400, 911, [124, 26, 38]); TEX.wallS = teDamask(1600, 1400, 912, [104, 20, 32]); TEX.carpet = teCarpet(1600, 1400); TEX.boards = teBoards(1600, 1300);
  TEX.ceil = matPlaster(1600, 1600, { seed: 913, c: [214, 190, 150], cracks: 0 }); TEX.velvet = teVelvet(); TEX.frame = teFrame(); TEX.seat = teSeatBack(); TEX.seatF = teSeatFront();
  TEX.chand = teChandelier(); TEX.sconce = teSconce(); TEX.ring = teRing(); TEX.heads = teHeads(); TEX.black = matPlaster(800, 800, { seed: 914, c: [24, 22, 26], cracks: 0 });
  TEX.fog = sprBlur((() => { const S = spr([-200, -80, 200, 80], .5); S.g.fillStyle = 'rgba(255,255,255,.55)'; S.g.beginPath(); S.g.ellipse(0, 0, 170, 56, 0, 0, TAU); S.g.fill(); return S; })(), 8);
  TEX.scr = tex(880, 360, 1.1);
  /* el techo pintado: un cielo con nubes y un anillo de oro */
  { const g = TEX.ceil.g; const gr = g.createRadialGradient(800, 800, 100, 800, 800, 800); gr.addColorStop(0, 'rgba(140,180,230,.9)'); gr.addColorStop(.6, 'rgba(200,214,236,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 1600, 1600);
    g.strokeStyle = 'rgb(196,150,70)'; g.lineWidth = 30; g.beginPath(); g.arc(800, 800, 640, 0, TAU); g.stroke(); g.lineWidth = 8; g.beginPath(); g.arc(800, 800, 560, 0, TAU); g.stroke();
    const r = mulberry32(915); for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(255,255,255,.45)'; g.beginPath(); g.ellipse(400 + r() * 800, 400 + r() * 800, 60 + r() * 80, 26 + r() * 20, r() * 3, 0, TAU); g.fill(); } }
}
/* ---------- utilidades de proyección para superficies de cara a la cámara (z constante: son rectángulos en pantalla) ---------- */
const teRect = (x0, y0, x1, y1, z) => { const a = PJ(x0, y0, z), b = PJ(x1, y1, z); return [a[0], a[1], b[0] - a[0], b[1] - a[1]]; };
const teEll = (cx, cz, rx, rz, y, n = 32) => Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [cx + Math.cos(a) * rx, y, cz + Math.sin(a) * rz]; });
/* ---------- la pantalla LED del fondo: programas ---------- */
function teScreen(t, mode, g, w, h) {
  g.save(); g.fillStyle = '#05060a'; g.fillRect(0, 0, w, h);
  const P = typeof mode === 'function' ? null : mode;
  if (typeof mode === 'function') mode(g, w, h, t);
  else if (P === 'logo' || P === 'fiesta') { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, P === 'fiesta' ? 'rgb(120,20,90)' : 'rgb(30,14,60)'); gr.addColorStop(1, 'rgb(10,6,20)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU + t * .2; g.strokeStyle = `rgba(255,214,120,${.08 + .06 * Math.sin(t * 3 + i)})`; g.lineWidth = 10; g.beginPath(); g.moveTo(w / 2, h * .55); g.lineTo(w / 2 + Math.cos(a) * w, h * .55 + Math.sin(a) * w); g.stroke(); }
    teBulbText(g, '¡TIC, TAC,', w / 2, h * .33, 46, t); teBulbText(g, 'TALENTO!', w / 2, h * .66, 58, t + .5); }
  else if (P === 'llamas') { for (let i = 0; i < 70; i++) { const x = (i / 70) * w, ph = (t * 1.6 + hsh(i, 1)) % 1, y = h - ph * h * (.6 + hsh(i, 2) * .5), r = 40 * (1 - ph) + 10; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,230,140,${.8 * (1 - ph)})`); gr.addColorStop(.5, `rgba(255,120,30,${.5 * (1 - ph)})`); gr.addColorStop(1, 'rgba(120,20,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); } }
  else if (P === 'corazon' || P === 'taza') { g.fillStyle = 'rgb(40,24,18)'; g.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2, R = h * .42; g.fillStyle = 'rgb(240,236,226)'; g.beginPath(); g.arc(cx, cy, R * 1.12, 0, TAU); g.fill(); g.fillStyle = 'rgb(176,112,60)'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
    const k = typeof g.heartK === 'number' ? g.heartK : 1; if (P === 'corazon') { g.fillStyle = 'rgb(250,244,230)'; g.save(); g.translate(cx, cy + R * .05); g.scale(k, k); g.beginPath(); g.moveTo(0, R * .55); g.bezierCurveTo(-R * .9, -R * .05, -R * .45, -R * .7, 0, -R * .25); g.bezierCurveTo(R * .45, -R * .7, R * .9, -R * .05, 0, R * .55); g.fill(); g.restore(); } }
  else if (P === 'luna' || P === 'estrellas') { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgb(10,14,40)'); gr.addColorStop(1, 'rgb(40,50,100)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,240,${.3 + .6 * Math.abs(Math.sin(t * (1 + hsh(i, 3)) + i))})`; g.fillRect(hsh(i, 1) * w, hsh(i, 2) * h, 2, 2); }
    if (P === 'luna') { g.fillStyle = 'rgb(240,236,214)'; g.beginPath(); g.arc(w * .72, h * .3, h * .16, 0, TAU); g.fill(); g.fillStyle = 'rgba(160,160,170,.4)'; g.beginPath(); g.arc(w * .69, h * .27, h * .04, 0, TAU); g.fill();
      g.fillStyle = 'rgb(20,22,44)'; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 20) g.lineTo(x, h * .82 - Math.sin(x * .02) * 20 - (Math.abs(x - w * .3) < 60 ? 80 : 0)); g.lineTo(w, h); g.fill(); g.fillRect(w * .3 - 20, h * .56, 40, h * .3); g.beginPath(); g.moveTo(w * .3 - 30, h * .56); g.lineTo(w * .3, h * .46); g.lineTo(w * .3 + 30, h * .56); g.fill(); } }
  else if (P === 'dojo') { g.fillStyle = 'rgb(250,236,200)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? 'rgba(230,80,60,.85)' : 'rgba(250,236,200,0)'; g.beginPath(); g.moveTo(w / 2, h * .72); const a0 = PI + i / 16 * PI, a1 = PI + (i + 1) / 16 * PI; g.lineTo(w / 2 + Math.cos(a0) * w, h * .72 + Math.sin(a0) * w); g.lineTo(w / 2 + Math.cos(a1) * w, h * .72 + Math.sin(a1) * w); g.fill(); }
    g.fillStyle = 'rgb(220,40,40)'; g.beginPath(); g.arc(w / 2, h * .72, h * .26, 0, TAU); g.fill(); g.fillStyle = 'rgb(30,24,28)'; g.font = `${h * .2}px "Bebas Neue", sans-serif`; g.textAlign = 'center'; g.fillText('CUAC-FU', w / 2, h * .2); }
  else if (P === 'disco' || P === 'ecualizador') { const cols = 22, rows = 9, cw = w / cols, ch = h / rows;
    for (let c = 0; c < cols; c++) { const lvl = P === 'ecualizador' ? Math.floor(rows * (.3 + .6 * Math.abs(Math.sin(t * (3 + hsh(c, 1) * 4) + c * .7)) * (.6 + .4 * Math.sin(t * 2.2)))) : 0;
      for (let rr = 0; rr < rows; rr++) { const on = P === 'disco' ? ((c + rr + Math.floor(t * 4)) % 4 === 0 || (c * 7 + rr * 3 + Math.floor(t * 2)) % 11 === 0) : rows - 1 - rr < lvl;
        g.fillStyle = on ? `hsl(${P === 'disco' ? (c * 20 + t * 60) % 360 : 300 - (rows - rr) * 26},90%,${55 + 10 * Math.sin(t * 5 + c)}%)` : 'rgba(255,255,255,.04)'; g.fillRect(c * cw + 2, rr * ch + 2, cw - 4, ch - 4); } }
    if (P === 'ecualizador') { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, h * .36, w, h * .28); g.fillStyle = 'rgb(255,150,200)'; g.font = `${h * .2}px "Pacifico", cursive`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Medialuna 88.8', w / 2, h * .5); } }
  else if (P === 'jardin') { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgb(250,200,170)'); gr.addColorStop(.6, 'rgb(250,236,200)'); gr.addColorStop(1, 'rgb(150,200,140)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,240,180,.8)'; g.beginPath(); g.arc(w * .5, h * .62, h * .2, 0, TAU); g.fill(); for (let i = 0; i < 9; i++) { g.fillStyle = cssc(mixc([90, 160, 90], [60, 120, 70], hsh(i, 1))); g.beginPath(); g.ellipse((i + .5) * w / 9, h, w / 9, h * (.2 + hsh(i, 2) * .25), 0, PI, 0); g.fill(); } }
  else if (P === 'reloj') { teClockFace(g, w / 2, h / 2, h * .42, typeof g.clockS === 'number' ? g.clockS : 60, t); }
  /* la trama de LEDs y el brillo */
  g.fillStyle = 'rgba(0,0,0,.28)'; for (let x = 0; x < w; x += 4) g.fillRect(x, 0, 1, h); for (let y = 0; y < h; y += 4) g.fillRect(0, y, w, 1);
  g.restore();
}
/* texto de bombillas (para la pantalla y los carteles): letras con puntos que se encienden por turnos */
function teBulbText(g, s, x, y, size, t) { g.save(); g.font = `${size * 1.6}px "Bebas Neue", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = 'rgba(255,190,90,.25)'; g.fillText(s, x, y);
  g.lineWidth = size * .14; g.strokeStyle = 'rgb(255,214,120)'; g.strokeText(s, x, y); g.fillStyle = 'rgb(255,240,200)'; g.fillText(s, x, y);
  const wTot = g.measureText(s).width; for (let i = 0; i < 26; i++) { const on = (i + Math.floor(t * 8)) % 3 === 0; g.fillStyle = on ? 'rgb(255,250,220)' : 'rgba(255,190,90,.5)'; g.beginPath(); g.arc(x - wTot / 2 + i / 25 * wTot, y - size * 1.05, size * .07, 0, TAU); g.arc(x - wTot / 2 + i / 25 * wTot, y + size * 1.05, size * .07, 0, TAU); g.fill(); }
  g.restore(); }
/* la esfera del reloj del espectáculo (en px de un lienzo): números, minutero rojo y el arco que se vacía */
function teClockFace(g, cx, cy, R, s, t) {
  g.save(); g.fillStyle = 'rgb(250,246,232)'; g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill(); g.lineWidth = R * .08; g.strokeStyle = 'rgb(160,110,40)'; g.stroke();
  const left = clamp(s / 60); g.strokeStyle = left > .25 ? 'rgba(80,170,90,.9)' : 'rgba(220,60,50,.95)'; g.lineWidth = R * .14; g.beginPath(); g.arc(cx, cy, R * .8, -PI / 2, -PI / 2 + left * TAU); g.stroke();
  g.fillStyle = 'rgb(40,30,30)'; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; g.beginPath(); g.arc(cx + Math.sin(a) * R * .92, cy - Math.cos(a) * R * .92, R * .035, 0, TAU); g.fill(); }
  g.font = `700 ${R * .42}px "Space Mono", monospace`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(Math.max(0, Math.ceil(s))).padStart(2, '0'), cx, cy + R * .05);
  const a = (1 - left) * TAU; g.strokeStyle = 'rgb(200,40,40)'; g.lineWidth = R * .05; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.sin(a) * R * .74, cy - Math.cos(a) * R * .74); g.stroke();
  g.fillStyle = 'rgb(200,40,40)'; g.beginPath(); g.arc(cx, cy, R * .07, 0, TAU); g.fill(); g.restore();
}
/* =========================== LA CAJA DE EFECTOS =========================== */
/* haz de luz volumétrico de A a B (mundo), ancho w0 en el foco y w1 en el destino (cm); polvo dentro y, si o.pool, la mancha en el suelo */
function teBeam(t, A, B, col, a, o = {}) {
  /* si el foco está detrás de la cámara (la cabina vista desde la platea), el haz empieza 300u delante de ella, con su ancho y su brillo de ese punto: si no, cubre la pantalla de leche */
  if (a < .01) return; let P = A, uc = 0; if (A[2] - CAM.z < 300) { uc = (300 + CAM.z - A[2]) / (B[2] - A[2]); if (uc >= 1) return; P = [lerp(A[0], B[0], uc), lerp(A[1], B[1], uc), lerp(A[2], B[2], uc)]; }
  const p = toPx(PJ(...P)), q = toPx(PJ(...B)), w0 = lerp(o.w0 ?? 14, o.w1 ?? 120, uc) * PS(P[2]) * U, w1 = (o.w1 ?? 120) * PS(B[2]) * U, dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
  const g = ctx.createLinearGradient(p[0], p[1], q[0], q[1]); g.addColorStop(0, `rgba(${col},${(uc ? 0 : .5) * a})`); g.addColorStop(.25, `rgba(${col},${.22 * a})`); g.addColorStop(1, `rgba(${col},${.08 * a})`); ctx.fillStyle = g;
  ctx.beginPath(); ctx.moveTo(p[0] + nx * w0, p[1] + ny * w0); ctx.lineTo(q[0] + nx * w1, q[1] + ny * w1); ctx.lineTo(q[0] - nx * w1, q[1] - ny * w1); ctx.lineTo(p[0] - nx * w0, p[1] - ny * w0); ctx.closePath(); ctx.fill();
  /* el núcleo, más estrecho y brillante */
  ctx.fillStyle = `rgba(${col},${.12 * a})`; ctx.beginPath(); ctx.moveTo(p[0] + nx * w0 * .4, p[1] + ny * w0 * .4); ctx.lineTo(q[0] + nx * w1 * .35, q[1] + ny * w1 * .35); ctx.lineTo(q[0] - nx * w1 * .35, q[1] - ny * w1 * .35); ctx.lineTo(p[0] - nx * w0 * .4, p[1] - ny * w0 * .4); ctx.closePath(); ctx.fill();
  /* polvo que flota dentro del haz */
  if (o.dust !== false) for (let i = 0; i < 14; i++) { const u = (hsh(i, 1) + t * .03 * (1 + hsh(i, 2))) % 1, side = (hsh(i, 3) - .5) * 1.6, ww = lerp(w0, w1, u), x = p[0] + dx * u + nx * ww * side + Math.sin(t + i) * 2, y = p[1] + dy * u + ny * ww * side; ctx.fillStyle = `rgba(${col},${.5 * a * Math.sin(u * PI)})`; ctx.fillRect(x, y, 1.6 * U, 1.6 * U); }
  /* el foco: un punto blanco y su destello */
  if (!uc) { const r = Math.max(3, w0 * 1.6); const fg = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], r * 3); fg.addColorStop(0, `rgba(255,255,255,${.9 * a})`); fg.addColorStop(.3, `rgba(${col},${.5 * a})`); fg.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = fg; ctx.fillRect(p[0] - r * 3, p[1] - r * 3, r * 6, r * 6); }
  ctx.restore(); T0();
  if (o.pool) tePool(B[0], B[2], o.pool, col, a * .9, B[1]);
}
/* mancha de luz en el suelo (y), con borde suave: tres elipses superpuestas en «lighter»; abre también la oscuridad de la sala */
function tePool(x, z, r, col, a, y = TE.SY) {
  if (a < .01) return; ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [k, al] of [[1.25, .12], [1, .16], [.7, .2]]) { const P = poly3(teEll(x, z, r * k, r * k * .55, y - .5, 28)); if (P) { ctx.fillStyle = `rgba(${col},${al * a})`; ctx.fill(P); } }
  ctx.restore(); const c = PJ(x, y, z); teHole(c[0], c[1], r * 1.6 * PS(z), a);
}
/* el cañón de seguimiento: desde la cabina del fondo de la sala hasta el artista (x, z, radio r) */
function teFollow(t, x, z, r, a, col = '255,250,236', y = TE.SY) { teBeam(t, [0, -900, -260], [x, y - 60, z], col, a * .8, { w0: 10, w1: r * .9, dust: true }); tePool(x, z, r, col, a, y); }
/* las cabezas móviles de la vara delantera: pan/tilt en función del tiempo; mode = 'barrido' | 'abanico' | 'centro' | 'publico' */
function teMovers(t, k, mode = 'barrido', cols = ['255,90,160', '90,200,255', '255,220,90', '150,255,140', '200,120,255', '255,140,60']) {
  if (k < .01) return; const n = 6;
  for (let i = 0; i < n; i++) { const x0 = -900 + i * 360, A = [x0, -860, TE.TRUSS[0]], ph = t * 1.3 + i * .9; let tx, tz, ty = TE.SY;
    if (mode === 'abanico') { tx = x0 * 1.6 + Math.sin(ph) * 200; tz = 1500; } else if (mode === 'centro') { tx = Math.sin(ph * .5) * 80; tz = 2000; } else if (mode === 'publico') { tx = x0 * 1.4 + Math.sin(ph) * 500; tz = 300 + (i % 3) * 300; ty = -100; } else { tx = Math.sin(ph) * 800; tz = 1700 + Math.cos(ph * .7) * 500; }
    teBeam(t, A, [tx, ty, tz], cols[i % cols.length], k * .85, { w0: 10, w1: 110, pool: mode === 'publico' ? 0 : 120 }); }
}
/* láseres en abanico desde un punto del escenario hacia la sala (en px) */
function teLasers(t, k, o = {}) {
  if (k < .01) return; const src = toPx(PJ(o.x ?? 0, o.y ?? -700, o.z ?? 2650)), n = o.n ?? 14, col = o.col || '120,255,180';
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const a = (i / (n - 1) - .5) * (o.spread ?? 2.2) + Math.sin(t * (o.speed ?? 1.4)) * .35 + PI / 2, L = W * 1.2, ex = src[0] + Math.cos(a) * L, ey = src[1] + Math.sin(a) * L * .6 + H * .2;
    const cc = o.rainbow ? `hsl(${(i * 26 + t * 90) % 360},100%,62%)` : `rgba(${col},1)`; ctx.globalAlpha = k * (.35 + .25 * Math.sin(t * 9 + i)); ctx.strokeStyle = cc; ctx.lineWidth = 1.2 * U; ctx.beginPath(); ctx.moveTo(src[0], src[1]); ctx.lineTo(ex, ey); ctx.stroke(); ctx.globalAlpha *= .3; ctx.lineWidth = 5 * U; ctx.stroke(); }
  ctx.globalAlpha = k; const g = ctx.createRadialGradient(src[0], src[1], 0, src[0], src[1], 30 * U); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(src[0] - 30 * U, src[1] - 30 * U, 60 * U, 60 * U);
  ctx.restore(); T0();
}
/* la bola de espejos: esfera de facetas que gira y manchitas de luz que barren toda la pantalla */
function teMirror(t, k, x = 0, y = -980, z = 1250) {
  if (k < .01 || z - CAM.z < 40) return; const c = toPx(PJ(x, y, z)), R = 70 * PS(z) * U;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = k; ctx.strokeStyle = 'rgb(160,160,170)'; ctx.lineWidth = Math.max(1, U); ctx.beginPath(); ctx.moveTo(c[0], c[1] - R); ctx.lineTo(c[0], c[1] - R - H); ctx.stroke();
  ctx.save(); ctx.beginPath(); ctx.arc(c[0], c[1], R, 0, TAU); ctx.clip(); ctx.fillStyle = 'rgb(120,124,140)'; ctx.fillRect(c[0] - R, c[1] - R, 2 * R, 2 * R);
  const f = Math.max(2, R / 7); for (let yy = -R; yy < R; yy += f) for (let xx = -R; xx < R; xx += f) { const v = hsh(Math.floor((xx + t * 40 * U) / f), Math.floor(yy / f)); ctx.fillStyle = `rgb(${150 + v * 105 | 0},${150 + v * 105 | 0},${170 + v * 85 | 0})`; ctx.fillRect(c[0] + xx + 1, c[1] + yy + 1, f - 2, f - 2); }
  const sh = ctx.createRadialGradient(c[0] - R * .3, c[1] - R * .3, R * .1, c[0], c[1], R); sh.addColorStop(0, 'rgba(255,255,255,.4)'); sh.addColorStop(1, 'rgba(0,0,0,.5)'); ctx.fillStyle = sh; ctx.fillRect(c[0] - R, c[1] - R, 2 * R, 2 * R); ctx.restore();
  ctx.globalCompositeOperation = 'lighter'; for (let i = 0; i < 90; i++) { const a = hsh(i, 1) * TAU + t * .5, d = hsh(i, 2), x2 = W / 2 + Math.cos(a) * W * .9 * d, y2 = H * .45 + Math.sin(a * 1.3) * H * .7 * d, s = (2 + hsh(i, 3) * 3) * U;
    ctx.fillStyle = `rgba(${['255,255,255', '255,200,230', '200,230,255'][i % 3]},${.6 * Math.abs(Math.sin(t * 2 + i))})`; ctx.fillRect(x2, y2, s * 2, s); }
  ctx.restore(); T0();
}
/* confeti en el mundo: n papelitos caen desde y0 sobre el rectángulo (x0…x1, z0…z1) a partir de t0; brillan al girar */
function teConfetti(t, t0, o = {}) {
  if (t < t0) return; const n = o.n ?? 220, x0 = o.x0 ?? -1000, x1 = o.x1 ?? 1000, z0 = o.z0 ?? 1450, z1 = o.z1 ?? 2400, y0 = o.y0 ?? -950, floor = o.floor ?? TE.SY;
  for (let i = 0; i < n; i++) { const st = t0 + hsh(i, 11) * (o.spread ?? 2), a = t - st; if (a < 0) continue; const x = lerp(x0, x1, hsh(i, 12)) + Math.sin(a * 1.6 + i) * 40, z = lerp(z0, z1, hsh(i, 13)), y = Math.min(floor - 1, y0 + a * (110 + hsh(i, 14) * 70)); if (z - CAM.z < 30) continue;
    const p = PJ(x, y, z), s = PS(z), flip = Math.abs(Math.sin(a * 6 + i)), w = 7 * s * (y >= floor - 1 ? 1 : flip + .2), h = 4 * s; ctx.fillStyle = ['rgb(255,90,130)', 'rgb(255,214,80)', 'rgb(90,200,255)', 'rgb(140,240,140)', 'rgb(220,140,255)', 'rgb(255,255,255)'][i % 6]; ctx.globalAlpha = y >= floor - 1 ? .8 : 1; ctx.fillRect(p[0] - w / 2, p[1] - h / 2, w, h); }
  ctx.globalAlpha = 1;
}
/* fuente de chispas frías en (x, z) del escenario, encendida de t0 a t0 + dur (en px, aditiva) */
function teSparks(t, t0, x, z, dur = 3, h = 300) {
  const a = t - t0; if (a < 0 || a > dur + 1.2 || z - CAM.z < 30) return; const base = toPx(PJ(x, TE.SY, z)), s = PS(z) * U, k = a < dur ? 1 : 1 - (a - dur) / 1.2;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 90; i++) { const life = .7 + hsh(i, 1) * .6, ph = ((a + hsh(i, 2) * life) % life) / life, vx = (hsh(i, 3) - .5) * 120, vy = h * (.8 + hsh(i, 4) * .4), x2 = base[0] + vx * ph * s, y2 = base[1] - (vy * ph - 260 * ph * ph) * s * 1.6;
    ctx.fillStyle = `rgba(255,${200 + hsh(i, 5) * 55 | 0},${120 + hsh(i, 6) * 100 | 0},${k * (1 - ph)})`; ctx.fillRect(x2, y2, 2.2 * U, 2.2 * U); }
  const g = ctx.createRadialGradient(base[0], base[1], 0, base[0], base[1], 60 * s); g.addColorStop(0, `rgba(255,230,160,${.7 * k})`); g.addColorStop(1, 'rgba(255,200,100,0)'); ctx.fillStyle = g; ctx.fillRect(base[0] - 60 * s, base[1] - 60 * s, 120 * s, 120 * s);
  ctx.restore(); T0(); const c = PJ(x, TE.SY - 80, z); teHole(c[0], c[1], 260 * PS(z), k); LGT(c[0], c[1], 300 * PS(z), '255,200,120', .4 * k);
}
/* columna de fuego (el flambeado de Teo, la pirotecnia): de t0 a t0 + dur, altura h */
function teFire(t, t0, x, z, dur = 1.2, h = 420, y = TE.SY) {
  const a = t - t0; if (a < 0 || a > dur + .6 || z - CAM.z < 30) return; const k = a < .15 ? a / .15 : a < dur ? 1 : 1 - (a - dur) / .6, base = toPx(PJ(x, y, z)), s = PS(z) * U, HH = h * s * (.7 + .3 * k);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) { const ph = (t * 2.2 + hsh(i, 1)) % 1, xx = base[0] + Math.sin(t * 9 + i) * 14 * s * (1 - ph) + (hsh(i, 2) - .5) * 40 * s * ph, yy = base[1] - ph * HH, r = (50 - 30 * ph) * s;
    const g = ctx.createRadialGradient(xx, yy, 0, xx, yy, r); g.addColorStop(0, `rgba(255,${240 - ph * 120 | 0},${160 - ph * 140 | 0},${.5 * k * (1 - ph)})`); g.addColorStop(1, 'rgba(255,80,0,0)'); ctx.fillStyle = g; ctx.fillRect(xx - r, yy - r, 2 * r, 2 * r); }
  ctx.restore(); T0(); const c = PJ(x, y - h * .4, z); teHole(c[0], c[1], h * 1.4 * PS(z), k); LGT(c[0], c[1], h * 1.6 * PS(z), '255,150,60', .7 * k);
}
/* humo bajo sobre el escenario (pre-desenfocado en la carga; aquí solo se pega) */
function teFog(t, k, y = TE.SY, z0 = 1450, z1 = 2600) {
  /* va a la cola por profundidad (antes de flush): pintado encima de todo, tapaba al público de las primeras filas */
  if (k < .01) return; for (let i = 0; i < 10; i++) { const z = lerp(z1, z0, i / 9), x = ((hsh(i, 1) * 2600 + t * (20 + hsh(i, 2) * 30)) % 2600) - 1300; put(z, () => { bill(TEX.fog, x, y + 10, z, { a: k * .3, k: 1.4 + hsh(i, 3) }); ctx.globalAlpha = 1; }); }
}
/* serpentinas que caen enroscándose (en px), de t0 a t0 + 4 */
function teStreamers(t, t0, n = 26) { const a = t - t0; if (a < 0 || a > 6) return; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.lineWidth = 3 * U; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x0 = hsh(i, 1) * W, y0 = -40 * U + a * (160 + hsh(i, 2) * 120) * U - 300 * U * hsh(i, 3); if (y0 < -200 * U) continue; ctx.strokeStyle = ['rgb(255,90,130)', 'rgb(255,214,80)', 'rgb(90,200,255)', 'rgb(140,240,140)'][i % 4]; ctx.globalAlpha = Math.min(1, (6 - a) / 1.5);
    ctx.beginPath(); for (let k = 0; k < 14; k++) { const yy = y0 - k * 12 * U, xx = x0 + Math.sin(k * .8 + a * 4 + i) * 14 * U; k ? ctx.lineTo(xx, yy) : ctx.moveTo(xx, yy); } ctx.stroke(); }
  ctx.restore(); T0(); }
/* ---------- la oscuridad de la sala: un velo con agujeros donde hay luz (a media resolución) ---------- */
const TEV = { c: null, g: null, holes: [], rects: [] };
const teHole = (x, y, r, k) => { if (k > .01 && r > .5) TEV.holes.push([x, y, r, k]); };
const teHoleRect = (x0, y0, x1, y1, k, soft = 40) => { if (k > .01) TEV.rects.push([x0, y0, x1, y1, k, soft]); };
function teVeil(a, col = [10, 8, 16]) {
  const holes = TEV.holes, rects = TEV.rects; TEV.holes = []; TEV.rects = []; if (a <= .005) return;
  const w = Math.ceil(W / 2), h = Math.ceil(H / 2); if (!TEV.c || TEV.c.width !== w || TEV.c.height !== h) { TEV.c = mk(w, h); TEV.g = TEV.c.getContext('2d'); }
  const g = TEV.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.globalAlpha = 1; g.fillStyle = cssc(col); g.fillRect(0, 0, w, h);
  g.setTransform(U / 2, 0, 0, U / 2, W / 4 + SHX / 2, H / 4 + SHY / 2); g.globalCompositeOperation = 'destination-out';
  for (const [x0, y0, x1, y1, k, soft] of rects) { for (let i = 0; i < 4; i++) { const e = soft * (1 - i / 4); g.globalAlpha = clamp(k) * .3; g.fillStyle = '#000'; g.fillRect(x0 - e, y0 - e, x1 - x0 + 2 * e, y1 - y0 + 2 * e); } }
  for (const [x, y, r, k] of holes) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(0,0,0,${clamp(k)})`); gr.addColorStop(.35, `rgba(0,0,0,${clamp(k) * .8})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = 1; g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = clamp(a); ctx.drawImage(TEV.c, 0, 0, W, H); ctx.restore(); T0();
}
/* ---------- piezas del escenario ---------- */
/* una hoja del telón (side −1 izquierda, 1 derecha) abierta u (0…1): se recoge hacia su lado formando pliegues más apretados */
function teCurtainHalf(t, side, u, lit) {
  const z = TE.CZ, inner = lerp(0, side * (TE.PX - 170), u), outer = side * (TE.PX + 40), x0 = Math.min(inner, outer), x1 = Math.max(inner, outer), r = teRect(x0, TE.PT + 20, x1, TE.SY, z); if (r[2] < 1) return;
  const [rx, ry, rw, rh] = r.map(v => v);
  ctx.drawImage(TEX.velvet.c, rx, ry, rw, rh);
  const n = Math.round(lerp(14, 9, u)), g = ctx.createLinearGradient(rx, 0, rx + rw, 0), sway = Math.sin(t * 1.3) * .08 + (u > 0 && u < 1 ? Math.sin(t * 7) * .15 : 0);
  for (let k = 0; k <= n * 2; k++) { const f = k / (n * 2), v = .5 + .5 * Math.sin(f * n * TAU + sway * TAU + side); g.addColorStop(f, `rgba(${v > .5 ? '255,140,150' : '20,0,8'},${Math.abs(v - .5) * (v > .5 ? .35 : .9)})`); }
  ctx.fillStyle = g; ctx.fillRect(rx, ry, rw, rh);
  /* luz de las candilejas desde abajo y sombra arriba */
  const vg = ctx.createLinearGradient(0, ry, 0, ry + rh); vg.addColorStop(0, 'rgba(0,0,0,.45)'); vg.addColorStop(.7, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(255,200,130,${.25 * lit})`); ctx.fillStyle = vg; ctx.fillRect(rx, ry, rw, rh);
  /* el fleco dorado del bajo */
  const f = teRect(x0, TE.SY - 16, x1, TE.SY, z - 1); ctx.fillStyle = 'rgb(214,170,80)'; ctx.fillRect(f[0], f[1], f[2], f[3] * .4); ctx.fillStyle = 'rgba(214,170,80,.8)'; for (let x = f[0]; x < f[0] + f[2]; x += Math.max(2, 3 * U)) ctx.fillRect(x, f[1] + f[3] * .4, Math.max(1, U), f[3] * .6);
}
function teValance(t) {
  const z = TE.CZ - 6, r = teRect(-TE.PX - 30, TE.PT - 10, TE.PX + 30, TE.PT + 110, z); ctx.drawImage(TEX.velvet.c, r[0], r[1], r[2], r[3]);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(r[0], r[1], r[2], r[3] * .3);
  /* los drapeados (cinco ondas) con su ribete y borlas */
  const n = 6, sw = r[2] / n; for (let i = 0; i < n; i++) { const x = r[0] + i * sw; ctx.fillStyle = 'rgb(150,20,34)'; ctx.beginPath(); ctx.moveTo(x, r[1] + r[3] * .7); ctx.quadraticCurveTo(x + sw / 2, r[1] + r[3] * 1.35, x + sw, r[1] + r[3] * .7); ctx.lineTo(x + sw, r[1]); ctx.lineTo(x, r[1]); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgb(214,170,80)'; ctx.lineWidth = Math.max(1, 3 * U * PS(z)); ctx.beginPath(); ctx.moveTo(x, r[1] + r[3] * .7); ctx.quadraticCurveTo(x + sw / 2, r[1] + r[3] * 1.35, x + sw, r[1] + r[3] * .7); ctx.stroke();
    ctx.fillStyle = 'rgb(214,170,80)'; ctx.beginPath(); ctx.ellipse(x, r[1] + r[3] * .78, 5 * U * PS(z), 12 * U * PS(z), 0, 0, TAU); ctx.fill(); }
}
/* bombillas de marquesina alrededor del hueco; las encendidas corren (chase) */
function teMarquee(t, k, chase) {
  if (k < .01) return; const z = TE.CZ - 24, pts = []; for (let x = -TE.PX; x <= TE.PX; x += 50) pts.push([x, TE.PT - 22]); for (let y = TE.PT; y <= TE.SY - 40; y += 50) { pts.push([-TE.PX - 22, y]); pts.push([TE.PX + 22, y]); }
  const s = PS(z); pts.forEach(([x, y], i) => { const on = chase ? (i + Math.floor(t * 10)) % 3 === 0 : true, p = PJ(x, y, z), R = 7 * s; ctx.fillStyle = on ? `rgba(255,244,210,${k})` : `rgba(160,110,60,${.6 * k})`; ctx.beginPath(); ctx.arc(p[0], p[1], R, 0, TAU); ctx.fill(); if (on) LGF(p[0], p[1], 40 * s, '255,214,140', .3 * k); });
}
function teFootlights(t, k) {
  const z = TE.ZS - 4, s = PS(z); const a = PJ(-TE.PX, TE.SY, z), b = PJ(TE.PX, TE.SY + 14, z); ctx.fillStyle = 'rgb(40,32,30)'; ctx.fillRect(a[0], a[1] - 6 * s, b[0] - a[0], 10 * s);
  for (let x = -TE.PX + 40; x < TE.PX; x += 80) { const p = PJ(x, TE.SY - 4, z); ctx.fillStyle = `rgba(255,${220 + 30 * k | 0},${160 + 60 * k | 0},${.4 + .6 * k})`; ctx.beginPath(); ctx.ellipse(p[0], p[1], 14 * s, 5 * s, 0, PI, 0); ctx.fill();
    if (k > .02) { LGT(p[0], p[1] - 60 * s, 200 * s, '255,210,150', .18 * k); teHole(p[0], p[1] - 80 * s, 240 * s, .6 * k); } }
}
function teApplause(t, v) {
  const z = TE.CZ - 26, x = -1120, n = 12, s = PS(z); const top = PJ(x, -860, z), bot = PJ(x, -260, z); ctx.fillStyle = 'rgb(40,30,30)'; ctx.fillRect(top[0] - 34 * s, top[1] - 40 * s, 68 * s, bot[1] - top[1] + 60 * s);
  ctx.fillStyle = 'rgb(250,236,200)'; ctx.font = `${Math.max(4, 18 * s)}px "Bebas Neue", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('APLAUSÓMETRO', top[0], top[1] - 24 * s);
  for (let i = 0; i < n; i++) { const y = lerp(bot[1], top[1], (i + .5) / n), on = v * n > i, col = i < 6 ? [90, 220, 120] : i < 10 ? [255, 210, 70] : [255, 70, 60], hh = (bot[1] - top[1]) / n * .7; ctx.fillStyle = on ? cssc(col) : 'rgba(255,255,255,.08)'; ctx.fillRect(top[0] - 22 * s, y - hh / 2, 44 * s, hh); if (on) LGF(top[0], y, 40 * s, col.join(','), .25); }
}
/* las varas de focos: celosía, PAR colgados con su lente encendida y las cabezas móviles encima */
function teTruss(t, z, lit) {
  const a = PJ(-1150, -880, z), b = PJ(1150, -840, z), s = PS(z); ctx.strokeStyle = 'rgb(150,150,160)'; ctx.lineWidth = Math.max(1, 3 * s); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.beginPath(); for (let x = a[0], i = 0; x < b[0]; x += 30 * s, i++) { ctx.moveTo(x, i % 2 ? a[1] : b[1]); ctx.lineTo(x + 30 * s, i % 2 ? b[1] : a[1]); } ctx.stroke();
  for (let x = -1050; x <= 1050; x += 150) { const p = PJ(x, -830, z); ctx.fillStyle = 'rgb(30,30,36)'; ctx.fillRect(p[0] - 12 * s, p[1], 24 * s, 34 * s); const on = lit ? lit(x) : null; if (on) { ctx.fillStyle = `rgba(${on},1)`; ctx.beginPath(); ctx.ellipse(p[0], p[1] + 34 * s, 10 * s, 4 * s, 0, 0, TAU); ctx.fill(); LGF(p[0], p[1] + 34 * s, 50 * s, on, .4); } }
}
function teLegs() { for (const z of TE.LEGS) for (const sx of [-1, 1]) put(z, () => { const r = teRect(sx < 0 ? -1350 : TE.PX - 40, TE.PT, sx < 0 ? -TE.PX + 40 : 1350, TE.SY, z); ctx.fillStyle = 'rgb(16,14,18)'; ctx.fillRect(...r); ctx.fillStyle = 'rgba(255,255,255,.04)'; for (let x = r[0]; x < r[0] + r[2]; x += 8 * U) ctx.fillRect(x, r[1], 2 * U, r[3]); });
  for (const z of TE.LEGS) put(z + 1, () => { const r = teRect(-1350, TE.PT - 300, 1350, TE.PT + 60, z); ctx.fillStyle = 'rgb(14,12,16)'; ctx.fillRect(...r); }); }
/* la luz fantasma: una bombilla desnuda en su pie, en el centro del escenario */
function teGhostLight(t, x = 0, z = 1800, k = 1) { const b = PJ(x, TE.SY, z), top = PJ(x, TE.SY - 170, z), s = PS(z); ctx.fillStyle = 'rgb(40,40,46)'; ctx.fillRect(b[0] - 18 * s, b[1] - 4 * s, 36 * s, 6 * s); ctx.fillRect(b[0] - 2 * s, top[1], 4 * s, b[1] - top[1]);
  ctx.strokeStyle = 'rgb(60,60,66)'; ctx.lineWidth = Math.max(1, 1.5 * s); ctx.beginPath(); for (let i = 0; i < 6; i++) { ctx.moveTo(top[0] - 12 * s, top[1] - 8 * s - i * 6 * s); ctx.lineTo(top[0] + 12 * s, top[1] - 8 * s - i * 6 * s); } ctx.stroke();
  ctx.fillStyle = `rgba(255,236,190,${.3 + .7 * k})`; ctx.beginPath(); ctx.ellipse(top[0], top[1] - 22 * s, 9 * s, 12 * s, 0, 0, TAU); ctx.fill();
  if (k > .02) { teHole(top[0], top[1], 700 * s, k); LGT(top[0], top[1], 600 * s, '255,220,160', .55 * k); LGF(top[0], top[1] - 22 * s, 60 * s, '255,240,200', .6 * k); } }
/* los palcos de un lado (sx −1 izquierda / 1 derecha): fondo, gente (o.boxPeople), antepecho dorado con cortinas */
function teBoxes(t, sx, people) {
  const B = TE.BOX, x = sx * B.x;
  for (const ys of B.ys) put(B.z0 + 1, () => {
    vplane(TEX.wallS, sx < 0 ? [-TE.HX, B.z1] : [TE.HX, B.z0], sx < 0 ? [-TE.HX, B.z0] : [TE.HX, B.z1], ys - 330, ys);
    if (people) people(ys, sx);
    const F = poly3([[x, ys - 110, B.z0], [x, ys - 110, B.z1], [x, ys + 20, B.z1], [x, ys + 20, B.z0]]); if (F) { ctx.fillStyle = 'rgb(176,128,56)'; ctx.fill(F); }
    const F2 = poly3([[x, ys - 95, B.z0 + 10], [x, ys - 95, B.z1 - 10], [x, ys + 5, B.z1 - 10], [x, ys + 5, B.z0 + 10]]); if (F2) { ctx.fillStyle = 'rgb(120,26,38)'; ctx.fill(F2); }
    for (let z = B.z0 + 40; z < B.z1; z += 60) { const p = PJ(x, ys - 50, z); ctx.fillStyle = 'rgba(214,170,80,.8)'; ctx.beginPath(); ctx.arc(p[0], p[1], 6 * PS(z), 0, TAU); ctx.fill(); }
    for (const z of [B.z0, (B.z0 + B.z1) / 2, B.z1]) { const a = PJ(x, ys - 330, z), b = PJ(x, ys + 20, z); ctx.fillStyle = 'rgb(196,150,70)'; ctx.fillRect(a[0] - 8 * PS(z), a[1], 16 * PS(z), b[1] - a[1]); }
    for (const [za, zb] of [[B.z0, B.z0 + 70], [B.z1 - 70, B.z1]]) { const C = poly3([[x, ys - 330, za], [x, ys - 330, zb], [x, ys - 120, sx < 0 ? za : zb], [x, ys - 120, sx < 0 ? za : zb]]); if (C) { ctx.fillStyle = 'rgb(140,22,36)'; ctx.fill(C); } }
  });
}
/* =========================== LA VISTA HACIA EL ESCENARIO =========================== */
function drawTeatro(t, o = {}) {
  lightsBegin(); T0(); TEV.holes = []; TEV.rects = [];
  const cur = clamp(o.curtain ?? 0), house = clamp(o.house ?? 1), wash = o.wash || { col: [255, 236, 210], k: .8 };
  /* la sala: techo, paredes, suelo */
  hplane(TEX.ceil, -TE.HX, TE.HX, TE.ZBACK, TE.ZS, TE.CEIL);
  vplane(TEX.wall, [-TE.HX, TE.ZBACK], [-TE.HX, TE.ZS], TE.CEIL, 0); vplane(TEX.wall, [TE.HX, TE.ZS], [TE.HX, TE.ZBACK], TE.CEIL, 0);
  hplane(TEX.carpet, -TE.HX, TE.HX, TE.ZBACK, TE.PIT.z0, 0);
  /* el escenario por dentro (fondo): suelo de tablas, pared negra, pantalla, varas, patas */
  vplane(TEX.black, [-1400, TE.ZB + 10], [1400, TE.ZB + 10], TE.PT - 300, TE.SY);
  hplane(TEX.boards, -1400, 1400, TE.ZS, TE.ZB + 10, TE.SY);
  { const C = TE.CYC, r = teRect(C.x0, C.y0, C.x1, C.y1, TE.ZB); const T = TEX.scr; T.g.save(); T.g.setTransform(T.d, 0, 0, T.d, 0, 0); if (o.screenK) { T.g.heartK = o.screenK.heart; T.g.clockS = o.screenK.clock; } teScreen(t, o.screen ?? 'off', T.g, T.w, T.h); T.g.restore();
    ctx.drawImage(T.c, r[0], r[1], r[2], r[3]); ctx.strokeStyle = 'rgb(30,30,34)'; ctx.lineWidth = Math.max(1, 6 * PS(TE.ZB)); ctx.strokeRect(r[0], r[1], r[2], r[3]);
    if ((o.screen ?? 'off') !== 'off') { teHoleRect(r[0], r[1], r[0] + r[2], r[1] + r[3], .85, 10); LGT(r[0] + r[2] / 2, r[1] + r[3] * .7, r[2] * .55, o.screenGlow || '200,180,255', .35); } }
  for (const z of TE.TRUSS) put(z, () => teTruss(t, z, o.truss ? x => o.truss(x, z) : null));
  teLegs();
  /* la luz general del escenario: el hueco de la embocadura se abre en el velo según el telón y la luz */
  { const r = teRect(-TE.PX, TE.PT, TE.PX, TE.SY + 10, TE.ZB - 300); const k = clamp(wash.k) * (.35 + .65 * cur); teHoleRect(r[0], r[1], r[0] + r[2], r[1] + r[3], k, 60);
    if (k > .02) { const c = PJ(0, TE.SY - 300, 1900); LGT(c[0], c[1], 1200 * PS(1900), wash.col.join(','), .25 * k); } }
  for (const [x, z, r, col, k] of o.spots || []) tePool(x, z, r, col, k);
  /* el telón, la bambalina, el proscenio y las candilejas, la embocadura */
  put(TE.CZ, () => { teCurtainHalf(t, -1, cur, o.foot ?? 1); teCurtainHalf(t, 1, cur, o.foot ?? 1); });
  put(TE.CZ - 6, () => teValance(t));
  put(TE.ZS - 2, () => { vplane(TEX.black, [-TE.PX, TE.ZS - 3], [TE.PX, TE.ZS - 3], TE.SY, TE.PIT.y); const a = PJ(-TE.PX, TE.SY + 6, TE.ZS - 4), b = PJ(TE.PX, TE.SY + 12, TE.ZS - 4); ctx.fillStyle = 'rgb(196,150,70)'; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); teFootlights(t, o.foot ?? 1); });
  put(TE.ZS - 20, () => { bill(TEX.frame, 0, 0, TE.ZS - 20); teMarquee(t, o.marquee ?? 1, o.chase ?? true); teApplause(t, o.applause ?? 0);
    if (o.clock !== undefined && o.clock !== null) { const c = toPx(PJ(TE.CLOCK.x, TE.CLOCK.y, TE.ZS - 22)), R = TE.CLOCK.r * PS(TE.ZS - 22) * U; ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); teClockFace(ctx, c[0], c[1], R, o.clock, t); ctx.restore(); T0(); const q = PJ(TE.CLOCK.x, TE.CLOCK.y, TE.ZS - 22); teHole(q[0], q[1], R / U * 2, .9); LGF(q[0], q[1], R / U * 2.4, '255,240,200', .25); } });
  vplane(TEX.wallS, [-TE.HX, TE.ZS - 21], [-1320, TE.ZS - 21], TE.CEIL, 0); vplane(TEX.wallS, [1320, TE.ZS - 21], [TE.HX, TE.ZS - 21], TE.CEIL, 0);
  /* el foso: fondo oscuro, el piano, los atriles con su lucecita y la barandilla con su faldón */
  put(TE.PIT.z1 - 1, () => { hplane(TEX.black, -TE.PX - 100, TE.PX + 100, TE.PIT.z0, TE.PIT.z1, TE.PIT.y); });
  if (o.piano && typeof drawPiano === 'function') put(o.piano.z, () => drawPiano(t, o.piano));
  for (const x of [-200, 150, 420]) put(1250, () => { const p = PJ(x, -40, 1250), s = PS(1250); ctx.fillStyle = 'rgb(30,30,34)'; ctx.fillRect(p[0] - 1.5 * s, p[1], 3 * s, 100 * s); ctx.fillRect(p[0] - 22 * s, p[1] - 4 * s, 44 * s, 28 * s); LGT(p[0], p[1], 90 * s, '255,230,170', .4); teHole(p[0], p[1], 120 * s, .5); });
  put(TE.PIT.z0 - 5, () => { const a = PJ(-TE.PX - 120, -90, TE.PIT.z0 - 5), b = PJ(TE.PX + 120, 0, TE.PIT.z0 - 5), s = PS(TE.PIT.z0); ctx.fillStyle = 'rgb(110,22,34)'; ctx.fillRect(a[0], a[1] + 8 * s, b[0] - a[0], b[1] - a[1] - 8 * s); ctx.fillStyle = 'rgb(214,170,80)'; ctx.fillRect(a[0], a[1], b[0] - a[0], 7 * s); for (let x = -TE.PX - 120; x <= TE.PX + 120; x += 140) { const p = PJ(x, -90, TE.PIT.z0 - 5); ctx.fillRect(p[0] - 3 * s, p[1], 6 * s, b[1] - p[1]); } });
  /* la mesa del jurado */
  put(TE.JURY.z, () => { const J = TE.JURY; if (o.jury) o.jury(); box3({ x0: J.x0, x1: J.x1, y0: -78, y1: 0, z0: J.z, z1: J.z + 60 }, { front: [60, 30, 30], top: [110, 70, 50], right: [50, 26, 26] });
    const p = PJ((J.x0 + J.x1) / 2, -40, J.z), s = PS(J.z); ctx.fillStyle = 'rgb(214,170,80)'; ctx.fillRect(p[0] - 70 * s, p[1] - 14 * s, 140 * s, 28 * s); ctx.fillStyle = 'rgb(60,30,30)'; ctx.font = `${Math.max(4, 22 * s)}px "Bebas Neue", sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('JURADO', p[0], p[1] + 1 * s);
    for (const x of [J.x0 + 70, (J.x0 + J.x1) / 2, J.x1 - 70]) { const l = PJ(x + 30, -100, J.z + 20); ctx.fillStyle = 'rgb(214,170,80)'; ctx.fillRect(l[0] - 2 * s, l[1], 4 * s, 22 * s); ctx.fillStyle = 'rgb(40,120,60)'; ctx.beginPath(); ctx.ellipse(l[0], l[1], 12 * s, 6 * s, 0, PI, 0); ctx.fill(); LGT(l[0], l[1] + 10 * s, 100 * s, '255,230,170', .5); teHole(l[0], l[1] + 30 * s, 150 * s, .6); } });
  /* el patio de butacas (de espaldas: siluetas) */
  const people = o.audience !== false, cheer = o.cheer ?? 0;
  for (const [ri, z] of TE.ROWS.entries()) for (const side of [-1, 1]) for (let i = 0; i < 18; i++) { const x = side * (180 + i * 74 + (ri % 2) * 20); if (Math.abs(x) > 1560) continue;
    put(z, () => { if (people && hsh(i * 7 + ri, side) < .86) { const v = Math.floor(hsh(i, ri * 3 + side) * TEX.heads.length), j = cheer > 0 ? Math.max(0, Math.sin(t * 9 + i * 1.7 + ri)) * 16 * cheer : 0; bill(TEX.heads[v], x, -80 - j, z + 6, { k: .95 }); } bill(TEX.seat, x, 0, z); }); }
  /* los palcos con su público */
  teBoxes(t, -1, o.boxPeople || ((ys, sx) => teBoxHeads(t, ys, sx, cheer))); teBoxes(t, 1, o.boxPeople || ((ys, sx) => teBoxHeads(t, ys, sx, cheer)));
  /* apliques de las paredes y la araña */
  for (const sx of [-1, 1]) for (const z of [-100, 300, 700]) put(z, () => { bill(TEX.sconce, sx * (TE.HX - 2), -330, z, { k: 1.2 }); const p = PJ(sx * (TE.HX - 20), -380, z); LGT(p[0], p[1], 260 * PS(z), '255,210,150', .7 * house); LGF(p[0], p[1], 40 * PS(z), '255,240,200', .6 * house); teHole(p[0], p[1], 280 * PS(z), house); });
  put(TE.CHAND.z, () => { bill(TEX.chand, TE.CHAND.x, TE.CHAND.y, TE.CHAND.z); const p = PJ(TE.CHAND.x, TE.CHAND.y + 160, TE.CHAND.z); LGT(p[0], p[1], 900 * PS(TE.CHAND.z), '255,220,170', .6 * house); LGF(p[0], p[1], 260 * PS(TE.CHAND.z), '255,240,210', .5 * house + .08); teHole(p[0], p[1], 700 * PS(TE.CHAND.z), .4 + .6 * house); });
  /* las señales de salida */
  for (const sx of [-1, 1]) put(0, () => { const p = PJ(sx * (TE.HX - 2), -260, 1000), s = PS(1000); ctx.fillStyle = 'rgb(40,200,110)'; ctx.fillRect(p[0] - 34 * s, p[1] - 12 * s, 68 * s, 24 * s); ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.max(4, 14 * s)}px "Space Mono", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SALIDA', p[0], p[1]); LGF(p[0], p[1], 60 * s, '60,255,140', .35); teHole(p[0], p[1], 80 * s, .7); });
  if (o.ghostLight !== undefined) put(o.ghostLight.z ?? 1800, () => teGhostLight(t, o.ghostLight.x ?? 0, o.ghostLight.z ?? 1800, o.ghostLight.k ?? 1));
  teFog(t, o.fog ?? 0);
  if (o.items) o.items(put, t);
  flush();
  /* después de lo sólido: humo, la oscuridad de la sala y lo que brilla en ella */
  if (o.fx0) o.fx0(t);
  if (o.follow) teFollow(t, ...o.follow);
  lightsComp(0);   // la luz antes que el velo: así la oscuridad de la sala también apaga su resplandor (si no, las butacas quedan lechosas)
  teVeil(lerp(.86, 0, house) * (o.dark ?? 1));
  teMovers(t, o.movers ?? 0, o.moverMode);
  if ((o.haze ?? 0) > .01) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(${(o.hazeCol || [120, 110, 160]).join(',')},${.12 * o.haze})`; ctx.fillRect(0, 0, W, H); ctx.restore(); T0(); }
  teLasers(t, o.lasers ?? 0, o.laserOpts || {});
  teMirror(t, o.mirror ?? 0);
  if (o.fx) o.fx(t);
  lightsComp(1);
}
/* público de los palcos (siluetas iluminadas por el escenario) */
function teBoxHeads(t, ys, sx, cheer) { for (let i = 0; i < 4; i++) { const z = TE.BOX.z0 + 70 + i * 100, x = sx * (TE.BOX.x + 60 + (i % 2) * 40); if (hsh(i, ys + sx) < .2) continue; const j = cheer > 0 ? Math.max(0, Math.sin(t * 9 + i * 2)) * 10 * cheer : 0; bill(TEX.heads[(i + (ys < -600 ? 3 : 0)) % TEX.heads.length], x, ys - 90 - j, z, { k: .9 }); } }
/* =========================== EL CONTRAPLANO: LA SALA VISTA DESDE EL ESCENARIO =========================== */
const TP = { ROWS: [300, 400, 500, 600, 700, 800, 900], ZW: 1300, BAL: { y: -470, z0: 980, z1: 1300 }, BOOTH: { y: -900, z: 1295 } };
const TP_POOL = ['mateo', 'ines', 'lucia', 'anselmo', 'carmen', 'ivan', 'nora', 'becario', 'clemencia', 'bruno', 'brote', 'aguada', 'rosa', 'tetera', 'teo', 'valeria'];
function drawPlatea(t, o = {}) {
  lightsBegin(); T0(); TEV.holes = []; TEV.rects = [];
  const house = clamp(o.house ?? .2), cheer = o.cheer ?? 0, stage = clamp(o.stage ?? 1);
  hplane(TEX.ceil, -TE.HX, TE.HX, 0, TP.ZW, TE.CEIL);
  vplane(TEX.wall, [-TE.HX, 0], [-TE.HX, TP.ZW], TE.CEIL, 0); vplane(TEX.wall, [TE.HX, TP.ZW], [TE.HX, 0], TE.CEIL, 0);
  vplane(TEX.wallS, [-TE.HX, TP.ZW], [TE.HX, TP.ZW], TE.CEIL, 0);
  hplane(TEX.carpet, -TE.HX, TE.HX, 0, TP.ZW, 0);
  /* las puertas del fondo con su letrero y la cabina de los cañones */
  for (const sx of [-1, 1]) { const r = teRect(sx * 1100 - 110, -260, sx * 1100 + 110, 0, TP.ZW - 2); ctx.fillStyle = 'rgb(70,30,24)'; ctx.fillRect(...r); ctx.fillStyle = 'rgb(196,150,70)'; ctx.fillRect(r[0] + r[2] / 2 - 2 * U * PS(TP.ZW), r[1], 4 * U * PS(TP.ZW), r[3]);
    const e = PJ(sx * 1100, -300, TP.ZW - 3), s = PS(TP.ZW); ctx.fillStyle = 'rgb(40,200,110)'; ctx.fillRect(e[0] - 34 * s, e[1] - 12 * s, 68 * s, 24 * s); ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.max(4, 14 * s)}px "Space Mono", monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('SALIDA', e[0], e[1]); teHole(e[0], e[1], 90 * s, .8); LGF(e[0], e[1], 60 * s, '60,255,140', .35); }
  { const r = teRect(-300, TP.BOOTH.y - 90, 300, TP.BOOTH.y + 60, TP.BOOTH.z); ctx.fillStyle = 'rgb(20,18,24)'; ctx.fillRect(...r); for (const x of [-150, 150]) { const p = PJ(x, TP.BOOTH.y, TP.BOOTH.z - 2); const k = o.followGlare ?? .7; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(p[0], p[1], 0, p[0], p[1], 90 * PS(TP.BOOTH.z)); g.addColorStop(0, `rgba(255,255,240,${k})`); g.addColorStop(1, 'rgba(255,255,240,0)'); ctx.fillStyle = g; ctx.fillRect(p[0] - 90 * PS(TP.BOOTH.z), p[1] - 90 * PS(TP.BOOTH.z), 180 * PS(TP.BOOTH.z), 180 * PS(TP.BOOTH.z)); ctx.restore(); teHole(p[0], p[1], 120 * PS(TP.BOOTH.z), k); } }
  /* el público: butacas de cara y la gente sentada (lista o.audience [[id, fila, x, f]] + relleno) */
  const seated = (id, x, z, f = {}, seed = 0) => { const c = elencoCanvas(id, { blink: blinkAt0(t, seed), happy: cheer > .3, ...f }), cell = pxCell(id, z), j = cheer > 0 ? Math.max(0, Math.sin(t * 8.5 + seed * 1.7)) * 14 * cheer : 0, [fx, fy] = pxFoot(x, 42 + j, z);
    pxBlit(c, fx, fy, cell, { flip: x > 0 }); };
  const named = new Map((o.audience || []).map(a => [a[1] + ':' + a[2], a]));
  for (const [ri, z] of TP.ROWS.entries()) for (const side of [-1, 1]) for (let i = 0; i < 16; i++) { const x = side * (180 + i * 80 + (ri % 2) * 22); if (Math.abs(x) > 1500) continue;
    put(z, () => { bill(TEX.seatF, x, 0, z); const key = ri + ':' + Math.round(x), nm = named.get(key);
      if (nm) seated(nm[0], x, z - 8, nm[3] || {}, i * 3 + ri);
      else if (o.fill !== false && hsh(i * 5 + ri, side + 9) < .82) seated(TP_POOL[Math.floor(hsh(i * 13 + ri, side) * TP_POOL.length)], x, z - 8, {}, i * 7 + ri); }); }
  /* el anfiteatro: su antepecho dorado y el público de arriba */
  put(TP.BAL.z0 - 2, () => { const B = TP.BAL; hplane(TEX.carpet, -TE.HX, TE.HX, B.z0, TP.ZW, B.y); for (let i = 0; i < 26; i++) { const x = -1500 + i * 120, z = B.z0 + 120 + (i % 2) * 80; if (hsh(i, 31) < .2) continue; const id = TP_POOL[Math.floor(hsh(i, 32) * TP_POOL.length)], c = elencoCanvas(id, { happy: cheer > .3, blink: blinkAt0(t, i) }), j = cheer > 0 ? Math.max(0, Math.sin(t * 8 + i)) * 10 * cheer : 0, [fx, fy] = pxFoot(x, -B.y + 70 + j, z); pxBlit(c, fx, fy, pxCell(id, z), {}); }
    const F = teRect(-TE.HX, B.y - 100, TE.HX, B.y + 50, B.z0); ctx.fillStyle = 'rgb(176,128,56)'; ctx.fillRect(...F); ctx.fillStyle = 'rgb(120,26,38)'; ctx.fillRect(F[0], F[1] + F[3] * .2, F[2], F[3] * .6); for (let x = -1800; x <= 1800; x += 200) { const p = PJ(x, B.y - 25, B.z0 - 1); ctx.fillStyle = 'rgba(214,170,80,.9)'; ctx.beginPath(); ctx.arc(p[0], p[1], 9 * PS(B.z0), 0, TAU); ctx.fill(); } });
  /* los palcos a los lados (los más cercanos al escenario) */
  for (const sx of [-1, 1]) for (const ys of TE.BOX.ys) put(400, () => { const x = sx * TE.BOX.x; vplane(TEX.wallS, sx < 0 ? [-TE.HX, 640] : [TE.HX, 160], sx < 0 ? [-TE.HX, 160] : [TE.HX, 640], ys - 330, ys);
    for (let i = 0; i < 3; i++) { const z = 220 + i * 150, id = TP_POOL[(i * 5 + (ys < -600 ? 7 : 0) + (sx > 0 ? 3 : 0)) % TP_POOL.length], c = elencoCanvas(id, { happy: cheer > .3 }), [fx, fy] = pxFoot(sx * (TE.BOX.x + 70), -ys + 40, z); pxBlit(c, fx, fy, pxCell(id, z), { flip: sx > 0 }); }
    const F = poly3([[x, ys - 110, 640], [x, ys - 110, 160], [x, ys + 20, 160], [x, ys + 20, 640]]); if (F) { ctx.fillStyle = 'rgb(176,128,56)'; ctx.fill(F); } });
  put(500, () => { bill(TEX.chand, 0, TE.CHAND.y, 500); const p = PJ(0, TE.CHAND.y + 160, 500); LGT(p[0], p[1], 900 * PS(500), '255,220,170', .6 * house); LGF(p[0], p[1], 260 * PS(500), '255,240,210', .5 * house + .1); teHole(p[0], p[1], 700 * PS(500), .4 + .6 * house); });
  for (const sx of [-1, 1]) for (const z of [700, 1100]) put(z, () => { bill(TEX.sconce, sx * (TE.HX - 2), -330, z, { k: 1.2 }); const p = PJ(sx * (TE.HX - 20), -380, z); LGT(p[0], p[1], 260 * PS(z), '255,210,150', .7 * house); teHole(p[0], p[1], 280 * PS(z), house); });
  /* el primer plano: la barandilla del foso */
  put(120, () => { const a = PJ(-TE.HX, -90, 120), b = PJ(TE.HX, 0, 120), s = PS(120); ctx.fillStyle = 'rgb(214,170,80)'; ctx.fillRect(a[0], a[1], b[0] - a[0], 6 * s); for (let x = -1800; x <= 1800; x += 160) { const p = PJ(x, -90, 120); ctx.fillRect(p[0] - 3 * s, p[1], 6 * s, b[1] - p[1]); } });
  if (o.items) o.items(put, t);
  flush();
  /* la luz que llega del escenario a la cara del público: una franja cálida en las primeras filas */
  { const r = teRect(-TE.HX, -330, TE.HX, 60, 500); teHoleRect(r[0], r[1], r[0] + r[2], r[1] + r[3], .5 * stage, 120); const c = PJ(0, -150, 450); LGT(c[0], c[1], 1400 * PS(450), (o.stageCol || [255, 220, 170]).join(','), .25 * stage); }
  if (o.fx0) o.fx0(t);
  teVeil(lerp(.8, 0, house));
  lightsComp(0);
  teMirror(t, o.mirror ?? 0, 0, -980, 260);
  if (o.fx) o.fx(t);
  lightsComp(1);
}
const blinkAt0 = (t, k = 0) => ((t + hsh(k, 7) * 3) % (3 + hsh(k, 8) * 1.2)) < .12;

/* =========================== ENTRE BAMBALINAS =========================== */
function drawBastidores(t, o = {}) {
  lightsBegin(); T0(); TEV.holes = []; TEV.rects = [];
  const murmur = o.murmur ?? 1;
  hplane(TEX.boards, -1500, 1500, 0, 1200, 0); vplane(TEX.black, [-1500, 1200], [1500, 1200], -1100, 0);
  vplane(TEX.black, [-1500, 0], [-1500, 1200], -1100, 0); vplane(TEX.black, [1500, 1200], [1500, 0], -1100, 0);
  /* el revés del telón: terciopelo más oscuro, sus costuras y la luz de la sala por abajo */
  { const r = teRect(-1050, -880, 1050, 0, 1100); ctx.drawImage(TEX.velvet.c, ...r); ctx.fillStyle = 'rgba(30,0,8,.55)'; ctx.fillRect(...r); const g = ctx.createLinearGradient(r[0], 0, r[0] + r[2], 0); for (let k = 0; k <= 24; k++) g.addColorStop(k / 24, k % 2 ? 'rgba(0,0,0,.35)' : 'rgba(255,120,130,.06)'); ctx.fillStyle = g; ctx.fillRect(...r);
    const m = PJ(0, -8, 1099); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(m[0] - 2 * PS(1100), r[1], 4 * PS(1100), r[3]);
    const lk = teRect(-1050, -14, 1050, 0, 1098); const lg = ctx.createLinearGradient(0, lk[1], 0, lk[1] + lk[3]); lg.addColorStop(0, 'rgba(255,200,130,0)'); lg.addColorStop(1, `rgba(255,214,150,${.7 * murmur})`); ctx.fillStyle = lg; ctx.fillRect(...lk);
    teHoleRect(lk[0], lk[1] - 20, lk[0] + lk[2], lk[1] + lk[3], .5 * murmur, 30); for (let x = -900; x <= 900; x += 300) { const p = PJ(x, -10, 1090); LGT(p[0], p[1], 260 * PS(1090), '255,200,130', .3 * murmur); } }
  /* las patas negras y las varas del peine con sus cuerdas y sacos (lado derecho) */
  for (const [z, sx] of [[300, -1], [300, 1], [700, -1], [700, 1]]) put(z, () => { const r = teRect(sx < 0 ? -1500 : 1050, -1100, sx < 0 ? -1050 : 1500, 0, z); ctx.fillStyle = 'rgb(18,16,20)'; ctx.fillRect(...r); });
  put(950, () => { const s = PS(950); for (let i = 0; i < 9; i++) { const x = 1300 + i * 18, a = PJ(x, -1100, 950), b = PJ(x, -60 - (i % 3) * 120, 950); ctx.strokeStyle = 'rgb(200,184,150)'; ctx.lineWidth = Math.max(1, 2 * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.fillStyle = 'rgb(150,120,80)'; ctx.beginPath(); ctx.ellipse(b[0], b[1] + 10 * s, 9 * s, 14 * s, 0, 0, TAU); ctx.fill(); }
    const rail = teRect(1280, -110, 1480, -90, 950); ctx.fillStyle = 'rgb(90,70,50)'; ctx.fillRect(...rail); for (let i = 0; i < 9; i++) { const p = PJ(1300 + i * 18, -116, 949); ctx.fillStyle = 'rgb(220,220,220)'; ctx.fillRect(p[0] - 1.5 * s, p[1] - 6 * s, 3 * s, 14 * s); } });
  /* la mesa del regidor: flexo, guion, luces de aviso (roja: espera; verde: ¡adentro!) */
  put(800, () => { box3({ x0: -1260, x1: -1020, y0: -100, y1: 0, z0: 800, z1: 880 }, { front: [50, 46, 54], top: [80, 76, 86], right: [40, 36, 44] }); const s = PS(800), l = PJ(-1080, -150, 830);
    ctx.strokeStyle = 'rgb(60,60,66)'; ctx.lineWidth = Math.max(1, 3 * s); ctx.beginPath(); ctx.moveTo(l[0], l[1] + 50 * s); ctx.lineTo(l[0] - 10 * s, l[1]); ctx.lineTo(l[0] + 20 * s, l[1] - 10 * s); ctx.stroke(); LGT(l[0] + 20 * s, l[1], 160 * s, '120,170,255', .6); teHole(l[0] + 20 * s, l[1] + 30 * s, 200 * s, .8);
    const g = PJ(-1200, -102, 840); ctx.fillStyle = 'rgb(240,236,220)'; ctx.fillRect(g[0], g[1] - 4 * s, 60 * s, 8 * s); for (const [x, c, on] of [[-1240, '255,60,60', o.cue === 'rojo'], [-1215, '60,255,120', o.cue === 'verde']]) { const p = PJ(x, -180, 805); ctx.fillStyle = on ? `rgb(${c})` : 'rgb(60,60,60)'; ctx.beginPath(); ctx.arc(p[0], p[1], 6 * s, 0, TAU); ctx.fill(); if (on) { LGF(p[0], p[1], 60 * s, c, .6); teHole(p[0], p[1], 90 * s, .9); } } });
  /* el espejo de camerino con bombillas */
  put(500, () => { const r = teRect(-1480, -260, -1250, -80, 500), s = PS(500); ctx.fillStyle = 'rgb(60,50,40)'; ctx.fillRect(r[0] - 6 * s, r[1] - 6 * s, r[2] + 12 * s, r[3] + 12 * s); const g = ctx.createLinearGradient(r[0], r[1], r[0] + r[2], r[1] + r[3]); g.addColorStop(0, 'rgb(150,170,190)'); g.addColorStop(1, 'rgb(70,80,100)'); ctx.fillStyle = g; ctx.fillRect(...r);
    for (let i = 0; i <= 6; i++) for (const y of [r[1] - 3 * s, r[1] + r[3] + 3 * s]) { const x = r[0] + i / 6 * r[2]; ctx.fillStyle = 'rgb(255,240,200)'; ctx.beginPath(); ctx.arc(x, y, 4 * s, 0, TAU); ctx.fill(); } const c = PJ(-1365, -170, 500); LGT(c[0], c[1], 260 * s, '255,230,180', .6); teHole(c[0], c[1], 300 * s, .9); });
  /* el burro de vestuario */
  put(620, () => { const s = PS(620), a = PJ(1080, -190, 620), b = PJ(1300, -190, 620); ctx.strokeStyle = 'rgb(160,160,170)'; ctx.lineWidth = Math.max(1, 4 * s); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); for (const x of [1080, 1300]) { const p = PJ(x, -190, 620), q = PJ(x, 0, 620); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); } ctx.stroke();
    for (let i = 0; i < 7; i++) { const x = 1100 + i * 30, p = PJ(x, -186, 619); ctx.fillStyle = ['rgb(200,60,90)', 'rgb(60,120,200)', 'rgb(240,200,80)', 'rgb(120,190,120)', 'rgb(240,240,240)', 'rgb(160,100,200)', 'rgb(240,140,60)'][i]; ctx.beginPath(); ctx.moveTo(p[0] - 10 * s, p[1]); ctx.lineTo(p[0] + 10 * s, p[1]); ctx.lineTo(p[0] + 14 * s, p[1] + 90 * s); ctx.lineTo(p[0] - 14 * s, p[1] + 90 * s); ctx.closePath(); ctx.fill(); } });
  /* la mesa de utilería con cosas de los números */
  put(900, () => { box3({ x0: 800, x1: 1020, y0: -80, y1: 0, z0: 900, z1: 960 }, { front: [70, 50, 40], top: [100, 76, 60], left: [60, 44, 34] }); const s = PS(900);
    for (const [x, c, w, h] of [[830, 'rgb(214,176,120)', 50, 6], [890, 'rgb(250,206,60)', 26, 26], [940, 'rgb(240,90,100)', 18, 30], [990, 'rgb(90,180,240)', 18, 30]]) { const p = PJ(x, -80 - h, 902); ctx.fillStyle = c; ctx.fillRect(p[0] - w / 2 * s, p[1], w * s, h * s); } });
  /* luces de trabajo azules */
  for (const [x, z] of [[-700, 400], [700, 400], [0, 900]]) { const p = PJ(x, -900, z); LGT(p[0], p[1] + 700 * PS(z), 600 * PS(z), '110,140,220', .35); teHole(p[0], p[1] + 800 * PS(z), 700 * PS(z), .55); }
  if (o.items) o.items(put, t);
  flush();
  if (o.fx0) o.fx0(t);
  lightsComp(0);
  teVeil(.75, [8, 10, 22]);
  if (o.fx) o.fx(t);
  lightsComp(1);
}
