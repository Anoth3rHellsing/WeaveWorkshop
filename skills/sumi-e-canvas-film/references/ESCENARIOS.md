# ESCENARIOS · el estándar nuevo para mapas

Desde «Entre el Vapor y el Bit», los mapas se hacen desde cero con este motor (`escenarios/src/`). Apunta al nivel de detalle del Invernadero y lo convierte en un kit reutilizable. El Atlas (`fondos/`) y los fondos de Lo-Fi Codes (`lofi-codes/`) quedan como **motores legacy**. Siguen funcionando, pero no se amplían.

## La idea en una frase

Toda superficie es una **textura pintada una vez** puesta en un **rectángulo 3D**. Todo lo que tiene profundidad se ordena junto. La luz se calcula de verdad: el sol entra por una ventana y se proyecta sobre cada superficie con su perspectiva. Los personajes son **pixel art nítido** que el mundo ilumina, sombrea y refleja.

## El contrato (igual que el Invernadero)

- `x` va de izquierda a derecha, `y` hacia abajo (el suelo es 0) y `z` es la profundidad desde la cámara. **1 unidad ≈ 1 cm.**
- `PJ(x, y, z)` proyecta a pantalla: alto = 1000 unidades, origen en el centro.
- La cámara es `CAM = {x, y, z, zoom, tx, ty}` y se fija con `camSet({...})`.
- `put(z, f)` añade algo a la lista de profundidad; `flush()` la dibuja de atrás adelante.
- Los personajes vienen de `personajes/src/elenco.js` y las marcas de `marcas/src/marcas.js`.

## Módulos (`escenarios/src/`, en orden)

| Archivo | Qué hace |
|---|---|
| `00_wc.js` | Acuarela para pintar una vez. Reservar papel, dos veladuras, borde húmedo, floración, granulado, plumilla con bordes perdidos. Lienzos de sprite en unidades de mundo (`spr`). |
| `01_luces.js` | Capas de luz aditiva a media resolución: `LGT` (escenario) y `LGF` (encima de todo). |
| `10_mundo.js` | Cámara y lista de profundidad. **`vplane`**: pared, puerta o frente de mueble en cualquier orientación. **`hplane`**: suelo, techo o sobre de mesa. **`box3`**: mueble con las caras que se ven. **`bill`**: sprite pintado de pie, con giro sobre un pivote. `clipNear`, `poly3`, `clip3`. |
| `11_materiales.js` | Pintores de material: ladrillo visto con cal vieja, salitre y hollín; yeso con llana y grietas; madera con veta y nudos; parqué en espiga; lino; concreto de acera (juntas, grietas con hierba, chicles); grava suelta sobre tierra con hojas secas; césped; asfalto con parches; baldosa hidráulica (roseta de 8 puntas); mármol veteado; azulejo biselado de metro (`matSubway`); acero cepillado con bandas de brillo (`matSteel`); baldosa de barro cocido (`matQuarry`); lavado liso. **`texShade`** hornea la sombra ambiente en la textura. **`sprBlur`** desenfoca un sprite una vez (primer plano fuera de foco). |
| `12_sol.js` | Sol (o luna) por una ventana con persiana. Rendijas proyectadas sobre cada receptor (`solOn`), sombras de oclusores con agujeros (hojas de monstera), haces en el aire (`solShafts`) y la pregunta «¿este punto está en un haz?» (`solIn`). |
| `13_particulas.js` | Polvo sin estado: el ambiente y las nubes que se levantan (`dustBurst`). Brilla solo dentro de los haces y se reparte en la lista de profundidad. **`dapple`/`dappleAt`**: komorebi, manchas de sol entre las copas que tiemblan (y la luz que reciben los personajes). **`godRays`**: rayos en el aire húmedo. **`kickBits`**: piedritas y hojas secas que levantan los pasos. **`steamCols`**: vapor en columnas estrechas cuyas ondas suben con el tiempo (calderas, rejillas, lancetas de cafetera, vasos). |
| `14_tela.js` | **Tela horneada**: malla Verlet 3D simulada una vez en la carga (reposo, golpe, caída) y guardada a 60 Hz. Colisiones con cajas, esferas y suelo; sombreado por normal suavizada; proyecta sombra. |
| `15_pixel.js` | Personajes pixel en el mundo: escala en píxeles enteros, sombra cuadrada, recorte (asomarse), giro, estela, luz del haz sobre sus píxeles, reflejo fila a fila. |
| `16_dialogo.js` | **Fuente pixel propia** (5×7 con minúsculas, tildes, ñ, ¿ ¡). Caja de diálogo estilo RPG con retrato y bleeps por letra según el ánimo, y **rótulos de hora**. |
| `17_audio.js` | Núcleo WebAudio: buses (música, efectos, voz, ambiente), reverb, lechos, voz de 8 bits, bostezo y foley (pasos, zuecos, golpes, tela, puerta, tope de goma, marco que traquetea, despertador). Programación con anticipación y grabación sin conexión. |
| `18_post.js` | Papel, grano, viñeta y tono en una sola pasada, más fundidos y viñeta de cámara lenta. |
| `22_interiores.js` | **Habitaciones 3D detrás de las ventanas** (ver «Interiores» abajo): `interiorAtlas`, `interiorWindow`, `interiorWindows`, `interiorsOf`, `interiorNightVeil`. |
| `23_fachadas.js` | **Fachadas con volumen y tiendas** (ver «Fachadas» abajo): `facadeStreet`, `facadePaint`, `facadesDraw`, `facadesMirror`, `facBox`. |
| `21_agua.js` | **`waterPlane`**: agua quieta como espejo (estanques, charcos grandes): cielo, reflejos (`billMirror`), ondas concéntricas, brillos y tono. |
| `24_vida.js` | **Vida para todos los decorados:**<ul><li>**`vplaneC`**, `texTri` y `quad3T`: paredes y bóvedas sin dientes;</li><li>**`wallHoles`** y `holeReveal`: paredes con huecos y su jamba;</li><li>**`mirrorScene`**: suelos pulidos que reflejan la sala entera;</li><li>**`charcoPx`** y `reflejoPx`: charcos que reflejan el cielo, a los personajes (`reflDe`), un edificio (`o.mirror`) y las farolas, con ondas y gotas;</li><li>**viento** (`VIENTO`, `vientoAt`): árboles y plantas que se doblan por tiras (`billViento`), banderas (`banderaViento`) y farolillos que se mecen;</li><li>**`luzVentana`**: el haz de una ventana con su mancha en el suelo y el polvo dentro;</li><li>**`sombraReja`**: la retícula de un invernadero o una claraboya proyectada en el suelo;</li><li>cielo vivo: **`nubesVivas`** y **`bandada`**.</li></ul> |
| `25_vertical.js` | **Vertical 9:16 y clips para móvil.** Si el lienzo es más alto que ancho:<ul><li>cada plano se reencuadra deslizando la ventana dentro del 16:9 original, siguiendo a quien habla (la pareja si cabe; si no, plano y contraplano);</li><li>`pxDraw` anota dónde está cada personaje y `dlgDraw` dice quién habla; en un corte el fotograma se dibuja dos veces;</li><li>los capítulos «Títulos» y los tramos de `FILM.vertFit` se encajan en 16:9 sobre su propia imagen difuminada;</li><li>`CLIP = {t0, t1, title, film}` añade el rótulo de gancho y la tarjeta «episodio completo».</li></ul> |
| `20_transiciones.js` | **`pxWipe`**: transición de mosaico pixel entre dos escenas (desde un borde o desde el centro, con ruido). |
| `19_reproductor.js` | Carga por pasos (`FILM.load`), bucle, controles y modo prueba (`?t=`, `__seek`, `__perf`, `__audioTest`, `__renderSong`). La película llama a `bootFilm()` al final. |

## Cómo hacer un mapa nuevo

1. **Planta en cm**, escrita arriba del archivo del mapa: paredes, ventanas, muebles y el recorrido del personaje.
2. **Pintar** las texturas una vez (`tex`, `mat*`) y los sprites (`spr` + `wcWash`). El detalle sale de pintar **pieza por pieza lo que el material es**: cada ladrillo, cada tabla, cada libro, cada post-it. Después se desgasta con lo que le pasó.
3. **Hornear la sombra ambiente** (`texShade` y `texShadeKeep` para sprites con transparencia). El sol se suma en vivo.
4. **Arquitectura primero**: lo de fuera de la ventana, techo, vigas y suelo; luego las paredes. Las paredes van *después* del suelo y del techo y tapan sus bordes.
5. **Receptores de sol** (`solOn`) justo después de pintar cada superficie, con sus oclusores (`occ`) y los dinámicos (`SOL.dyn`: tela, personaje).
6. **Muebles y personajes** a la lista con `put(z, …)`. Lo que está en el suelo (una sábana caída) se ordena como suelo.
7. **Polvo y haces** al final.

## Interiores detrás de las ventanas (`22_interiores.js`)

No hace falta fingir el interior como en los juegos (*interior mapping*): el motor ya tiene cámara 3D, así que detrás de cada ventana va **una habitación de verdad** (fondo, paredes laterales, suelo, techo, muebles, lámpara y, a veces, alguien que pasa) proyectada con `PJ` y recortada al hueco. Al moverse la cámara, las paredes se abren y se cierran solas.

**Cómo se usa en un mapa:**
1. El pintor de la fachada guarda sus ventanas en `S.wins` (`[x, y, w, h]` en cm del sprite) y, con `o.holes`, **troquela el vidrio** (`destination-out`). Así lo que va delante de la ventana (marco, escalera de incendios, aire acondicionado, maceta) se queda delante sin hacer nada.
2. `interiorAtlas()` en la carga: pinta una vez cinco tipos de habitación (salón, cocina, dormitorio, oficina, escalera), dos variantes de color cada uno. Con `interiorAtlas(INT_TIPOS.concat(INT_TIENDAS))` pinta también cinco tiendas (floristería, colmado, librería, electrónica, lavandería), que solo salen si se piden por su nombre.
3. `interiorsOf(S, x, z)` convierte las ventanas de cada edificio a rectángulos del mundo.
4. Los interiores se dibujan **antes que las fachadas** (en la calle Almagre, con el gancho `drawCalle(t, { behind })`): `interiorWindows(lista, { night, t })`.
5. De noche: `interiorNightVeil(col, a, st.lit)` en vez de `tint`. Oscurece todo menos las ventanas encendidas, que conservan su detalle; su brillo hacia fuera va a la capa `LGF` (`lightsComp(1)` después del velo).
6. **Si algo pasa por delante** (coches, vecinos), el velo va por capas: `put(zCorte, nightLayerSplit)` en la lista de profundidad, justo delante de las fachadas, y al final del cuadro `nightLayerCompose(col, a, st.lit)` en lugar de `interiorNightVeil` + `lightsComp(1)`. El fondo recibe el velo con huecos y el brillo de las ventanas; el primer plano, el mismo velo sin huecos y por encima del brillo. Cuesta cuatro copias de pantalla completa (baratas con GPU; ~15–30 ms en CPU).

**Nivel de detalle** por ancho del hueco en pantalla: desde `INT.LOD_FULL` (54 px), la habitación completa; desde `INT.LOD_CARD` (20 px), solo el fondo y los muebles a su profundidad real (el paralaje sigue siendo correcto); por debajo, un tono plano. Se fuerza con `o.lod`.

**Lo que lo hace creíble:**
- **De día el interior es oscuro** y el vidrio refleja el cielo, más cuanto más de lado se mira (Fresnel), con una franja de brillo que corre al revés que la pared.
- **De noche** se encienden unas 45 % (de día, 14 %); algunas con la tele puesta (parpadeo azul, función de t).
- **El grosor del muro** (jambas de 22 cm) y una cortina justo detrás del vidrio.

**Banco de pruebas:** `escenarios/banco-interiores/` (`python build.py`) usa la calle Almagre sin tocar la película. Teclas: I (interiores), L (detalle), N (noche), F (fachadas), C (noche por capas); `?interiores=0`, `?fachadas=0` y `?capas=0` para comparar con las fachadas originales.

## Fachadas con volumen y tiendas (`23_fachadas.js`)

Una fachada pintada en un sprite se nota plana en cuanto la cámara se mueve: las cornisas no sobresalen y las sombras no cambian. Aquí la pared es un plano con los huecos troquelados y **todo lo que sobresale es geometría**.

**Cómo se usa en un mapa:**
1. `facadeStreet(semilla, x0, x1, { z })` reparte edificios con una gramática por estilo: `tenement` (ladrillo, escalera de incendios, cornisa con ménsulas), `brownstone` (piedra parda, escalinata, frontones), `loft` (hierro fundido, pilastras, ventanales pareados, dentículos) y `deco` (estuco, pilares que pasan la cornisa, antepechos de color). Los retranqueos van solo hacia atrás (0, 18, 40 o 70 cm), así la acera nunca se mete en un edificio.
2. `facadePaint(B)` en la carga: la pared (ladrillo, piedra o estuco a la acuarela), los huecos troquelados y el rótulo de la tienda (`marcaLogo` o letras pintadas).
3. `facadesDraw(lista, t, { night, lod, stats, litRects })` manda las piezas a la lista de profundidad: interiores y escaparates (z + 500), pared y sombras (z + 0,5), relieve (z − 2), rótulo, escalera de incendios (z − 60), escalinata, género en la acera y toldo (z − 130); azotea y depósitos de agua detrás. `facadeSides` añade las medianeras que deja ver un retranqueo o un edificio más alto.
4. En los charcos, `facadesMirror(lista)` refleja cada pared.
5. En la calle Almagre entra con los ganchos `drawCalle(t, { facades, facadesMirror })`. Sin ellos la película sale idéntica.

**Relieve:** `facBox(x0, x1, y0, y1, zDelante, zPared, color, noche)` dibuja solo las caras que ve la cámara, con un tono por orientación. Cada pieza deja su sombra en la pared con el mismo sol (`FAC.SUN`): un único `Path2D` por edificio y un solo `fill`. La escalera de incendios es un trazo único (plataformas de reja, barandillas, tramos en zigzag y escalera colgante) y su sombra es el mismo trazo proyectado sobre la pared.

**Tiendas:** escaparate hundido 44 cm con su interior (`interiorWindow(…, { shop: true })`: mostrador con caja, alguien atendiendo, género delante y suelo hidráulico en el colmado), zócalo, dintel, montantes y travesaño. Encima, el rótulo y un toldo de lona a rayas con su faldón y su sombra. De noche el escaparate queda fuera del velo **desde el faldón del toldo hacia abajo** y alumbra la acera (`LGT`).

## Recursos de «Entre el Vapor y el Bit» que conviene copiar

- **Insertos a pantalla completa** (`vapor-y-bit/src/46_recetas.js`): se dibujan en unidades de pantalla, sin cámara 3D, para el detalle que solo se lee de cerca (una sartén, un plato). El personaje pixel se asoma por un borde.
- **Ganchos de un mapa** (`drawCocina(t, o)`): `power(t)` para cada luz, `fog`, `dark`, `flare`, `door`, `clock`, `floor` y callbacks por mueble (`onRange`, `onPass`). Un mismo mapa sirve para la mañana, el servicio, el avance rápido y la cocina a oscuras.
- **De día a noche** (`drawParque(t, { night: true })`): cielo nocturno, un `multiply` azul después de la lista de profundidad y luces encima (farolas con polillas, luciérnagas, brillo bioluminiscente).
- **Una película dentro de otra** (`corten/`):
  - **Cada toma es una función de su tiempo de acción** (`toma1(t, tl, v, o)` devuelve `items`, `fx` y la cámara `film`). La misma toma sirve para el rodaje, con el equipo alrededor, y para la película del festival, vista desde la cámara del personaje y sin el equipo.
  - **El cine mudo** (`corten/src/20_mudo.js`) va encima del cuadro ya dibujado, sin `ctx.filter`:
    - el blanco y negro es `saturation` con gris; luego un `multiply` sepia suave;
    - el grano es un patrón pintado una vez y desplazado cada cuadro;
    - encima van rayas, polvo, parpadeo y la viñeta;
    - el iris es un círculo en `evenodd`, y el formato 4:3 se hace con bandas;
    - los rótulos son negros, con marco de doble línea;
    - el movimiento a saltos se consigue con `mudoT(t)` (12–16 cuadros por segundo).
- **Interiores con muebles a la altura del elenco** (`sin-sustos/src/20_sets.js`: oficina, piso cápsula, el 4.º B):
  - `frz`/`ctEnc` ponen la cámara a 1,5 m; con personajes de 55–65 cm y mesas de 56, la mesa los tapa. `cEnc(x, z, ps, yc, sy, cz, cy)` encuadra igual pero con la cámara a la altura de los personajes (`cy` ≈ −85);
  - el alto real de un personaje es filas × `cell` de su sprite (un becario mide unos 55 cm), no el `ALTO` de los diálogos. En la oficina se sientan en taburetes (`y` 32);
  - lo que el personaje tiene encima o detrás (sofá, cama) va a la lista con su `z` del fondo, para que se dibuje antes que él.
- **Invierno y montaña** (`servicio-secreto/src/`):
  - `drawEstanque(t, o)`: el estanque del parque helado, con el hielo recortado a la elipse (`clip3` + `hplane`), juncos, pantalán, el Invernadero y Almagre nevados y el Pico Nevado al fondo. Admite `night`, `fiesta` (farolillos en hilo, puestos, brasero, pancarta), `dawn`, `freeze` (la ola de escarcha) y `snow`;
  - `paintCordilleraVox(w, h, o)` (`21_cumbres.js`): montañas de verdad, un mapa de alturas alpino dibujado por columnas, con:
    - luz en bandas, nieve según la pendiente, roca en las paredes, bosque abajo y bruma;
    - las opciones `seed`, `pal` (`tarde` | `noche` | `dia`), `horizon`, `hs` (altura), `camH`, `start`/`near`/`far`, `snow`, `trees` y `relief`;
    - el lienzo devuelto guarda `bot`, la línea de base, para plantar el bosque encima.

    `paintValle()` compone con ella el valle de tarde y de noche, con Almagre, el estanque y el río. `pinitos()` y `bosque()` plantan bosques de pinos pequeños con tronco;
  - `drawBalnearioExt` (un palacio de hielo con torres), `drawSalonHielo`, `drawSalonProfesor` y `drawCamara`:
    - paredes con `vplaneC` (sin dientes);
    - texturas de `23_hielo.js`: `paintMuroHielo` (bloques con luz dentro, juntas de nieve, zócalo y friso), `paintSueloPulido`, `paintPanelFrio` y `paintChapaFrio`;
    - el suelo pulido refleja la sala con `mirrorScene` y a los personajes con `SUELO_ESPEJO`;
    - piezas: pilastras con apliques de vela, alfombras de piel, estanterías de rejilla de pie, cortina de tiras y luces enjauladas;
  - `telefericoExt`: torres de celosía plantadas en la ladera y cable combado entre ellas (`teleCable`), con el carro sobre el cable;
  - `laderaDraw`: una ladera vista de lado en coordenadas de pantalla (sin la cámara 3D), con pendiente, la franja de montaña de detrás con sus pinos, pinos delante, cornisa y un alud de nubes de dibujo animado;
  - los personajes helados (`heladoCanvas`) y la nieve que cae (`nieve`) son función de `t`, sin estado.
- **Apagón en cadena** (`drawRJ(t, { off: i => … })`): cada torre y cada bloque de oficinas tienen su hora; `facadeDraw` se llama por edificio con `litP · (1 − off)`, así las ventanas se apagan de una en una. Para la luz que vuelve se hace lo mismo al revés.

## Zonas compartidas de Almagre (`mapas/src/`)
Mapas completos y listos, hechos para reutilizarse entre películas. Cada uno tiene su función `draw*(t, o)` con `o.items(put, t)` para los personajes, su `*Paint()` para la carga y una cabecera con la planta en centímetros (dónde se pone la gente).
- **La Plaza Mayor y el Ayuntamiento** (`drawPlaza`, `plazaPaint`):
  - fuente, quiosco, naranjos, bancos, faroles, balcón con bandera y fachadas vecinas con interiores;
  - opciones: `ren` (0 abandonada … 1 renovada), `water`, `night`, `fiesta` (papel picado y bombillas), `lit`, `lampRot` (farolas dobladas), `balcony(t)` (quién habla en el balcón; ahí la gente está en y 640) y `hour` (el reloj).
  - `snow` (0…1, con `plazaNievePaint()` en la carga): suelo nevado con huellas, la fuente helada con carámbanos y gorros de nieve en el quiosco, los naranjos, los bancos, los faroles y la cornisa.
- **La playa** (`drawPlaya`, `playaPaint`):
  - paseo marítimo, arena, orilla que va y viene, muelle, torre del socorrista, chiringuito «La Ola», sombrillas, faro y gaviotas;
  - opciones: `ren`, `sunset` (0 mediodía … 1 atardecer) y `tide` (0 … 1: el mar se retira hasta 36 m y deja el fondo al aire, con charcas, estrellas y peces que saltan).
  - En el paseo, la gente está en y 40.
- **La Reserva Natural del Invernadero** (`drawReserva`, `reservaPaint`):
  - el invernadero del parque por dentro: bóveda de hierro y vidrio, pasarela, estanque con carpas y puente, el rincón de Hortensia, macetas colgantes, mariposas y pájaros;
  - opciones: `ren` (vidrios rotos y plantas secas … reserva viva) y `dusk`.
- **El Teatro Principal** (`drawTeatro`, `drawPlatea`, `drawBastidores`, `teatroPaint`):
  - la sala: embocadura dorada con marquesina de bombillas, reloj y aplausómetro; telón de terciopelo con flecos que se abre (`curtain` 0…1); bambalina, candilejas, foso con atriles y piano opcional, mesa del jurado, siete filas de butacas con público en silueta, palcos, apliques, araña y señales de salida; detrás, varas de focos, patas negras y una pantalla LED de fondo (`screen`: `logo`, `fiesta`, `llamas`, `corazon`, `taza`, `luna`, `estrellas`, `dojo`, `disco`, `ecualizador`, `jardin`, `reloj` o una función `(g, w, h, t)`);
  - opciones de luz: `house` (luces de sala), `wash` (luz general del escenario), `spots`, `follow` (cañón de seguimiento desde la cabina), `movers` y `moverMode` (`barrido`, `abanico`, `centro`, `publico`), `lasers`, `mirror` (bola de espejos), `fog`, `haze`, `ghostLight` (la luz fantasma) y `dark`;
  - la caja de efectos se puede llamar desde `fx0` y `fx`: `teConfetti`, `teSparks`, `teFire`, `teStreamers`, `teBeam`, `tePool`;
  - la oscuridad es un velo con agujeros (`teHole`, `teHoleRect`): lo que brilla abre su agujero; la capa de luz se compone antes del velo;
  - en el escenario la gente está en y 110 (`TE.SY` = −110); el público, en z 300–960; el jurado, en z 1144;
  - para planos del escenario, cámara en el pasillo (`frz` con `cz` 1000) para que las cabezas del patio no tapen el número;
  - `drawPlatea` es la vista inversa desde el escenario (público con nombre, palco, cabina) y `drawBastidores` el lado de detrás del telón (mesa del regidor con luces de aviso, espejo de camerino, burro de vestuario, mesa de utilería, peine con sacos).
- **La Ribera y la casita de Tito** (`drawRibera`, `oriPaint`, `drawCasita`, `casitaPaint`):
  - la orilla del río a las afueras: prado con sendero, sauce llorón, huerto de ciruelos, banco de carpintero, horno de barro, tendedero, puente de madera arqueado, río con corriente, hojas y peces, el molino con su rueda y, al fondo, las colinas con los tejados de Almagre;
  - la casita sobre pilotes es geometría viva: porche con barandilla, escalera, contraventanas, jardineras, chimenea con humo, farolillos en el alero y en una guirnalda hasta el sauce;
  - opciones de luz y tiempo: `hour` (amanecer, día, atardecer, noche), `mist`, `storm`, `rain`, `wind`, `flash`;
  - el río: `flood` (sube y cubre el prado), `fish`, `debris`; después, `mud`;
  - la casa: `house` ('ok', 'gone', 'new', 'build' con `build` 0…1 por fases), `hpos` (arrastrada: `dx`, `dz`, `dy`, `roll`, `snap`), `lit`, `shut`, `smoke`, `sign`, `bunting`;
  - lo de Tito: `lanterns` ({n, k, garland}), `scarves`, `birdhouses`, `hung`, `oven`, `plums`, `shake`, `fireflies`;
  - lo que brilla de noche se guarda en `ORX.emit` y se pinta después del tinte;
  - `drawCasita` es la habitación de dentro: cocina con olla, baldas que se llenan de regalos (`gifts`, `kinds`), mesa, cama con colcha de retales, farol, ventana al río (con la lluvia y los relámpagos), gotera y agua que entra (`flood`).
- **El mundo de la Academia Cirial** (`juramento-almagre/comun/`, decorados de la trilogía «El Juramento Roto» que se proyecta en el Teatro Principal):
  - `drawPorche` (el porche de Velilla: nieve, abandono, primavera, farol), `drawLago` (el lago y el castillo de torres-vela), `drawPatio` (el claustro con antorchas y pista de duelo), `drawSalon` (gran salón, biblioteca y Casa Lacre), `drawTorre` (azotea almenada con lluvia, tormenta o nieve), `drawCelda`, `drawParamo` y `drawVerdin` (la sala común bajo el lago, con ojos de buey y fuego verde);
  - todos usan `putz` (descarta lo que queda detrás de la cámara) y la lista `EMIT` para lo que brilla después del tinte de noche;
  - la magia (`comun/10_magia.js`): el hilo rojo (`hiloRojo`, con `gold`, `cut`, `tug`), rayos, bolas, escudos de celdas, choques, el Soplo Negro y las varitas;
  - el cine (`comun/30_cine.js`): la pantalla, el haz, la cinta inaugural, las bandas de la película, el contraplano del público y el montaje (`drawSeq`);
  - para encuadrar personajes pequeños, `fcm(x, z, ps, …)` fija la escala de pantalla a la profundidad del sujeto (ver LECCIONES).

Para verlas: `python mapas/build.py` construye `mapas/dist/mapas.html`, un banco que recorre las zonas (las tres primeras de abandonadas a renovadas y de día a noche, y el teatro con sus luces). Admite `?zona=plaza|playa|reserva|teatro|platea|ribera|casita`, `?ren=` y `?noche=`. En una película basta con añadir `mods('mapas', 'src')` a la lista de módulos y llamar a su `*Paint()` en `load`. En la plantilla del skill ya van incluidas (`motor/mapas/`).

## Vertical (Reels, Shorts, TikTok)
- **No hace falta otra película.** Con un lienzo 9:16 el motor reencuadra cada plano solo (`25_vertical.js`). Para verla: `?t=SEG` en una ventana estrecha, o `video.py --vertical`.
- **Cómo encuadra:** se aleja lo justo para que quepa el grupo (sin que los sprites bajen de `VERT_ALTO` = 90 unidades ni pase de 0,35) y desliza la ventana hacia el grupo más grande, con ventaja para quien habla. En un plano general no se aleja. El encuadre cambia con zona muerta, tiempo mínimo y doble suavizado, y corta en vez de barrer si salta a otro grupo; solo un cambio de cámara lo recoloca de golpe.
- **Lo que hay que revisar en cada película** (capturas en 540×960):
  - las escenas que dibujan a los personajes en pantalla sin `pxDraw` (la bajada en trineo): pasan su foco como en `laderaDraw(t, {focus})`;
  - los títulos fuera de un capítulo «Títulos»: se marcan en `FILM.vertFit = [[t0, t1]]`.
- **Clips:** `herramientas/clips.json` (película, desde, hasta y título de gancho) y `python herramientas/clips.py` → `peliculas/clips/*.mp4`. Con el título vacío no se añade rótulo.
- **Películas hechas en vertical** («Planta 99»): `FILM.vertical = true` apaga el reencuadre y se compone para 9:16 (562 × 1000 unidades). La página lleva `<meta name="formato" content="9:16">` y su `.stage` es 9:16; `video.py` la saca siempre en vertical. `portrait()` dice si el lienzo es vertical (diálogos, rótulos) y `vertOn()` si además hay que reencuadrar.

## Diálogos y voz

```js
const DLG = [{ t: 23.0, who: 'teo', mood: 'prisa', txt: '¿¡LAS SIETE Y QUINCE!?', face: { wide: true, mouthO: true }, hold: .6 }];
FILM.bleeps = dlgPrep(DLG);   // tiempos de cada letra + un bleep por letra (o cada 2)
dlgDraw(DLG, t, { anchor: d => yEnPantallaDelQueHabla });   // la caja sube arriba si el personaje está abajo
```

| Ánimo | Letras/s | Altura | Onda | Nota |
|---|---|---|---|---|
| prisa | 30 | ×1,28 | cuadrada | letras que tiemblan |
| normal | 22 | ×1 | — | — |
| tecnico | 17 | ×0,9 | pulso 25 % | — |
| sueno | 11 | ×0,66 | triángulo | bajada |
| agotado | 7 | ×0,58 | triángulo | pausas largas (la vuelta a casa) |

La voz base de cada personaje está en su ficha (`ELENCO[id].voz`). La caja admite tres líneas; si el texto sigue, sube como en los RPG.

**Transeúntes:** `personajes/src/elenco.js` genera vecinos por forma (`npcDef`: lista de [medio ancho, carácter] por fila) con contorno, ojos, mejillas y piernas iguales para todos. Sirven para llenar calles y locales sin dibujar cada uno a mano.

## Rendimiento (lo que se aprendió)

- **Nunca uses `ctx.filter` en cada cuadro.** Un `blur(1.5px)` en los cables de la calle subió el cuadro de 26 a 300 ms. Desenfoca una vez en la carga (`sprBlur`).

- **La luz del sol trabaja solo en el rectángulo donde cae.** Componer un búfer a pantalla completa por receptor costaba más de 100 ms en CPU; con el rectángulo, unos 60.
- **Sombra ambiente horneada**, no multiplicada cada cuadro.
- **Papel, grano, viñeta y tono** en un solo lienzo que se arma al cambiar el tamaño.
- **Las tiras de pared se recortan:** `vplane` arma cada tira con su borde más alto y la recorta al cuadrilátero real; sin eso, una pared muy en escorzo y cerca enseña el pie en dientes de sierra.
- **El suelo llega a los pies de la cámara:** si la cámara está detrás del borde del suelo (`CAM.z + 12 < z0`), añade una franja delante con la misma textura; si no, debajo se ve el cielo.
- **Las tiras del suelo se estiran:** son paralelogramos; el ancho sale del borde cercano (el más largo), así cubren la pantalla y dos trozos contiguos se solapan en vez de dejar triángulos vacíos.
- **Luces aditivas y zoom:** el radio de `LGT` va en unidades de mundo; en un primer plano una luz cubre toda la pantalla. Bájale el alfa o el radio en los planos cerrados.
- **Interiores:** unos 3 ms por cuadro con 30 ventanas completas en el travelling de la calle (CPU, 1080p); 48 ventanas en tarjeta, 1,1 ms. El velo de noche con capa `LGF` suma otros ~10 ms en CPU por la composición a pantalla completa.
- **Fachadas con volumen:** en el banco, unos 15 ms más por cuadro que los cartones con interiores (CPU, 1080p): relieve ~2,5 ms, interiores y escaparates ~7 ms (hay más ventanas en pantalla) y el resto, paredes y sombras. La carga suma ~0,4 s (17 edificios) y unos 55 MB de texturas con `FAC.D = .7`.
- Sin GPU las cifras solo sirven para comparar. Planos cerrados: 3–16 ms; abiertos con sol y polvo: ~60 ms.
