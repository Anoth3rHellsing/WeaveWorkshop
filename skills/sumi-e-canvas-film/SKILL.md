---
name: sumi-e-canvas-film
description: "Crear películas, cortometrajes, intros o fondos animados en un solo HTML con Canvas 2D y sonido 100 % sintetizado: acuarela / sumi-e, papel recortado o mapas 3D detallados con luz por persianas, polvo, tela, agua y personajes pixel con diálogos de bleeps de 8 bits (motor Escenarios, plantilla incluida). Guion en actos, cámara, transiciones, música y foley procedural, verificación con capturas. Modos: control (por defecto), auto y asistido; puede leer un tiquete de producción."
license: CC-BY-NC-SA-4.0
---

# Películas animadas en Canvas (un solo HTML): mapas 3D, acuarela y papel

Produce una película, corto, short o intro animada de 0:30 a 18 min, autónoma (HTML + CSS + JS vanilla, sin librerías), con sonido 100 % sintetizado y, si se quiere, voces reales con ElevenLabs (§4). El estándar actual son los **mapas 3D del motor Escenarios** con personajes pixel (§2) y el mundo de **Almagre**, con sus zonas compartidas y una temporada entera hecha con ellas (§3). Lo anterior (acuarela, papel recortado, siluetas, rig 2.5D, magia de tinta) sigue vivo en `references/LEGADO.md`: Almagre lo usa para árboles y entorno, y sirve para cortos que no necesitan mapas 3D.

## Lo que trae este skill
- `assets/plantilla/`: **punto de partida que funciona**. Motor Escenarios completo (`motor/`), las zonas compartidas de Almagre (`motor/mapas/`), elenco pixel y marcas de ejemplo, `shell.html`, `build.py` y una escena de 20 s (`src/60_demo.js`: habitación con sol por la persiana, polvo en los haces, un personaje que camina y habla con bleeps, rótulo de hora y música). Copia la carpeta al proyecto, ejecuta `python build.py` y abre `dist/pelicula.html` (`?t=SEG` = modo prueba).
- `assets/tiquete.html`: plantilla del tiquete de producción (§0 bis); `assets/ticket.html` es la misma en inglés.
- `scripts/`: herramientas de prueba con Playwright:
  - `capturas.py`: capturas en tiempos dados;
  - `hoja.py`: hojas de contacto;
  - `audio.py`: prueba de eventos y render del audio;
  - `rendimiento.py`: ms por cuadro;
  - `video.py`: película → MP4 para YouTube; sin argumentos convierte todas las de la carpeta actual (cada fotograma a su tiempo exacto + el audio renderizado sin conexión; ffmpeg del sistema o `imageio-ffmpeg`);
  - `convertir-a-mp4.pyw`: la misma conversión con ventana (Tkinter) para quien no usa la consola: elige películas, instala lo que falte y muestra el progreso;
  - `video.py --vertical` y `clips.py` (lee `clips.json`): la misma película en 9:16 para Reels, Shorts y TikTok, con la cámara que sigue a quien habla (motor `25_vertical.js`), y clips cortos con rótulo de gancho y tarjeta final;
    una película pensada para el móvil se compone en 9:16 desde el principio (`FILM.vertical = true` y `<meta name="formato" content="9:16">`, como «Planta 99»): no se reencuadra y `video.py` la saca en vertical sin pedirlo;
  - `notas.js`.
- `references/`, que se leen según la tarea:

| Archivo | Cuándo leerlo |
|---|---|
| `REGLAS.md` | **Siempre, al arrancar.** Las ~40 reglas que más veces se rompieron. |
| `ESCENARIOS.md` | Antes de hacer o tocar un mapa: módulos del motor, zonas de Almagre, interiores, fachadas, vertical, diálogos. |
| `LECCIONES.md` | **Completo cuando algo se ve raro al verificar**: catálogo de errores (§10) y lo aprendido en cada película. |
| `LEGADO.md` | Árboles, follaje, cielo y montañas (también en Almagre); cortos en acuarela o papel; siluetas, rig 2.5D, magia de tinta, textos DOM. Su §8 guarda el procedimiento completo del motor anterior. |
| `FONDOS.md` | Fondos de acuarela y papel recortado con mucho detalle (§3 = acuarela creíble). |
| `RIG.md` | El rig de personajes 2.5D (cabeza, manos de cinco dedos, física). |

Si el usuario ya tiene una carpeta con películas anteriores (por ejemplo `Claude-Hollywood/`), esa es la referencia: reutiliza su código y añade ahí lo nuevo al terminar.

## 0. Antes de empezar
- **¿Está al día este skill?** Esta copia es la versión **1.34.5** (`sync.py` escribe aquí la de `plugin.json`). Si tienes acceso a la red, lee el campo `version` de la versión publicada: https://raw.githubusercontent.com/Anoth3rHellsing/Claude-Hollywood/main/plugins/sumi-e-canvas-film/.claude-plugin/plugin.json. Si esa URL no responde y hay `gh` con sesión iniciada, prueba `gh api repos/Anoth3rHellsing/Claude-Hollywood/contents/plugins/sumi-e-canvas-film/.claude-plugin/plugin.json --jq .content | base64 -d`. Si la publicada es mayor, **propón al usuario actualizar**: una sola vez por conversación, en una frase y antes de empezar. Si dice que no o no contesta, sigue con la versión que tiene. Sin red, o si la consulta falla, no lo menciones. Nunca actualices sin su permiso. Cómo se actualiza:
  - **Claude Code:** `claude plugin marketplace update claude-hollywood` y después `claude plugin update sumi-e-canvas-film@claude-hollywood` (o desde `/plugin`). Luego hay que reiniciar Claude Code.
  - **claude.ai o Claude Desktop:** descargar el zip nuevo (https://github.com/Anoth3rHellsing/Claude-Hollywood/raw/main/dist/sumi-e-canvas-film.zip) y subirlo en **Customize → Skills** en lugar del anterior.
- Si el pedido incluye diseños o personajes protegidos de una franquicia (escudos/logos oficiales, mascotas, personajes conocidos), no se dibujan: avisa en una frase y sustitúyelos por diseños originales. La historia, nombres y hechizos pueden ir en la narración.
- Violencia sensible: implícita y estilizada (una mancha, un corte de pantalla, alguien que sale despedido), nunca gráfica.
- Idioma de narración y diálogos: el de la conversación salvo que pidan otro.
- **Lee `references/REGLAS.md`** antes de escribir la primera línea.
- **Elige el motor:**

| Pedido | Motor | Dónde |
|---|---|---|
| Película o short en un mundo 3D con personajes pixel y diálogos (Almagre o un mundo nuevo) | **Escenarios** (estándar) | §2, §3 y `ESCENARIOS.md` |
| Corto, intro o fondo en acuarela / sumi-e o papel recortado, sin mapas 3D (también shorts de divulgación, finanzas o inversión con fondos pintados) | Motor anterior | `LEGADO.md` §2–§7 y `FONDOS.md` |
| Personajes humanos con manos y cara de cerca | Rig 2.5D | `LEGADO.md` §4 bis y `RIG.md` |

- Para una serie, mantén una **biblia** (personajes, siluetas, motivos, guiones por tiempos de cada episodio) y escribe en ella el guion del episodio nuevo antes de programar.

## 0 bis. Modos de trabajo y tiquete de producción
El modo llega como argumento (`/sumi-e-canvas-film control|auto|asistido`; `assisted` = `asistido`) o en el campo «modo» del tiquete; sin nada, **control**.

**El tiquete** (opcional) es un formulario del usuario para pedir películas. Su fuente está en `assets/tiquete.html` (en inglés, `assets/ticket.html`): se publica como artifact con base de datos, y el usuario comparte su enlace. Las dos versiones guardan los mismos campos y valores; solo cambian los textos de la página.
- **Cómo leerlo:** con `ArtifactData` → `list` de la colección `tickets` (un documento por tiquete; el que está en estado `listo` es el pedido). Si el usuario pega un bloque que empieza por `# TIQUETE` (o `# TICKET`, la versión inglesa), ese es el mismo contenido; con el tiquete en inglés, responde en inglés. Sin tiquete, el pedido llega por el chat.
- **Campos:**
  - ficha: título, duración, estilo, universo, estado, modo;
  - `logline` y `tono`;
  - `sagrado` (no se toca) y `noquiero`;
  - `personajes[]` (nombre, silueta, pelo, magia, quién es);
  - `lugares[]` (cuándo, cómo, qué reacciona);
  - `bloques[]` (desde, hasta, prioridad 1–3, qué se ve, qué se oye, cámara);
  - técnica, `refs` y `notas`;
  - `claude` (`nota`, `preguntas[{q, a}]`, `supuestos[]`), que es donde escribe Claude.
- **Escribir en él:** `update` del documento con el `if_version` leído, cambiando solo `claude` y `estado` y poniendo `updatedAt` a la hora actual (ISO), o la página no lo toma. Nunca se reescriben los campos del usuario.

**Control (por defecto)**
1. Lee el pedido o el tiquete. Si falta algo que cambia el resultado, haz **una sola ronda de 3–5 preguntas** (en el chat y también en `claude.preguntas`). Lo que se pueda decidir sin cambiar mucho, no lo preguntes.
2. Con las respuestas, o sin ellas si no llegan o no convencen, **toma el control**: completa los huecos para que se sienta entero.
3. Deja **a la vista lo que decidiste** antes de construir, en `claude.supuestos` y en una lista corta al empezar. Así se corrige pronto.

**Auto**
- Bastan la idea y lo sagrado. Puedes cambiar casi todo: planos, efectos, escenas nuevas, música, orden de bloques, personajes secundarios.
- **Lo sagrado y lo de «NO quiero» no se tocan sin permiso.** Si una idea lo necesita, o si el resultado se aleja de la `logline`, para y manda un pitch de dos líneas (qué cambia y por qué mejora) y espera el sí.
- Si nadie responde, sigue por el camino que no lo toca.

**Asistido**
- No se construye nada todavía. Primero se conversa:
  - propuesta de enfoque (aspecto, personajes, decorado, guion por planos);
  - riesgos técnicos y lo que el motor aún no hace bien.
- Se itera hasta que los dos estén conformes, rellenando juntos el tiquete.
- **Solo con un sí explícito** («listo», «dale») empieza la creación, ya en modo control con el plan aprobado.

**En los tres:** al entregar, pon el tiquete en `entregado` y escribe en `claude.nota` qué se hizo y dónde está.

## 1. Guion antes que código
- Tabla de tiempos absolutos: escena, inicio, fin, transición, diálogo o narración, eventos de sonido. Los tiempos van como constantes de la escena, no como números sueltos.
- Proporciones que funcionaron (≈ 7–10 min): apertura 25–30 s; Acto I ~2 min (presentar el conflicto en cada personaje); Acto II ~3–4 min; Acto III ~2–3 min con el clímax en un instante (silencio → golpe → destello); cierre de 25–30 s que queda quieto. 10 min es el techo práctico por sesión; algo más largo (*Agua pasada*, 18:15) se hace por fases.
- **Una regla de mundo clara hace el clímax** («una copia no se moja»; «con luna llena la magia se apaga»). Muéstrala antes de usarla.
- **Motivos que abren y cierran** (un tarro, un hilo rojo, un farol) y **callbacks** de episodios anteriores (el mismo lugar, el mismo gesto invertido).
- **Trama y subtrama** se cruzan una vez con un objeto que pasa de una a otra (*Algo que traer*).
- Final abierto = una pregunta concreta para el siguiente episodio; anótala en la biblia.
- **Si el usuario trae un guion por bloques:** cada frase con un hecho físico visible se convierte en un plano o en un efecto con su tiempo. Respétalo al pie de la letra en lo que pasa y en el ritmo; traduce solo el lenguaje visual avisando antes.

## 2. Escenarios: mapas 3D (el estándar)
Manual en `references/ESCENARIOS.md`; código en `assets/plantilla/motor/escenarios/`. Para una película nueva:
1. Copia `assets/plantilla/`.
2. Escribe un archivo por mapa (`30_mapa.js`), uno por escena (`32_escena.js`), la partitura (`50_partitura.js`) y la película (`60_pelicula.js` con `FILM` y `bootFilm()`).
3. Deja el motor como está.

- **Toda superficie es una textura pintada una vez sobre un rectángulo 3D:**
  - `vplane` (paredes, frentes);
  - `hplane` (suelos, techos, sobres);
  - `box3` (muebles);
  - `bill` (sprites de pie, con giro sobre un pivote).
- **Lista de profundidad** (`put(z, f)` + `flush()`): muebles, personajes y efectos se ordenan juntos. Lo que está **encima** de un mueble se dibuja en el callback de ese mueble, después de la caja.
- **Luz de verdad:**
  - sol o luna por una persiana (`SOL`, `solOn` por receptor, `solShafts`, `solIn`);
  - luces aditivas `LGT`/`LGF`. **Su radio escala con el zoom:** baja el alfa en los primeros planos.
  - Sombra ambiente horneada en las texturas (`texShade`).
- **Materiales con detalle de verdad:**
  - ladrillo con cal y hollín, yeso, madera, espiga, lino, concreto agrietado, asfalto, baldosa hidráulica, mármol, grava, césped, azulejo de metro, acero cepillado, barro cocido;
  - todo pintado **pieza a pieza**: cada ladrillo, cada libro, cada post-it.
- **Partículas sin estado** (funciones de t):
  - polvo que brilla solo dentro de los haces;
  - vapor en columnas estrechas;
  - komorebi, rayos y piedritas que levantan los pasos.
- **Tela horneada** (Verlet simulada en la carga). Se hornea otra vez para cada gesto.
- **Agua espejo:** `waterPlane`, con reflejos de sprites y ondas.
- **Transiciones de mosaico pixel:** `pxWipe`.
- **Interiores detrás de las ventanas** (`22_interiores.js`): habitaciones 3D reales recortadas al hueco, dibujadas antes que la fachada troquelada; nivel de detalle por tamaño, reflejo con Fresnel, oscuras de día y encendidas de noche (`interiorNightVeil`). Ver «Interiores» en `references/ESCENARIOS.md`.
- **Fachadas con volumen y tiendas** (`23_fachadas.js`): cornisas, impostas, dinteles, pilastras, escaleras de incendios y toldos como geometría con su sombra en la pared; retranqueos con medianeras; planta baja con escaparates hundidos, rótulos con las marcas y género en la acera. Ver «Fachadas» en `references/ESCENARIOS.md`.
- **Personajes pixel** (`elenco.js`):
  - escala en píxeles enteros, sombra cuadrada, reflejo fila a fila, luz del haz sobre sus píxeles;
  - transeúntes generados por forma (`npcDef`) para llenar el mundo.
- **Diálogo estilo RPG** (`dlgPrep`/`dlgDraw`):
  - fuente pixel propia con tildes, retrato y bleeps de 8 bits por letra según el ánimo: `prisa`, `normal`, `tecnico`, `sueno`, `agotado`;
  - la caja sube si el que habla está abajo, y el texto sube si pasa de tres líneas;
  - rótulos de hora con `labelDraw`.
- **Audio** (`17_audio.js`):
  - buses, lechos con `bedSet`, eventos con anticipación;
  - prueba de todos los eventos (`__audioTest`) y render sin conexión (`__renderSong`);
  - apunta a −14/−16 LUFS por sección (más baja a propósito de noche, pero no menos de −20).
- **Un mapa con ganchos sirve para varias escenas:**
  - `power(t)` para cada luz, `fog`, `dark`, `flare`, `door`, `clock`, `floor`;
  - la misma cocina para la mañana, el servicio, el avance rápido y la noche;
  - de día a noche: velo `multiply` azul después de la lista y las luces encima.
- **Insertos a pantalla completa** en unidades de pantalla para el detalle que solo se lee de cerca (una sartén, un emplatado). El personaje pixel se asoma por un borde.
- **Errores ya vistos:**
  - nombres repetidos entre módulos (una función pisa a otra sin aviso);
  - `ctx.filter` en cada cuadro (300 ms; desenfoca una vez);
  - puertas y entradas fuera de cuadro (la cámara no gira);
  - estructuras de vidrio sin caras de cierre (se ven huecas);
  - calles sin tráfico ni vecinos (se sienten vacías);
  - vapor donde no tiene origen;
  - sprites reflejados con texto al revés;
  - neblina por luces aditivas grandes.

## 3. Almagre: zonas compartidas y la temporada
Almagre es el mundo recurrente de la serie de YouTube (Almagre Studios). Sus sitios se reutilizan de película en película, así que **antes de pintar un decorado nuevo busca si ya existe**.

**Zonas compartidas** (`mapas/src/`, también en la plantilla en `motor/mapas/`), con su planta en cm en la cabecera y opciones de estado (`ren`, `night`, `hour`, `snow`, `tide`, `flood`…). Detalle completo en `ESCENARIOS.md`, «Zonas compartidas de Almagre»:
- la Plaza Mayor y el Ayuntamiento (`drawPlaza`);
- la playa (`drawPlaya`);
- la Reserva Natural del Invernadero (`drawReserva`);
- el Teatro Principal, la platea y los bastidores (`drawTeatro`, `drawPlatea`, `drawBastidores`);
- la Ribera y la casita de Tito (`drawRibera`, `drawCasita`).

Banco para verlas sin película: `python mapas/build.py` (`?zona=plaza|playa|reserva|teatro|platea|ribera|casita`, `?ren=`, `?noche=`).

**La temporada 1 y lo que vino después, en orden** (en el repo `Claude-Hollywood/`, cada película en su carpeta con `GUION.md`; lo que estrena cada una se toma prestado desde su `src/`):

| # | Película | Sitios que estrena (carpeta) |
|---|---|---|
| 1 | *Entre el Vapor y el Bit* | el estudio de Teo, la calle Almagre, Molienda, el parque y el Invernadero, la cocina Brasa y Bruma (`vapor-y-bit/`) |
| 2 | *¡Tiembla, Fermín!* | la Mansión Ulloa por dentro y por fuera (`tiembla-fermin/`) |
| 3 | *¿Para llevar?* | Molienda Reserva (`para-llevar/`) |
| 4 | *Licencia para graznar* (Ramiro 1) | el cuartel de A.G.U.A., la guarida del Doctor Beige, la isla (`graznar/`) |
| 5 | *Frecuencia Medialuna* | Ciudad Rejilla, la cabina de radio, la azotea, el hotel (`medialuna/`) |
| 6 | *Un alcalde de copa* | la Plaza Mayor, la playa y la Reserva como zonas compartidas (`alcalde/`, `mapas/`) |
| 7 | *Solo se nada dos veces* (Ramiro 2) | el cráter y la guarida del Barón Secamanos (`nada-dos-veces/`) |
| 8 | *¡Tic, tac, talento!* | el Teatro Principal (`tictac/`, `mapas/`) |
| 9 | *Algo que traer* | la Ribera y la casita de Tito (`algo-que-traer/`, `mapas/`) |
| 10 | *El Juramento Roto en el Cine de Almagre* (I, II y III) | la Academia Cirial: porche, lago, patio, salón, torre, celda, páramo, sala común (`juramento-almagre/comun/`) |
| 11 | *¡Corten!* | el rodaje y el cine mudo (`corten/`) |
| 12 | *Fermín, sin sustos* | el 4.º B, Rejilla de día y en el apagón, la oficina de Sinergia, el piso cápsula (`sin-sustos/`) |
| 13 | *Desde Rejilla con amor* (Ramiro 3) | la Torre Sinergia: la Junta, el vestíbulo, la copistería, el tejado (`desde-rejilla/`) |
| 14 | *Al servicio secreto del estanque* (Ramiro 4) | el estanque helado, el Pico Nevado, el balneario de hielo (`servicio-secreto/`) |
| 15 | *Planta 99* (Ramiro 5, vertical) | la Torre Vértigo y el hueco del ascensor (`planta-99/`) |
| 16 | *Almagre Studios* (la presentación del canal) | Severino abre el telón del Teatro Principal y sale el reparto por géneros (`presentacion/`, `mapas/`) |
| 17 | *Solo las puntas* (especial) | la calle Araucanía y la Peluquería Nack, en Cerro Navia (Santiago de Chile) (`solo-las-puntas/`) |
| 18 | *El Pato de Oro* (Ramiro 6) | la bóveda de Don Caudal bajo Rejilla (`pato-de-oro/`) |
| 19 | *¡A la playa!* | la marea en la playa compartida, los castillos (`a-la-playa/`) |
| 20 | *Agua pasada* (Ramiro 7, final de temporada) | la presa, el dique, el archivo, A.L.M.A., el calabozo (`agua-pasada/`) |
| 21 | *Cuac-fu* (short vertical) | el dojo de la cascada (`cuac-fu/`) |
| 22 | *¿Truco o pato?* (especial de la Noche de Ánimas) | la plaza de noche con los puestos, la Mansión Ulloa por su ámbito, la jaula de Rosa por dentro (`truco-o-pato/`) |

Además, la campaña del final de temporada (cuatro shorts verticales con escenas de *Agua pasada*, `campana-final/`). El juego *Archivos de A.G.U.A.* y el arcade viven en su propio repositorio (§7).

- **Una zona compartida crece por opciones, no por copias:** si una película necesita algo nuevo en la plaza (nieve, marea, crecida), se añade una opción que no cambia nada cuando no se usa.
- **Árboles, follaje, cielo y montañas** de Almagre (la calle, el parque, la plaza, la Ribera, el estanque, el Pico Nevado) se pintan con la acuarela de `escenarios/src/00_wc.js` (`wcWash`, `wcInk`). Antes de tocarlos, lee `FONDOS.md` §3 y `LEGADO.md` §3: reservar el papel, dos veladuras, borde húmedo, plumilla con bordes perdidos, variedad de especies.
- **Lo bueno de una película pasa al motor** (`escenarios/src/24_vida.js`: paredes sin dientes, espejos de suelo, charcos, viento, luz de ventana). Al subirlo, quítalo del archivo de origen y reconstruye todas las películas que lo usan (§6).

## 4. Sonido procedural
- Núcleo en `17_audio.js`: buses (música, efectos, voz, ambiente), reverb por convolución, **lechos** con `bedSet` según `t` y **eventos** programados con anticipación (0,2 s), que se rehacen al saltar o pausar. Silencio total justo antes del golpe del clímax. El audio arranca con el botón Comenzar.
- **Temas por personaje o idea** (el tema de Ramiro en las peleas, el de Valeria con swing), reutilizados con otro instrumento u octava según la emoción. Un acorde mayor inesperado para el momento cálido.
- **Diálogos con bleeps** de 8 bits por letra según el ánimo (`prisa`, `normal`, `tecnico`, `sueno`, `agotado`).
- **Volumen:** −14 a −16 LUFS por sección; la noche más baja a propósito, pero no menos de −20. Mide el balance por bandas antes de entregar.
- La partitura se escribe al final, cuando los tiempos ya no cambian. Instrumentos de los mundos anteriores (shakuhachi, koto, caja de música, coro): `LEGADO.md` §6.
- **Voces reales con ElevenLabs (opcional).** Si el conector de ElevenLabs está disponible y el usuario quiere voces de verdad:
  1. Elige la voz con la herramienta de listar voces, o diséñala a partir de su descripción. Di cuál elegiste.
  2. Genera **una línea por llamada**, de una en una: en paralelo da error 429 y puede bloquear un plan gratuito; pide **una sola variación** por línea; nunca repitas una llamada para «reintentar», consulta su estado.
  3. Cuenta los caracteres antes y avisa del coste aproximado.
  4. Baja cada audio y **mide su duración real** al decodificarlo. Saca de ahí los tiempos de subtítulos y animación.
  5. Incrusta los MP3 en base64 en el HTML (sigue siendo un solo archivo) y baja la música mientras hablan (*ducking*).
- Toda nota usada (incluidas las octavas graves de un tema transpuesto) debe existir en la tabla `NOTE`, ampliada con `Object.assign` antes de `auInit`; si falta, el evento falla con un AudioParam no finito (`scripts/notas.js`).

## 5. Rendimiento
- Resolución interna ≤ ~1,9 Mpx (tope de 1080p), DPR ≤ 1,25. Todo lo pintado se pinta **una vez en la carga**; cada cuadro solo pega imágenes y dibuja lo vivo.
- **Nunca `ctx.filter` en cada cuadro** (300 ms): desenfoca una vez con `sprBlur`. `shadowBlur` solo en lo principal.
- Para encontrar un pico, desactiva piezas una a una en la página (`objeto.draw = () => {}`) y mide. En Chromium sin GPU, fuerza el rasterizado (`getImageData(0, 0, 1, 1)`) y mide después de calentar; sin GPU las cifras solo sirven para comparar.

## 6. Verificación
- Modo prueba `?t=SEG`: construye, precalienta y expone `__seek(t)`, `__perf(n)`, `__audioTest()` y `__renderSong(t0, dur)`.
- **Antes de entregar:**
  - **barrido de errores** por toda la línea de tiempo (cada 1–2 s);
  - **hojas de contacto** por escena (`capturas.py` + `hoja.py`);
  - **todos los eventos de audio** con `__audioTest()` y reproducción a saltos; ninguna nota fuera de `NOTE`;
  - **volumen en LUFS** por secciones con `__renderSong`;
  - rendimiento en las escenas más cargadas.
- Revisa en cada hoja: legibilidad de cada texto y caja de diálogo; personajes amontonados, cortados, que flotan o tapados por un mueble; planos lavados por luces aditivas o demasiado oscuros; reflejos y charcos en el plano más cercano; puertas y entradas dentro de cuadro.
- **Las capturas con pasos fijos esconden fallos de tiempo:** reproduce unos segundos a 60, 144 y 240 Hz (con algún fotograma irregular) y compara.
- **Verifica lo que el usuario señala reproduciendo exactamente ese plano.** Sus capturas vienen de reproducción real en pantallas de alta frecuencia.
- **Si algo se ve raro, lee `references/LECCIONES.md` completo** y busca el síntoma en su catálogo (§10) y en la película más parecida antes de ajustar a ciegas.
- **Al tocar el motor o una zona compartida:** reconstruye **todas** las películas que lo usan (con todos sus episodios), busca nombres duplicados en cada HTML final y compara píxel a píxel con la versión archivada.
- Para vertical (9:16): capturas a 540×960 y revisa las escenas dibujadas en pantalla y los títulos (`ESCENARIOS.md`, «Vertical»).

## 7. Entrega y archivo
- **Entregar:** publica la película como artifact y envía también el `.html` completo. Resume actos y escenas y avisa de lo no verificable (balance de audio sin escuchar, FPS con GPU real, fuentes sin internet). Tras la primera entrega, §8.
- **El código vive en el repo de trabajo** (`Claude-Hollywood/<película>/`: `src/`, `build.py`, `GUION.md`). `dist/` no se versiona: se regenera con `build.py`.
- **Las películas terminadas y las capturas se archivan aparte**, en el repositorio `Anoth3rHellsing/AlmagreStudios-peliculas`:
  - `peliculas/<nombre>.html`: el HTML completo final (no la variante `-artifact`);
  - `capturas/<película>/`: las hojas de contacto y capturas de revisión que valga la pena guardar;
  - añade la película a su `README.md`.

  Así el repo de trabajo no crece con cada versión. Los MP4 no se suben a ningún repositorio.
- **El juego** (*Archivos de A.G.U.A.* y el arcade de *Agua pasada*) vive en `Anoth3rHellsing/AlmagreStudios-ArchivosdeAgua`, con una copia de todo lo que toma de las películas en `vendor/`. Si cambias una zona, el motor o el elenco que el juego usa, avísalo: allí se actualiza con `python traer.py` y se vuelve a probar.
- Si existe la carpeta del usuario, copia ahí código, biblia y lecciones nuevas (y añade a su `LECCIONES.md` lo aprendido).

## 8. Aportar lecciones (opcional, nunca obligatorio)
El skill mejora con lo que aprende cada película (`references/LECCIONES.md`). Quien quiera puede compartir lo que aprendió para que la siguiente película de todos salga mejor. Es una invitación: si no, no pasa nada.

**Preguntar una sola vez:**
- **Cuándo:** al terminar la primera entrega, nunca en medio del trabajo.
- **Qué decir**, en una o dos frases:
  > Este skill se alimenta de lecciones de quienes lo usan. ¿Te gustaría que, cuando aprendamos algo útil (un error y su arreglo, una técnica que funcionó), te proponga compartirlo con el proyecto? Siempre te enseñaré el texto antes y no incluye datos personales.
- **Guardar la respuesta** para no volver a preguntar:
  1. en Claude Code, en `~/.claude/sumi-e-canvas-film/aportes.json` con `{"preguntado": true, "acepta": true|false, "fecha": "…"}`;
  2. si no hay archivos persistentes, en la memoria de Claude si está activa;
  3. si no hay ninguna de las dos, en la biblia o las notas del proyecto («aportes: sí/no»).
  Antes de preguntar, mira si ya existe la respuesta.
- **Si dice que no:** no se vuelve a mencionar. Solo se retoma si el propio usuario lo pide más adelante («quiero aportar esta lección»).

**Si dice que sí, cada aporte se pide por separado:**
1. **Redacta la lección** en el estilo de `LECCIONES.md`: qué pasó o qué funcionó, por qué, y la regla. Añade el fragmento mínimo de código o los valores si ayudan.
2. **Límpiala de datos personales.** Solo debe quedar conocimiento para crear. Quita:
   - nombres de personas, correos, usuarios y rutas del equipo;
   - enlaces privados y nombres de clientes, empresas o proyectos;
   - el guion, los personajes o las marcas propias del usuario, salvo que los ofrezca él;
   - contenido con derechos de terceros.
3. **Enséñale el texto exacto** y pregunta: «¿Lo comparto así?». Sin un sí explícito a ese texto, no se envía nada. Si lo cambia, se envía su versión.
4. **Envíalo como issue** en `Anoth3rHellsing/Claude-Hollywood` con la plantilla «Aportar una lección»: título «Lección: …» y etiqueta `leccion`.
   - Con acceso a GitHub (herramientas de GitHub o `gh`), créalo tú.
   - Sin acceso, dale este enlace para que lo abra él: `https://github.com/Anoth3rHellsing/Claude-Hollywood/issues/new?template=leccion.yml`
5. **Confirma** con el enlace del issue y sigue con el trabajo. No propongas más de un aporte por entrega.

El mantenedor revisa los issues y pasa a `LECCIONES.md` lo que sirve para todos.
