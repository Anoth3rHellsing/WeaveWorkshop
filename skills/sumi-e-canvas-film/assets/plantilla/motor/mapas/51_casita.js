/* =====================================================================
   MAPAS DE ALMAGRE · LA CASITA DE TITO POR DENTRO (la Ribera; zona compartida)
   Una sola habitación de madera: cocina, taller y dormitorio. La cámara entra por la puerta (z < 0) y mira hacia +z.
   Planta (cm; el suelo está en y 0):
     · paredes de tablas: la del fondo en z 700, las laterales en x ±320; techo a dos aguas (y −250 en los lados, −340 en la cumbrera);
     · la ventana del fondo (x −90…90, y −215…−95) da al río; a los lados, tres baldas por lado (x −305…−110 y 110…305; y −80, −145, −210)
       donde se van colocando los regalos;
     · el fogón de hierro a la izquierda (x −300…−190, z 320…460) con la olla y el tubo de la chimenea;
     · la mesa en el centro (x −110…110, z 380…500, tablero en y −72) y su silla; la alfombra redonda en (0, z 330);
     · la cama a la derecha (x 170…320, z 120…430) con la colcha de retales; el farol de aceite cuelga de la viga (0, y −230, z 420).
   drawCasita(t, o): o.gifts (0…42 regalos en las baldas, la mesa y el suelo), o.kinds (el tipo de cada regalo, en orden), o.hour (6…24, para la ventana), o.night (0…1; por
     defecto según la hora), o.storm (0…1 lluvia y relámpagos en la ventana), o.flash (0…1), o.lamp (farol 0…1), o.pot (la olla hierve 0…1),
     o.flood (0…1: el agua entra por las tablas y sube hasta y −45; los regalos flotan), o.knit (0…1 agujas y ovillo en la mesa),
     o.drip (gotera 0…1), o.items(put, t), o.fx(t).
   Personajes: en el suelo y 0, entre z 200 y 600; en la cama y 60 (x 240, z 280).
   ===================================================================== */
const CSI = { ZB: 700, X: 320, CEIL: -250, RIDGE: -340, WIN: { x0: -90, x1: 90, y0: -215, y1: -95 }, STOVE: { x0: -300, x1: -190, z0: 320, z1: 460 },
  TABLE: { x0: -110, x1: 110, z0: 380, z1: 500, y: -72 }, BED: { x0: 170, x1: 320, z0: 120, z1: 430 }, LAMP: { x: 0, y: -230, z: 420 } };
const CSIX = {};
function casitaPaint() {
  const boards = (seed, cols) => { const w = 700, h = 340, T = tex(w, h, 1.2), g = T.g, r = mulberry32(seed);
    for (let x = 0; x < w; x += 26) { const c = shc(pick3(r, cols), (r() - .5) * .08); g.fillStyle = cssc(c); g.fillRect(x, 0, 26, h); g.fillStyle = 'rgba(70,46,30,.45)'; g.fillRect(x + 25, 0, 1, h);
      for (let i = 0; i < 4; i++) { const xx = x + 3 + r() * 20; g.strokeStyle = 'rgba(90,60,40,.12)'; g.lineWidth = .6; g.beginPath(); g.moveTo(xx, 0); g.lineTo(xx + (r() - .5) * 3, h); g.stroke(); } }
    wcTex(g, T.c.width, T.c.height, .25, .2); return T; };
  CSIX.wall = boards(601, [[226, 200, 160], [216, 188, 146], [232, 208, 170]]); CSIX.side = boards(602, [[206, 178, 138], [198, 168, 128]]);
  CSIX.floor = matWood(640, 760, { seed: 603, c: [150, 104, 70], plank: 18, scratch: 60 }); texShade(CSIX.floor, [80, 60, 50], .2);
  CSIX.ceil = matWood(640, 760, { seed: 604, c: [120, 84, 58], plank: 30 }); texShade(CSIX.ceil, [60, 40, 30], .35);
}
/* un regalo pequeño (en px del mundo): kind 0 tarro · 1 bufanda enrollada · 2 casita de pájaro · 3 farolillo plegado · 4 pan · 5 colcha doblada */
const CSI_KIND = [0, 1, 0, 2, 3, 4, 0, 1, 5, 2, 0, 4, 3, 1];
function casGift(kind, x, y, z, i) { const p = PJ(x, y, z), s = PS(z);
  if (kind === 0) { ctx.fillStyle = ['rgb(150,40,70)', 'rgb(200,60,60)', 'rgb(120,50,120)'][i % 3]; ctx.fillRect(p[0] - 7 * s, p[1] - 16 * s, 14 * s, 16 * s); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(p[0] - 5 * s, p[1] - 14 * s, 2 * s, 10 * s);
    ctx.fillStyle = 'rgb(250,240,220)'; ctx.fillRect(p[0] - 8 * s, p[1] - 20 * s, 16 * s, 4 * s); ctx.fillStyle = ['rgb(220,60,60)', 'rgb(80,130,200)'][i % 2]; ctx.fillRect(p[0] - 8 * s, p[1] - 20 * s, 16 * s, 2 * s); ctx.fillStyle = 'rgb(250,248,236)'; ctx.fillRect(p[0] - 5 * s, p[1] - 10 * s, 10 * s, 5 * s); }
  else if (kind === 1) { const c = ORI_LCOL[i % 6]; ctx.fillStyle = cssc(c); ctx.beginPath(); ctx.ellipse(p[0], p[1] - 8 * s, 12 * s, 8 * s, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = Math.max(.6, 1.2 * s); ctx.beginPath(); ctx.ellipse(p[0], p[1] - 8 * s, 6 * s, 5 * s, 0, 0, TAU); ctx.stroke(); }
  else if (kind === 2) oriBirdhouse(x, y, z, i, .6);
  else if (kind === 3) { const c = ORI_LCOL[(i + 2) % 6]; ctx.fillStyle = cssc(c); ctx.fillRect(p[0] - 9 * s, p[1] - 8 * s, 18 * s, 8 * s); ctx.strokeStyle = cssc(shc(c, -.3)); ctx.lineWidth = Math.max(.5, s); for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.moveTo(p[0] - 9 * s, p[1] - k * 2 * s); ctx.lineTo(p[0] + 9 * s, p[1] - k * 2 * s); ctx.stroke(); } }
  else if (kind === 4) { ctx.fillStyle = 'rgb(214,160,90)'; ctx.beginPath(); ctx.ellipse(p[0], p[1] - 7 * s, 14 * s, 8 * s, 0, PI, TAU); ctx.fill(); ctx.fillRect(p[0] - 14 * s, p[1] - 7 * s, 28 * s, 7 * s); ctx.strokeStyle = 'rgb(160,110,60)'; ctx.lineWidth = Math.max(.5, 1.4 * s); for (const d of [-6, 0, 6]) { ctx.beginPath(); ctx.moveTo(p[0] + d * s - 3 * s, p[1] - 12 * s); ctx.lineTo(p[0] + d * s + 3 * s, p[1] - 6 * s); ctx.stroke(); } }
  else { for (let k = 0; k < 3; k++) { ctx.fillStyle = cssc(ORI_LCOL[(i + k) % 6]); ctx.fillRect(p[0] - 14 * s, p[1] - (k + 1) * 5 * s, 28 * s, 5 * s); } ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = Math.max(.5, s); ctx.strokeRect(p[0] - 14 * s, p[1] - 15 * s, 28 * s, 15 * s); }
}
/* dónde va el regalo número i: 30 en las baldas, 6 en la mesa, 6 en el suelo junto a la pared */
function casGiftPos(i) {
  if (i < 30) { const side = i < 15 ? -1 : 1, k = i % 15, row = Math.floor(k / 5), col = k % 5; return [side * (130 + col * 36), [-80, -145, -210][row], CSI.ZB - 14, true]; }
  if (i < 36) { const k = i - 30; return [CSI.TABLE.x0 + 26 + (k % 3) * 70, CSI.TABLE.y, 410 + Math.floor(k / 3) * 50, false]; }
  const k = i - 36; return [-150 + k * 40, 0, CSI.ZB - 40, false];
}
function drawCasita(t, o = {}) {
  lightsBegin(); T0();
  const h = o.hour ?? 12, L = typeof oriLight === 'function' ? oriLight(h, o.storm ?? 0) : { top: [120, 178, 228], bot: [214, 232, 240], night: 0 }, night = o.night ?? L.night, storm = clamp(o.storm ?? 0), lamp = clamp(o.lamp ?? (night > .5 ? 1 : 0));
  const fl = clamp(o.flood ?? 0), lvl = lerp(4, -45, sm(fl)), X = CSI.X, ZB = CSI.ZB;
  /* el techo a dos aguas, el suelo, las paredes */
  for (const sd of [-1, 1]) { const P = poly3([[0, CSI.RIDGE, ZB], [sd * X, CSI.CEIL, ZB], [sd * X, CSI.CEIL, -200], [0, CSI.RIDGE, -200]]); if (P) { ctx.save(); ctx.clip(P); hplane(CSIX.ceil, -X, X, -200, ZB, CSI.RIDGE + 40); ctx.restore(); ctx.fillStyle = `rgba(60,40,30,${sd < 0 ? .1 : .25})`; ctx.fill(P); } }
  hplane(CSIX.floor, -X, X, -200, ZB, 0);
  vplane(CSIX.side, [-X, -200], [-X, ZB], CSI.CEIL, 0); vplane(CSIX.side, [X, ZB], [X, -200], CSI.CEIL, 0);
  ctx.save(); const BW = poly3([[-X, 0, ZB], [X, 0, ZB], [X, CSI.CEIL, ZB], [0, CSI.RIDGE, ZB], [-X, CSI.CEIL, ZB]]); if (BW) ctx.clip(BW); vplane(CSIX.wall, [-X, ZB], [X, ZB], CSI.RIDGE, 0); ctx.restore();
  /* las vigas */
  for (const z of [140, 420, 680]) { const a = PJ(-X, CSI.CEIL, z), b = PJ(0, CSI.RIDGE, z), c = PJ(X, CSI.CEIL, z); ctx.strokeStyle = 'rgb(96,66,44)'; ctx.lineWidth = Math.max(1, 12 * PS(z)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
  { const a = PJ(-X, -200, 420), b = PJ(X, -200, 420); ctx.strokeStyle = 'rgb(110,76,50)'; ctx.lineWidth = Math.max(1, 10 * PS(420)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  /* la ventana del fondo: el río, la otra orilla, la lluvia y los relámpagos */
  { const Wn = CSI.WIN, a = PJ(Wn.x0, Wn.y0, ZB), b = PJ(Wn.x1, Wn.y1, ZB), w = b[0] - a[0], hh = b[1] - a[1];
    ctx.save(); ctx.beginPath(); ctx.rect(a[0], a[1], w, hh); ctx.clip(); const g = ctx.createLinearGradient(0, a[1], 0, b[1]); g.addColorStop(0, cssc(L.top)); g.addColorStop(.55, cssc(L.bot)); g.addColorStop(.56, cssc(mixc(L.bot, [60, 100, 110], .5))); g.addColorStop(1, cssc(mixc(L.top, [40, 70, 80], .5))); ctx.fillStyle = g; ctx.fillRect(a[0], a[1], w, hh);
    ctx.fillStyle = cssc(mixc([90, 120, 70], [20, 26, 40], night)); ctx.fillRect(a[0], a[1] + hh * .5, w, hh * .06); for (let i = 0; i < 6; i++) { ctx.fillRect(a[0] + w * (.1 + i * .16), a[1] + hh * .28, w * .03, hh * .23); }
    if (storm > .02) { ctx.strokeStyle = `rgba(210,220,240,${.5 * storm})`; ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i < 40; i++) { const x = a[0] + ((hsh(i, 1) * w + t * 60) % w), y = a[1] + ((hsh(i, 2) * hh + t * 500) % hh); ctx.moveTo(x, y); ctx.lineTo(x - 3, y + 10); } ctx.stroke(); }
    if ((o.flash ?? 0) > .02) { ctx.fillStyle = `rgba(230,236,255,${o.flash})`; ctx.fillRect(a[0], a[1], w, hh); }
    ctx.restore();
    ctx.strokeStyle = 'rgb(240,232,214)'; ctx.lineWidth = Math.max(1, 6 * PS(ZB)); ctx.strokeRect(a[0], a[1], w, hh); ctx.beginPath(); ctx.moveTo(a[0] + w / 2, a[1]); ctx.lineTo(a[0] + w / 2, b[1]); ctx.moveTo(a[0], a[1] + hh / 2); ctx.lineTo(b[0], a[1] + hh / 2); ctx.stroke();
    if (night < .5 && storm < .3) { const c = PJ(0, -150, ZB); LGT(c[0], c[1] + 60, 320 * PS(ZB), '255,236,200', .35 * (1 - night)); }
    if ((o.flash ?? 0) > .02) { const c = PJ(0, -150, ZB); LGT(c[0], c[1] + 80, 600 * PS(ZB), '220,230,255', .7 * o.flash); } }
  /* las baldas y los regalos */
  const n = Math.round(o.gifts ?? 0), items = [];
  for (const sd of [-1, 1]) for (const y of [-80, -145, -210]) put(ZB - 8, () => { const a = PJ(sd * 110, y, ZB - 20), b = PJ(sd * 305, y, ZB - 20), s = PS(ZB); ctx.fillStyle = 'rgb(130,92,62)'; ctx.fillRect(Math.min(a[0], b[0]), a[1], Math.abs(b[0] - a[0]), 5 * s); ctx.fillStyle = 'rgba(60,40,30,.3)'; ctx.fillRect(Math.min(a[0], b[0]), a[1] + 5 * s, Math.abs(b[0] - a[0]), 6 * s); });
  for (let i = 0; i < n; i++) { const [x, y, z, shelf] = casGiftPos(i), kind = o.kinds ? o.kinds[i % o.kinds.length] : CSI_KIND[i % CSI_KIND.length], float = !shelf && fl > .05 && y > lvl, bob = float ? Math.sin(t * 2 + i) * 3 : 0, yy = float ? lvl + bob : y, xx = float ? x + Math.sin(t * .5 + i) * 30 * fl : x;
    put(z - (shelf ? 6 : 0), () => casGift(kind, xx, yy, z, i)); }
  /* el fogón, la olla y su vapor */
  put(CSI.STOVE.z0, () => { const S = CSI.STOVE; box3({ x0: S.x0, x1: S.x1, y0: -90, y1: 0, z0: S.z0, z1: S.z1 }, { front: [52, 50, 56], top: [70, 66, 72], right: [40, 38, 44] });
    const pipe = PJ(-245, -90, 440), top = PJ(-245, CSI.CEIL - 10, 440); ctx.strokeStyle = 'rgb(46,44,50)'; ctx.lineWidth = Math.max(1, 16 * PS(440)); ctx.beginPath(); ctx.moveTo(pipe[0], pipe[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
    const f = PJ(-245, -30, S.z0 - 1), s = PS(S.z0), fire = clamp((o.pot ?? 0) + lamp * .3); ctx.fillStyle = `rgba(255,${120 + fire * 80},40,${.4 + .5 * fire})`; ctx.fillRect(f[0] - 24 * s, f[1] - 10 * s, 48 * s, 20 * s); if (fire > .05) LGT(f[0], f[1], 160 * s, '255,140,60', .5 * fire);
    const pk = PJ(-245, -90, 390); ctx.fillStyle = 'rgb(120,120,130)'; ctx.beginPath(); ctx.ellipse(pk[0], pk[1] - 18 * s, 34 * s, 10 * s, 0, 0, TAU); ctx.fill(); ctx.fillRect(pk[0] - 34 * s, pk[1] - 18 * s, 68 * s, 18 * s); ctx.fillStyle = 'rgb(150,40,70)'; ctx.beginPath(); ctx.ellipse(pk[0], pk[1] - 18 * s, 30 * s, 8 * s, 0, 0, TAU); ctx.fill();
    if ((o.pot ?? 0) > .05) { ctx.fillStyle = 'rgba(255,200,220,.6)'; for (let k = 0; k < 5; k++) { const ph = (t * 2 + k / 5) % 1; ctx.beginPath(); ctx.arc(pk[0] + (hsh(k, 3) - .5) * 40 * s, pk[1] - 18 * s, 3 * s * (1 - ph), 0, TAU); ctx.fill(); }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); for (let k = 0; k < 8; k++) { const ph = (t * .5 + k / 8) % 1, q = toPx([pk[0] + Math.sin(t * 2 + k) * 10 * s, pk[1] - 30 * s - ph * 140 * s]), r = (10 + ph * 26) * s * U, g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], r); g.addColorStop(0, `rgba(255,255,255,${.35 * o.pot * (1 - ph)})`); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(q[0] - r, q[1] - r, 2 * r, 2 * r); } ctx.restore(); T0(); }
    for (let k = 0; k < 3; k++) { const q = PJ(-318, -150 - k * 6, 330 + k * 40); ctx.strokeStyle = 'rgb(160,160,170)'; ctx.lineWidth = Math.max(1, 3 * s); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0], q[1] + 40 * s); ctx.stroke(); } });
  /* la alfombra, la mesa y la silla */
  put(600, () => { const c = PJ(0, -.5, 330); for (let k = 0; k < 5; k++) { const P = poly3(Array.from({ length: 24 }, (_, i) => { const a = i / 24 * TAU; return [Math.cos(a) * (150 - k * 26), -.5, 330 + Math.sin(a) * (90 - k * 16)]; })); if (P) { ctx.fillStyle = cssc(ORI_LCOL[(k + 1) % 6], .85); ctx.fill(P); } } });
  put(CSI.TABLE.z0, () => { const T = CSI.TABLE; box3({ x0: T.x0, x1: T.x1, y0: T.y - 6, y1: T.y, z0: T.z0, z1: T.z1 }, { front: [130, 90, 60], top: [176, 130, 88] });
    for (const [x, z] of [[T.x0 + 8, T.z0 + 4], [T.x1 - 8, T.z0 + 4]]) { const a = PJ(x, T.y, z), b = PJ(x, 0, z); ctx.strokeStyle = 'rgb(110,76,50)'; ctx.lineWidth = Math.max(1, 7 * PS(z)); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    if ((o.knit ?? 0) > .01) { const b = PJ(60, T.y, 440), s = PS(440); ctx.fillStyle = 'rgb(214,56,60)'; ctx.beginPath(); ctx.arc(b[0], b[1] - 10 * s, 11 * s, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(b[0], b[1] - 10 * s, 6 * s, 0, 3); ctx.stroke(); } });
  /* la cama con la colcha de retales */
  /* la cama va a la lista por su fondo: quien está encima (y 60) se dibuja después */
  put(CSI.BED.z1 - 1, () => { const B = CSI.BED; box3({ x0: B.x0, x1: B.x1, y0: -50, y1: 0, z0: B.z0, z1: B.z1 }, { front: [130, 90, 60], top: [240, 236, 226], left: [120, 84, 56] });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const P = poly3([[B.x0 + i * 37, -52, B.z0 + 40 + (j + 1) * 45], [B.x0 + (i + 1) * 37, -52, B.z0 + 40 + (j + 1) * 45], [B.x0 + (i + 1) * 37, -52, B.z0 + 40 + j * 45], [B.x0 + i * 37, -52, B.z0 + 40 + j * 45]]); if (P) { ctx.fillStyle = cssc(ORI_LCOL[(i + j * 2) % 6], .95); ctx.fill(P); } }
    const pl = poly3([[B.x0 + 10, -60, B.z1 - 10], [B.x1 - 10, -60, B.z1 - 10], [B.x1 - 10, -60, B.z1 - 60], [B.x0 + 10, -60, B.z1 - 60]]); if (pl) { ctx.fillStyle = 'rgb(250,248,240)'; ctx.fill(pl); }
    const hb = poly3([[B.x0 + 20, -95, B.z1], [B.x1, -95, B.z1], [B.x1, 0, B.z1], [B.x0 + 20, 0, B.z1]]); if (hb) { ctx.fillStyle = 'rgb(96,64,44)'; ctx.fill(hb); ctx.strokeStyle = 'rgba(60,40,30,.5)'; ctx.lineWidth = 1; ctx.stroke(hb); } });
  /* la gotera */
  if ((o.drip ?? 0) > .01) put(300, () => { const per = .9, ph = (t % per) / per, p = PJ(120, lerp(CSI.CEIL + 30, 0, ph * ph), 300), s = PS(300); ctx.fillStyle = 'rgba(160,210,250,.9)'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 2.4 * s, 4 * s, 0, 0, TAU); ctx.fill(); const c = PJ(120, 0, 300); ctx.strokeStyle = 'rgba(160,210,250,.5)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(c[0], c[1], 20 * s * ph, 5 * s * ph, 0, 0, TAU); ctx.stroke(); });
  if (o.items) o.items(put, t);
  /* el agua que entra: láminas por profundidad (así tapa lo que está más lejos y no lo de delante) */
  if (fl > .01) for (let k = 0; k < 10; k++) { const za = lerp(-200, ZB, k / 10), zb = lerp(-200, ZB, (k + 1) / 10); put(za, () => { const P = poly3([[-X, lvl, zb], [X, lvl, zb], [X, lvl, za], [-X, lvl, za]]); if (!P) return; ctx.fillStyle = `rgba(84,104,100,${.7 + .2 * fl})`; ctx.fill(P);
    ctx.save(); ctx.clip(P); ctx.strokeStyle = 'rgba(230,244,240,.6)'; ctx.lineWidth = 1.4; for (let i = 0; i < 10; i++) { const z = lerp(za, zb, hsh(i, k)), x = ((hsh(i, k + 5) * 800 + t * 60) % 800) - 400, p = PJ(x, lvl, z), q = PJ(x + 60, lvl, z); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); } ctx.restore(); }); }
  if (fl > .01) put(ZB - 1, () => { ctx.strokeStyle = 'rgba(230,244,240,.8)'; ctx.lineWidth = 2; ctx.beginPath(); const a = PJ(-X, lvl, -100), b = PJ(-X, lvl, ZB), c = PJ(X, lvl, ZB), d = PJ(X, lvl, -100); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.stroke(); });
  /* el farol de aceite colgado de la viga */
  put(CSI.LAMP.z, () => { const p = PJ(CSI.LAMP.x, CSI.LAMP.y, CSI.LAMP.z), q = PJ(CSI.LAMP.x, -200, CSI.LAMP.z), s = PS(CSI.LAMP.z), sw = Math.sin(t * 1.4) * (2 + storm * 6) * s; ctx.strokeStyle = 'rgb(60,50,40)'; ctx.lineWidth = Math.max(1, s); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(p[0] + sw, p[1]); ctx.stroke();
    ctx.fillStyle = 'rgb(60,56,50)'; ctx.fillRect(p[0] + sw - 9 * s, p[1], 18 * s, 4 * s); ctx.fillStyle = cssc(mixc([200, 190, 170], [255, 230, 160], lamp), .9); ctx.beginPath(); ctx.ellipse(p[0] + sw, p[1] + 16 * s, 10 * s, 13 * s, 0, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgb(60,56,50)'; ctx.fillRect(p[0] + sw - 9 * s, p[1] + 28 * s, 18 * s, 4 * s);
    if (lamp > .02) { LGT(p[0] + sw, p[1] + 16 * s, 520 * s, '255,200,130', .75 * lamp); LGF(p[0] + sw, p[1] + 16 * s, 40 * s, '255,240,200', .5 * lamp); } });
  flush();
  /* el sol que entra por la ventana del fondo: el haz con su polvo y la mancha en las tablas (de día y sin tormenta) */
  { const k = (1 - night) * (1 - storm) * (1 - fl), Wn = CSI.WIN; if (k > .02) luzVentana(t, { pts: [[Wn.x0, Wn.y0, ZB - 2], [Wn.x1, Wn.y0, ZB - 2], [Wn.x1, Wn.y1, ZB - 2], [Wn.x0, Wn.y1, ZB - 2]], dir: [.22, .55, -1], y: 0, a: .2 * k, dust: 60, col: mixc([255, 230, 180], [255, 200, 140], clamp((h - 15) / 4)) }); }
  /* la luz: de noche todo se apaga salvo el farol; con tormenta, más fría */
  const dk = night * (1 - .35 * lamp); if (dk > .01) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = cssc(mixc([255, 255, 255], storm > .3 ? [70, 80, 120] : [96, 90, 130], dk)); ctx.fillRect(0, 0, W, H); ctx.restore(); T0(); }
  lightsComp(0);
  if (o.fx) o.fx(t);
  lightsComp(1);
  if ((o.flash ?? 0) > .02) { ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = `rgba(190,200,240,${.35 * o.flash})`; ctx.fillRect(0, 0, W, H); ctx.restore(); T0(); }
}
