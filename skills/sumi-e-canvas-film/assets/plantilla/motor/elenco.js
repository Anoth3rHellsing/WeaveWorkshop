/* =====================================================================
   ELENCO · los personajes pixel del mundo de Almagre (catálogo compartido entre películas)
   Regla de estilo: el mundo es acuarela en perspectiva; los personajes son 8 bits nítidos, contorno K,
   sin suavizado, y solo cambian de tamaño con la distancia (PS(z)), en píxeles enteros.
   Cada ficha: nombre, rol, película de origen, paleta, cuadrícula base y cómo se arma un cuadro (frame).
   Opciones de cuadro comunes: legL/legR (pierna levantada 1–2), blink, sleep, happy, tired, wide (sorpresa),
   mouthO, clogs (zuecos negros), top ('cuaderno'), cup (vaso de café en la mano), blush (rubor), love (ojos de corazón).
   Valeria además: wink, tilt, sad.
   ===================================================================== */
const PXK = [30, 24, 28];
const ELENCO = {};
/* ---------- utilidades de cuadrícula ---------- */
const gridOf = rows => rows.map(r => r.split(''));
function gridLift(g, c0, c1, n, y0) {   // levanta una pierna n píxeles (las filas de y0 hasta abajo)
  const H = g.length, old = g.map(r => r.slice());
  for (let y = y0; y < H; y++) for (let x = c0; x <= c1; x++) g[y - n][x] = old[y][x];
  for (let y = H - n; y < H; y++) for (let x = c0; x <= c1; x++) g[y][x] = '.';
}
/* ojos de 3×2 (fila de arriba con brillo, fila de abajo llena) en las posiciones E; b = color del cuerpo */
function gridEyes(g, E, b, o) {
  for (const [x, y] of E) {
    const set = (dx, dy, c) => { if (g[y + dy] && g[y + dy][x + dx] !== undefined) g[y + dy][x + dx] = c; };
    if (o.sleep || o.blink) { set(0, 0, b); set(1, 0, b); set(2, 0, b); set(0, 1, 'K'); set(1, 1, 'K'); set(2, 1, b); }
    else if (o.happy) { set(0, 0, b); set(1, 0, 'K'); set(2, 0, b); set(0, 1, 'K'); set(1, 1, b); set(2, 1, 'K'); }
    else if (o.tired) { set(0, 0, b); set(1, 0, b); set(2, 0, b); set(0, 1, 'K'); set(1, 1, 'K'); set(2, 1, 'K'); set(0, 2, o.bag || b); set(1, 2, o.bag || b); }
    else if (o.wide) { set(0, -1, 'K'); set(1, -1, 'K'); set(2, -1, 'K'); set(0, 0, 'T'); set(1, 0, 'K'); set(2, 0, 'T'); set(0, 1, 'T'); set(1, 1, 'K'); set(2, 1, 'T'); }
  }
}
/* ojos de corazón 3×3 (P) sobre la posición de un ojo; b = color del cuerpo */
function gridHeart(g, x, y, b) { [['P', b, 'P'], ['P', 'P', 'P'], [b, 'P', b]].forEach((r, j) => r.forEach((c, i) => { if (g[y - 1 + j] && g[y - 1 + j][x + i] !== undefined) g[y - 1 + j][x + i] = c; })); }
function gridPad(g, top) { const w = g[0].length; for (let i = 0; i < top; i++) g.unshift(Array(w).fill('.')); return g; }
function gridPut(g, x0, y0, rows) { rows.forEach((r, j) => r.split('').forEach((c, i) => { if (c !== '.' && g[y0 + j] && g[y0 + j][x0 + i] !== undefined) g[y0 + j][x0 + i] = c; })); }

/* =====================================================================
   TEO CAZORLA · cazo de cobre con gorro de chef; el mango es su colita (atada con una cinta roja).
   Jefe de partida en Brasa y Bruma (dos estrellas en la Guía Brújula). Prisa por la mañana, ceremonia
   frente al fuego, agotamiento de noche. Mira a la derecha; el mango sale por detrás (izquierda).
   ===================================================================== */
ELENCO.teo = {
  nombre: 'Teo Cazorla', rol: 'Jefe de partida en Brasa y Bruma · protagonista', pelicula: 'Entre el Vapor y el Bit',
  voz: { base: 523, paso: 1.06, onda: 'square' },
  pal: { K: PXK, T: [250, 248, 242], t: [206, 204, 214], O: [216, 122, 66], o: [164, 80, 46], Y: [252, 198, 136], y: [236, 156, 92],
    h: [100, 62, 42], H: [146, 96, 62], I: [150, 150, 160], r: [204, 56, 50], E: [244, 142, 128], k: [40, 40, 46], j: [96, 96, 108],
    N: [244, 238, 222], n: [190, 176, 150], B: [70, 52, 44], C: [250, 248, 240], c: [196, 150, 96], L: [236, 236, 230], P: [236, 92, 124] },
  cell: 3.2, foot: 13,   // cm de mundo por píxel; columna del centro de la base
  base: [
    '.........KKK..KKK.......',
    '.......KKTTTKKTTTKK.....',
    '......KTTTTTTTTTTTTK....',
    '......KTTTTTTTTTTTtK....',
    '......KTTTTTTTTTTttK....',
    '.......KTTTTTTTTttK.....',
    '.......KTtTTtTTtTtK.....',
    '.......KTtTTtTTtTtK.....',
    '.......KKKKKKKKKKKK.....',
    '....KKKKKKKKKKKKKKKKKK..',
    '....KYYYYYYYYYYYYYYYyK..',
    '....KKKKKKKKKKKKKKKKKK..',
    '.....KyYOOOOOOOOOOOOoK..',
    'KKK..KYOOOKKTOOOKKTOoK..',
    'KhhKKIYOOOKKKOOOKKKOoK..',
    'KHhrrIYOEEOOOOOOOOEEoK..',
    'KhhKKIYOOOOOKOOKOOOOoK..',
    'KKK..KyOOOOOOKKOOOOooK..',
    '.....KoyOOOOOOOOOOOooK..',
    '......KooOOOOOOOOOoooK..',
    '.......KKKKKKKKKKKKKK...',
    '.........KoK...KoK......',
    '.........KoK...KoK......',
    '.........KKK...KKK......'],
  eyes: [[10, 13], [16, 13]], body: 'O', mouth: [13, 16], legs: [[9, 11], [15, 17]], legRow: 21,
  frame(o = {}) {
    const g = gridOf(this.base);
    if (o.clogs) for (const [a] of this.legs) { g[22][a + 1] = 'k'; g[23][a] = 'K'; g[23][a + 1] = 'j'; g[23][a + 2] = 'k'; g[23][a + 3] = 'K'; g[22][a + 2] = 'K'; }
    if (o.legL) gridLift(g, 9, 12, o.legL, 21); if (o.legR) gridLift(g, 15, 18, o.legR, 21);
    if (o.love) for (const [x, y] of this.eyes) gridHeart(g, x, y, 'O'); else gridEyes(g, this.eyes, 'O', { ...o, bag: 'y' });
    if (o.blush) for (const x of [8, 9, 10, 17, 18, 19]) g[15][x] = 'P';
    if (o.mouthO) { g[16][12] = 'O'; g[16][15] = 'O'; g[16][13] = 'K'; g[16][14] = 'K'; g[17][12] = 'K'; g[17][13] = 'B'; g[17][14] = 'B'; g[17][15] = 'K'; g[18][13] = 'K'; g[18][14] = 'K'; }
    if (o.flat) { g[16][12] = 'O'; g[16][15] = 'O'; g[17][12] = 'K'; g[17][13] = 'K'; g[17][14] = 'K'; g[17][15] = 'K'; }
    if (o.sweat) gridPut(g, 21, 6, ['L.', 'LL', '.L']);
    const P = gridPad(g, 6); for (const r of P) r.push('.', '.', '.', '.');
    if (o.top === 'cuaderno') gridPut(P, 6, 2, ['KKKKKKKKKKKKK', 'KNNNNNNNNNNNK', 'KNnnNNNnNNnNK', 'KKKKKKKKKKKKK']);
    if (o.cup && !o.sip) gridPut(P, 20, 15, ['.KKKK', 'KCCCCK', 'KCCCCK', 'KccccK', 'KCCCCK', '.KCCK.', '.KKKK.']);
    if (o.sip) gridPut(P, 18, 17, ['..KKKK', '.KCCCCK', 'KCCCCK.', 'KccccK.', 'KCCCCK.', '.KKKK..']);
    return P;
  },
};
/* =====================================================================
   ROSA MIJARES · pancito de masa madre con gorro; segunda de cocina en Brasa y Bruma.
   Calma de panadera, manos de harina, la que siempre sabe dónde está todo.
   ===================================================================== */
ELENCO.rosa = {
  nombre: 'Rosa Mijares', rol: 'Segunda de cocina en Brasa y Bruma', pelicula: 'Entre el Vapor y el Bit',
  voz: { base: 392, paso: 1.04, onda: 'triangle' },
  pal: { K: PXK, T: [250, 248, 242], t: [206, 204, 214], B: [214, 152, 74], b: [168, 104, 46], s: [246, 214, 150], E: [244, 142, 128], o: [150, 94, 44], k: [40, 40, 46], j: [96, 96, 108] },
  cell: 3.2, foot: 11,
  base: [
    '........KKKKKK........',
    '.......KTTTTTTK.......',
    '......KTTTTTTTtK......',
    '......KTTTTTTttK......',
    '.......KTtTtTtK.......',
    '.......KKKKKKKK.......',
    '....KKKKKKKKKKKKKK....',
    '...KBBBsBBBBsBBBBbK...',
    '..KBBBBBsBBBBBsBBbbK..',
    '.KBBBBBBBBBBBBBBBBbbK.',
    '.KBBBKKTBBBBBKKTBBBbK.',
    '.KBBBKKKBBBBBKKKBBBbK.',
    '.KBBEEBBBBKKBBBBEEbbK.',
    '.KbBBBBBBBBBBBBBBBbbK.',
    '..KbbBBBBBBBBBBBbbbK..',
    '...KKKKKKKKKKKKKKKK...',
    '.....KoK......KoK.....',
    '.....KoK......KoK.....',
    '.....KKK......KKK.....'],
  eyes: [[5, 10], [13, 10]], legs: [[5, 7], [14, 16]],
  frame(o = {}) {
    const g = gridOf(this.base);
    if (o.legL) gridLift(g, 5, 7, o.legL, 16); if (o.legR) gridLift(g, 14, 16, o.legR, 16);
    gridEyes(g, this.eyes, 'B', o);
    if (o.clogs) for (const [a] of this.legs) for (let x = a; x <= a + 2; x++) if (g[17][x] === 'o') g[17][x] = 'k';
    return gridPad(g, 6);
  },
};
/* =====================================================================
   VALERIA OCAMPO · jarrita de leche de acero con delantal de Molienda; barista de la Molienda Reserva de la
   calle Almagre. Trabaja de pie sobre el mostrador, junto a la Vaporetta. Rápida, burlona, cariñosa.
   ===================================================================== */
ELENCO.valeria = {
  nombre: 'Valeria Ocampo', rol: 'Barista de Molienda Reserva', pelicula: 'Entre el Vapor y el Bit',
  voz: { base: 698, paso: 1.05, onda: 'triangle' },
  pal: { K: PXK, W: [250, 248, 240], M: [196, 146, 98], S: [196, 202, 210], s: [128, 134, 148], T: [255, 255, 255], E: [244, 142, 128], R: [128, 38, 52], r: [201, 163, 90], k: [40, 40, 46], H: [236, 240, 246], P: [236, 92, 124] },
  cell: 3.2, foot: 13,
  base: [
    '.......KKKKKKKKKK.....',
    '......KWWWWWWWWWWKK...',
    '......KWMWWMMWWWWWWK..',
    '......KKKKKKKKKKKKKKK.',
    '.KKK..KHSSSSSSSSsK....',
    'KK.KK.KHSSSSSSSSsK....',
    'K...KKKHKKTSSSKKTsK...',
    'K....KKSKKKSSSKKKsK...',
    'K...KKKSEESSKSSEEsK...',
    'KK.KK.KRRRRRRRRRRRK...',
    '.KKK..KRRRRrRRRRRRK...',
    '......KRRRRRRRRRRRK...',
    '......KRRRRRRRRRRRK...',
    '......KSRRRRRRRRRsK...',
    '.......KSSSSSSSSsK....',
    '.......KKKKKKKKKKK....',
    '.........KsK..KsK.....',
    '.........KsK..KsK.....',
    '.........KKK..KKK.....'],
  eyes: [[8, 6], [14, 6]],
  frame(o = {}) {
    const g = gridOf(this.base);
    if (o.legL) gridLift(g, 9, 11, o.legL, 16); if (o.legR) gridLift(g, 14, 16, o.legR, 16);
    if (o.love) for (const [x, y] of this.eyes) gridHeart(g, x, y, 'S');
    else if (o.sad) for (const [x, y] of this.eyes) { g[y][x] = 'S'; g[y][x + 1] = 'S'; g[y][x + 2] = 'S'; g[y + 1][x] = 'K'; g[y + 1][x + 1] = 'K'; g[y + 1][x + 2] = 'K'; g[y - 1][x === 8 ? x + 2 : x] = 'K'; }
    else gridEyes(g, this.eyes, 'S', o);
    if (o.blush) for (const x of [7, 8, 9, 15, 16, 17]) g[8][x] = 'P';
    if (o.mouthO) { g[8][12] = 'K'; g[8][11] = 'K'; }
    if (o.wink) { g[6][14] = 'S'; g[6][15] = 'S'; g[6][16] = 'S'; g[7][14] = 'K'; g[7][15] = 'K'; g[7][16] = 'S'; }
    if (o.tilt) for (let y = 0; y < 3; y++) { g[y].push(g[y].shift()); }
    return gridPad(g, 6);
  },
};
/* =====================================================================
   RAMIRO LAGOS · ánade real del estanque del Parque del Invernadero. Lleva a sus patitos de paseo cada mañana.
   Habla poco: «Cuac.» Lo dice todo con eso.
   ===================================================================== */
ELENCO.ramiro = {
  nombre: 'Ramiro Lagos', rol: 'Ánade del estanque del Parque del Invernadero', pelicula: 'Entre el Vapor y el Bit',
  voz: { base: 196, paso: 1.02, onda: 'pulse' },
  pal: { K: PXK, G: [44, 118, 76], g: [30, 82, 56], T: [255, 255, 255], Y: [236, 196, 60], W: [244, 244, 240], B: [130, 72, 52], S: [184, 184, 178], s: [112, 112, 118],
    C: [196, 164, 112], c: [148, 116, 74], F: [74, 64, 60], f: [28, 24, 28], k: [34, 32, 40], O: [232, 130, 40] },
  cell: 2.6, foot: 8,
  base: [
    '........KKKK......',
    '.......KGGGgK.....',
    '......KGGTKGgK....',
    '......KGGGGGgKYYK.',
    '......KgGGGGgKYYYK',
    '.......KWWWWKKKKK.',
    '..KK...KBBBBBK....',
    '.KssK.KBBBBBBBK...',
    'KsssSKSSSSSSSBBK..',
    'KssSSSSSSSSSSSBK..',
    '.KSSSSSSSSSSSSK...',
    '..KKSSSSSSSSKK....',
    '....KKKKKKKKK.....'],
  /* agente secreto (Licencia para graznar): spy = gabardina y fedora · shades = gafas · angry = ceño · chop = ala de kárate
     feet = patas para andar en tierra (step 0/1 = paso; kick = patada) · quack, blink, chick como siempre */
  frame(o = {}) { const g = gridOf(this.base);
    if (o.quack) { g[3][14] = 'Y'; g[3][15] = 'K'; g[3][16] = '.'; g[4][15] = 'K'; g[4][16] = 'Y'; g[4][17] = '.'; }
    if (o.blink) { g[2][9] = 'G'; g[2][10] = 'K'; }
    if (o.chick) for (let y = 0; y < g.length; y++) for (let x = 0; x < g[y].length; x++) if ('GgBSs'.includes(g[y][x])) g[y][x] = 'Y';
    if (o.spy) { for (let y = 5; y < g.length; y++) for (let x = 0; x < g[y].length; x++) { const c = g[y][x]; if (c === 'B' || c === 'S') g[y][x] = 'C'; else if (c === 's' || c === 'W') g[y][x] = 'c'; }
      for (let x = 7; x <= 13; x++) if (g[9][x] === 'C') g[9][x] = 'f'; g[9][11] = 'Y'; }
    if (o.shades) { g[2][7] = 'k'; g[2][8] = 'k'; g[2][9] = 'T'; g[2][10] = 'k'; g[2][11] = 'k'; g[2][12] = 'k'; g[3][8] = 'k'; g[3][9] = 'k'; g[3][10] = 'k'; }
    if (o.angry) { g[1][9] = 'K'; g[1][10] = 'K'; g[1][11] = 'K'; }
    if (o.chop) { const w = o.spy ? 'C' : 'S'; g[6][14] = 'K'; g[6][15] = 'K'; g[6][16] = 'K'; g[7][14] = w; g[7][15] = w; g[7][16] = w; g[7][17] = 'K'; g[8][16] = 'K'; g[8][17] = 'K'; }
    if (o.feet) { const st = o.step ? 1 : 0;
      const F = o.kick ? ['......KYK...KYYYYK', '.....KYYK.........'] : st ? ['.....KYK....KYK...', '....KYYK...KYYK...'] : ['......KYK..KYK....', '.....KYYK.KYYK....'];
      for (const r of F) g.push(r.split('')); }
    const out = gridPad(g, 6);
    if ((o.spy || o.fedora) && !o.nohat) { const put = (y, x0, str) => str.split('').forEach((c, i) => { if (c !== '.') out[y][x0 + i] = c; });
      put(2, 7, 'KKKKKK'); put(3, 6, 'KFFFFFFK'); put(4, 6, 'KffffffK'); put(5, 3, 'KKFFFFFFFFFFKK'); put(6, 4, 'KKKKKKKKKKKK'); }
    return out; },
};
/* =====================================================================
   PERSONAJES ANTERIORES (para mantener la familia consistente)
   ===================================================================== */
ELENCO.brote = {
  nombre: 'Brote', rol: 'Maceta con audífonos', pelicula: 'Lo-Fi Codes',
  voz: { base: 440, paso: 1.05, onda: 'square' },
  pal: { K: PXK, R: [226, 134, 90], P: [200, 104, 66], Q: [156, 74, 50], g: [70, 128, 62], G: [128, 196, 94], H: [70, 62, 84], M: [240, 188, 74], m: [198, 142, 52], T: [250, 250, 250], E: [240, 150, 140] },
  cell: 3.2, foot: 11,
  base: ['.....HHHHHHHHHHHH.....', '...HH....KK.KK....HH..', '..H.....KGGKGGK.....H.', '.H.....KGGgKgGGK....H.', '.H.....KGgKKKgGK....H.', '.H.....KgKggKKgK....H.', '.H......KKggKK......H.',
    'KKKKKKKKKKKKKKKKKKKKKK', 'MmKRRRRRRRRRRRRRRRRKmM', 'MmKKKKKKKKKKKKKKKKKKmM', 'KK.KPPPPPPPPPPPPPPQKKK', '...KPPKKTPPPPKKTPPQK..', '...KPPKKKPPPPKKKPPQK..', '...KPEEPPPKKPPPEEPQK..',
    '....KPPPPPPPPPPPPQK...', '....KPPPPPPPPPPPPQK...', '....KQQPPPPPPPPQQQK...', '.....KKKKKKKKKKKKK....', '......KPQK...KPQK.....', '......KPQK...KPQK.....', '......KKKK...KKKK.....', '......................'],
  eyes: [[6, 11], [13, 11]],
  frame(o = {}) { const g = gridOf(this.base); if (o.legL) gridLift(g, 6, 9, o.legL, 18); if (o.legR) gridLift(g, 13, 16, o.legR, 18); gridEyes(g, this.eyes, 'P', o); return gridPad(g, 4); },
};
ELENCO.tetera = {
  nombre: 'Tetera', rol: 'Barista del carrito de café', pelicula: 'Lo-Fi Codes',
  voz: { base: 349, paso: 1.04, onda: 'triangle' },
  pal: { K: PXK, C: [118, 196, 176], c: [78, 148, 134], Y: [252, 222, 130], T: [250, 250, 250], L: [236, 120, 96], b: [120, 86, 62] },
  cell: 4.2, foot: 9,
  base: ['........KK..........', '.......KYYK.........', '.....KKKKKKKK.......', '....KCCCCCCCCK......', '...KKKKKKKKKKKK.....', '..KCCCCCCCCCCCCK....', '.KCCCCCCCCCCCCCCK.KK',
    'KKCCKKTCCCCKKTCCKKCK', 'KCKCKKKCCCCKKKCCCKCK', 'KCKCCCCCCCCCCCCCKCK.', 'KCKCLLCCCKKCCLLCKK..', '.KKCCCCCCCCCCCCcK...', '...KcCCCCCCCCccK....', '....KcccccccccK.....', '.....KKKKKKKKKK.....', '......KK....KK......', '......KK....KK......', '....................'],
  eyes: [[4, 7], [11, 7]],
  frame(o = {}) { const g = gridOf(this.base); gridEyes(g, this.eyes, 'C', o); return gridPad(g, 4); },
};
ELENCO.aguada = {
  nombre: 'Aguada', rol: 'Tacita con boina (diseño de Nico)', pelicula: 'Claude Hollywood 101',
  voz: { base: 466, paso: 1.05, onda: 'square' },
  pal: { K: PXK, B: [200, 112, 24], X: [72, 40, 0], D: [40, 24, 0], O: [112, 224, 248], T: [248, 248, 248], S: [24, 168, 200], W: [238, 244, 244] },
  cell: 3.4, foot: 8,
  base: ['...........KKKKK.KK...', '..........KBBBBXKXK...', '.........KBBBBBBXK....', '..........KBBBBXXDK...', 'KKKKKKKKKKKKKKKKXXDK..', 'KWWWWWWWWWWWWWWKXDDK..', 'KWWWWWWWWWWWWWWWKDDK..',
    'KWWWWWWWWWWWWWWWWKK...', 'KOOKKTOOOOOOKKTOSK.K..', 'KOOKKKOOOOOOKKKOSKK.K.', 'KOOKKKOOOOOOKKKOSK.K.K', 'KOOOOOOOOOOOOOOOSK.K.K', 'KOOOOOOOOOOOOOOOSK.K.K', 'KOOOOOOOOOOOOOOOSKK.K.',
    'KOOOOOOOOOOOOOOOSK.K..', 'KOOOOOOOOOOOOOOOSKK...', 'KKOOSKKKKKKKKOOSKK....', '.KOOSK......KOOSK.....', '.KOOSK......KOOSK.....', '.KOOSK......KOOSK.....', '.KOOSK......KOOSK.....', '.KKKKK......KKKKK.....'],
  eyes: [[3, 8], [12, 8]],
  frame(o = {}) { const g = gridOf(this.base); gridEyes(g, this.eyes, 'O', o); return gridPad(g, 4); },
};

/* =====================================================================
   ¡TIEMBLA, FERMÍN! · el flan cobarde, el notario reloj y los fantasmas Ulloa
   Se arman por forma (filas de medio ancho) y el contorno sale solo, como los transeúntes.
   ===================================================================== */
/* contorno: todo vacío que toca algo pintado (salvo el propio contorno) se vuelve K */
function gridOutline(g, k = 'K') {
  const H_ = g.length, W_ = g[0].length, out = g.map(r => r.slice());
  for (let y = 0; y < H_; y++) for (let x = 0; x < W_; x++) if (g[y][x] === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.' && g[y + dy][x + dx] !== k)) out[y][x] = k;
  return out;
}
const gridBlank = (w, h) => Array.from({ length: h }, () => Array(w).fill('.'));
/* ojo de 3×2 como el de Teo (brillo arriba a la derecha) para que gridEyes sepa parpadear, sonreír o abrirlo */
function gridEye(g, x, y) { g[y][x] = 'K'; g[y][x + 1] = 'K'; g[y][x + 2] = 'T'; g[y + 1][x] = 'K'; g[y + 1][x + 1] = 'K'; g[y + 1][x + 2] = 'K'; }
/* =====================================================================
   FERMÍN ARRIETA · flan de caramelo con bracitos. Cobarde de nacimiento: tiembla por todo y, cuando se asusta
   de verdad, el caramelo se le escurre por los lados. Debe tres meses de alquiler. Linterna Kronotek.
   Opciones: legL/legR, blink, happy, wide, mouthO (grito), smile, flat, worry (cejas), sweat, melt (goterones),
   arms: 'up' (manos arriba) | 'torch' (linterna al frente) | 'hose' (boquilla de la aspiradora) | 'phone',
   sheet (disfrazado de fantasma con una sábana), wet (empapado), back (de espaldas).
   ===================================================================== */
ELENCO.fermin = {
  nombre: 'Fermín Arrieta', rol: 'Flan de caramelo; inquilino del 4.º B de la calle Almagre · protagonista', pelicula: '¡Tiembla, Fermín!',
  voz: { base: 587, paso: 1.06, onda: 'square' },
  pal: { K: PXK, C: [156, 82, 26], c: [212, 134, 52], D: [104, 50, 16], Y: [250, 218, 128], y: [226, 182, 86], Z: [198, 148, 64], W: [255, 240, 190], T: [255, 255, 255], E: [244, 142, 128],
    g: [150, 156, 166], G: [96, 100, 112], L: [255, 246, 196], l: [130, 196, 236], S: [244, 244, 240], s: [206, 210, 222], B: [72, 30, 10], h: [70, 70, 78], r: [210, 60, 50] },
  cell: 3.3, foot: 12,
  faceRect: [2, 1, 22, 21],
  frame(o = {}) {
    const W_ = 32, cx = 12, top = 3, HW = [5, 6, 6, 7, 7, 7, 8, 8, 8, 8, 8, 9, 9, 9, 9, 9], B = HW.length, g = gridBlank(W_, top + B + 4);
    for (let r = 0; r < B; r++) { const hw = HW[r], y = top + r; for (let x = cx - hw; x < cx + hw; x++) {
      let c = o.sheet ? 'S' : r < 4 ? (r === 0 ? 'c' : r === 1 && x > cx - hw + 1 && x < cx - 1 ? 'c' : 'C') : 'Y';
      if (!o.sheet && r >= 4) { if (x >= cx + hw - 2) c = 'y'; if (x === cx + hw - 1 || r === B - 1) c = 'Z'; if (x === cx - hw && r > 4) c = 'W'; }
      if (o.sheet && x >= cx + hw - 2) c = 's';
      g[y][x] = c; } }
    if (!o.sheet) {
      /* goterones de caramelo que bajan por el flan (más largos si se derrite de miedo) */
      const drips = [[-5, 2], [-2, 4], [1, 1], [4, 3], [6, 2]];
      for (const [dx, L] of drips) { const x = cx + dx, n = L + (o.melt ? 3 : 0); for (let k = 0; k < n; k++) { const y = top + 4 + k; if (g[y] && g[y][x] !== '.') g[y][x] = k === n - 1 ? 'D' : 'C'; } }
      for (let x = cx - 5; x < cx + 5; x++) g[top + 3][x] = 'C'; g[top + 3][cx + 4] = 'D'; g[top + 3][cx - 6] = 'D';
    } else {
      /* sábana: bajo ondulado y la coronilla de caramelo que asoma */
      for (const x of [cx - 1, cx]) g[top - 1][x] = 'C';
    }
    /* bracitos */
    const ay = top + 9, hwA = HW[9], arm = (side, kind) => { const xa = side < 0 ? cx - hwA - 1 : cx + hwA, col = o.sheet ? 'S' : 'Y';
      if (kind === 'up') { g[ay][xa] = col; for (let k = 1; k < 5; k++) g[ay - k][xa + side * (k > 2 ? 1 : 0)] = col; }
      else if (kind === 'fwd') { g[ay][xa] = col; g[ay][xa + side] = col; g[ay + 1][xa + side] = col; }
      else { g[ay][xa] = col; g[ay + 1][xa] = col; g[ay + 2][xa + side] = col; } };
    arm(-1, o.arms === 'up' ? 'up' : 'down'); arm(1, o.arms === 'up' ? 'up' : o.arms === 'torch' || o.arms === 'hose' || o.arms === 'phone' ? 'fwd' : 'down');
    /* patitas */
    const legY = top + B; [[cx - 4, o.legL], [cx + 2, o.legR]].forEach(([x, lift]) => { const n = 3 - (lift ? Math.min(2, lift) : 0); for (let k = 0; k < n; k++) { g[legY + k][x] = o.sheet ? 's' : 'y'; g[legY + k][x + 1] = o.sheet ? 's' : 'Z'; } });
    if (o.sheet) for (let x = cx - 9; x < cx + 9; x++) if ((x + (o.ph || 0)) % 3 === 0) g[top + B - 1][x] = '.';
    let P = gridOutline(g);
    if (o.back) return P;
    /* cara */
    const ey = top + 7, E = [[cx - 5, ey], [cx + 2, ey]];
    if (o.sheet) { for (const [x, y] of E) { P[y][x + 1] = 'K'; P[y][x + 2] = 'K'; P[y + 1][x + 1] = 'K'; P[y + 1][x + 2] = 'K'; } P[ey + 3][cx] = 'K'; P[ey + 3][cx - 1] = 'K'; P[ey + 4][cx] = 'K'; P[ey + 4][cx - 1] = 'K'; }
    else {
      for (const [x, y] of E) gridEye(P, x, y);
      gridEyes(P, E, 'Y', o);
      if (o.worry || (!o.happy && !o.smile && !o.flat)) { P[ey - 2][cx - 5] = 'D'; P[ey - 2][cx - 4] = 'D'; P[ey - 3][cx - 3] = 'D'; P[ey - 2][cx + 4] = 'D'; P[ey - 2][cx + 3] = 'D'; P[ey - 3][cx + 2] = 'D'; }
      P[ey + 2][cx - 7] = 'E'; P[ey + 2][cx - 6] = 'E'; P[ey + 2][cx + 5] = 'E'; P[ey + 2][cx + 6] = 'E';
      const my = ey + 3;
      if (o.mouthO) { for (const [x, y] of [[cx - 1, my], [cx, my], [cx - 2, my + 1], [cx + 1, my + 1], [cx - 2, my + 2], [cx + 1, my + 2], [cx - 1, my + 3], [cx, my + 3]]) P[y][x] = 'K'; P[my + 1][cx - 1] = 'B'; P[my + 1][cx] = 'B'; P[my + 2][cx - 1] = 'B'; P[my + 2][cx] = 'r'; }
      else if (o.happy || o.smile) { P[my][cx - 2] = 'K'; P[my + 1][cx - 1] = 'K'; P[my + 1][cx] = 'K'; P[my][cx + 1] = 'K'; }
      else if (o.flat) { for (let x = cx - 2; x < cx + 2; x++) P[my + 1][x] = 'K'; }
      else { P[my + 1][cx - 2] = 'K'; P[my][cx - 1] = 'K'; P[my + 1][cx] = 'K'; P[my][cx + 1] = 'K'; }   // boca temblona en zigzag
    }
    if (o.sweat) gridPut(P, cx + 9, top + 1, ['.l', 'll', 'l.']), gridPut(P, cx - 11, top + 3, ['l.', 'll']);
    if (o.wet) for (const [x, y] of [[cx - 7, top + 6], [cx + 6, top + 9], [cx - 3, top + 12], [cx + 3, top + 14], [cx - 8, top + 13]]) { if (P[y][x] !== '.') P[y][x] = 'l'; if (P[y + 1] && P[y + 1][x] !== '.') P[y + 1][x] = 'l'; }
    if (o.wet) gridPut(P, cx - 10, top + B + 2, ['l']), gridPut(P, cx + 10, top + B + 1, ['l']);
    /* linterna Kronotek (o el teléfono, o la boquilla de la aspiradora) en la mano derecha */
    if (o.arms === 'torch') gridPut(P, cx + 10, ay - 1, ['KKKKKK', 'KGggLLK', 'KGggLLK', 'KKKKKK']);
    if (o.arms === 'hose') gridPut(P, cx + 10, ay - 1, ['KKKKKKKK', 'KhhhhhhK', 'KhhhhhhKK', 'KKKKKKKK']);
    if (o.arms === 'phone') gridPut(P, cx + 9, ay - 6, ['KKKK', 'KhhK', 'KlhK', 'KhhK', 'KhhK', 'KKKK']);
    return P;
  },
};
/* =====================================================================
   SEVERINO MANSILLA · reloj de bolsillo de oro; notario y presentador del concurso «Una noche, un millón».
   Las agujas, a las ocho y veinte, le hacen de bigote. Paraguas negro y farol.
   Opciones: blink, happy, wide, mouthO, umbrella, lantern, card (el cheque), point.
   ===================================================================== */
ELENCO.severino = {
  nombre: 'Severino Mansilla', rol: 'Reloj de bolsillo; notario y presentador de «Una noche, un millón»', pelicula: '¡Tiembla, Fermín!',
  voz: { base: 294, paso: 1.03, onda: 'triangle' },
  pal: { K: PXK, G: [214, 168, 60], g: [168, 120, 36], H: [250, 222, 130], T: [252, 250, 240], t: [214, 210, 200], k: [60, 56, 60], E: [244, 142, 128], R: [176, 40, 46], U: [40, 38, 46], u: [70, 68, 80], L: [255, 214, 120], l: [120, 100, 70], P: [236, 230, 210], p: [120, 160, 110] },
  cell: 3.1, foot: 13,
  faceRect: [5, 11, 26, 33],
  frame(o = {}) {
    /* 6 filas libres arriba para el paraguas; la esfera centrada en cy */
    const W_ = 34, cx = 15, cy = 22, R = 9.4, g = gridBlank(W_, 36), TW = Math.PI * 2;
    /* corona (arete y botón) y la pajarita en el cuello del reloj */
    gridPut(g, cx - 2, 6, ['.GGG.', 'G...G', '.GGG.']); gridPut(g, cx - 1, 9, ['ggg']);
    for (let y = 0; y < 36; y++) for (let x = 0; x < W_; x++) { const d = Math.hypot(x + .5 - (cx + .5), y + .5 - cy); if (d <= R) g[y][x] = d > R - 1.6 ? (x > cx + 2 || y > cy + 4 ? 'g' : 'G') : d > R - 2.4 ? 'H' : 'T'; }
    for (let a = 0; a < 12; a++) { const x = Math.round(cx + Math.sin(a / 12 * TW) * (R - 3.2)), y = Math.round(cy - .5 - Math.cos(a / 12 * TW) * (R - 3.2)); if (g[y][x] === 'T') g[y][x] = a % 3 ? 't' : 'k'; }
    gridPut(g, cx - 3, 10, ['RR.RR', 'RRgRR', 'RR.RR']);
    /* patas finas */
    for (const [x, lift] of [[cx - 3, o.legL], [cx + 2, o.legR]]) { const n = 3 - (lift ? Math.min(2, lift) : 0); for (let k = 0; k < n; k++) g[cy + 10 + k][x] = 'u'; }
    const P = gridOutline(g);
    /* ojos en la esfera y las agujas como bigote (8:20) */
    const E = [[cx - 4, cy - 5], [cx + 2, cy - 5]];
    for (const [x, y] of E) gridEye(P, x, y); gridEyes(P, E, 'T', o);
    gridPut(P, cx - 5, cy - 1, ['KK......KK', '.KKK..KKK.', '...KKKK...']);
    if (o.mouthO) gridPut(P, cx - 1, cy + 2, ['KK', 'KK']); else if (o.happy) gridPut(P, cx - 2, cy + 2, ['K..K', '.KK.']);
    P[cy - 2][cx - 6] = 'E'; P[cy - 2][cx + 6] = 'E';
    /* paraguas negro abierto (mango en la mano izquierda), farol encendido, el cheque */
    if (o.umbrella) { gridPut(P, cx - 12, 0, ['.......KKKKKKKKKK.......', '....KKKUUUUUUUUUUKKK....', '..KKUUUuUUUUUuUUUUUUKK..', '.KUUUUUUUUUUUUUUUUUUUUK.', 'KUUuUUUUUUuUUUUUUuUUUUUK', 'KKKK.KKKKK.KKKKK.KKKKKKK']);
      for (let y = 6; y < cy + 6; y++) P[y][cx - 12] = 'K'; gridPut(P, cx - 13, cy + 6, ['K.', '.K']); }
    if (o.lantern) gridPut(P, cx + 10, cy, ['..KK..', '.KKKK.', 'KLLLLK', 'KLlLLK', 'KLLLLK', 'KKKKKK']);
    if (o.card) gridPut(P, cx + 10, cy - 2, ['KKKKKKKKKKK', 'KPPPPPPPPPK', 'KPpppPPPPPK', 'KPPPPPppPPK', 'KKKKKKKKKKK']);
    return P;
  },
};
/* =====================================================================
   LOS ULLOA · tres fantasmas de sábana (translúcidos: la paleta lleva alfa). Flotan, no caminan: el bajo
   ondula con la fase ph (0–3). Opciones: ph, arms ('up' = ¡buu!, 'wave' = adiós), blink, wide, mouthO, angry, laugh.
   ===================================================================== */
const GHOST_PAL = { K: [52, 60, 104, 235], S: [232, 242, 255, 205], s: [180, 198, 236, 195], T: [255, 255, 255, 255], E: [255, 170, 190, 190], k: [24, 26, 44, 255] };
function ghostFrame(spec, o, extra) {
  const W_ = spec.w, cx = spec.cx, top = spec.top, HW = spec.hw, B = HW.length, g = gridBlank(W_, top + B + 3);
  for (let r = 0; r < B; r++) { const hw = HW[r], y = top + r; for (let x = cx - hw; x < cx + hw; x++) g[y][x] = x >= cx + hw - 2 ? 's' : 'S'; }
  /* bajo ondulado que corre con la fase */
  const ph = o.ph || 0, hy = top + B; for (let x = cx - HW[B - 1]; x < cx + HW[B - 1]; x++) { const k = (x + ph) % 4; if (k === 0) { g[hy][x] = 'S'; g[hy + 1][x] = 's'; } else if (k === 1) g[hy][x] = 's'; else if (k === 3) g[hy - 1][x] = '.'; }
  /* bracitos de sábana */
  const ay = top + spec.arm;
  if (o.arms === 'up' || o.arms === 'wave') { for (let k = 0; k < 4; k++) { g[ay - k][cx - HW[spec.arm] - 1] = 'S'; if (o.arms === 'up' || ((o.ph || 0) % 2 === 0)) g[ay - k][cx + HW[spec.arm]] = 'S'; else if (k < 2) g[ay - k][cx + HW[spec.arm] + k] = 'S'; } }
  else { g[ay][cx - HW[spec.arm] - 1] = 'S'; g[ay + 1][cx - HW[spec.arm] - 1] = 's'; g[ay][cx + HW[spec.arm]] = 's'; g[ay + 1][cx + HW[spec.arm]] = 's'; }
  let P = gridOutline(g);
  /* ojos: óvalos negros (huecos de la sábana) con un brillo; enfadados o muy abiertos */
  const ey = top + spec.eye, E = [[cx - 4, ey], [cx + 1, ey]];
  for (const [x, y] of E) { if (o.blink) { P[y + 2][x] = 'k'; P[y + 2][x + 1] = 'k'; P[y + 2][x + 2] = 'k'; continue; }
    const h = o.wide ? 4 : 3; for (let k = 0; k < h; k++) { P[y + k][x] = 'k'; P[y + k][x + 1] = 'k'; if (o.wide) P[y + k][x + 2] = 'k'; } P[y][x + 1] = 'T';
    if (o.angry) { P[y - 1][x] = x < cx ? '.' : 'k'; P[y - 1][x + 1] = 'k'; P[y - 1][x + 2] = x < cx ? 'k' : '.'; } }
  const my = ey + 5;
  if (o.mouthO) gridPut(P, cx - 2, my, ['.kk.', 'kkkk', 'kkkk', '.kk.']);
  else if (o.laugh) gridPut(P, cx - 2, my, ['kkkk', '.kk.']);
  else if (o.angry) gridPut(P, cx - 2, my + 1, ['.kk.', 'k..k']);
  else gridPut(P, cx - 1, my, ['kk']);
  P[ey + 3][cx - 6] = 'E'; P[ey + 3][cx + 4] = 'E';
  if (extra) extra(P, cx, top, o);
  return P;
}
const ghostDef = (id, nombre, rol, voz, spec, pal, extra) => { ELENCO[id] = { nombre, rol, pelicula: '¡Tiembla, Fermín!', ghost: true, voz, pal: { ...GHOST_PAL, ...pal }, cell: spec.cell, foot: spec.cx, faceRect: spec.face, frame(o = {}) { return ghostFrame(spec, o, extra); } }; };
ghostDef('rosaura', 'Doña Rosaura Ulloa', 'Fantasma de la señora de la casa; collar de perlas y velo. Tararea el vals de la familia.', { base: 330, onda: 'triangle' },
  { w: 26, cx: 13, top: 6, cell: 3.6, face: [1, 1, 27, 23], eye: 6, arm: 9, hw: [3, 5, 6, 7, 7, 7, 7, 7, 7, 8, 8, 8, 8, 9, 9, 9, 10, 10, 10, 11, 11, 11] },
  { V: [190, 160, 230, 190], v: [150, 120, 200, 200], P: [252, 248, 236, 255], p: [200, 190, 180, 255] },
  (P, cx, top) => { gridPut(P, cx - 4, top - 4, ['...vv...', '.vVVVVv.', 'vVVVVVVv', 'V.VVVV.V']); for (let x = cx - 6; x <= cx + 5; x += 2) if (P[top + 13] && P[top + 13][x] !== '.') { P[top + 13][x] = 'P'; P[top + 13][x + 1] = 'p'; } P[top + 14][cx] = 'P'; });
ghostDef('evaristo', 'Don Evaristo Ulloa', 'Fantasma del señor de la casa; chistera, monóculo y bigote de manubrio. Lee el periódico de 1887.', { base: 220, onda: 'pulse' },
  { w: 26, cx: 13, top: 8, cell: 3.5, face: [1, 0, 27, 22], eye: 4, arm: 8, hw: [5, 6, 7, 7, 7, 8, 8, 8, 8, 8, 9, 9, 9, 9, 9, 10, 10] },
  { H: [34, 32, 40, 235], h: [70, 66, 84, 235], R: [150, 40, 50, 235], M: [230, 190, 80, 255], m: [200, 230, 255, 140] },
  (P, cx, top, o) => { gridPut(P, cx - 6, top - 8, ['..HHHHHHHH..', '..HhHHHHHH..', '..HhHHHHHH..', '..HhHHHHHH..', '..RRRRRRRR..', 'HHHHHHHHHHHH']);
    if (!o.mouthO) gridPut(P, cx - 5, top + 8, ['kk......kk', '.kkk..kkk.', '...kkkk...']);
    if (!o.wide && !o.blink) gridPut(P, cx, top + 3, ['MMMMM', 'Mm..M', 'M...M', 'MMMMM']); gridPut(P, cx + 4, top + 7, ['M', 'M', '.M']); });
ghostDef('pituca', 'Pituca Ulloa', 'Fantasmita de la hija pequeña; lazo rosa y coletas. Juega con canicas y se ríe de todo.', { base: 880, onda: 'square' },
  { w: 20, cx: 10, top: 5, cell: 3.0, face: [0, 1, 21, 18], eye: 4, arm: 7, hw: [3, 5, 6, 6, 6, 7, 7, 7, 7, 7, 8, 8, 8] },
  { R: [244, 120, 170, 240], r: [200, 80, 130, 240] },
  (P, cx, top) => { gridPut(P, cx - 5, top - 3, ['RR......RR', 'RrR.RR.RrR', '.RRRrrRRR.', '..RR..RR..']); });
/* =====================================================================
   TRANSEÚNTES · vecinos de Almagre (fondo vivo: caminan, esperan, miran pasar a Teo). Se generan por forma:
   una lista de [medio ancho, carácter] por fila; el contorno, los ojos, las mejillas, la sombra lateral y las
   piernas salen igual para todos, así encajan con el resto del elenco.
   ===================================================================== */
function npcFrame(spec, o = {}, extra) {
  const W = 20, cx = 10, B = spec.length, H_ = B + 6, g = Array.from({ length: H_ }, () => Array(W).fill('.'));
  spec.forEach(([hw, ch], r) => { for (let c = cx - hw; c < cx + hw; c++) g[r + 1][c] = ch; if (hw > 2) g[r + 1][cx + hw - 1] = ch === ch.toUpperCase() ? ch.toLowerCase() : ch; });
  const legR = B + 1, lens = [3 - (o.legL ? 2 : 0), 3 - (o.legR ? 2 : 0)];
  [[cx - 3, lens[0]], [cx + 1, lens[1]]].forEach(([c0, L]) => { for (let k = 0; k < L; k++) { g[legR + k][c0] = 'j'; g[legR + k][c0 + 1] = 'j'; } });
  if (extra) extra(g, cx, o);
  const ey = o.eyeRow;   // ojos 2×2 con brillo, mejillas y boca
  for (const ex of [cx - 4, cx + 2]) { if (o.blink) { g[ey + 1][ex] = 'K'; g[ey + 1][ex + 1] = 'K'; } else { g[ey][ex] = 'K'; g[ey][ex + 1] = o.wide ? 'T' : 'K'; g[ey + 1][ex] = 'K'; g[ey + 1][ex + 1] = 'K'; if (o.wide) { g[ey - 1][ex] = 'K'; g[ey - 1][ex + 1] = 'K'; }
    else if (!o.corp) g[ey][ex] = 'T'; } }   // ojos con vida: 2×2 con brillo arriba a la izquierda (los corporativos, no)
  g[ey + 2][cx - 5] = 'E'; g[ey + 2][cx + 4] = 'E'; if (o.happy) { g[ey + 2][cx - 1] = 'K'; g[ey + 2][cx] = 'K'; } else g[ey + 3][cx - 1] = 'K';
  const out = g.map(r => r.slice());   // contorno: todo vacío que toca algo pintado
  for (let y = 0; y < H_; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.' && g[y + dy][x + dx] !== 'K')) out[y][x] = 'K';
  return out;
}
const NPC_PAL = { K: PXK, T: [255, 255, 255], E: [244, 142, 128], j: [60, 56, 64] };
const npcDef = (id, nombre, rol, pal, spec, eyeRow, voz, extra) => { ELENCO[id] = { nombre, rol, pelicula: 'Entre el Vapor y el Bit', npc: true, voz, pal: { ...NPC_PAL, ...pal }, cell: 3.3, foot: 10, frame(o = {}) { return npcFrame(spec, { ...o, eyeRow, corp: CORP.has(id), narrow: id === 'ivan' }, extra); } }; };
const CORP = new Set(['becario']);   // los de Sinergia conservan los ojos vacíos
const MUG = [[6, 'w'], [6, 'W'], [6, 'W'], [6, 'B'], [6, 'B'], [6, 'W'], [6, 'W'], [6, 'W'], [6, 'W'], [6, 'W'], [6, 'W'], [6, 'W'], [5, 'W']];
const mugHandle = (g, cx) => { for (let r = 4; r <= 9; r++) g[r][cx + 8] = 'K'; g[4][cx + 7] = 'K'; g[9][cx + 7] = 'K'; };
npcDef('mateo', 'Mateo Quiroga', 'Taza de oficina; siempre llega tarde a la parada', { W: [244, 244, 240], w: [200, 200, 204], B: [70, 110, 170], b: [50, 84, 140] }, MUG, 7, { base: 330, onda: 'square' }, mugHandle);
npcDef('ines', 'Inés Barragán', 'Taza de cerámica verde; abre la floristería', { W: [150, 196, 160], w: [110, 150, 120], B: [240, 236, 220], b: [200, 196, 180] }, MUG, 7, { base: 520, onda: 'triangle' }, mugHandle);
npcDef('lucia', 'Lucía Benavente', 'Tostada; estudiante con prisa', { C: [176, 110, 54], c: [140, 84, 40], P: [240, 206, 140], p: [214, 176, 112] },
  [[4, 'C'], [6, 'C'], [7, 'P'], [7, 'P'], [7, 'P'], [7, 'P'], [7, 'P'], [7, 'P'], [7, 'P'], [7, 'P'], [7, 'P'], [7, 'C']], 5, { base: 600, onda: 'square' });
npcDef('anselmo', 'Anselmo Requena', 'Lata de conservas; jubilado que pasea al alba', { S: [190, 194, 200], s: [140, 146, 154], R: [196, 54, 48], r: [150, 36, 34], Y: [240, 200, 80], y: [200, 160, 60] },
  [[5, 'S'], [5, 'S'], [5, 'R'], [5, 'R'], [5, 'Y'], [5, 'R'], [5, 'R'], [5, 'R'], [5, 'R'], [5, 'R'], [5, 'S'], [5, 'S']], 5, { base: 260, onda: 'triangle' });
npcDef('carmen', 'Carmen Olaizola', 'Cebolla morada; vende flores en la esquina', { G: [96, 160, 70], g: [70, 120, 50], P: [156, 70, 140], p: [120, 50, 108] },
  [[1, 'G'], [1, 'G'], [3, 'P'], [5, 'P'], [6, 'P'], [7, 'P'], [7, 'P'], [7, 'P'], [7, 'P'], [6, 'P'], [5, 'P'], [3, 'P']], 6, { base: 440, onda: 'triangle' });
npcDef('ivan', 'Iván Salcedo', 'Botella de leche; repartidor madrugador', { R: [200, 60, 50], r: [160, 40, 34], M: [246, 246, 240], m: [206, 210, 214], L: [90, 150, 210], l: [70, 120, 180] },
  [[2, 'R'], [2, 'M'], [2, 'M'], [3, 'M'], [4, 'M'], [5, 'M'], [5, 'L'], [5, 'L'], [5, 'M'], [5, 'M'], [5, 'M'], [5, 'M'], [5, 'M']], 8, { base: 380, onda: 'square' });
npcDef('nora', 'Nora Echeverría', 'Lata de té con flores; maestra de primaria', { S: [230, 214, 170], s: [190, 172, 130], R: [90, 140, 120], r: [64, 110, 92], Y: [240, 150, 160], y: [200, 120, 130] },
  [[5, 'S'], [5, 'R'], [5, 'R'], [5, 'Y'], [5, 'R'], [5, 'R'], [5, 'R'], [5, 'Y'], [5, 'R'], [5, 'R'], [5, 'S']], 4, { base: 560, onda: 'triangle' });
/* =====================================================================
   LICENCIA PARA GRAZNAR · el villano y sus becarios
   ===================================================================== */
/* DOCTOR BEIGE · archivador de tres cajones, monóculo y bigote de manillar. Quiere que todo Almagre sea gris,
   tridimensional, inanimado y corporativo. Opciones: blink, angry, laugh (boca abierta bajo el bigote), wide, point (brazo
   hacia la derecha), party (al final, el rayo invertido lo deja de colores y con gorro de fiesta), legL/legR */
ELENCO.beige = {
  nombre: 'Doctor Beige', rol: 'Archivador villano; dueño de Sinergia S.A. y de la Isla Gris', pelicula: 'Licencia para graznar',
  voz: { base: 147, paso: 1.02, onda: 'pulse' },
  pal: { K: PXK, B: [214, 200, 170], b: [172, 158, 128], H: [150, 152, 160], h: [96, 98, 108], M: [214, 176, 96], m: [214, 236, 244], T: [255, 255, 255], R: [118, 40, 50], r: [80, 26, 34], E: [226, 150, 130],
    P: [236, 92, 124], Y: [252, 214, 80], G: [96, 196, 120], U: [96, 150, 236], k: [40, 40, 46] },
  cell: 3.4, foot: 13,
  frame(o = {}) {
    const W = 27, Hh = 36, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
    const X0 = 3, X1 = 23, Y0 = 2, Y1 = 31, body = o.party ? (y => 'PYGU'[Math.floor((y - Y0) / 4) % 4]) : (() => 'B');
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) set(x, y, x === X0 || x === X1 || y === Y0 || y === Y1 ? 'K' : x > X1 - 3 ? 'b' : body(y));
    for (const yd of [12, 22]) for (let x = X0 + 1; x < X1; x++) { set(x, yd, 'K'); set(x, yd + 1, 'b'); }   // juntas de los cajones
    for (const yh of [27]) { for (let x = 11; x <= 15; x++) set(x, yh, 'H'); set(10, yh, 'K'); set(16, yh, 'K'); for (let x = 11; x <= 15; x++) set(x, yh + 1, 'h'); }   // tiradores
    /* la cara en el cajón de arriba: ojos, monóculo, cejas, bigote y la boca */
    const eyes = [[8, 6], [16, 6]];
    for (const [ex, ey] of eyes) { if (o.blink) { set(ex, ey + 1, 'K'); set(ex + 1, ey + 1, 'K'); set(ex + 2, ey + 1, 'K'); } else { set(ex, ey, 'K'); set(ex + 1, ey, o.wide ? 'T' : 'K'); set(ex + 2, ey, 'K'); set(ex, ey + 1, 'K'); set(ex + 1, ey + 1, 'K'); set(ex + 2, ey + 1, 'K'); if (o.wide) { set(ex, ey - 1, 'K'); set(ex + 2, ey - 1, 'K'); } else set(ex + 1, ey, 'T'); }
      if (o.angry) { set(ex - (ex < 12 ? 0 : 1), ey - 2, 'K'); set(ex + 1, ey - 2, 'K'); set(ex + 2 + (ex < 12 ? 1 : 0), ey - 3 + (ex < 12 ? 1 : 0), 'K'); } }
    for (const [dx, dy] of [[-1, -1], [0, -2], [1, -2], [2, -2], [3, -1], [4, 0], [4, 1], [3, 2], [2, 3], [1, 3], [0, 3], [-1, 2], [-2, 1], [-2, 0]]) set(17 + dx, 6 + dy, 'M');   // monóculo
    set(20, 9, 'M'); set(21, 10, 'M'); set(21, 11, 'M');   // la cadenita
    const mY = 10; for (let x = 8; x <= 18; x++) set(x, mY, 'k'); for (const [x, y] of [[7, 9], [6, 8], [19, 9], [20, 8], [9, 11], [17, 11]]) set(x, y, 'k');   // bigote de manillar
    if (o.laugh) { set(10, 11, 'K'); set(16, 11, 'K'); for (let x = 11; x <= 15; x++) set(x, 11, 'r'); }
    /* corbata gris oscuro en el cajón del medio */
    if (!o.party) for (let y = 13; y <= 21; y++) { const w = y < 15 ? 1 : y < 20 ? 2 : 1; for (let x = 13 - w; x <= 13 + w - (y < 15 ? 0 : 1); x++) set(x, y, y === 13 ? 'K' : 'R'); }
    if (o.party) { for (const [x, y] of [[13, -1], [12, 0], [13, 0], [14, 0], [11, 1], [12, 1], [13, 1], [14, 1], [15, 1]]) set(x, y + 0, 'P'); set(13, 0, 'Y'); }
    /* el brazo que señala (una regla de oficina) */
    if (o.point) for (let x = X1 + 1; x < W; x++) { set(x, 16, 'K'); set(x, 17, 'h'); set(x, 18, 'K'); }
    /* patitas */
    const lift = [o.legL ? 1 : 0, o.legR ? 1 : 0]; [[6, 0], [18, 1]].forEach(([x0, i]) => { for (let y = Y1 + 1; y <= Y1 + 3 - lift[i]; y++) for (let x = x0; x < x0 + 3; x++) set(x, y, 'K'); });
    return g;
  },
};
/* LOS BECARIOS DE SINERGIA · cajas de cartón con corbata y diadema (los secuaces). Opciones: blink, happy, wide, angry, legL/legR, open (la caja abierta: el disfraz de Ramiro) */
const BOX = [[6, 'c'], [6, 'C'], [6, 'C'], [6, 'C'], [6, 'C'], [6, 'C'], [6, 'C'], [6, 'C'], [6, 'C'], [6, 'C'], [6, 'C'], [6, 'C'], [6, 'C']];
npcDef('becario', 'Becario de Sinergia', 'Caja de cartón con corbata y diadema; secuaz del Doctor Beige', { C: [200, 156, 100], c: [166, 120, 70], A: [228, 210, 160], R: [70, 72, 86], h: [40, 40, 46], m: [120, 124, 132] }, BOX, 5, { base: 233, onda: 'square' },
  (g, cx, o) => { for (let r = 1; r <= 13; r++) { g[r][cx - 1] = 'A'; } for (let c = cx - 6; c < cx + 6; c++) g[1][c] = 'c';   // la cinta y las solapas
    for (let r = 9; r <= 12; r++) { g[r][cx - 1] = 'R'; g[r][cx] = 'R'; } g[12][cx - 2] = 'R'; g[12][cx + 1] = 'R'; g[9][cx - 1] = 'R';   // corbata
    g[2][cx - 7] = 'h'; g[3][cx - 7] = 'h'; g[4][cx - 7] = 'm'; g[0][cx - 6] = 'h'; for (let c = cx - 5; c < cx + 6; c++) g[0][c] = c === cx - 5 ? 'h' : g[0][c]; g[5][cx - 7] = 'h'; g[6][cx - 6] = 'h';   // diadema con micro
    if (o.angry) { g[3][cx - 4] = 'K'; g[3][cx - 3] = 'K'; g[3][cx + 2] = 'K'; g[3][cx + 3] = 'K'; } });
/* =====================================================================
   SOLO SE NADA DOS VECES · el Barón Secamanos
   ===================================================================== */
/* EL BARÓN SECAMANOS · secamanos eléctrico de pared (esmalte blanco, boquilla cromada hacia abajo, botón grande, piloto rojo),
   bigote fino. Veintisiete años en el baño de la planta 40 de Sinergia sin que nadie se secara con él. Flota sobre su propio
   chorro (se dibuja con y > 0; el aire va aparte). Opciones: blink, angry, wide, happy (ojos en arco), laugh (boca abierta),
   blow (boquilla al rojo y piloto encendido), wet (gotas y churretes), sad. Mira al frente; la base es la punta de la boquilla. */
ELENCO.secamanos = {
  nombre: 'Barón Secamanos', rol: 'Secamanos del baño de la planta 40 de Sinergia S.A.; quiere secar Almagre', pelicula: 'Solo se nada dos veces',
  voz: { base: 123, paso: 1.02, onda: 'square' },
  pal: { K: PXK, W: [238, 236, 228], w: [200, 198, 192], L: [255, 255, 250], S: [196, 204, 214], s: [120, 128, 140], T: [255, 255, 255], k: [40, 38, 44],
    R: [214, 40, 40], Y: [255, 214, 90], O: [255, 140, 50], r: [120, 30, 40], M: [214, 176, 96], h: [150, 152, 160], B: [120, 190, 240], b: [80, 140, 210], E: [244, 142, 128] },
  cell: 3.2, foot: 13,
  frame(o = {}) {
    const W = 26, Hh = 29, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
    /* la carcasa: más ancha que alta, esquinas redondeadas, brillo arriba y sombra a la derecha */
    const X0 = 2, X1 = 23, Y0 = 2, Y1 = 19;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) { const cut = (y === Y0 || y === Y1) && (x === X0 || x === X1); if (cut) continue; set(x, y, y === Y0 ? 'L' : x > X1 - 3 ? 'w' : y > Y1 - 2 ? 'w' : 'W'); }
    for (let x = X0 + 1; x < X1; x++) set(x, Y0 + 1, 'S');   // la tira cromada de arriba
    set(X0 - 1, 5, 'h'); set(X0 - 1, 6, 'h'); set(X1 + 1, 5, 'h'); set(X1 + 1, 6, 'h');   // las orejetas del soporte de pared
    set(20, 5, o.blow ? 'Y' : 'R');   // el piloto
    /* la cara: ojos 2×2 con brillo arriba a la izquierda, cejas, bigote fino con las puntas hacia arriba y boca */
    const ey = 6; for (const x of [7, 16]) {
      if (o.blink) { set(x, ey + 1, 'K'); set(x + 1, ey + 1, 'K'); }
      else if (o.happy) { set(x - 1, ey + 1, 'K'); set(x, ey, 'K'); set(x + 1, ey, 'K'); set(x + 2, ey + 1, 'K'); }
      else { set(x, ey, 'T'); set(x + 1, ey, 'K'); set(x, ey + 1, 'K'); set(x + 1, ey + 1, 'K'); if (o.wide) { set(x, ey - 1, 'K'); set(x + 1, ey - 1, 'K'); } }
      const L = x < 12; if (o.angry) { set(L ? x - 1 : x + 2, ey - 2, 'k'); set(x, ey - 2, 'k'); set(x + 1, ey - 1, 'k'); set(L ? x + 2 : x - 1, ey - 1, 'k'); }
      if (o.sad) { set(L ? x + 1 : x, ey - 2, 'k'); set(L ? x + 2 : x - 1, ey - 2, 'k'); set(L ? x - 1 : x + 2, ey - 1, 'k'); } }
    if (o.wet || o.happy) { set(5, 9, 'E'); set(20, 9, 'E'); }
    for (let x = 8; x <= 17; x++) set(x, 10, 'k'); for (const x of [9, 10, 11, 14, 15, 16]) set(x, 9, 'k'); set(7, 9, 'k'); set(18, 9, 'k'); set(6, 8, 'k'); set(19, 8, 'k');   // bigote de manillar, grueso
    if (o.laugh) { for (let x = 11; x <= 14; x++) { set(x, 11, 'K'); set(x, 12, x === 11 || x === 14 ? 'K' : 'r'); } set(12, 13, 'K'); set(13, 13, 'K'); }
    else if (o.happy) { set(10, 11, 'K'); set(11, 12, 'K'); set(12, 12, 'K'); set(13, 12, 'K'); set(14, 12, 'K'); set(15, 11, 'K'); }
    else if (o.angry || o.sad) { set(10, 13, 'K'); set(11, 12, 'K'); set(12, 12, 'K'); set(13, 12, 'K'); set(14, 12, 'K'); set(15, 13, 'K'); }
    else for (let x = 11; x <= 14; x++) set(x, 12, 'K');
    /* el botón grande cromado, la rejilla de ventilación a la izquierda y la pegatina de las manos con aire a la derecha */
    for (let y = 13; y <= 18; y++) for (let x = 9; x <= 16; x++) { const d = Math.hypot(x - 12.5, (y - 15.6) * 1.2); if (d <= 2.9) set(x, y, d > 2 ? 's' : 'S'); }
    set(11, 14, 'T'); set(11, 15, 'T');
    for (const y of [14, 16]) for (let x = 4; x <= 7; x++) set(x, y, 's');
    for (let y = 13; y <= 17; y++) for (let x = 18; x <= 21; x++) set(x, y, 'b');
    set(19, 14, 'T'); set(20, 14, 'T'); set(19, 15, 'T'); set(18, 16, 'B'); set(20, 16, 'B'); set(21, 17, 'B');
    /* la boquilla cromada hacia abajo */
    for (let x = 9; x <= 16; x++) set(x, 20, 's');
    for (let y = 21; y <= 23; y++) for (let x = 10; x <= 15; x++) set(x, y, x === 15 ? 's' : x === 11 ? 'T' : 'S');
    for (let x = 11; x <= 14; x++) { set(x, 24, 'S'); set(x, 25, o.blow ? 'O' : 'k'); }
    set(12, 24, 'T');
    /* mojado: gotas en la carcasa y dos churretes */
    if (o.wet) { for (const [x, y] of [[4, 3], [6, 12], [21, 10], [17, 18], [3, 17], [22, 4]]) { set(x, y, 'B'); set(x, y + 1, 'b'); } for (let y = 11; y <= 19; y++) { set(4, y, y % 3 ? 'B' : 'b'); set(22, y - 3, y % 2 ? 'B' : 'b'); } }
    return gridOutline(g);
  },
};
/* =====================================================================
   FRECUENCIA MEDIALUNA · la DJ y la abuela del hotel
   ===================================================================== */
/* LOLA FRECUENCIA · radio de transistores rosa; la antena es su coleta. Locutora pop: burbujeante, coqueta, rápida.
   Opciones: blink, happy, wide, sad, sing (boca abierta), tears (lágrimas), sleep, phones (cascos puestos), shades (gafas en el asa),
   legL/legR. Mira a la derecha. */
ELENCO.lola = {
  nombre: 'Lola Frecuencia', rol: 'Locutora de radio pop (Radio Chicle → Radio Medialuna 88.8)', pelicula: 'Frecuencia Medialuna',
  voz: { base: 622, paso: 1.06, onda: 'square' },
  pal: { K: PXK, P: [236, 120, 168], p: [190, 84, 132], C: [252, 236, 214], c: [214, 192, 170], k: [60, 40, 56], R: [230, 60, 70], E: [255, 150, 160], T: [255, 255, 255],
    A: [200, 204, 214], a: [130, 134, 146], B: [110, 210, 255], H: [60, 60, 70], h: [110, 110, 122], Y: [255, 214, 80] },
  cell: 3.1, foot: 11,
  frame(o = {}) {
    const W = 24, Hh = 32, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
    const X0 = 2, X1 = 19, Y0 = 9, Y1 = 26;
    /* antena-coleta: sale del lado derecho de arriba y se inclina hacia atrás (izquierda), con bola en la punta */
    for (let i = 0; i < 8; i++) set(17 - Math.round(i * .55), 8 - i, 'A'); set(12, 0, 'K'); set(13, 0, 'R'); set(12, 1, 'R'); set(13, 1, 'R');
    /* asa */
    for (let x = 6; x <= 14; x++) set(x, 6, 'K'); set(5, 7, 'K'); set(15, 7, 'K'); set(5, 8, 'K'); set(15, 8, 'K');
    if (o.shades) { for (let x = 7; x <= 13; x++) set(x, 5, 'k'); set(8, 5, 'T'); }
    /* cuerpo */
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) set(x, y, x === X0 || x === X1 || y === Y0 || y === Y1 ? 'K' : x > X1 - 3 ? 'p' : 'P');
    set(X0, Y0, '.'); set(X1, Y0, '.'); set(X0, Y1, '.'); set(X1, Y1, '.');
    /* el panel de la cara (crema) con ojos, mejillas y boca */
    for (let y = 11; y <= 17; y++) for (let x = 4; x <= 15; x++) set(x, y, y === 11 || y === 17 || x === 4 || x === 15 ? 'c' : 'C');
    const eyes = [[5, 13], [12, 13]];
    for (const [ex, ey] of eyes) { if (o.blink || o.sleep) { set(ex, ey + 1, 'K'); set(ex + 1, ey + 1, 'K'); set(ex + 2, ey + 1, 'K'); }
      else if (o.happy) { set(ex, ey + 1, 'K'); set(ex + 1, ey, 'K'); set(ex + 2, ey + 1, 'K'); }
      else { set(ex, ey, 'T'); set(ex + 1, ey, 'K'); set(ex, ey + 1, 'K'); set(ex + 1, ey + 1, 'K'); if (o.wide) { set(ex, ey - 1, 'K'); set(ex + 1, ey - 1, 'K'); } }
      if (o.sad) { set(ex + (ex < 9 ? 1 : 0), ey - 1, 'K'); }
      if (o.tears) { set(ex, ey + 2, 'B'); set(ex, ey + 3, 'B'); } }
    set(5, 16, 'E'); set(14, 16, 'E');
    if (o.sing) { set(9, 15, 'K'); set(10, 15, 'K'); set(9, 16, 'R'); set(10, 16, 'R'); } else if (o.sad) { set(9, 16, 'K'); set(10, 16, 'K'); set(8, 17, 'c'); } else { set(9, 16, 'K'); set(10, 16, 'K'); set(8, 15, 'K'); set(11, 15, 'K'); }   // sonrisa
    /* el dial de sintonía arriba a la derecha y la rejilla del altavoz abajo */
    for (let x = 16; x <= 17; x++) for (let y = 11; y <= 14; y++) set(x, y, 'C'); set(16, 12, 'R'); set(17, 13, 'R');
    for (let y = 19; y <= 24; y++) for (let x = 4; x <= 15; x++) set(x, y, (x + y) % 2 ? 'p' : 'k');
    set(17, 20, 'Y'); set(17, 23, 'Y');
    /* cascos */
    if (o.phones) { for (let x = 3; x <= 18; x++) set(x, 8, 'H'); set(1, 12, 'H'); set(1, 13, 'H'); set(1, 14, 'h'); set(2, 9, 'H'); set(2, 10, 'H'); set(2, 11, 'H'); set(20, 12, 'H'); set(20, 13, 'H'); set(20, 14, 'h'); set(19, 9, 'H'); set(19, 10, 'H'); set(19, 11, 'H'); }
    /* patitas */
    const lift = [o.legL ? 1 : 0, o.legR ? 1 : 0]; [[6, 0], [13, 1]].forEach(([x0, i]) => { for (let y = Y1 + 1; y <= Y1 + 3 - lift[i]; y++) { set(x0, y, 'K'); set(x0 + 1, y, 'K'); } });
    return g;
  },
};
/* DOÑA PAZ · ovillo de lana lila con dos agujas de tejer en el moño, gafas redondas y chal. Dueña del Hotel Medialuna;
   de niña escuchaba radionovelas a escondidas. Opciones: blink, happy, wide, sad, tears, legL/legR */
ELENCO.paz = {
  nombre: 'Doña Paz', rol: 'Dueña del Hotel Medialuna', pelicula: 'Frecuencia Medialuna',
  voz: { base: 330, paso: 1.03, onda: 'triangle' },
  pal: { K: PXK, L: [196, 160, 214], l: [150, 112, 172], N: [214, 170, 100], G: [214, 176, 96], T: [255, 255, 255], E: [244, 142, 150], S: [150, 50, 70], s: [110, 34, 52], B: [110, 210, 255], j: [70, 60, 74] },
  cell: 3.1, foot: 11,
  frame(o = {}) {
    const W = 24, Hh = 28, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
    const cx = 11.5, cy = 14, R = 9.2;
    /* el ovillo: disco con hebras curvas */
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x - cx, (y - cy) * 1.05); if (d <= R) set(x, y, d > R - 1 ? 'K' : ((Math.round((x * .7 + y * 1.3)) % 4 === 0) ? 'l' : 'L')); }
    /* el moño de lana con las agujas cruzadas */
    for (let y = 2; y <= 5; y++) for (let x = 9; x <= 14; x++) { const d = Math.hypot(x - 11.5, y - 3.6); if (d <= 2.6) set(x, y, d > 1.8 ? 'K' : 'L'); }
    for (let i = 0; i < 6; i++) { set(7 + i, 1 + i * .6 | 0, 'N'); set(16 - i, 1 + i * .6 | 0, 'N'); }
    /* gafas redondas y ojos */
    for (const ex of [7, 14]) { for (const [dx, dy] of [[-1, -1], [0, -2], [1, -2], [2, -1], [2, 0], [2, 1], [1, 2], [0, 2], [-1, 1], [-1, 0]]) set(ex + dx, 12 + dy, 'G');
      if (o.blink) { set(ex, 13, 'K'); set(ex + 1, 13, 'K'); } else if (o.happy) { set(ex, 12, 'K'); set(ex + 1, 12, 'K'); set(ex - 0, 13, 'L'); } else { set(ex, 12, 'T'); set(ex + 1, 12, 'K'); set(ex, 13, 'K'); set(ex + 1, 13, 'K'); if (o.wide) { set(ex, 11, 'K'); set(ex + 1, 11, 'K'); } }
      if (o.tears) { set(ex, 15, 'B'); set(ex, 16, 'B'); } }
    for (let x = 9; x <= 12; x++) set(x, 12, 'G');
    set(6, 15, 'E'); set(16, 15, 'E');
    if (o.happy) { set(10, 16, 'K'); set(11, 17, 'K'); set(12, 17, 'K'); set(13, 16, 'K'); } else if (o.sad) { set(10, 17, 'K'); set(11, 16, 'K'); set(12, 16, 'K'); set(13, 17, 'K'); } else { set(11, 16, 'K'); set(12, 16, 'K'); }
    /* el chal sobre los hombros */
    for (let y = 18; y <= 21; y++) for (let x = 3; x <= 20; x++) { const d = Math.hypot(x - cx, (y - cy) * 1.05); if (d <= R && d > R - 1) continue; if (d < R) set(x, y, y === 18 ? 's' : (x + y) % 3 ? 'S' : 's'); }
    set(11, 22, 'S'); set(12, 22, 'S'); set(11, 23, 's');
    /* patitas */
    const lift = [o.legL ? 1 : 0, o.legR ? 1 : 0]; [[8, 0], [14, 1]].forEach(([x0, i]) => { for (let y = 24; y <= 26 - lift[i]; y++) { set(x0, y, 'j'); set(x0 + 1, y, 'j'); } });
    /* contorno exterior de todo */
    const out = g.map(r => r.slice()); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.' && g[y + dy][x + dx] !== 'K')) out[y][x] = 'K';
    return out;
  },
};
/* =====================================================================
   UN ALCALDE DE COPA · la familia Copete (cítricos) y Hortensia (la botánica del invernadero)
   ===================================================================== */
/* generador de cítricos: un óvalo con poros, sombra a la derecha y brillo arriba a la izquierda; ojos 2×2 con brillo.
   spec: rx, ry, pal (C cuerpo, c sombra, L brillo), top ('leaf' rabito y hoja · 'tip' punta de limón), hat {hw, h, bw, band}
   (sombrero de copa), mustache, pearls, freckles, cap (gorra del revés). Opciones: blink, happy, wide, sad, talk (boca abierta),
   legL/legR, noHat (el sombrero se lo llevó el viento), sash (banda de alcalde), flower (flor en la cinta), tears, love. */
function citrusFrame(S, o = {}) {
  const W = 26, hatH = S.hat && !o.noHat ? S.hat.h + 2 : (S.cap ? 4 : 3), bodyTop = hatH, cx = 12.5, cy = bodyTop + S.ry, Hh = Math.ceil(cy + S.ry) + 4;
  const g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
  /* el cuerpo */
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) { const d = Math.hypot((x - cx + .5) / S.rx, (y - cy + .5) / S.ry); if (d <= 1) set(x, y, x - cx > S.rx * .5 ? 'c' : ((x * 7 + y * 13) % 11 === 0 ? 'c' : 'C')); }
  set(Math.round(cx - S.rx * .5), Math.round(cy - S.ry * .6), 'L'); set(Math.round(cx - S.rx * .5) + 1, Math.round(cy - S.ry * .6), 'L'); set(Math.round(cx - S.rx * .5), Math.round(cy - S.ry * .6) + 1, 'L');
  const top = Math.round(cy - S.ry);
  if (S.top === 'tip' && !(S.hat && !o.noHat)) { set(12, top - 1, 'C'); set(13, top - 1, 'C'); set(12, top - 2, 'c'); }
  if ((S.top === 'leaf' || o.noHat) && !(S.hat && !o.noHat)) { set(12, top - 1, 'N'); set(12, top - 2, 'N'); set(13, top - 2, 'G'); set(14, top - 2, 'G'); set(14, top - 3, 'G'); set(15, top - 3, 'G'); }
  /* la cara */
  const ey = Math.round(cy - 1), ex = [Math.round(cx) - 4, Math.round(cx) + 2];
  for (const x of ex) { if (o.blink) { set(x, ey + 1, 'K'); set(x + 1, ey + 1, 'K'); } else if (o.love) { set(x, ey, 'P'); set(x + 1, ey, 'P'); set(x, ey + 1, 'P'); set(x + 1, ey + 1, 'P'); }
    else if (o.happy) { set(x, ey + 1, 'K'); set(x + 1, ey, 'K'); }
    else { set(x, ey, 'T'); set(x + 1, ey, 'K'); set(x, ey + 1, 'K'); set(x + 1, ey + 1, 'K'); if (o.wide) { set(x, ey - 1, 'K'); set(x + 1, ey - 1, 'K'); } }
    if (o.sad) set(x === ex[0] ? x + 1 : x, ey - 2, 'K'); if (o.tears) { set(x, ey + 2, 'B'); set(x, ey + 3, 'B'); } }
  set(ex[0] - 1, ey + 2, 'E'); set(ex[1] + 2, ey + 2, 'E');
  if (S.freckles) for (const [dx, dy] of [[-2, 3], [-1, 4], [3, 3], [4, 4]]) set(Math.round(cx) + dx - 1, ey + dy - 1, 'c');
  let my = ey + 3; const mx = Math.round(cx) - 1;
  if (S.mustache) { for (let x = mx - 3; x <= mx + 4; x++) set(x, ey + 3, 'W'); set(mx - 4, ey + 2, 'W'); set(mx + 5, ey + 2, 'W'); set(mx - 4, ey + 3, 'W'); set(mx + 5, ey + 3, 'W'); set(mx, ey + 3, 'w'); set(mx + 1, ey + 3, 'w'); my = ey + 4; }
  if (o.talk || o.wide) { set(mx, my, 'K'); set(mx + 1, my, 'K'); set(mx, my + 1, 'R'); set(mx + 1, my + 1, 'R'); }
  else if (o.sad) { set(mx - 1, my + 1, 'K'); set(mx, my, 'K'); set(mx + 1, my, 'K'); set(mx + 2, my + 1, 'K'); }
  else if (o.happy) { set(mx - 1, my, 'K'); set(mx, my + 1, 'K'); set(mx + 1, my + 1, 'K'); set(mx + 2, my, 'K'); }
  else { set(mx, my, 'K'); set(mx + 1, my, 'K'); }
  /* collar de perlas, banda de alcalde */
  if (S.pearls) for (let x = Math.round(cx - S.rx * .7); x <= Math.round(cx + S.rx * .7); x += 2) set(x, Math.round(cy + S.ry * .62) + (Math.abs(x - cx) < S.rx * .4 ? 1 : 0), 'W');
  if (o.sash) for (let k = 0; k < S.ry * 2; k++) { const x = Math.round(cx - S.rx * .9 + k * .9), y = Math.round(cy + S.ry * .42 + k * .3); for (let d = 0; d < 3; d++) if (g[y + d] && 'CcL'.includes(g[y + d][x])) set(x, y + d, d === 1 ? 'Y' : 'S'); }
  /* el sombrero de copa (o la gorra) */
  if (S.hat && !o.noHat) { const Hs = S.hat, x0 = Math.round(cx) - Hs.hw, x1 = Math.round(cx) + Hs.hw - 1, yb = top + 1;
    for (let y = yb - Hs.h; y < yb; y++) for (let x = x0; x <= x1; x++) set(x, y, x === x0 + 1 ? 'h' : 'H');
    for (let y = yb - 4; y < yb - 1; y++) for (let x = x0; x <= x1; x++) set(x, y, Hs.band);
    for (let x = Math.round(cx) - Hs.bw; x <= Math.round(cx) + Hs.bw - 1; x++) { set(x, yb, 'H'); set(x, yb - 1, x < x0 || x > x1 ? 'H' : g[yb - 1][x]); }
    if (o.flower) { const fx = x1 - 1, fy = yb - 3; set(fx, fy - 1, 'F'); set(fx - 1, fy, 'F'); set(fx + 1, fy, 'F'); set(fx, fy + 1, 'F'); set(fx, fy, 'Y'); set(fx + 2, fy + 1, 'G'); } }
  if (S.cap) { for (let y = top - 3; y <= top; y++) for (let x = Math.round(cx) - 6; x <= Math.round(cx) + 5; x++) if (Math.hypot((x - cx + .5) / 6.5, (y - top - .5) / 3.6) <= 1) set(x, y, 'U'); for (let x = Math.round(cx) - 10; x <= Math.round(cx) - 6; x++) set(x, top, 'u'); set(Math.round(cx), top - 3, 'u'); }
  /* patitas */
  const lift = [o.legL ? 1 : 0, o.legR ? 1 : 0], ly = Math.round(cy + S.ry); [[Math.round(cx) - 4, 0], [Math.round(cx) + 2, 1]].forEach(([x0, i]) => { for (let y = ly; y <= ly + 2 - lift[i]; y++) { set(x0, y, 'j'); set(x0 + 1, y, 'j'); } });
  /* contorno exterior */
  const out = g.map(r => r.slice()); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.' && g[y + dy][x + dx] !== 'K')) out[y][x] = 'K';
  return out;
}
const CITRUS_PAL = { K: PXK, T: [255, 255, 255], E: [244, 120, 120], R: [200, 60, 70], B: [110, 210, 255], W: [250, 248, 240], w: [210, 206, 200], H: [40, 36, 44], h: [86, 80, 96], j: [70, 54, 40],
  N: [110, 84, 50], G: [86, 160, 80], S: [196, 40, 56], Y: [250, 214, 80], F: [255, 140, 190], P: [255, 90, 140], U: [60, 110, 190], u: [40, 80, 150] };
const citrusDef = (id, nombre, rol, pal, spec, voz, extra = {}) => { ELENCO[id] = { nombre, rol, pelicula: 'Un alcalde de copa', voz, pal: { ...CITRUS_PAL, ...pal }, cell: 3.1, foot: 12, ...extra, frame(o = {}) { return citrusFrame(spec, o); } }; };
/* DON PRÓSPERO COPETE · mandarina con bigote blanco y un sombrero de copa más alto que él (36 píxeles): no cabe por ninguna puerta.
   Bueno hasta la exageración; lo echaron de Ciudad Rejilla por eso. Alcalde de Almagre. Opciones extra: noHat, sash, flower */
citrusDef('prospero', 'Don Próspero Copete', 'Alcalde de Almagre (antes, expulsado de Ciudad Rejilla por exceso de amabilidad)', { C: [244, 140, 40], c: [210, 104, 30], L: [255, 200, 120], R: [180, 40, 50] },
  { rx: 8.6, ry: 8.2, top: 'leaf', hat: { hw: 6, h: 36, bw: 9, band: 'R' }, mustache: true }, { base: 170, paso: 1.04, onda: 'square' }, { faceRect: [2, 28, 24, 60] });
/* DOÑA CLEMENCIA COPETE · limón con collar de perlas; la que hace las maletas sin dramas */
citrusDef('clemencia', 'Doña Clemencia Copete', 'Esposa de Próspero; ordena el caos con calma', { C: [250, 222, 80], c: [214, 180, 50], L: [255, 246, 170] },
  { rx: 7.4, ry: 9.2, top: 'tip', pearls: true }, { base: 420, paso: 1.04, onda: 'triangle' });
/* PIPA COPETE · quinoto (kumquat) con un sombrero de copa en miniatura y pecas; ocho años y ninguna paciencia */
citrusDef('pipa', 'Pipa Copete', 'Hija pequeña; quiere ver el mar', { C: [255, 160, 40], c: [222, 120, 30], L: [255, 214, 140], R: [236, 100, 160] },
  { rx: 5.6, ry: 6.4, hat: { hw: 3, h: 8, bw: 5, band: 'R' }, freckles: true }, { base: 780, paso: 1.08, onda: 'square' });
/* BRUNO COPETE · pomelo rosado con la gorra del revés; quince años, aburrido por principio… hasta que ve la playa */
citrusDef('bruno', 'Bruno Copete', 'Hijo mayor; patinador', { C: [246, 164, 140], c: [214, 124, 108], L: [255, 214, 196] },
  { rx: 9.2, ry: 8.4, cap: true }, { base: 250, paso: 1.03, onda: 'triangle' });
/* HORTENSIA VERDEJO · maceta de barro con una hortensia azul por pelo. Botánica; cuidó sola el invernadero roto durante años.
   Tímida, paciente, habla con las plantas. Opciones: blink, happy, wide, sad, talk, legL/legR, dirt (manchas de tierra) */
ELENCO.hortensia = {
  nombre: 'Hortensia Verdejo', rol: 'Botánica; guarda de la Reserva Natural del Invernadero', pelicula: 'Un alcalde de copa',
  voz: { base: 520, paso: 1.05, onda: 'sine' },
  pal: { K: PXK, C: [204, 112, 70], c: [168, 86, 52], R: [178, 92, 58], r: [140, 70, 44], L: [236, 160, 120], T: [255, 255, 255], E: [244, 120, 120], B: [110, 210, 255],
    F: [130, 160, 240], f: [80, 96, 186], V: [180, 150, 236], w: [236, 236, 255], G: [86, 150, 80], g: [60, 116, 62], j: [70, 54, 40], D: [110, 74, 50] },
  cell: 3.1, foot: 12,
  frame(o = {}) {
    const W = 26, Hh = 32, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
    /* la hortensia: un racimo de florecillas azules y lilas con dos hojas */
    for (let y = 0; y < 12; y++) for (let x = 0; x < W; x++) { const a = Math.atan2(y - 6.5, x - 12.5), d = Math.hypot((x - 12.5) / 10, (y - 6.5) / 5.6); if (d <= 1 + .1 * Math.sin(a * 7)) set(x, y, 'f'); }
    for (let y = 1; y < 12; y += 3) for (let x = (y % 2 ? 2 : 3); x < W; x += 3) { if (g[y][x] !== 'f') continue; const c = (x + y) % 2 ? 'F' : 'V'; set(x, y, 'w'); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (g[y + dy] && g[y + dy][x + dx] === 'f') set(x + dx, y + dy, c); }
    for (const [x, y] of [[3, 9], [4, 10], [2, 10], [21, 9], [22, 10], [23, 10]]) set(x, y, 'G'); set(3, 10, 'g'); set(22, 9, 'g');
    /* el borde de la maceta y el cuerpo, que se estrecha hacia abajo */
    for (let y = 11; y <= 13; y++) for (let x = 3; x <= 22; x++) set(x, y, y === 13 ? 'r' : 'R');
    for (let y = 14; y <= 27; y++) { const inset = Math.round((y - 14) * .28); for (let x = 5 + inset; x <= 20 - inset; x++) set(x, y, x > 17 - inset ? 'c' : 'C'); }
    set(7, 16, 'L'); set(7, 17, 'L'); set(8, 16, 'L');
    if (o.dirt) for (const [x, y] of [[9, 24], [10, 25], [15, 22], [16, 26]]) set(x, y, 'D');
    /* la cara */
    const ey = 17; for (const x of [9, 15]) { if (o.blink) { set(x, ey + 1, 'K'); set(x + 1, ey + 1, 'K'); } else if (o.happy) { set(x, ey + 1, 'K'); set(x + 1, ey, 'K'); }
      else { set(x, ey, 'T'); set(x + 1, ey, 'K'); set(x, ey + 1, 'K'); set(x + 1, ey + 1, 'K'); if (o.wide) { set(x, ey - 1, 'K'); set(x + 1, ey - 1, 'K'); } } if (o.sad) set(x === 9 ? x + 1 : x, ey - 2, 'K'); }
    set(7, 20, 'E'); set(18, 20, 'E');
    if (o.talk || o.wide) { set(12, 21, 'K'); set(13, 21, 'K'); set(12, 22, 'r'); set(13, 22, 'r'); } else if (o.happy) { set(11, 21, 'K'); set(12, 22, 'K'); set(13, 22, 'K'); set(14, 21, 'K'); } else if (o.sad) { set(11, 22, 'K'); set(12, 21, 'K'); set(13, 21, 'K'); set(14, 22, 'K'); } else { set(12, 21, 'K'); set(13, 21, 'K'); }
    /* patitas */
    const lift = [o.legL ? 1 : 0, o.legR ? 1 : 0]; [[9, 0], [15, 1]].forEach(([x0, i]) => { for (let y = 28; y <= 30 - lift[i]; y++) { set(x0, y, 'j'); set(x0 + 1, y, 'j'); } });
    const out = g.map(r => r.slice()); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.' && g[y + dy][x + dx] !== 'K')) out[y][x] = 'K';
    return out;
  },
};
/* =====================================================================
   ALGO QUE TRAER · Tito Mimbre (la cestita nueva de la Ribera) y Don Tarifa (la expendedora de Sinergia)
   ===================================================================== */
/* TITO MIMBRE · cestita de mimbre con asa, recién llegada a Almagre; vive en una casita sobre pilotes junto al río.
   Tímido y mañoso: hace de todo. Lo que lleva dentro asoma por arriba (o.fill). Opciones: blink, happy, wide, sad, talk,
   tears, sleep, legL/legR, wet (mimbre mojado y gotas), mud (barro), scarf (bufanda roja que le regalan),
   fill: 'ciruelas' | 'pan' | 'lana' | 'tarro' | 'todo' (rebosa) */
ELENCO.tito = {
  nombre: 'Tito Mimbre', rol: 'Cestita de mimbre; vecino nuevo de la Ribera', pelicula: 'Algo que traer',
  voz: { base: 587, paso: 1.05, onda: 'triangle' },
  pal: { K: PXK, W: [226, 184, 122], w: [198, 152, 96], v: [156, 108, 62], R: [182, 124, 72], r: [140, 92, 52], H: [204, 156, 96], h: [154, 106, 60], b: [118, 80, 46],
    T: [255, 255, 255], E: [244, 128, 128], j: [92, 66, 44], B: [110, 210, 255], D: [100, 72, 46], U: [168, 128, 86], u: [136, 100, 64],
    P: [128, 62, 146], p: [92, 40, 112], G: [86, 150, 80], Y: [236, 190, 110], y: [196, 146, 80], F: [255, 140, 190], f: [250, 214, 80],
    J: [204, 52, 72], L: [250, 248, 240], S: [214, 56, 60], s: [250, 236, 226], N: [120, 170, 236], n: [80, 120, 200] },
  cell: 2.5, foot: 12,
  frame(o = {}) {
    const W = 25, Hh = 30, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
    const cx = 12, top = 10, wet = !!o.wet;
    /* el asa: un arco trenzado sobre la boca de la cesta */
    for (let y = 1; y <= top; y++) for (let x = 2; x < 23; x++) { const d = Math.hypot((x - cx) / 9.2, (y - top) / 8.6); if (d <= 1 && d > .8) set(x, y, (x + y) % 3 ? (wet ? 'U' : 'H') : (wet ? 'u' : 'h')); }
    /* lo que lleva dentro (asoma por la boca) */
    const F = o.fill;
    if (F) { const items = F === 'ciruelas' ? ['P', 'P', 'p', 'P', 'G'] : F === 'pan' ? ['Y', 'Y', 'y', 'Y'] : F === 'lana' ? ['N', 'S', 'n', 'S'] : F === 'tarro' ? ['J'] : ['Y', 'F', 'J', 'P', 'N', 'G', 'f', 'Y', 'S'];
      const n = items.length, hi = F === 'todo' ? 5 : 3;
      for (let i = 0; i < n; i++) { const x0 = 4 + Math.round(i * 15 / Math.max(1, n - 1)), r = F === 'tarro' ? 3 : 2.2, yc = top - 1 - (F === 'todo' ? (i % 3) * 1.4 : 0);
        for (let y = top - hi; y <= top; y++) for (let x = x0 - 3; x <= x0 + 3; x++) { const d = Math.hypot(x - x0, (y - yc) * 1.1); if (d <= r) set(x, y, items[i]); } }
      if (F === 'tarro') { for (let x = 9; x <= 15; x++) { set(x, top - 5, 'L'); set(x, top - 4, 'L'); } for (let y = top - 3; y <= top; y++) for (let x = 9; x <= 15; x++) set(x, y, x === 10 ? 'L' : 'J'); }
      if (F === 'todo') { for (const [x, y] of [[6, 3], [7, 2], [8, 3], [7, 4]]) set(x, y, 'F'); set(7, 3, 'f'); for (const [x, y] of [[17, 2], [18, 1], [19, 2], [18, 3]]) set(x, y, 'F'); set(18, 2, 'f'); } }
    if (!F) for (let x = 3; x <= 21; x++) { set(x, top - 1, 'b'); if (x > 5 && x < 19) set(x, top - 2, 'b'); }   // la boca vacía, oscura por dentro
    /* el borde (dos vueltas de mimbre gordo) */
    for (let y = top; y <= top + 1; y++) for (let x = 1; x <= 23; x++) set(x, y, (x + y) % 2 ? (wet ? 'u' : 'R') : (wet ? 'u' : 'r'));
    /* el cuerpo trenzado: tiras horizontales y montantes, se estrecha hacia abajo */
    for (let y = top + 2; y <= top + 15; y++) { const inset = Math.round((y - top - 2) * .2), x0 = 2 + inset, x1 = 22 - inset;
      for (let x = x0; x <= x1; x++) { const stake = (x + Math.floor((y - top) / 2)) % 3 === 0, band = (y - top) % 2 === 0;
        set(x, y, stake ? (wet ? 'u' : 'v') : band ? (wet ? 'U' : 'W') : (wet ? 'u' : 'w')); }
      set(x1, y, wet ? 'u' : 'v'); }
    for (let x = 6; x <= 18; x++) set(x, top + 16, 'b');
    /* manchas de barro y gotas */
    if (o.mud) for (const [x, y] of [[5, 22], [6, 23], [17, 21], [18, 23], [11, 24], [9, 19], [15, 16]]) set(x, y, 'D');
    if (wet) for (const [x, y] of [[3, 14], [21, 17], [8, 25]]) set(x, y, 'B');
    /* la cara (sobre una placa más lisa: si no, el trenzado se la come) */
    const ey = top + 5;
    for (let y = ey - 1; y <= ey + 5; y++) for (let x = 5; x <= 19; x++) if (g[y][x] === 'v' || g[y][x] === 'w') set(x, y, 'W');
    for (const x of [7, 15]) { if (o.blink || o.sleep) { set(x, ey + 1, 'K'); set(x + 1, ey + 1, 'K'); set(x + 2, ey + 1, 'K'); }
      else if (o.happy) { set(x, ey + 1, 'K'); set(x + 1, ey, 'K'); set(x + 2, ey + 1, 'K'); }
      else { for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 2; dx++) set(x + dx, ey + dy - (o.wide ? 1 : 0), 'K'); set(x, ey - (o.wide ? 1 : 0), 'T'); if (o.wide) { set(x + 1, ey + 2, 'K'); } }
      if (o.sad && !o.blink) { set(x === 7 ? x + 2 : x - 1, ey - 2, 'K'); set(x === 7 ? x + 1 : x, ey - 2, 'K'); }
      if (o.tears) { set(x, ey + 3, 'B'); set(x, ey + 4, 'B'); set(x + 1, ey + 5, 'B'); } }
    set(5, ey + 3, 'E'); set(6, ey + 3, 'E'); set(18, ey + 3, 'E'); set(19, ey + 3, 'E');
    const my = ey + 4;
    if (o.talk || o.wide) { set(11, my, 'K'); set(12, my, 'K'); set(13, my, 'K'); set(11, my + 1, 'K'); set(12, my + 1, 'E'); set(13, my + 1, 'K'); set(12, my + 2, 'K'); }
    else if (o.sad) { set(10, my + 1, 'K'); set(11, my, 'K'); set(12, my, 'K'); set(13, my, 'K'); set(14, my + 1, 'K'); }
    else if (o.happy || !o.blink) { set(10, my, 'K'); set(11, my + 1, 'K'); set(12, my + 1, 'K'); set(13, my + 1, 'K'); set(14, my, 'K'); }
    /* la bufanda roja que le regalan (Doña Paz) */
    if (o.scarf) { for (let x = 1; x <= 23; x++) { set(x, top + 2, x % 4 < 2 ? 'S' : 's'); set(x, top + 3, x % 4 < 2 ? 'S' : 's'); } for (let y = top + 4; y <= top + 9; y++) { set(20, y, y % 2 ? 'S' : 's'); set(21, y, 'S'); } }
    /* patitas */
    const lift = [o.legL ? 1 : 0, o.legR ? 1 : 0]; [[8, 0], [15, 1]].forEach(([x0, i]) => { for (let y = top + 17; y <= top + 19 - lift[i]; y++) { set(x0, y, 'j'); set(x0 + 1, y, 'j'); } });
    const out = g.map(r => r.slice()); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.' && g[y + dy][x + dx] !== 'K')) out[y][x] = 'K';
    return out;
  },
};
/* DON TARIFA · máquina expendedora de Sinergia S.A.: frente de cristal con chucherías, pantalla con ojos de LED, ranura
   para monedas, trampilla por boca y cuatro patitas cuadradas. No soporta que algo sea gratis.
   Opciones: blink, angry, laugh, wide, talk (trampilla abierta), wet (chorreando, la pantalla parpadea), broken (ojos en X:
   FUERA DE SERVICIO), legL/legR (patas alternas al correr), empty (el cristal vacío: lo escupió todo) */
ELENCO.tarifa = {
  nombre: 'Don Tarifa', rol: 'Máquina expendedora de Sinergia S.A.; cobra por todo', pelicula: 'Algo que traer',
  voz: { base: 110, paso: 1.02, onda: 'square' },
  pal: { K: PXK, G: [122, 132, 152], g: [92, 100, 120], A: [156, 166, 186], n: [30, 36, 50], S: [170, 176, 190], W: [210, 230, 245],
    R: [222, 72, 72], Y: [250, 210, 70], P: [236, 120, 180], O: [250, 150, 60], C: [90, 180, 230], V: [120, 200, 120],
    k: [14, 16, 22], L: [120, 255, 170], X: [255, 84, 70], M: [196, 200, 212], m: [64, 70, 86], b: [70, 150, 230], B: [110, 210, 255], j: [56, 60, 72] },
  cell: 4.0, foot: 14,
  frame(o = {}) {
    const W = 29, Hh = 46, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
    /* la caja, con la tapa redondeada y el canto derecho en sombra */
    for (let y = 1; y <= 40; y++) for (let x = 2; x <= 26; x++) { if (y === 1 && (x < 4 || x > 24)) continue; set(x, y, x >= 24 ? 'g' : x <= 3 ? 'A' : 'G'); }
    for (let x = 4; x <= 24; x++) set(x, 2, 'A');
    /* el cristal con sus baldas y chucherías */
    for (let y = 5; y <= 31; y++) for (let x = 4; x <= 17; x++) set(x, y, 'n');
    const items = ['R', 'Y', 'P', 'O', 'C', 'V'];
    for (let row = 0; row < 4; row++) { const yb = 11 + row * 7; for (let x = 4; x <= 17; x++) set(x, yb, 'S');
      if (!o.empty) for (let k = 0; k < 4; k++) { const c = items[(row * 2 + k) % 6], x0 = 5 + k * 3; for (let y = yb - 4; y < yb; y++) { set(x0, y, c); set(x0 + 1, y, y === yb - 4 ? 'W' : c); } } }
    for (let y = 6; y <= 12; y++) set(16 - (y - 6), y, 'W');   // reflejo
    /* el panel: pantalla con los ojos, ranura de monedas, botones */
    for (let y = 5; y <= 12; y++) for (let x = 19; x <= 25; x++) set(x, y, 'k');
    const eyes = (c) => { const L = o.broken ? 'X' : c; if (o.broken) { for (const x0 of [19, 23]) for (const [dx, dy] of [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]) set(x0 + dx, 7 + dy, L); }
      else if (o.blink) { for (const x0 of [20, 23]) { set(x0, 9, L); set(x0 + 1, 9, L); } }
      else if (o.laugh) { for (const x0 of [20, 23]) { set(x0, 8, L); set(x0 + 1, 7, L); set(x0 + 2 > 25 ? x0 + 1 : x0 + 2, 8, L); } }
      else if (o.angry) { set(20, 7, L); set(21, 8, L); set(20, 8, L); set(21, 9, L); set(20, 9, L); set(24, 7, L); set(23, 8, L); set(24, 8, L); set(23, 9, L); set(24, 9, L); }
      else { const h = o.wide ? 3 : 2; for (const x0 of [20, 23]) for (let k = 0; k < h; k++) { set(x0, 8 + k - (o.wide ? 1 : 0), L); set(x0 + 1, 8 + k - (o.wide ? 1 : 0), L); } } };
    if (!(o.wet && o.flicker)) eyes(o.angry || o.broken ? 'X' : 'L');
    for (let x = 19; x <= 25; x++) set(x, 11, 'k');
    if (!o.broken) for (let x = 20; x <= 24; x++) if (x % 2 === 0) set(x, 11, o.angry ? 'X' : 'L');   // la boca de LED (el precio)
    for (let y = 14; y <= 18; y++) for (let x = 20; x <= 24; x++) set(x, y, 'M'); for (let y = 15; y <= 17; y++) set(22, y, 'K');
    for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++) { set(20 + c * 3, 21 + r * 3, 'b'); set(21 + c * 3, 21 + r * 3, 'b'); }
    /* la trampilla (su boca) */
    for (let y = 34; y <= 37; y++) for (let x = 5; x <= 17; x++) set(x, y, 'k');
    if (o.talk || o.laugh || o.wide) { for (let x = 6; x <= 16; x++) set(x, 36, 'R'); for (let x = 6; x <= 16; x++) set(x, 34, 'm'); }
    else for (let x = 5; x <= 17; x++) { set(x, 34, 'm'); set(x, 35, 'm'); }
    /* el logo de Sinergia: una franja gris clara arriba */
    for (let x = 6; x <= 22; x++) set(x, 3, 'M');
    /* el agua que chorrea */
    if (o.wet) for (const [x, y] of [[3, 12], [3, 20], [26, 16], [10, 33], [14, 39], [22, 30], [6, 41]]) { set(x, y, 'B'); set(x, y + 1, 'B'); }
    /* las cuatro patitas cuadradas */
    const lift = [o.legL ? 1 : 0, o.legR ? 1 : 0]; [[4, 0], [10, 1], [17, 0], [23, 1]].forEach(([x0, i]) => { for (let y = 41; y <= 43 - lift[i]; y++) { set(x0, y, 'j'); set(x0 + 1, y, 'j'); } });
    const out = g.map(r => r.slice()); for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && g[y + dy][x + dx] && g[y + dy][x + dx] !== '.' && g[y + dy][x + dx] !== 'K')) out[y][x] = 'K';
    return out;
  },
};
/* =====================================================================
   EL JURAMENTO ROTO (la película que estrena el Cine de Almagre) · los magos-vela de la Academia Cirial
   Cada mago es una vela: su magia es su llama (el color dice su casa) y su varita flota a su lado (la dibuja la escena).
   Casas (originales): Brasa (rojo y oro), Cobalto (azul y bronce), Verdín (verde y plata), Ámbar (amarillo y negro).
   Opciones comunes: blink, happy, wide, sad, angry, hurt (ojos > <), talk, smirk, tears, sleep, legL/legR, lidded (párpado),
     flame ('brasa' | 'cobalto' | 'verdin' | 'ambar' | 'oro' | 'blanco' | 'negro' | 'off'), fk (tamaño de la llama 0…1,6), fl (cuadro del parpadeo 0…3),
     smoke (hilo de humo; con la llama apagada), scarf (casa de la bufanda o false), thread (hilo rojo en la base), ribbon (cinta verde atada encima),
     mark (marca roja en la base), gold (el hilo ya de oro), nino (de pequeños: velitas de cumpleaños con espiral)
   El grid lleva grid.flameRow (la fila del centro de la llama): velaTip() da su altura en el mundo.
   ===================================================================== */
const VELA_FLAME = { brasa: ['1', '2', '3'], cobalto: ['4', '5', '6'], verdin: ['7', '8', '9'], ambar: ['!', '"', '#'], oro: ['$', '%', '&'], blanco: ['(', ')', '*'], negro: ['-', '=', '+'] };
const VELA_FK = new Set(Object.values(VELA_FLAME).flat().concat(['G', 'g']));
const VELA_SCARF = { brasa: ['<', '>'], cobalto: ['[', ']'], verdin: ['{', '}'], ambar: ['^', '~'] };
const VELA_PAL = { K: PXK, T: [255, 255, 255], E: [244, 128, 128], B: [110, 210, 255], k: [46, 34, 32], j: [70, 54, 44], X: [222, 34, 52], x: [150, 20, 36], V: [70, 180, 96], v: [40, 124, 66],
  S: [214, 222, 232], s: [150, 160, 176], G: [176, 176, 186, 200], g: [130, 130, 142, 150], H: [204, 146, 74], h: [150, 100, 52], Y: [255, 214, 90],
  '1': [222, 64, 30], '2': [255, 146, 40], '3': [255, 236, 156], '4': [44, 84, 226], '5': [96, 166, 255], '6': [224, 242, 255],
  '7': [34, 148, 74], '8': [96, 226, 118], '9': [226, 255, 214], '!': [224, 152, 20], '"': [255, 208, 62], '#': [255, 248, 204],
  '$': [214, 150, 36], '%': [255, 216, 90], '&': [255, 255, 232], '(': [176, 190, 216], ')': [226, 234, 250], '*': [255, 255, 255], '-': [22, 34, 26], '=': [44, 96, 54], '+': [130, 210, 130],
  '<': [198, 38, 46], '>': [244, 192, 60], '[': [52, 82, 184], ']': [196, 134, 70], '{': [40, 134, 72], '}': [206, 212, 222], '^': [244, 198, 50], '~': [44, 40, 44] };
function velaFrame(S, o = {}) {
  const kid = !!(o.nino && S.kid), w = kid ? S.kid.w : S.w, bh = kid ? S.kid.h : S.h, FH = kid ? 10 : 14, W = 30, cx = 15, top = FH + 1;
  const holder = !kid && S.holder ? 4 : 0, Hh = top + bh + holder + 4, x0 = cx - w, x1 = cx + w - 1;
  const g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; }, at = (x, y) => g[y] && g[y][x];
  /* el cuerpo: cilindro con canto en sombra y una veta de brillo (de pequeños, la espiral de las velitas de cumpleaños) */
  for (let y = top; y < top + bh; y++) for (let x = x0; x <= x1; x++) { if (y === top && (x === x0 || x === x1)) continue;
    set(x, y, kid ? (y > top + 6 && ((x - y) % 4 + 4) % 4 < 2 ? 'P' : 'C') : x >= x1 - 1 ? 'c' : x === x0 + 1 && y > top + 1 ? 'L' : 'C'); }
  if (kid) for (let y = top; y < top + bh; y++) set(x1, y, 'c');
  /* la boca de la vela: el charco de cera derretida y las gotas que caen por el borde */
  for (let x = x0 + 1; x <= x1 - 1; x++) set(x, top, 'D');
  for (const [dx, len] of (kid ? [] : S.drips || [])) { const x = dx < 0 ? x1 + dx + 1 : x0 + dx; for (let k = 1; k <= len; k++) set(x, top + k, 'D'); if (len > 2) set(x, top + len + 1, 'L'); }
  /* el pelo de Ofelia: una gota larga y lisa que cae por un lado, por delante del hombro */
  if (S.hair && !kid) { const L = Math.round(bh * .7);
    for (let x = x0; x <= cx + 1; x++) { set(x, top - 1, x === cx + 1 ? 'd' : 'D'); set(x, top, x > cx - 2 ? 'd' : 'D'); }   // el flequillo de lado
    for (let y = top - 1; y <= top + L; y++) { set(x0 - 1, y, 'D'); set(x0, y, y % 4 === 1 ? 'd' : 'D'); }   // el mechón que cae por delante
    set(x0 - 1, top + L + 1, 'd'); set(x0 - 2, top + L - 1, 'D'); set(x0 - 2, top + L, 'd'); }
  /* el pábilo */
  const wx = cx - 1 + (S.bent && !kid ? 1 : 0); set(cx - 1, top - 1, 'k'); if (S.bent && !kid) { set(cx, top - 2, 'k'); set(cx + 1, top - 2, 'k'); } else set(cx - 1, top - 2, 'k');
  /* la llama */
  const fname = o.flame === undefined ? S.house : o.flame, FK = VELA_FLAME[fname];
  let flameRow = top - 5;
  if (FK && (o.fk ?? 1) > .05) {
    const st = kid ? 'small' : S.flameStyle || 'straight', fk = o.fk ?? 1, ph = (o.fl ?? 0) % 4,
      fh = Math.max(3, Math.round(({ wild: 11, neat: 12, small: 7, straight: 9, big: 12 })[st] * fk)), fw = ({ wild: 3.4, neat: 2.4, small: 2.1, straight: 2.8, big: 4.6 })[st] * Math.min(1.25, .5 + .5 * fk),
      fb = top - (S.bent && !kid ? 3 : 2), lean = S.lean ?? 0;
    flameRow = Math.round(fb - fh * .38);
    for (let y = fb; y >= fb - fh; y--) { const u = (fb - y) / fh, r = fw * (u < .3 ? .55 + u / .3 * .45 : Math.pow(Math.max(0, 1 - (u - .3) / .7), .85)),
        c0 = wx + .5 + lean * u * fh * .35 + Math.sin(ph * 1.7 + u * 5) * .9 * u;
      for (let x = 0; x < W; x++) { let d = Math.abs(x + .5 - c0);
        if (st === 'wild' && u > .3) for (const sx of [-1, 1]) { const uu = (u - .3) / .7, cc = c0 + sx * fw * (.55 + .5 * uu) + Math.sin(ph * 2.3 + sx) * .6, rr = fw * .42 * Math.max(0, 1 - uu * (1.05 + .3 * Math.sin(ph * 1.3 + sx * 2))); if (Math.abs(x + .5 - cc) <= rr) d = Math.min(d, r * .8); }
        if (d <= r) set(x, y, d <= r * .34 && u < .5 ? FK[2] : d <= r * .64 && u < .78 ? FK[1] : FK[0]); } }
  } else if (o.smoke) { const ph = (o.fl ?? 0) % 4; for (let k = 0; k < 7; k++) { const y = top - 3 - k, x = wx + Math.round(Math.sin(k * .9 + ph * 1.6) * 1.2); set(x, y, k % 2 ? 'g' : 'G'); } }
  if (!FK || (o.fk ?? 1) <= .05) set(wx, top - 2, o.smoke ? 'x' : 'k');
  /* el cono de los Apagadores (tapa la llama) */
  if (S.cone && !kid) { for (let y = top - 9; y <= top; y++) { const hw = Math.round((y - (top - 9)) * .62) + 1; for (let x = cx - hw; x <= cx + hw - 1; x++) set(x, y, x >= cx + hw - 2 ? 'g' : 'G'); }
    for (let k = 0; k < 7; k++) set(cx + 1 + k, top - 10 - Math.round(k * .6), 'h'); set(cx, top - 10, 'k'); for (let x = cx - 8; x <= cx + 7; x++) set(x, top + 1, 's'); }
  /* la cara */
  const ey = top + (kid ? 3 : Math.max(4, Math.round(bh * (S.eyeK ?? .26)))), es = S.es ?? Math.max(2, Math.round(w * .45)), E = kid ? [cx - 3, cx + 1] : [cx - es - 2, cx + es];
  const lid = o.lidded ?? (S.lidded && !o.wide && !o.happy && !o.sad && !o.hurt);
  for (const [i, x] of E.entries()) {
    if (o.blink || o.sleep) { set(x, ey + 1, 'K'); set(x + 1, ey + 1, 'K'); if (!kid) set(i ? x + 1 : x, ey + 1, 'K'); }
    else if (o.hurt) { const L = i === 0; set(x, ey, 'K'); set(x + 1, ey + 1, 'K'); set(x, ey + 2, 'K'); if (!L) { set(x, ey, '.'); set(x + 1, ey, 'K'); set(x, ey + 1, 'K'); set(x + 1, ey + 2, 'K'); set(x, ey + 2, '.'); } for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 2; dx++) if (at(x + dx, ey + dy) === '.') set(x + dx, ey + dy, 'C'); }
    else if (o.happy) { set(x, ey + 1, 'K'); set(x + 1, ey, 'K'); set(x + 2 > x1 ? x + 1 : x + 2, ey + 1, kid ? at(x + 2, ey + 1) : 'K'); }
    else { const tall = kid ? 2 : 3, up = o.wide ? 1 : 0; for (let dy = -up; dy < tall; dy++) for (let dx = 0; dx < 2; dx++) set(x + dx, ey + dy, 'K'); set(x, ey - up, 'T'); if (o.wide && !kid) set(x + 1, ey + 1, 'T');
      if (lid) { set(x, ey, 'K'); set(x + 1, ey, 'K'); set(i ? x + 2 : x - 1, ey, 'K'); set(x, ey + 1, 'T'); }
      if (S.lashes) set(i ? x + 2 : x - 1, ey - up - 1, 'K'); }
    if ((o.angry || o.sad) && !kid) { const inner = i === 0 ? x + 1 : x, outer = i === 0 ? x : x + 1, hi = o.angry ? outer : inner, lo = o.angry ? inner : outer; set(hi, ey - 3, 'K'); set(lo, ey - 2, 'K'); }
    if (o.tears) { set(x, ey + 3, 'B'); set(x, ey + 4, 'B'); }
    if (S.glasses && !kid) { for (let dx = -1; dx <= 2; dx++) { set(x + dx, ey - 1, 'S'); set(x + dx, ey + 3, 'S'); } for (let dy = -1; dy <= 3; dy++) { set(x - 1, ey + dy, 'S'); set(x + 2, ey + dy, 'S'); } }
  }
  if (S.glasses && !kid) for (let x = E[0] + 3; x < E[1] - 1; x++) set(x, ey, 'S');
  if (S.earrings && !kid) { set(x0 - 1, ey + 3, 'S'); set(x0 - 1, ey + 4, 's'); set(x1 + 1, ey + 3, 'S'); set(x1 + 1, ey + 4, 's'); }
  set(E[0] - 1, ey + (kid ? 2 : 3), 'E'); set(E[1] + 2, ey + (kid ? 2 : 3), 'E');
  const my = ey + (kid ? 3 : 4), mx = cx - 1;
  if (o.talk || o.wide) { if (kid) { set(mx, my, 'K'); set(mx + 1, my, 'K'); set(mx, my + 1, 'E'); set(mx + 1, my + 1, 'K'); } else { set(mx - 1, my, 'K'); set(mx, my, 'K'); set(mx + 1, my, 'K'); set(mx - 1, my + 1, 'K'); set(mx, my + 1, 'E'); set(mx + 1, my + 1, 'K'); set(mx, my + 2, 'K'); } }
  else if (o.smirk) { set(mx - 1, my + 1, 'K'); set(mx, my + 1, 'K'); set(mx + 1, my, 'K'); }
  else if (o.sad || o.hurt) { set(mx - 1, my + 1, 'K'); set(mx, my, 'K'); set(mx + 1, my, 'K'); set(mx + 2, my + 1, 'K'); }
  else if (o.happy) { set(mx - 2, my, 'K'); set(mx - 1, my + 1, 'K'); set(mx, my + 1, 'K'); set(mx + 1, my + 1, 'K'); set(mx + 2, my, 'K'); }
  else if (o.angry) { set(mx - 1, my + 1, 'K'); set(mx, my + 1, 'K'); set(mx + 1, my + 1, 'K'); }
  else { set(mx, my + 1, 'K'); set(mx + 1, my + 1, 'K'); }
  /* la bufanda de la casa (dos vueltas a rayas y una punta que cuelga) */
  const sc = o.scarf === undefined ? (kid ? false : S.house) : o.scarf, SC = VELA_SCARF[sc];
  if (SC && !S.cone) { const sy = my + 3; for (let y = sy; y <= sy + 1; y++) for (let x = x0 - 1; x <= x1 + 1; x++) set(x, y, Math.floor((x + (y - sy)) / 2) % 2 ? SC[1] : SC[0]);
    for (let y = sy + 2; y <= sy + 5; y++) { set(x1 - 3, y, y % 2 ? SC[1] : SC[0]); set(x1 - 2, y, y % 2 ? SC[0] : SC[1]); } }
  /* el hilo rojo del juramento (de oro al final), la cinta verde de Ofelia y la marca */
  const ty = top + bh - (kid ? 2 : 3);
  if (o.thread) { const c = o.gold ? 'Y' : 'X'; for (let x = x0 - 1; x <= x1 + 1; x++) set(x, ty, c); set(x0 - 1, ty + 1, c); set(x0 - 2, ty + 2, c); set(x0, ty - 1, o.gold ? 'H' : 'x'); }
  if (o.ribbon) { for (let x = x0 - 1; x <= x1 + 1; x++) set(x, ty - 1, x % 2 ? 'V' : 'v'); set(x1 + 1, ty - 2, 'V'); set(x1 + 2, ty - 2, 'V'); set(x1 + 2, ty, 'V'); set(x1 + 3, ty + 1, 'v'); }
  if (o.mark) for (const [dx, dy] of [[2, -4], [3, -5], [3, -3], [4, -4], [2, -2]]) set(x0 + dx, ty + dy + 2, 'X');
  /* el candelero de bronce (Lucio) */
  let base = top + bh;
  if (holder) { for (let x = x0 - 2; x <= x1 + 2; x++) { set(x, base, 'H'); set(x, base + 1, x >= x1 ? 'h' : 'H'); } for (let y = base + 2; y < base + 4; y++) for (let x = cx - 3; x <= cx + 2; x++) set(x, y, x >= cx + 1 ? 'h' : 'H'); base += 4; }
  /* patitas */
  const lift = [o.legL ? 1 : 0, o.legR ? 1 : 0], lx = kid ? [cx - 3, cx + 1] : [cx - 4, cx + 2];
  lx.forEach((xa, i) => { for (let y = base; y <= base + 2 - lift[i]; y++) { set(xa, y, 'j'); set(xa + 1, y, 'j'); } });
  /* contorno exterior (la llama y el humo, sin contorno) */
  const out = g.map(r => r.slice());
  for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (g[y][x] === '.' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const c = g[y + dy] && g[y + dy][x + dx]; return c && c !== '.' && c !== 'K' && !VELA_FK.has(c); })) out[y][x] = 'K';
  out.flameRow = flameRow; return out;
}
const velaDef = (id, nombre, rol, pal, spec, voz, extra = {}) => { ELENCO[id] = { nombre, rol, pelicula: 'El Juramento Roto (Cine de Almagre)', voz, pal: { ...VELA_PAL, ...pal }, cell: 2.5, foot: 14, house: spec.house, vw: spec.w, vh: spec.h + (spec.holder ? 4 : 0), ...extra, frame(o = {}) { return velaFrame(spec, o); } }; };
/* la altura de la llama en el mundo (para su luz) */
function velaTip(id, f = {}, k = 1) { const c = elencoCanvas(id, f); return (c.height - (c.grid.flameRow ?? 0)) * ELENCO[id].cell * k; }
/* CANDELA ROJAS · vela gruesa de cera carmesí, llama salvaje de tres lenguas (su melena). Brasa. No le tiene miedo a nada. */
velaDef('candela', 'Candela Rojas', 'Maga de Brasa; salta antes de mirar', { C: [222, 72, 64], c: [176, 46, 48], L: [255, 152, 132], D: [255, 196, 176], P: [255, 214, 90] },
  { w: 9, h: 18, house: 'brasa', flameStyle: 'wild', drips: [[2, 3], [5, 1], [-3, 4]], kid: { w: 4, h: 12 } }, { base: 520, paso: 1.06, onda: 'square' });
/* LUCIO VELARDE · cirio alto y estrecho de cera azul en un candelero de bronce; llama azul, lisa y echada hacia atrás. Cobalto. Ambicioso. */
velaDef('lucio', 'Lucio Velarde', 'Mago de Cobalto; quiere ser la Primera Llama', { C: [118, 150, 214], c: [80, 106, 168], L: [196, 214, 246], D: [226, 236, 255], P: [214, 180, 110] },
  { w: 6, h: 24, house: 'cobalto', flameStyle: 'neat', lean: -.5, lidded: true, holder: true, drips: [[1, 2], [-2, 3]], es: 2, kid: { w: 4, h: 14 } }, { base: 196, paso: 1.03, onda: 'square' });
/* PÁBILO · velita de cera color marfil, bajita, con el pábilo torcido (su pelo revuelto) y una llama pequeña. Callado; observa. Brasa → Verdín. */
velaDef('pabilo', 'Pábilo', 'Mago callado; su llama cambia de color', { C: [240, 228, 202], c: [204, 188, 158], L: [255, 250, 234], D: [255, 253, 244], P: [222, 70, 64] },
  { w: 7, h: 14, house: 'brasa', flameStyle: 'small', bent: true, drips: [[1, 2], [-2, 1]], es: 3, kid: { w: 4, h: 11 } }, { base: 330, paso: 1.04, onda: 'triangle' });
/* OFELIA LACRE · vela de lacre verde oscuro con una gota larga y rubia platino que le cae por un lado (su melena), aros de plata y la cabeza ladeada.
   Verdín. Fría por fuera, cálida por dentro. */
velaDef('ofelia', 'Ofelia Lacre', 'Maga de Verdín; mira desde lejos', { C: [44, 112, 82], c: [28, 80, 58], L: [92, 164, 124], D: [238, 226, 172], d: [196, 180, 124], P: [214, 222, 232] },
  { w: 7, h: 21, house: 'verdin', flameStyle: 'straight', hair: true, earrings: true, lashes: true, es: 3, drips: [[-2, 2]], kid: { w: 4, h: 13 } }, { base: 440, paso: 1.05, onda: 'triangle' });
/* DOÑA CIRILA MAYORAL · cirio de iglesia, ancho y lleno de goterones, con gafas; directora de la Academia Cirial. Llama de oro. */
velaDef('cirila', 'Doña Cirila Mayoral', 'Directora de la Academia Cirial', { C: [246, 240, 226], c: [208, 198, 178], L: [255, 255, 250], D: [255, 255, 255] },
  { w: 11, h: 26, house: 'oro', flameStyle: 'big', glasses: true, es: 4, drips: [[1, 4], [3, 2], [6, 6], [-2, 3], [-5, 5], [9, 2]] }, { base: 240, paso: 1.02, onda: 'triangle' }, { cell: 2.6 });
/* LOS APAGADORES · velas grises con el cono de apagar por casco: la guardia del Consejo de la Mecha */
velaDef('apagador', 'Apagador', 'Guardia del Consejo de la Mecha', { C: [150, 150, 160], c: [116, 116, 128], L: [196, 196, 206], D: [210, 210, 220] },
  { w: 7, h: 18, house: 'blanco', cone: true, es: 3 }, { base: 150, paso: 1.02, onda: 'square' });
/* alumnos de la Academia (relleno): formas y ceras distintas; la casa va en la llama y en la bufanda */
const VELA_ALUMNOS = [['brasa', 7, 15, [236, 206, 150]], ['cobalto', 6, 18, [190, 200, 226]], ['verdin', 8, 13, [200, 220, 200]], ['ambar', 7, 16, [250, 224, 150]],
  ['brasa', 8, 12, [240, 170, 150]], ['cobalto', 7, 14, [150, 170, 220]], ['verdin', 6, 17, [170, 196, 186]], ['ambar', 8, 14, [236, 196, 120]]];
VELA_ALUMNOS.forEach(([house, w, h, col], i) => velaDef('vela' + (i + 1), 'Alumno de ' + house, 'Alumno de la Academia Cirial', { C: col, c: col.map(v => Math.round(v * .78)), L: col.map(v => Math.min(255, v + 30)), D: col.map(v => Math.min(255, v + 44)) },
  { w, h, house, flameStyle: i % 3 ? 'straight' : 'small', bent: i % 4 === 1, drips: [[1 + (i % 3), 1 + (i % 2) * 2], [-2, 2 + (i % 3)]], es: Math.max(2, Math.round(w * .4)) }, { base: 300 + i * 40, paso: 1.04, onda: i % 2 ? 'square' : 'triangle' }));
/* =====================================================================
   DESDE REJILLA CON AMOR · Madame Dúplex y Lina, la becaria 47
   ===================================================================== */
/* MADAME DÚPLEX · fotocopiadora de la planta 50 de Sinergia S.A. Imprime a doble cara y tiene dos caras: la de delante, amable y con
   pestañas, labios rojos y un sombrerito con redecilla; la de detrás (o.back), fría, con la etiqueta BANDEJA 2. Ruedas abajo.
   Opciones: blink, happy, wide, angry, laugh, back (la otra cara), scan (la barra de luz encendida bajo la tapa),
   jam (atasco: folios por todas las ranuras, ojos en espiral y el piloto rojo), print (sale un folio por la bandeja). */
ELENCO.duplex = {
  nombre: 'Madame Dúplex', rol: 'Fotocopiadora de la planta 50 de Sinergia S.A.; quiere fotocopiar Almagre en gris', pelicula: 'Desde Rejilla con amor',
  voz: { base: 392, paso: 1.05, onda: 'triangle' },
  pal: { K: PXK, W: [226, 226, 222], w: [184, 184, 182], L: [246, 246, 242], g: [70, 76, 86], G: [110, 118, 130], B: [150, 240, 255], b: [90, 200, 230], P: [252, 252, 248], p: [214, 214, 210],
    R: [210, 40, 64], r: [140, 24, 40], k: [36, 36, 42], S: [120, 220, 150], s: [60, 120, 80], T: [255, 255, 255], E: [244, 150, 160], H: [40, 34, 44], N: [90, 84, 100], Y: [255, 214, 90], O: [255, 130, 60] },
  cell: 3.0, foot: 15, faceRect: [3, 2, 28, 24],
  frame(o = {}) {
    const W = 31, Hh = 32, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; }, back = !!o.back;
    /* el cuerpo: más ancho que alto, luz arriba y sombra a la derecha; la tapa de cristal encima */
    const X0 = 3, X1 = 27, Y0 = 9, Y1 = 27;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) set(x, y, y === Y0 ? 'L' : x > X1 - 2 || y > Y1 - 1 ? 'w' : back ? 'w' : 'W');
    for (let x = X0; x <= X1; x++) { set(x, 7, 'G'); set(x, 8, o.scan ? 'B' : 'g'); }
    for (let x = X0 + 1; x < X1; x++) set(x, 6, 'G');
    if (o.scan) for (let x = X0; x <= X1; x++) set(x, 9, 'b');
    /* la bandeja de originales encima de la tapa, con un folio */
    for (let x = 4; x <= 9; x++) { set(x, 5, 'p'); set(x, 4, 'P'); } set(3, 5, 'G'); set(10, 5, 'G');
    /* el sombrerito con redecilla (solo la cara de delante) */
    if (!back) { for (let x = 15; x <= 22; x++) { set(x, 4, 'H'); set(x, 5, 'H'); } for (let x = 16; x <= 21; x++) set(x, 3, 'H'); set(20, 2, 'R'); set(21, 2, 'R'); set(21, 1, 'R');
      for (let x = 14; x <= 23; x += 2) set(x, 6, 'N'); }
    /* la bandeja de salida a la izquierda y el panel de mandos a la derecha */
    for (let y = 18; y <= 20; y++) { set(0, y, 'p'); set(1, y, 'p'); set(2, y, 'p'); } if (o.print || o.jam) for (let x = 0; x <= 2; x++) set(x, 17, 'P');
    for (let y = 11; y <= 14; y++) for (let x = 23; x <= 26; x++) set(x, y, y === 11 || x === 23 ? 'k' : (o.jam ? 'R' : 'S'));
    set(24, 16, o.jam ? 'R' : 'Y'); set(26, 16, 'G'); set(24, 18, 'G'); set(26, 18, 'G');
    /* la cara */
    const ey = 13;
    if (back) {   /* la cara de detrás: ojos en ranura, boca recta, la etiqueta */
      for (const x of [8, 16]) { set(x, ey, 'K'); set(x + 1, ey, 'K'); set(x + 2, ey, 'K'); if (o.angry) { set(x, ey - 1, 'k'); set(x + 2, ey - 2, 'k'); } }
      for (let x = 10; x <= 16; x++) set(x, ey + 5, 'K');
      for (let y = 22; y <= 24; y++) for (let x = 7; x <= 19; x++) set(x, y, y === 22 || y === 24 ? 'k' : 'P');
    } else if (o.jam) { for (const x of [8, 16]) { set(x, ey - 1, 'K'); set(x + 2, ey - 1, 'K'); set(x + 1, ey, 'K'); set(x, ey + 1, 'K'); set(x + 2, ey + 1, 'K'); } for (let x = 11; x <= 15; x++) set(x, ey + 5, x % 2 ? 'K' : 'r'); }
    else {
      for (const x of [8, 16]) { const L = x < 12;
        if (o.blink) { for (let d = -1; d <= 2; d++) set(x + d, ey + 1, 'K'); set(L ? x - 2 : x + 3, ey, 'K'); }
        else if (o.happy || o.laugh) { set(x - 1, ey + 1, 'K'); set(x, ey, 'K'); set(x + 1, ey, 'K'); set(x + 2, ey + 1, 'K'); set(L ? x - 2 : x + 3, ey, 'K'); }
        else { set(x, ey, 'T'); set(x + 1, ey, 'K'); set(x, ey + 1, 'K'); set(x + 1, ey + 1, 'K'); for (let d = -1; d <= 2; d++) set(x + d, ey - 1, 'K'); set(L ? x - 2 : x + 3, ey - 2, 'K');
          if (o.wide) { set(x, ey + 2, 'K'); set(x + 1, ey + 2, 'K'); for (let d = -1; d <= 2; d++) set(x + d, ey - 1, '.'); set(x, ey - 1, 'K'); set(x + 1, ey - 1, 'K'); set(L ? x - 1 : x + 2, ey - 2, 'K'); } }
        if (o.angry) { set(L ? x - 1 : x + 2, ey - 3, 'k'); set(x, ey - 3, 'k'); set(x + 1, ey - 2, 'k'); set(L ? x + 2 : x - 1, ey - 2, 'k'); } }
      set(6, ey + 3, 'E'); set(7, ey + 3, 'E'); set(19, ey + 3, 'E'); set(20, ey + 3, 'E'); set(18, ey + 4, 'k');   // colorete y lunar
      if (o.laugh) { for (let x = 11; x <= 15; x++) { set(x, ey + 4, 'R'); set(x, ey + 6, 'R'); } set(10, ey + 5, 'R'); set(16, ey + 5, 'R'); for (let x = 11; x <= 15; x++) set(x, ey + 5, 'r'); }
      else if (o.angry) { for (let x = 11; x <= 15; x++) set(x, ey + 5, 'R'); set(11, ey + 6, 'R'); set(15, ey + 6, 'R'); }
      else { set(11, ey + 4, 'R'); set(12, ey + 5, 'R'); set(13, ey + 5, 'R'); set(14, ey + 5, 'R'); set(15, ey + 4, 'R'); set(12, ey + 4, 'R'); set(14, ey + 4, 'R'); }
    }
    /* el cajón del papel y las ruedas */
    for (let x = X0 + 2; x <= X1 - 6; x++) set(x, 25, 'k'); set(14, 26, 'G'); set(15, 26, 'G');
    for (const x of [5, 6, 23, 24]) { set(x, 28, 'k'); set(x, 29, 'k'); }
    /* atasco: folios por las ranuras */
    if (o.jam) { for (const [x, y] of [[1, 8], [2, 7], [28, 8], [29, 9], [13, 6], [15, 5], [9, 26], [21, 26]]) set(x, y, 'P'); for (let y = 21; y <= 23; y++) { set(0, y, 'P'); set(1, y, 'p'); } }
    return gridOutline(g);
  },
};
/* LINA · la becaria nº 47: caja de cartón clarito con un lazo rosa en la diadema, corbata rosa y pestañas. Desde la fiesta de Fermín
   en Rejilla sonríe a escondidas (los ojos, con brillo: ya no es del todo corporativa). Opciones de becario + sad. */
npcDef('lina', 'Lina', 'Becaria nº 47 de Sinergia; escribe a A.G.U.A. «desde Rejilla, con amor»', { C: [218, 178, 124], c: [184, 140, 90], A: [244, 228, 186], R: [236, 110, 150], P: [246, 120, 170], p: [200, 80, 130], h: [40, 40, 46], m: [120, 124, 132] }, BOX, 5, { base: 349, paso: 1.05, onda: 'triangle' },
  (g, cx, o) => { for (let r = 1; r <= 13; r++) g[r][cx - 1] = 'A'; for (let c = cx - 6; c < cx + 6; c++) g[1][c] = 'c';
    for (const [x, y, c] of [[cx - 3, 10, 'R'], [cx - 2, 10, 'R'], [cx - 1, 10, 'p'], [cx, 10, 'p'], [cx + 1, 10, 'R'], [cx + 2, 10, 'R'], [cx - 3, 11, 'R'], [cx + 2, 11, 'R'], [cx - 3, 9, 'R'], [cx + 2, 9, 'R']]) g[y][x] = c;   // pajarita
    for (let c = cx - 5; c < cx + 6; c++) g[0][c] = 'h'; g[2][cx - 7] = 'h'; g[3][cx - 7] = 'h';
    for (const [x, y, c] of [[cx + 2, 0, 'P'], [cx + 3, 0, 'p'], [cx + 4, 0, 'P'], [cx + 1, 0, 'P'], [cx + 5, 0, 'P']]) g[y][x] = c;   // el lazo
    if (o.sad) { g[4][cx - 3] = 'K'; g[4][cx + 2] = 'K'; } });
Object.assign(ELENCO.lina, { pelicula: 'Desde Rejilla con amor' });
/* =====================================================================
   AL SERVICIO SECRETO DEL ESTANQUE · el Profesor Témpano, los cubitos, Ramiro de pingüino y Lina de invierno
   ===================================================================== */
/* EL PROFESOR TÉMPANO · congelador industrial vertical (el del sótano de la cafetería de Sinergia, 1994). Esmalte blanco con sombras
   azules, escarcha en la cabeza (cejas) y bigote de carámbanos; la cara va en el panel de arriba y la puerta, debajo, con el tirador
   cromado, el termómetro y la placa. Opciones: blink, happy, angry, wide, sad, talk (el bigote se mueve), blow (aliento por la boca
   y la rejilla), open (puerta abierta: estantes, luz y la tarta de 1994), warm 0…1 (se le derrite la escarcha y el termómetro sube). */
ELENCO.tempano = {
  nombre: 'Profesor Témpano', rol: 'Congelador industrial jubilado de la cafetería de Sinergia; quiere congelar Almagre para que nada cambie', pelicula: 'Al servicio secreto del estanque',
  voz: { base: 131, paso: 1.02, onda: 'sine' },
  pal: { K: PXK, E: [230, 238, 242], e: [190, 208, 222], d: [146, 168, 188], F: [248, 252, 255], f: [206, 226, 242], I: [214, 238, 252, 220], H: [222, 228, 236], h: [120, 132, 148],
    k: [40, 46, 60], B: [90, 190, 255], b: [40, 120, 210], T: [255, 255, 255], R: [226, 60, 64], r: [150, 30, 40], G: [150, 162, 176], C: [236, 240, 244], i: [34, 58, 96], j: [56, 90, 140], n: [150, 176, 204], m: [120, 146, 176],
    L: [210, 240, 255], P: [246, 160, 190], p: [214, 110, 150], Y: [255, 214, 120], W: [250, 246, 236] },
  cell: 3.4, foot: 13, faceRect: [1, 0, 27, 19],
  frame(o = {}) {
    const W = 28, Hh = 45, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; }, warm = clamp(o.warm ?? 0);
    const X0 = 3, X1 = 24;
    /* el mueble: panel de arriba (cara), junta, puerta, rejilla y patas */
    for (let y = 5; y <= 40; y++) for (let x = X0; x <= X1; x++) set(x, y, x >= X1 - 1 ? 'd' : x === X0 || y === 5 ? 'e' : 'E');
    for (let x = X0; x <= X1; x++) set(x, 18, 'G');
    for (let y = 41; y <= 42; y++) for (let x = X0; x <= X1; x++) set(x, y, 'k'); for (let x = X0 + 2; x <= X1 - 2; x += 2) set(x, 41, o.blow ? 'F' : 'h');
    for (const x of [5, 6, 21, 22]) { set(x, 43, 'k'); set(x, 44, 'k'); }
    /* la escarcha de la cabeza: costra irregular con picos, y carámbanos que cuelgan (menos cuanto más caliente) */
    const crust = [3, 2, 2, 1, 2, 3, 2, 1, 1, 2, 3, 2, 2, 1, 2, 2, 3, 2, 1, 2, 2, 3, 2, 3];
    for (let x = X0 - 1; x <= X1 + 1; x++) { const hgt = Math.round((crust[(x + 1) % crust.length] + 2) * (1 - warm * .7)); for (let y = 6 - hgt; y <= 6; y++) set(x, y, y === 6 ? 'f' : 'F'); }
    if (warm < .6) for (const x of [4, 9, 14, 19, 23]) { set(x, 7, 'I'); if (x % 2) set(x, 8, 'I'); }
    if (warm > .3) for (const [x, y] of [[6, 8], [12, 7], [20, 8], [24, 9]]) set(x, y, 'L');
    /* la cara: panel de mandos azul acero (para que la escarcha blanca se lea), cejas de escarcha, ojos, bigote de carámbanos */
    for (let y = 8; y <= 17; y++) for (let x = 5; x <= 22; x++) set(x, y, y === 8 || x === 5 ? 'm' : 'n');
    const EY = 11, ex = [8, 16];
    for (const x0 of ex) { const L = x0 < 12, ang = o.angry ? 1 : 0, sad = o.sad ? 1 : 0;
      for (let d = -1; d <= 3; d++) { const tilt = ang ? (L ? (d >= 2 ? 1 : 0) : (d <= 0 ? 1 : 0)) : sad ? (L ? (d <= 0 ? 1 : 0) : (d >= 2 ? 1 : 0)) : 0, yy = EY - 2 + tilt; set(x0 + d, yy, 'F'); set(x0 + d, yy - 1, 'F'); }
      if (o.blink) { set(x0, EY + 1, 'k'); set(x0 + 1, EY + 1, 'k'); set(x0 + 2, EY + 1, 'k'); }
      else if (o.happy) { set(x0, EY + 1, 'k'); set(x0 + 1, EY, 'k'); set(x0 + 2, EY + 1, 'k'); }
      else { for (let dy = 0; dy <= 1; dy++) for (let d = 0; d <= 2; d++) set(x0 + d, EY + dy, 'T'); set(x0 + 1, EY + 1, 'k'); set(x0 + 2, EY + 1, 'k'); set(x0 + 2, EY, 'B');
        if (o.wide) { for (let d = 0; d <= 2; d++) set(x0 + d, EY - 1, 'T'); set(x0 + 1, EY, 'k'); } } }
    set(21, 9, Math.floor((o.t ?? 0) * 2) % 2 ? 'R' : 'r');   // el piloto rojo
    const mw = o.talk ? 1 : 0;
    for (let x = 8; x <= 19; x++) set(x, 13, 'F'); for (let x = 7; x <= 20; x++) set(x, 14, 'F'); for (let x = 9; x <= 18; x++) set(x, 15, x === 13 || x === 14 ? 'n' : 'f');
    if (warm < .8) { for (const x of [7, 20]) { set(x, 15, 'F'); set(x, 16, 'I'); set(x, 17 - mw, 'I'); } for (const x of [10, 17]) set(x, 16 + (mw && x % 2 ? -1 : 0), 'I'); }
    if (o.blow || o.wide) for (let y = 15; y <= 16; y++) for (let x = 12; x <= 15; x++) set(x, y, 'k');
    else if (o.talk) for (let x = 12; x <= 15; x++) set(x, 16, 'k');
    else if (o.happy) { set(11, 16, 'k'); for (let x = 12; x <= 15; x++) set(x, 17, 'k'); set(16, 16, 'k'); }
    else if (o.sad) { for (let x = 12; x <= 15; x++) set(x, 16, 'k'); set(11, 17, 'k'); set(16, 17, 'k'); }
    else for (let x = 12; x <= 15; x++) set(x, 16, 'h');
    /* la puerta */
    if (o.open) {
      for (let y = 19; y <= 40; y++) for (let x = X0 + 1; x <= X1 - 1; x++) set(x, y, y < 21 ? 'L' : x < X0 + 3 || x > X1 - 3 ? 'j' : 'i');
      for (const y of [26, 33, 39]) for (let x = X0 + 1; x <= X1 - 1; x++) set(x, y, 'G');
      /* la tarta de 1994 en el estante de arriba: bizcocho rosa, nata, una vela */
      for (let y = 22; y <= 25; y++) for (let x = 8; x <= 17; x++) set(x, y, y === 22 ? 'W' : y === 24 ? 'P' : 'p'); for (let x = 9; x <= 16; x += 2) set(x, 23, 'W'); set(12, 21, 'R'); set(12, 20, 'Y');
      for (const [x0, c] of [[6, 'B'], [11, 'Y'], [16, 'P'], [19, 'W']]) for (let y = 29; y <= 32; y++) { set(x0, y, c); set(x0 + 1, y, c); }   // tarros y helados
      for (let y = 34; y <= 38; y++) for (let x = 7; x <= 20; x++) set(x, y, (x + y) % 3 ? 'f' : 'F');   // el cajón con hielo
      /* la puerta abierta, de canto, a la izquierda (con su tirador) */
      for (let y = 18; y <= 41; y++) for (let x = 0; x <= 2; x++) set(x, y, x === 0 ? 'e' : 'E'); for (let y = 24; y <= 34; y++) set(1, y, 'H');
    } else {
      for (let y = 22; y <= 34; y++) { set(21, y, 'H'); set(22, y, 'h'); } set(21, 21, 'h'); set(21, 35, 'h');   // el tirador
      const lvl = Math.round(lerp(4, 13, warm)); for (let y = 22; y <= 36; y++) { set(6, y, 'K'); set(8, y, 'K'); set(7, y, y > 36 - lvl ? (warm > .5 ? 'R' : 'b') : 'C'); } set(7, 21, 'K'); for (let x = 6; x <= 8; x++) set(x, 37, warm > .5 ? 'R' : 'b');   // el termómetro
      for (let x = 11; x <= 17; x++) { set(x, 36, 'h'); set(x, 38, 'h'); set(x, 37, x % 2 ? 'C' : 'k'); }   // la placa TÉMPANO · 1994
      for (let y = 20; y <= 39; y++) set(X1 - 1, y, 'd');
    }
    return gridOutline(g);
  },
};
/* LOS CUBITOS · cubitos de hielo con patas, translúcidos, con cejas de escarcha; dicen «¡Clinc!». Opciones: blink, wide, happy, talk,
   legL/legR, angry (por defecto, serios), tie (pajarita: el recepcionista), ski (esquís rojos), cold (aliento). */
ELENCO.cubito = {
  nombre: 'Cubito', rol: 'Secuaz del Profesor Témpano: un cubito de hielo con patas', pelicula: 'Al servicio secreto del estanque',
  voz: { base: 784, paso: 1.08, onda: 'square' },
  pal: { K: [40, 70, 110], A: [186, 224, 248, 225], a: [140, 192, 230, 230], L: [246, 252, 255, 245], F: [252, 254, 255], k: [24, 34, 56], j: [60, 92, 130], T: [255, 255, 255], R: [220, 60, 60], h: [30, 30, 36] },
  cell: 2.4, foot: 8,
  frame(o = {}) {
    const W = 17, Hh = 19, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
    for (let y = 2; y <= 13; y++) for (let x = 2; x <= 14; x++) set(x, y, y <= 3 ? 'L' : x >= 13 || y >= 12 ? 'a' : 'A');
    for (let y = 4; y <= 9; y++) set(4, y, 'L'); set(5, 4, 'L'); set(4, 10, 'L');   // el brillo
    for (const x of [3, 9, 12]) set(x, 1, 'F'); set(8, 1, 'F');   // escarcha encima
    const EY = 7; for (const x0 of [5, 10]) {
      set(x0 - 1, EY - 2, 'F'); set(x0, EY - 2, 'F'); set(x0 + 1, EY - 2, 'F'); if (!o.happy && !o.wide) { o.angry === false || (set(x0 === 5 ? x0 + 1 : x0 - 1, EY - 1, 'F')); }
      if (o.blink) { set(x0, EY + 1, 'k'); set(x0 + 1, EY + 1, 'k'); } else if (o.happy) { set(x0, EY, 'k'); set(x0 - 1, EY + 1, 'k'); set(x0 + 1, EY + 1, 'k'); }
      else { set(x0, EY, 'k'); set(x0, EY + 1, 'k'); set(x0 + 1, EY + 1, 'k'); set(x0 + 1, EY, o.wide ? 'T' : 'k'); if (o.wide) { set(x0, EY - 1, 'k'); set(x0 + 1, EY - 1, 'k'); } } }
    if (o.talk || o.wide) { set(7, 10, 'k'); set(8, 10, 'k'); set(7, 11, 'k'); set(8, 11, 'k'); } else if (o.happy) { set(6, 10, 'k'); set(7, 11, 'k'); set(8, 11, 'k'); set(9, 10, 'k'); } else { set(7, 10, 'k'); set(8, 10, 'k'); }
    if (o.tie) { set(6, 13, 'h'); set(7, 13, 'h'); set(8, 13, 'k'); set(9, 13, 'h'); set(10, 13, 'h'); }
    set(1, 8, 'a'); set(1, 9, 'a'); set(15, 8, 'a'); set(15, 9, 'a');   // bracitos
    const lens = [3 - (o.legL ? 2 : 0), 3 - (o.legR ? 2 : 0)]; [[5, lens[0]], [10, lens[1]]].forEach(([c0, L]) => { for (let k = 0; k < L; k++) { set(c0, 14 + k, 'j'); set(c0 + 1, 14 + k, 'j'); } });
    if (o.ski) for (let x = 1; x <= 16; x++) set(x, 17, 'R');
    return gridOutline(g);
  },
};
/* RAMIRO DE PINGÜINO (el disfraz de la Tetera): cabeza y lomo negros, pechera blanca, pajarita roja; sin fedora */
ELENCO.pinguino = { ...ELENCO.ramiro, nombre: 'El señor Pingüino', rol: 'Ramiro Lagos disfrazado de pingüino ejecutivo («de la Antártida»)', pelicula: 'Al servicio secreto del estanque',
  pal: { ...ELENCO.ramiro.pal, G: [36, 38, 50], g: [22, 24, 32], B: [246, 246, 240], W: [246, 246, 240], S: [44, 46, 60], s: [26, 28, 38], R: [214, 50, 60], r: [140, 30, 40] },
  frame(o = {}) { const g = ELENCO.ramiro.frame({ ...o, spy: false, fedora: false, nohat: true }); for (const [x, c] of [[8, 'R'], [9, 'R'], [10, 'r'], [11, 'R'], [12, 'R']]) if (g[11][x] !== '.') g[11][x] = c; if (!o.blink) { g[8][8] = 'W'; g[9][8] = 'W'; } return g; } };
/* la bufanda roja de Ramiro (o.scarf) para el invierno: se añade al cuadro de siempre */
{ const F0 = ELENCO.ramiro.frame; ELENCO.ramiro.pal.R = [206, 46, 54]; ELENCO.ramiro.pal.r = [140, 26, 36];
  ELENCO.ramiro.frame = function (o = {}) { const g = F0.call(this, o); if (o.scarf) { for (let x = 7; x <= 12; x++) if (g[11][x] !== '.') g[11][x] = x % 2 ? 'R' : 'r'; for (const [x, y] of [[6, 12], [6, 13], [5, 14]]) if (g[y] && g[y][x] !== undefined) g[y][x] = y % 2 ? 'R' : 'r'; } return g; }; }
/* LINA DE INVIERNO: el gorro de lana rosa con pompón y la bufanda a rayas */
ELENCO.linaI = { ...ELENCO.lina, nombre: 'Lina', rol: 'Agente en prácticas de A.G.U.A. (antes becaria 47); gorro de pompón y paraguas rosa', pelicula: 'Al servicio secreto del estanque',
  pal: { ...ELENCO.lina.pal, Q: [214, 60, 84], q: [246, 236, 230] },
  frame(o = {}) { const g = gridPad(ELENCO.lina.frame(o), 5);
    gridPut(g, 3, 0, ['.....KKK......', '....KTTTK.....', '....KTTTK.....', '..KKKPPPKKK...', '.KPPpPPpPPpPK.', 'KPPpPPpPPpPPPK', 'KQqQqQqQqQqQqK']);
    for (let x = 4; x <= 15; x++) { g[13][x] = x % 2 ? 'Q' : 'q'; g[14][x] = x % 2 ? 'q' : 'Q'; } for (let y = 15; y <= 18; y++) { g[y][12] = y % 2 ? 'Q' : 'q'; g[y][13] = 'Q'; }
    return g; } };
/* =====================================================================
   PLANTA 99 · Monsieur Botones y las poses nuevas de Ramiro (trepar, aletear, colgarse)
   ===================================================================== */
/* MONSIEUR BOTONES · la botonera de latón de la Torre Vértigo (1984): gorra roja de botones con galón dorado y barboquejo, pantallita de
   plantas en la frente, ojos de piloto redondo, bigote retorcido que es la rejilla del altavoz, doce botones de marfil en dos columnas
   y el de alarma, y manitas con guante blanco. Educado y rencoroso: «¿A qué planta?», «Ding».
   Opciones: blink, happy, angry, wide, laugh (risa de cosquillas), talk, blush (pilotos rosas), off (apagado), disp ('99', '--', '^', 'v'),
   lit (lista de botones encendidos, o 'all'), arms ('up' | 'point'). */
const BOT_DIG = { '0': ['111', '101', '101', '101', '111'], '1': ['010', '110', '010', '010', '111'], '2': ['111', '001', '111', '100', '111'], '3': ['111', '001', '011', '001', '111'],
  '4': ['101', '101', '111', '001', '001'], '5': ['111', '100', '111', '001', '111'], '6': ['111', '100', '111', '101', '111'], '7': ['111', '001', '010', '010', '010'], '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'], '-': ['000', '000', '111', '000', '000'], '^': ['010', '111', '111', '010', '010'], 'v': ['010', '010', '111', '111', '010'], ' ': ['000', '000', '000', '000', '000'] };
ELENCO.botones = {
  nombre: 'Monsieur Botones', rol: 'Botonera de latón de la Torre Vértigo (1984); ha parado todos los ascensores', pelicula: 'Planta 99',
  voz: { base: 233, paso: 1.04, onda: 'square' },
  pal: { K: PXK, Y: [214, 168, 72], y: [156, 114, 46], L: [248, 216, 136], R: [200, 42, 54], r: [128, 24, 36], G: [252, 206, 84], g: [184, 132, 40],
    W: [246, 238, 214], w: [192, 180, 154], A: [255, 186, 56], a: [255, 232, 150], P: [255, 128, 172], p: [214, 80, 130], T: [255, 255, 255], t: [214, 214, 222],
    E: [252, 248, 226], e: [208, 200, 170], k: [34, 30, 30], D: [36, 18, 20], d: [255, 72, 48], M: [72, 52, 32], m: [124, 92, 54], S: [122, 96, 56], X: [228, 50, 50], x: [150, 28, 28] },
  cell: 2.6, foot: 15, faceRect: [3, 0, 27, 30],
  frame(o = {}) {
    const W = 30, Hh = 48, g = Array.from({ length: Hh }, () => Array(W).fill('.')), set = (x, y, c) => { if (g[y] && g[y][x] !== undefined) g[y][x] = c; };
    const off = !!o.off, lit = o.lit === 'all' ? new Set([...Array(13).keys()]) : new Set(o.lit || []);
    /* la gorra: pastillero rojo con galón dorado, botón arriba y barboquejo */
    for (let x = 10; x <= 19; x++) set(x, 1, 'R'); for (let y = 2; y <= 7; y++) for (let x = 9; x <= 20; x++) set(x, y, x >= 18 ? 'r' : 'R');
    for (let x = 9; x <= 20; x++) { set(x, 5, 'G'); set(x, 6, x >= 18 ? 'g' : 'G'); } set(14, 0, 'G'); set(15, 0, 'G');
    for (let y = 8; y <= 12; y++) { set(8, y, 'g'); set(21, y, 'g'); }
    /* el cuerpo de latón con las esquinas romas, brillo a la izquierda y sombra a la derecha y abajo */
    for (let y = 8; y <= 46; y++) for (let x = 3; x <= 26; x++) { if ((y === 8 || y === 46) && (x === 3 || x === 26)) continue; set(x, y, x <= 5 ? 'L' : x >= 24 || y >= 44 ? 'y' : 'Y'); }
    for (const [x, y] of [[4, 10], [25, 10], [4, 44], [25, 44]]) set(x, y, 'S');   // tornillos
    /* la pantallita de plantas */
    for (let y = 9; y <= 15; y++) for (let x = 8; x <= 21; x++) set(x, y, y === 9 || y === 15 || x === 8 || x === 21 ? 'k' : 'D');
    if (!off) { const s = String(o.disp ?? '--').slice(0, 3), x0 = 15 - Math.round(s.length * 4 / 2) + 1; [...s].forEach((ch, i) => (BOT_DIG[ch] || BOT_DIG[' ']).forEach((r, j) => [...r].forEach((b, k) => { if (b === '1') set(x0 + i * 4 + k, 10 + j, 'd'); }))); }
    /* los ojos: pilotos redondos con aro de latón oscuro */
    const ey = 20;
    for (const cx of [10, 19]) {
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const r2 = dx * dx + dy * dy; if (r2 <= 11) set(cx + dx, ey + dy, r2 >= 8 ? 'S' : off ? 'k' : o.blush ? 'P' : 'E'); }
      if (off) continue;
      if (o.blink) { for (let dx = -2; dx <= 2; dx++) set(cx + dx, ey, 'k'); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (dy && dx * dx + dy * dy < 8) set(cx + dx, ey + dy, 'e'); }
      else if (o.happy || o.laugh) { set(cx - 2, ey + 1, 'k'); set(cx - 1, ey, 'k'); set(cx, ey - 1, 'k'); set(cx + 1, ey, 'k'); set(cx + 2, ey + 1, 'k'); }
      else { const px = o.wide ? 0 : 1, sz = o.wide ? 1 : 2; for (let dy = 0; dy < sz; dy++) for (let dx = 0; dx < sz; dx++) set(cx - 1 + px + dx, ey - 1 + px + dy, 'k'); set(cx + 1, ey - 2, 'T');
        if (o.angry) { const L = cx < 15; for (let k = 0; k < 5; k++) set(cx - 2 + k, ey - 4 - (L ? (k > 2 ? 0 : 1) : (k < 2 ? 0 : 1)), 'k'); } }
    }
    if (o.blush && !off) for (const x of [5, 6, 23, 24]) { set(x, 24, 'P'); set(x, 25, 'p'); }
    /* el bigote retorcido (rejilla del altavoz) y la boca */
    for (let x = 9; x <= 20; x++) { set(x, 26, 'M'); set(x, 27, x % 2 ? 'm' : 'M'); set(x, 28, 'M'); }
    for (const [x, y] of [[8, 27], [7, 26], [6, 25], [6, 24], [7, 23], [21, 27], [22, 26], [23, 25], [23, 24], [22, 23]]) set(x, y, 'M');
    if (o.talk || o.laugh) { for (let x = 12; x <= 17; x++) { set(x, 30, 'k'); set(x, 31, o.laugh ? 'X' : 'x'); } set(11, 30, 'k'); set(18, 30, 'k'); if (o.laugh) for (let x = 12; x <= 17; x++) set(x, 32, 'k'); }
    else if (o.angry) for (let x = 12; x <= 17; x++) set(x, 30, 'k');
    else { for (let x = 12; x <= 17; x++) set(x, 30, 'k'); set(11, 29, 'k'); set(18, 29, 'k'); }
    /* los doce botones de marfil (dos columnas) y el de alarma, rojo, abajo en el centro */
    for (let i = 0; i < 12; i++) { const bx = i % 2 ? 17 : 9, by = 34 + Math.floor(i / 2) * 2 - (i >= 6 ? 0 : 0);
      const c = off ? 'w' : lit.has(i) ? (o.blush ? 'P' : 'A') : 'W', c2 = off ? 'S' : lit.has(i) ? (o.blush ? 'p' : 'a') : 'w';
      if (by > 43) continue; for (let dx = 0; dx < 4; dx++) set(bx + dx, by, dx === 3 ? c2 : c); }
    for (let y = 33; y <= 44; y++) { set(8, y, 'y'); set(13, y, 'y'); set(16, y, 'y'); set(21, y, 'y'); }
    const al = off ? 'x' : lit.has(12) ? 'a' : 'X'; for (let dx = 0; dx < 4; dx++) { set(13 + dx, 42, al); set(13 + dx, 43, dx === 3 ? 'x' : al); }
    /* las manitas con guante blanco */
    const hand = (x, y) => { for (let dy = 0; dy < 3; dy++) for (let dx = 0; dx < 3; dx++) set(x + dx, y + dy, dx === 2 && dy === 2 ? 't' : 'T'); };
    if (o.arms === 'up') { hand(0, 15); hand(27, 15); for (let y = 18; y <= 24; y++) { set(1, y, 'y'); set(28, y, 'y'); } }
    else if (o.arms === 'point') { hand(0, 34); hand(27, 28); for (let y = 31; y <= 34; y++) set(28, y, 'y'); }
    else { hand(0, 34); hand(27, 34); }
    /* las patas: dos tacos de goma */
    for (const x of [6, 7, 8, 21, 22, 23]) set(x, 47, 'k');
    return gridOutline(g);
  },
};
/* Ramiro para «Planta 99»: o.climb (0/1: el ala de atrás levantada en abanico, agarrada a un peldaño, más alta o más baja), o.flap
   (0/1: el ala abierta arriba o abajo, aleteando) · o.hang = colgado del ala. Un pato no tiene brazos: el ala es ancha, con las plumas
   abiertas en las puntas, y va por detrás de la cabeza y del sombrero (solo ocupa huecos vacíos). Se borra el ala de siempre. */
const R99_ALA = {   // filas de arriba abajo: [fila, x0, x1]; las puntas de las plumas sueltas arriba
  up: [[2, 1, 1], [2, 3, 3], [3, 1, 3], [4, 1, 4], [5, 1, 4], [6, 1, 5], [7, 1, 5], [8, 2, 6], [9, 2, 6], [10, 3, 6], [11, 3, 6], [12, 4, 6], [13, 4, 6]],
  down: [[12, 3, 6], [13, 2, 6], [14, 1, 5], [15, 1, 4], [16, 1, 3], [17, 1, 2], [18, 1, 1]] };
{ const F1 = ELENCO.ramiro.frame;
  ELENCO.ramiro.frame = function (o = {}) { const g = F1.call(this, o), reach = o.hang ? 1 : o.climb === undefined ? null : o.climb ? 1 : 0;
    if (reach === null && o.flap === undefined) return g;
    const w = o.spy ? 'C' : 'S', d = o.spy ? 'c' : 's', out = g.map(r => r.slice()), free = new Set();
    for (let y = 11; y <= 16; y++) for (let x = 0; x <= 5; x++) if (out[y][x] !== '.' && (x < 5 || y < 13)) { out[y][x] = '.'; free.add(y * 100 + x); }
    const shape = reach !== null ? R99_ALA.up.map(([y, a, b]) => [y + (reach ? 0 : 2), a, b]) : o.flap ? R99_ALA.up.map(([y, a, b]) => [y + 1, a, b]) : R99_ALA.down;
    for (const [y, a, b] of shape) for (let x = a; x <= b; x++) { if (!out[y] || out[y][x] === undefined) continue; if (out[y][x] !== '.' && !free.has(y * 100 + x) && out[y][x] !== 'K') continue;
      out[y][x] = (x + y) % 3 === 0 && x > a && x < b ? d : w; }
    for (let y = 0; y < out.length; y++) for (let x = 0; x < out[y].length; x++) if (out[y][x] === 'K' && ![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => out[y + dy] && out[y + dy][x + dx] && out[y + dy][x + dx] !== '.' && out[y + dy][x + dx] !== 'K')) out[y][x] = '.';
    return gridOutline(out); };
}
const NPCS = ['mateo', 'ines', 'lucia', 'anselmo', 'carmen', 'ivan', 'nora'];
/* ---------- cuadro → lienzo (con caché) ---------- */
const PX_CACHE = new Map();
function elencoCanvas(id, o = {}) {
  const key = id + JSON.stringify(o); let c = PX_CACHE.get(key); if (c) return c;
  const E = ELENCO[id], g = E.frame(o), h = g.length, w = g[0].length;
  c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'), im = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let i = 0; i < w; i++) { const col = E.pal[g[y][i]]; if (!col) continue; const k = (y * w + i) * 4; im.data[k] = col[0]; im.data[k + 1] = col[1]; im.data[k + 2] = col[2]; im.data[k + 3] = col[3] ?? 255; }
  x.putImageData(im, 0, 0); c.grid = g; c.gw = w; c.gh = h; c.foot = E.foot; PX_CACHE.set(key, c); return c;
}
/* retrato para cajas de diálogo: recorte de la cara (filas del cuerpo) */
function elencoFace(id, o = {}) {
  const c = elencoCanvas(id, o), E = ELENCO[id], key = 'face' + id + JSON.stringify(o); let f = PX_CACHE.get(key); if (f) return f;
  const r = E.faceRect || (id === 'teo' ? [3, 4, 22, 26] : [0, 0, c.width, c.height]);   // x0, y0, x1, y1 (en el cuadro con margen)
  f = document.createElement('canvas'); f.width = r[2] - r[0]; f.height = r[3] - r[1]; f.getContext('2d').drawImage(c, r[0], r[1], f.width, f.height, 0, 0, f.width, f.height);
  PX_CACHE.set(key, f); return f;
}
