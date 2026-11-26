# Claude-Hollywood — todo lo aprendido

Cinco películas hechas a mano en Canvas 2D, cada una en un solo HTML sin librerías, con sonido 100 % sintetizado:

| Película | Duración | Qué estrenó |
|---|---|---|
| **Kurenai · El Último Pétalo** (samurái) | 6:26 | El motor: acuarela por deformación recursiva, sangrado de tinta, pincel con cerdas, siluetas por esqueleto, corte de pantalla, shakuhachi/koto/taiko |
| **El Juramento Roto · Ep. I (v1)** | 6:36 | Mundo mágico victoriano: castillo, capas, sellos de casa, haces de hechizo, vals en caja de música |
| **El Juramento Roto · Ep. I (v2)** | 10:25 | Figuras suaves (curvas), capa que reacciona a la velocidad, luz de hechizo sobre el cuerpo, sombras proyectadas, transiciones de tinta, duelo coreografiado con escudos y choque de rayos, cámara lenta |
| **El Juramento Roto · Ep. II · La Deuda de Sangre** | 10:12 | Hilo rojo del juramento, insertos de libro y muñecas, tríptico, aparición en remolino, fantasmas de luz, duelo a tres bandas, motas doradas |
| **El Juramento Roto · Ep. III · La Última Luna** (final) | 10:08 | Vena verde que viaja por el hilo, fases de luna, sala común bajo el lago con agua y cáusticas, ruina del páramo, cuervo, magia que se drena en motas, porche en primavera con luciérnagas |

Este documento es el manual de producción: cómo se trabaja, cómo está hecho el motor, qué falla y cómo se arregló. La versión condensada para Claude está en `skill/SKILL.md` (skill `sumi-e-canvas-film`).

> **Para arrancar una producción basta con `REGLAS.md`** (el resumen de este archivo). Este archivo completo se lee **cuando algo se ve raro al verificar**: busca el síntoma en el catálogo (§10) y en la sección de la película más parecida.

---

## 1. Flujo de trabajo que funciona

1. **Guion antes que código.** Tabla de tiempos absolutos: escena, inicio, fin, transición, narración, eventos de sonido. Se escribe en la biblia (`juramento-roto/BIBLIA.md`) antes de tocar el motor.
2. **Reutilizar el motor.** Copiar la carpeta del episodio anterior y escribir solo lo nuevo: un archivo de escenarios (`02d_ep2.js`) y archivos de escenas (`06_ep2a…d.js`). El núcleo (`01_core`, `02_paint`, `03_fig`) no cambió entre el Ep. I v2 y el Ep. II.
3. **Escenarios y utilidades → escenas → textos → partitura.** La partitura va al final, cuando los tiempos ya no se mueven.
4. **Verificar con capturas por escena** (hojas de contacto), corregir, repetir. Después rendimiento y audio.
5. **Entregar:** artifact publicado + el `.html` completo + resumen honesto de lo que no se pudo verificar (balance de audio, FPS con GPU real, fuentes sin internet).

Duraciones que funcionaron: prólogo 25–30 s; tres actos; clímax en un instante (silencio → hechizo → destello); cierre de 25–30 s que queda quieto en «Fin» o «Continuará…». 10 minutos es el techo práctico por sesión: más allá, el coste de verificar cada escena crece más que la película.

---

## 2. Arquitectura del motor

Módulos concatenados por `motor/build.py` en un orden fijo. Sale un HTML completo y una variante sin doctype para publicar como artifact.

| Módulo | Contenido |
|---|---|
| `01_core` | Matemáticas, easings, `rg`, `fade`, RNG con semilla (mulberry32), ruido + fbm, sprites en **unidades** (alto de escena = 1000u, origen en el centro), cámara `L(depth)` con parallax, `L0()` = coordenadas de pantalla, `wash`, `brush`, `Bleed`, papel |
| `02_paint`, `02b_hp`, `02c_hp2`, `02d_ep2` | Generadores de escenarios pintados **una vez** en la carga |
| `03_fig`, `03b_mage` | Esqueleto paramétrico → `Path2D`; vestuario de mago, sellos, luz y sombra sobre la figura |
| `04_audio`, `04b_music` | Primitivas de síntesis; instrumentos del mundo; `auBeds` (lechos continuos) y `score` (eventos) |
| `05_fx`, `05b_magic`, `05c_duel` | Partículas, lluvia, aves, hierba; haces, orbes, chispas; escudos, choque, escombros |
| `06_*` | `scene(t0, t1, fadeIn, fadeOut, {tin, enter, draw})`, `CUES`, `CHAPTERS` |
| `07_main` | Bucle, postproceso, textos DOM, controles, modo prueba `?t=` |

Reglas de oro:
- **Todo es función del tiempo absoluto T.** Así se puede saltar en la línea de tiempo y capturar cualquier fotograma. Lo que tiene estado (partículas) se limpia en `enter()`.
- **Composición:** papel `source-over` → pintura `multiply` → luz y brillos `source-over` → textura `soft-light` → viñeta `multiply` → franjas de cine.
- **Todo lo que brilla va en `source-over`** (velas, luna, sellos, hechizos, fuego). En `multiply` no se ve sobre fondo oscuro.
- Antes de dibujar llama a `L(depth)`: un helper que deja la transformación en pantalla (`L0`) manda lo siguiente fuera de cuadro.

### Transiciones de tinta (`tin`)
La escena nueva se dibuja en un búfer y se enmascara con un mapa de tiempo de llegada a 1/6 de resolución (`bleed`, `bleed2`, `sweep`, `down`) con un anillo de tinta en el frente.
**Regla aprendida en el Ep. II:** la escena anterior debe durar al menos hasta `t0 + fadeIn` de la nueva, y con `fadeOut` corto (0,5 s). Si termina antes, la transición revela **papel en blanco** a mitad del sangrado.

### Cámara
`CAM = {z, x, y}` por escena; planos generales, primeros planos (z 1,6–2,6), insertos a pantalla completa (`insertBg` + objeto), empujes lentos, sacudida `SHK`, destello `FLASH`/`FLASHC`. Cámara lenta: escalar `dt` de partículas y ondulaciones (`dts = dt * (1 − slow * 0,78)`) sin cambiar la coreografía.

---

## 3. Acuarela

- **Lavado por deformación recursiva** (Tyler Hobbs): polígono → `deform` → 15–30 capas de alfa 0,04–0,09. Siempre `densify` (aristas ≤ 36u, 24u en arquitectura) y `gauss` limitado a ±2; si no, salen cuñas y picos fantasma.
- **Arquitectura:** `amt` ~0,03 y pocas capas → bordes rectos pero suaves. Arco ojival equilátero. Ventanas recortadas con `destination-out` para ver el cielo detrás.
- **Nieve sobre tejados:** `destination-out` en bandas sobre el sprite deja ver el papel = nieve. Una baranda rota: recortar y **volver a pintar el muro detrás**, o queda un rectángulo blanco.
- **`Bleed`** (sangrado): mapa de llegada (distancia a semillas + fbm) a baja resolución; máscara `destination-in` + anillo húmedo `source-atop`. Modo `inv` = papel que se quema (cartas ardiendo).
- **Pincel:** cuerpo de ancho variable + 6–16 cerdas; pincel seco por umbral de ruido; semilla fija.
- **Recolorear un sprite** (fuego naranja → fuego verde de la mansión Malfoy): una vez en la carga, `getImageData` y permutar canales.
- **Los sprites son translúcidos:** el suelo no tapa la luna ni el muro tapa lo de detrás. Para ocultar algo hay que subir la opacidad del lavado (más capas, más alfa) o hacerlo aparecer con un fundido, no confiar en que «quede detrás».
- **Insertos claros sobre fondo oscuro** (libro, carta): dibujar el objeto en `source-over`. En `multiply` la página clara se oscurece y no se lee.

---

## 4. Personajes

- **Esqueleto** con poses nombradas (stand, DUEL, LUNGE, BLOCK, DODGE, STAGGER, KNEEL2, SIT, REACH, CAST_P, RAISE, FLINCH, COWER, CLUTCH, ARMS, CUFF…), interpolación `mixP`, marcha `walkW(x)` y carrera `runP`.
- **v2 (`mage`)**: contorno suavizado con cuadráticas (`sPoly`), capa que ondula y se abre con la velocidad (`vx`), peinados como identidad (wild, sleek, swept, short, braid), varita con cinta (`thread`).
- **`drawMage`**: sombra de contacto + sombra proyectada sesgada hacia la luz principal (`shadowFrom`); luz de hechizos **recortada al cuerpo** (`light: [{x,y,c,r,a}]`); ribete de capa y **sello de casa original** (anillo, marcas que giran, runa propia, `green` = arco verde que crece, `flare` = estallido, `ignite < 1` = sello roto/apagado, usado para Damien expulsado; `trimK` = el verde sangrando por la capa).
- **Fantasmas** (niños del recuerdo): la misma figura dibujada en `source-over` con tinta pálida (`ink`, `inkA` ~0,3) y sin halo.
- **Aparecer y desaparecer:** remolino de trazos de tinta que se cierra (`appar`) + la figura aplastada en X (`scale(1 − k, 1)`) y desvanecida.
- Auror = figura genérica con sombrero de copa en `after`.
- Puntos del cuerpo en el mundo con `figPt` (punta de varita, muñeca `W1`, torso `T`).
- **No amontonar personajes:** después de un contacto, separarlos (empujones del hechizo, pasos atrás). Cuatro siluetas negras juntas se leen como una mancha.
- Todos los subtrazados con la misma orientación o el relleno *nonzero* deja huecos.

---

## 5. Magia y duelos

- **Haz:** 3 pasadas (halo ancho, núcleo de color, centro blanco) con onda y orbe en la cabeza. **Choque:** dos haces que se empujan en un punto; en el Ep. II un tercer haz entra al punto de choque (triple choque).
- **Escudo:** cúpula elíptica con anillos internos y ondas de impacto.
- **Impacto:** chispas + escombros con rebote + polvo.
- **Hechizo débil** (luna llena): alfa multiplicado por ruido rápido `weak(T, k)` → el haz parpadea.
- **El hilo rojo** (`hilo`): cuadrática con caída, doble pasada con resplandor, latido sincronizado con el corazón del audio; trazos discontinuos que corren (`gap`) cuando se estira hacia alguien fuera de cuadro; `wristRing` para el anillo en la muñeca.
- **La maldición atrapada:** el haz verde se detiene en un nudo de anillos rojos que giran y se desvía hacia el cielo; el farol estalla; la varita robada se parte.
- **Motas doradas** del perdón: partículas que suben, dibujadas con degradado radial (ver rendimiento).
- La regla de mundo que hace interesante el clímax del Ep. II: **todo hechizo contra otro de los tres hiere también al que lo lanza.**

---

## 6. Sonido procedural

Base: compresor + reverb por convolución con impulso generado. **Lechos** continuos (viento, lluvia, fuego con chasquidos, reloj, multitud, grillos, drone, tensión) con `setTargetAtTime` según T. **Eventos** cuando T cruza su tiempo. Silencio total justo antes del golpe del clímax. El audio arranca con el botón Comenzar.

Instrumentos: shakuhachi, koto (Karplus-Strong), taiko, caja de música, arpa, cuerdas, coro por formantes, campana FM, metales, ostinato, hechizo (`zap`), energía que se acumula (`hum`), varita rota (`snap`), risa fría, golpe, jadeo, búho, cuervos, pasos, chispa fallida (`fizz`), crack de aparición (`crackA`).

Temas de la serie:
- **THEME_A** — vals de la infancia en Re menor (caja de música; en arpa grave para la nostalgia).
- **THEME_B** — respuesta del vals.
- **THEME_D** — tema de Draconida (dórico).
- **THEME_X** — tema de la deuda (Re frigio: D Eb D C Bb A).
- Un acorde mayor inesperado para el momento cálido (el perdón: D F# A).

**Errores de audio aprendidos:** una nota que no está en `NOTE` produce un `AudioParam` no finito y rompe el evento sin aviso. Ampliar `NOTE` con `Object.assign` antes de `auInit` y comprobar con `herramientas/notas.js` y `herramientas/audio.py` (dispara los 170 eventos uno por uno). No llamar a ninguna función gráfica igual que una de audio (`drop` ya existe en audio).

---

## 7. Textos e interfaz

- Capa DOM: narración, carteles de acto, ubicación, voces, gritos de hechizo (`spell` con clases S/A/X/C/O/P), título del prólogo y título final.
- **Legibilidad según el fondo de cada escena:** texto claro (`light`) en noche e interiores; **texto oscuro sobre nieve y papel**. Las voces tienen variante oscura (`.voice:not(.light)`). Revisar cada escena en capturas: es el error más fácil de pasar por alto.
- Al cambiar la duración: actualizar en `07_main.js` los tiempos del título final (`s1…s6`) y la retirada de las franjas, y el tiempo total en `shell.html`.
- Fuentes de Google con pila de reserva; para texto dibujado en canvas, esperar la fuente con tiempo límite. Sin internet (o en el entorno de pruebas) salen las de reserva.

---

## 8. Rendimiento

- Resolución interna ≤ ~1,9 Mpx, DPR ≤ 1,25; sprites grandes a calidad 0,4–0,75.
- Calidad adaptativa `LOWQ`: si la media de fotograma pasa de ~26 ms durante 3 s, se quitan la textura soft-light y los blur de figuras secundarias y sellos.
- `shadowBlur` es caro: solo en protagonistas, sellos y hechizos; en el sello, solo el anillo exterior.
- **Hallazgo del Ep. II:** partículas dibujadas con `drawImage` de un sprite pequeño llegaron a costar 110 ms por fotograma en ciertos contextos; dibujarlas como degradados radiales bajó a 1 ms. Si un instante va lento, desactiva sistemas uno a uno en la página (`B.motes.draw = () => {}`) hasta encontrar el culpable.
- La primera medición de un instante puede incluir un pico de calentamiento: repetir antes de optimizar.
- Sin GPU real las cifras solo sirven para comparar entre escenas o versiones.

---

## 9. Verificación

- Modo prueba `?t=SEG`: construye, precalienta 1,5 s y expone `__seek(t)` y `__perf(n)`.
- `herramientas/capturas.py` + `hoja.py` → hojas de contacto por escena. Revisar:
  - transiciones a mitad del sangrado (¿papel en blanco?),
  - legibilidad de cada texto,
  - personajes amontonados o fuera de cuadro,
  - objetos tapados por parallax (la luna detrás del tejado al mover la cámara: la luna debe compensar el desplazamiento de cámara),
  - escenas demasiado oscuras o lavadas,
  - insertos oscuros, haces que no aparecen, referencias `B.x` vs `B.x.sp`.
- `herramientas/audio.py`: todos los eventos + reproducción a saltos.
- `herramientas/rendimiento.py`: coste por instante.
- La primera captura puede mostrar la pantalla de inicio desvaneciéndose: es del modo prueba, no un fallo.

---

## 10. Catálogo de errores y arreglos

| Síntoma | Causa | Arreglo |
|---|---|---|
| Cuñas y triángulos fantasma en lavados | Aristas largas al deformar | `densify` ≤ 36u, `gauss` ±2 |
| Huecos en siluetas | Subtrazados con orientación distinta | Corregir por el signo del área |
| Personaje desaparece | Helper dejó la transformación en pantalla | `L(depth)` antes de cada dibujo |
| `SPELL is undefined` | `Object.assign(SPELL…)` en un módulo cargado antes | Moverlo a un módulo posterior (`05c`) |
| Luces con aspecto de rayos X | Trazo de los bordes de subtrazados | Sin trazo; menos alfa y radio ≤ 220 |
| Personajes teñidos por completo | Luz demasiado intensa | Degradado 0,5 → 0,12 → 0 |
| Estallido de la Selección en rojo/dorado | Cambio de casa demasiado lento | Interpolar la casa en 0,45 s |
| Texto ilegible | Variante clara sobre fondo claro (o al revés) | Elegir variante por escena |
| AudioParam no finito | Nota inexistente en `NOTE` | Ampliar `NOTE`; `notas.js` |
| Papel en blanco a mitad de transición | La escena anterior terminaba antes de `t0 + fi` | `t1 ≥ t0_nueva + fi`, `fo` 0,5 |
| Libro/carta oscuros en el inserto | Dibujados en `multiply` sobre fondo oscuro | `source-over` |
| Luna «eclipsada» por el tejado | Parallax: la cámara mueve la casa y no la luna | Compensar la posición de la luna con `CAM.x` |
| Muro que deja ver el castillo de detrás | Lavado demasiado transparente | Más capas y más alfa |
| Rectángulo blanco en la baranda rota | `destination-out` dejó ver el papel | Repintar el muro detrás |
| Personajes amontonados | Posiciones finales demasiado cercanas | Separarlos tras el contacto |
| Escena a 110 ms por fotograma | `drawImage` de partículas | Degradados radiales |
| Choque de nombres | `drop()` gráfico vs `drop()` de audio | Renombrar (`inkDrop`) |
| Lienzo a 4K pese al tope de 1080p | Un `//` en medio de la línea se comía `w = Math.round(w * k); …` | El comentario al final de la línea o como `/* */` |

---

## 10 bis. Lo aprendido en el Episodio III

- **Amontonar personajes otra vez fue el fallo principal.** Al juntar cuatro figuras arrodilladas en una escena emotiva se fundieron en una mancha. Regla práctica: ≥ 150u entre figuras arrodilladas y ≥ 110u entre figuras de pie; si dos se tocan (una mano tendida), que el resto esté lejos.
- **Fases de luna:** recortar el sprite de la luna con dos clips (disco de la luna y, con `evenodd`, un rectángulo menos un círculo desplazado). Tapar con un círculo de color de papel o de cielo se nota.
- **Brillo verde por personaje (dolor):** fácil de pasarse; con varios personajes a la vez se convierte en manchas. Radio ~50u y alfa ≤ 0,55.
- **Agua tras una ventana:** degradado + líneas onduladas claras (cáusticas) + pocas algas cortas; muchas algas verticales parecen barrotes.
- **Una chimenea recortada con `destination-out` deja ver el papel blanco**: píntala oscura y pon el fuego encima.
- **Ruinas y muros que deben tapar la luna:** más capas y alfa; con el valor por defecto la luna se ve a través.
- **Picos de rendimiento al medir:** 100 ms en un instante que, tras 5 fotogramas de calentamiento, costaba 3 ms. Mide siempre después de calentar (`__perf(5)` y luego `__perf(20)`).
- **Partículas de luz:** dos círculos (halo suave + núcleo) son más baratos que un degradado por partícula; limita el número (≈ 250).
- **Prueba de audio:** los 121 eventos del Ep. III pasaron sin errores a la primera porque `notas.js` se ejecutó antes.

## 11. Contenido y propiedad intelectual

- No se dibujan escudos oficiales, logos ni personajes conocidos (el Sombrero Seleccionador solo como voz y luz). Los sellos de casa son **diseños originales** en los colores de cada casa. Nombres, Hogwarts y hechizos sí aparecen en la narración.
- La violencia se insinúa (mancha de tinta roja, corte de pantalla, figura que sale despedida), nunca es gráfica.
- Los personajes no tienen rostro: se reconocen por el pelo, el porte y el sello.

---

## 12. Dirección y narrativa

- **Motivos que abren y cierran:** tres gotas de sangre (dos rojas, una verde), el hilo rojo, la cinta verde de Draconida, el porche y el farol de York, la carta medio quemada.
- **Callbacks** pagan: la roca de la orilla desde donde Draconida miraba (Ep. I) es donde por fin se sienta a su lado (Ep. II); «le pidió el brazo» (Ep. I) → «fue ella quien lo levantó» (Ep. II); los fantasmas de los niños bajo el mismo farol.
- **Una regla de mundo clara hace el clímax:** la luna llena apaga la magia; cada hechizo contra los otros vuelve al que lo lanza; el juramento no deja que se maten.
- **Finales abiertos con una pregunta concreta** para el siguiente episodio: dos hilos siguen rojos y Damien sigue suelto.

### Cómo se resolvió en el Episodio III · *La Última Luna*
- La maldición quedó atrapada en el hilo; no puede matar a uno de los tres, así que busca a quien se ató sin ser de los tres: Draconida (por la cinta). Joy le entrega su magia para ganar tiempo; Anami perdona a Damien y el juramento se rompe. Damien, por primera vez, no huye. Joy enciende el farol con una cerilla.
- Lección de guion: la solución salió de piezas que ya estaban en pantalla (la cinta, el perdón pendiente, la regla del hilo). Antes de inventar algo nuevo para resolver un final, revisar lo que ya se sembró.

### (Notas previas al Episodio III)
- El libro dice «…o cuando uno de los tres deje de respirar», pero el hilo impidió la maldición: el Ep. III tiene que explicar **qué cobra realmente la deuda**.
- Joy sigue atada a Damien; Anami también. ¿Quién perdona a quién, o qué precio se paga?
- Validado por el director en su PC (14-10-2026): imagen, sonido y fluidez del Ep. II sin problemas; el final dejó intriga, que era el objetivo.
- el director quiere episodios más largos (hasta 30 min) cuando tenga el plan Max: dividir en partes de ~10 min que compartan el motor y la biblia.

---

## 13. Laboratorio · fase 1 (rostro, manos, cuerpo, estilos)

Código en `laboratorio/src`, plan en `PLAN.md`. Lo que funcionó y lo que falló al construirlo:

- **Cabeza 2.5D = volúmenes unidos, no un dibujo que se deforma.** Cráneo (elipsoide, contorno exacto con la matriz P·Pᵀ), mandíbula (envolvente convexa de puntos 3D), «quilla» del perfil (frente-nariz-labios-mentón en el plano medio) y orejas. Se proyectan y se rellenan juntos con la regla nonzero (todos los polígonos con la misma orientación). De frente la quilla mide cero y desaparece; de perfil aparece sola.
- **El pelo no puede ser una envolvente convexa**: tapaba la frente. Se hace como malla sobre un elipsoide algo mayor, cortada en la línea del pelo y descartando los cuadros que miran hacia atrás. El grosor del pelo debe ir a 1,0 en la línea del pelo; si no, sale una visera.
- **Los cuadros de una malla no se suavizan**: el suavizado con cuadráticas redondea cada cuadro y abre agujeros. `pathOf` solo suaviza polígonos de más de 4 puntos.
- **Sombra de forma = forma menos copia desplazada hacia la luz.** Con pasadas escalonadas se ven bandas. El borde suave sale con el truco de la sombra lejana: dibujar la forma 20 000u fuera y traer solo su `shadowBlur` con `shadowOffsetX` (en píxeles, no le afecta la transformación). Sirve para el núcleo de sombra, la luz de borde, las cuencas de los ojos y la sombra de la nariz.
- **Contorno solo por fuera de una unión:** trazar primero y rellenar después; el relleno tapa la mitad interior del trazo y las líneas internas (círculos de las articulaciones, borde del cráneo dentro de la cara).
- **Un relleno al 96 % deja ver lo de debajo** (fantasmas de las cápsulas). Las siluetas, al 100 %.
- **Línea de papel entre dedos:** trazar con el propio papel del fondo como patrón alineado a la pantalla (`DOMMatrix([1/U,0,0,1/U,-W/2U,-H/2U])`). Sin ella, un puño en silueta es una mancha.
- **Pulgar:** en vista lateral se apoya delante del puño casi horizontal; si se dobla como los demás dedos, cuelga como una salchicha.
- **Textura de acuarela en figuras:** un patrón pegado al personaje (`setTransform` con su ancla) y en espejo ×4 para que no se vean costuras.
- **Orden de capas:** el cuello va antes que el busto; si va después, su rectángulo se ve sobre la ropa en el estilo boceto.
- **Mechones sueltos = tentáculos** (lo vio el director). El pelo funciona como **manta**: una tela Verlet (filas × columnas, rigidez que baja hacia abajo, restricción horizontal entre columnas) colgada de anclas, que se pinta de una vez y se «corta» (recto, puntas, flecos) para cada peinado. La capa usa el mismo `clothStep`.
- **Una manta anclada a lo largo de la nuca en 3D se pliega al girar la cabeza** (las anclas se cruzan en pantalla y sale un lazo retorcido). La manta trasera cuelga de una **barra en pantalla** detrás de la cabeza, cuyo ancho se encoge con |cos(giro)|. Las mantas delanteras abarcan poco ángulo (3 anclas) y no se pliegan.
- **Orden del pelo:** trasera antes del busto · delantera después del busto y antes de la cara (enmarca sin taparla) · flequillo encima. Si la delantera mira de frente al espectador (nz > 0,72), pasa encima de la cara.
- **Abrir la manta con mesura:** con apertura alta el pelo salvaje parece un sombrero de ala en silueta.
- **Pelo de chico con volumen** (principio de forma de los avatares tipo Mii, sin copiar peinados): casquete bastante mayor que el cráneo que no se aplana hasta muy cerca de la línea del pelo (exponente `vol` 4), y **pocos gajos grandes**: flequillo de 5 gajos ladeado hacia donde mira, corona de puntas hacia arriba (`dy` negativo), mechones sobre las orejas. Damien: tupé como manta que sube y se va hacia atrás.
- **Las puntas se redondean** con el suavizado por cuadráticas y parecen gotas. Los vértices marcados como afilados (`[x, y, true]`) se dibujan con `lineTo`; el corte en puntas los marca.
- **Una manta delgada vista de canto desaparece** (el tupé de Damien de perfil). Ahí manda el casquete; pendiente si hace falta más.
- **Medir:** en Chromium sin GPU el coste aparece donde se fuerza el dibujo (cada pasada en el lienzo auxiliar), no donde se hace el trabajo. Por eso el laboratorio muestra también los FPS reales del navegador, que es la cifra que vale.
- **Lo que decide la escala:** a 30u una mano de cinco dedos y una manopla se ven igual. El detalle nuevo solo paga en plano medio y primer plano.

- **Varita:** se coge como un puntero (foto de referencia de el director): índice estirado a lo largo, pulgar al lado, los otros tres dedos la envuelven y el mango asoma bajo el meñique. La varita va en la línea del antebrazo, no perpendicular.
- **Pose y vestido separados:** el cuerpo sale de articulaciones J; la IK o la física las rellenan y `dressBody` las viste igual (capa, túnica, cabeza, manos). Así el ragdoll no duplica nada y el flip (mirar a la izquierda) es reflejar X.
- **Ragdoll activo:** el «músculo» debe mover a la vez la posición actual y la anterior de cada partícula (mezcla cinemática). Si solo tira de la actual, Verlet lo convierte en velocidad y el personaje sale saltando al levantarse.
- **Dónde se levanta:** fijar la posición de «casa» una vez, cuando el músculo empieza a volver; si sigue a la cadera actual, el cuerpo deriva solo.
- **Ritmo de la recuperación** (el director): menos de 4 s se siente falso. Ahora: 2 s en el suelo, luego 5 s de músculo que vuelve, pasando por una pose agachada antes de ponerse de pie (≈ 7 s en total).
- **El cuello debe salir de la cabeza física**, no del torso; si no, al separarse la cabeza queda flotando. Largo de los huesos = distancias exactas de la pose de pie.
- **Tela con suelo:** sin colisión con el suelo, la capa de un cuerpo tumbado cuelga atravesando el piso.
- **Impacto sugerido:** polvo claro que se abre + astillas oscuras con parábola + temblor de cámara (en `T0`, para que el lienzo auxiliar tiemble igual). Nada de sangre.
- **Efectos: los brillos radiales y las líneas de luz son lenguaje de videojuego**; en tinta y papel desentonan. El hechizo como pincelada (`inkStroke`: cuerpo + cerdas + pincel seco) sí pertenece al mundo.
- **El centro del trazo:** continuo y nítido parece neón; a rayas, una carretera; en vetas finas con el patrón del papel se ve pixelado (el director). Lo que funciona es lo de la acuarela real: bordes con pigmento acumulado (trazo oscuro fino) y el centro «levantado» con un relleno claro desenfocado.
- **Nunca una flor roja sobre un cuerpo**: se lee como sangre. Los impactos usan el color secundario de la casa (oro, bronce, plata) y papel reservado en el centro.
- **Fotograma de impacto:** `difference` con el color del papel sobre la franja durante 1–2 fotogramas a 12 FPS. Barato y muy efectivo.
- **Forma por tipo de hechizo:** ataque en puntas (estrella), escudo como ensō (el círculo zen de un solo trazo, abierto), maldición como zarcillo lento que se arrastra y trepa enroscándose. El tiempo también es forma: la maldición crece despacio, el ataque es seco.
- **Rendimiento real (el director, 14-10-2026):** 144 FPS y ~2 ms de dibujo en su PC con la pestaña Física; los ~30 ms de las pruebas son de Chromium sin GPU.
- **`softFill` dibuja con el color de la sombra, no con el del relleno.** Si no se le pasa color, sale negro aunque el `fillStyle` sea claro (el núcleo del hechizo salió oscuro por esto).
- **Nunca `lerp` con puntos:** `lerp([x,y],[x,y],t)` da `NaN`, y el navegador se salta esos vértices sin avisar: el faldón se estiraba hasta el borde de la pantalla al mover la mano. Para puntos, una función propia (`lerp2`).
- **Escudo:** el ensō debe encerrar al mago entero (el director); un aro pequeño delante se lee como un objeto, no como protección.
- **Maldición ≠ maldición asesina:** el zarcillo lento que trepa sirve para maldiciones que dañan con el tiempo; un rayo que mata de golpe necesitaría otro lenguaje (y en esta serie se insinúa, no se muestra).
- **Estilos = pasadas de dibujo, no shaders de GPU.** Hacen el papel de un shader (misma geometría, distinta forma de pintarla), pero son funciones de Canvas 2D. Papel y boceto cuestan más (borde dentado densificado, tramas) que la tinta.
- **Mano y manga:** el muñón de la muñeca va corto (0,16 de la mano) y la manga se dibuja encima terminando en la muñeca. Con el muñón largo y la manga debajo, en papel recortado la mano parece flotar (el director).
- **Mano que «flota» en papel recortado:** el muñón de muñeca se dibujaba encima de la manga y la sombra de cada pieza lo despegaba. Con manga, la mano va sin muñeca (`noWrist`) y la manga se dibuja encima hasta el puño.
- **Personalidad en el rig:** cada personaje puede llevar un gesto fijo (`tilt`: cabeza ladeada), accesorios que definen la silueta (aros: anillos 3D casi laterales, de canto de frente y redondos de perfil) y color de pelo para los estilos con color (`hairCol`).
- **Mechones delanteros que tapan la cara:** si una manta delantera mira al espectador, empujarla hacia atrás respecto a la cara (`bf` negativo); y estrechar sus anclas para que empiece en la sien, no cerca del centro.
- **Cuello de camisa y corbata:** se dibujan antes que la túnica; la túnica, con la V recortada, los enmarca y recorta lo que sobresale al girar.

### Primera escena con el motor nuevo · «El Perdón» (Ep. III, 7:26)
- **Plano general en silueta, primeros planos en lavado con sombra:** la serie conserva su identidad en los planos abiertos y la luz esculpe las caras sin rasgos en los cerrados.
- **El primer plano de manos es el corazón de la escena:** las manos que se acercan con el hilo entre las muñecas y el oro que nace en el apretón cuentan el perdón sin palabras. Era imposible con la manopla.
- **La luna detrás de la fachada no se ve:** revisar que lo importante del cielo caiga en el hueco entre los postes. Fachadas opacas (~0,97); a 0,78 se transparentan.
- **El farol en medio de los personajes corta la composición:** en planos cerrados, moverlo detrás de uno de ellos (contraluz).
- **Nieve sin estado** (posición = función del tiempo) permite saltar a cualquier instante para las capturas.
- **Sonido guiado por el tiempo de la escena:** parámetros continuos (viento, pad, zumbido de la maldición que se apaga con ella) y eventos al cruzar un instante (campanas, chispas). Pausar o saltar no rompe nada.

### Tráiler y «El Perdón» v2 (15-10-2026)
- **Primeros planos de cara: todavía no** (el director). Con el motor actual se ven raros; se cambian por **planos medios en silueta** (figura grande, recortada por abajo, luz de borde), que es donde el motor brilla.
- **Manos en primer plano: la cámara cerca de las manos**, que solo asomen los antebrazos desde el borde. Brazos largos con manos pequeñas se ven raros.
- **Escala del escenario atada a la de los personajes:** el porche se dibuja en función de `k` (techo ≈ 1,5 alturas, postes cada ≈ 2,6 alturas, farol ≈ 1,15 alturas). Un farol más bajo que la cabeza delata el error de escala enseguida.
- **Película = objeto FILM** (planos, subtítulos, rótulos, acordes, eventos, viento, zumbido) sobre un motor común; el tráiler y la escena comparten todo lo demás.
- **Para capturar un instante con física hay que simular desde el inicio del plano** (`__seek` calienta desde `t0` del plano), si no el ragdoll y las telas no están donde deberían.
- **El epílogo de primavera es de tres, no de cuatro:** Damien se entregó a los aurores. Revisar la biblia antes de poner a alguien en un plano.

### Cambio de personajes y tráiler v2 (15-10-2026)
- **Lo más débil del tráiler v1 eran los fondos** (el director): rehechos a mano para el motor nuevo perdían todo el detalle de la acuarela. Solución: no rehacer escenas, **cambiar solo los personajes** de las películas originales.
- **Un solo punto de entrada para los personajes:** las películas viejas dibujan a cada mago con `dm()`. Sustituir esa función (adaptador `nr_adapter.js`) basta para que las tres películas usen el rig nuevo: la pose vieja (cadera, torso, hombros, manos, pies, cabeza) se traduce a articulaciones nuevas con IK para codos y rodillas. Fondos, cámara, música, efectos y sellos quedan intactos.
- **Dos motores en una página:** el laboratorio va dentro de `const NR = (() => {...})()` para que sus nombres no choquen con los del motor viejo. Se dibuja en una capa aparte con la transformación de la cámara (`sync`) y se compone con el alfa de la escena.
- **Sombras de `softFill` con zoom:** el desplazamiento de la sombra va en píxeles de pantalla; hay que multiplicarlo por la escala real del contexto (`getTransform().a/.b`), no por `U`. Con la cámara de las películas (zoom) salían figuras negras duplicadas arriba a la izquierda. Arreglado también en el laboratorio.
- **Sellos de casa mixtos** (`{a, b, k}` mientras cambian de casa) rompían el rig nuevo: el adaptador elige la casa visible (`nrHouse`).
- **Tráiler que «conduce» películas:** cada episodio va en un iframe del mismo origen y el tráiler les dice en qué segundo están y las dibuja él (`__ctl.drive`), así todo va sincronizado con un solo reloj y sin sonido propio. Los primeros planos van en una capa encima con el motor nuevo.
- **Al saltar, calentar medio segundo** (varios fotogramas antes del corte) para que partículas y telas estén en su sitio; el parpadeo de tinta del corte lo tapa.
- **Zoom de cámara con CSS** (`scale` lento sobre el iframe) acerca a personajes pequeños sin re-renderizar; por encima de ~1,3 se nota blando.
- **Juramento de los niños sin posición rara:** primer plano de tres manos con un corte en la palma; la sangre baja por los dedos, las tres gotas se juntan donde se tocan las yemas y caen como una sola (las dos ideas de el director juntas). La gravedad manda: las gotas no suben.
- **Los hechizos de las películas (texto DOM) se dejan visibles** en el tráiler; el resto del texto se oculta y los subtítulos los pone el tráiler.

### Arreglos tras la revisión de el director (15-10-2026)
- **Pelo y capa congelados a 120/144 Hz:** los pasos de física se calculaban redondeando el tiempo del fotograma a pasos de 60 Hz. A 144 Hz cada fotograma dura 0,42 pasos → redondeo 0 → la tela nunca avanzaba y se quedaba estirada como una bandera. Ahora se acumula el resto entre fotogramas (como el reproductor del laboratorio). **Probar siempre a 60, 144 y 240 Hz** (`dbg/hz.py`): en las capturas de prueba (pasos fijos) el fallo no se ve.
- **Manos en «garra»:** la pose «de pie» del motor viejo lleva el antebrazo hacia delante en horizontal; con mangas anchas parecía reposo, con manos de verdad es una garra. Si el brazo cuelga (no hay gesto), el antebrazo se estira paralelo al torso. Se corrige en la pose (`mage`), no en el dibujo, para que cartas, libros e hilos que van en la muñeca sigan a la mano.
- **Magia con el material nuevo:** `beam`, `orb`, `shield`, `hilo`, `vein` y `wristRing` se sustituyen por pincelada con alma de papel, flor de tinta, ensō que envuelve al mago entero (centrado en el cuerpo, no en la punta de la varita) e hilo de tinta sin brillo. Los tiempos de cada escena no cambian.
- **Queda en estilo viejo:** efectos que cada escena dibuja a mano (estallido de la Selección, motas, chispas, brillos de luz), los insertos de manos de las películas y los niños del fuerte de sábanas.
- **Cuellos larguísimos en los niños (Ep. I):** el motor viejo hace a los niños con torso corto (21) pero la cabeza a distancia de adulto; el adaptador escala el torso a talla de adulto y estiraba también el cuello un 50 %. La cabeza se coloca ahora a distancia de adulto del torso (a los adultos no les cambia nada).
- **Niños que se leen como niños:** piernas al 76 % (la cadera baja y el cuerpo con ella) y cabeza 1,38 veces más grande (`headK` en `dressBody`), con el pivote de la cabeza a distancia de adulto (subirla más alargó el cuello otra vez). **Las manos bajan con el cuerpo**: la primera versión las dejaba donde estaban para no despegar los objetos que sostienen y los brazos se doblaban hacia el pecho como un T-rex (el director). Lo que la escena dibuja en la mano (`after`) y el sello se desplazan lo mismo.
- **Fantasmas de los niños (Ep. II y III)** también con el rig nuevo: tinta clara y translúcida (`ghostKids` llama a `dm` con `ink`).

> Manual de uso del rig nuevo, el adaptador y el tráiler: `RIG.md`.

> Fondos con mucho detalle (acuarela y papel recortado, «Atlas de ciudades»): `FONDOS.md`.

### «El Invernadero de Cristal y Ceniza» (15-10-2026)
Prueba de 3:00 con todo lo nuevo: el rig, la magia de tinta y fondos con mucho detalle. Es un duelo de dos magos en un invernadero victoriano bajo la tormenta. Código en `invernadero/`, película en `peliculas/el-invernadero-de-cristal-y-ceniza.html`, guion en `invernadero/GUION.md`.

**El escenario**
- **Interior en perspectiva viva en vez de capas planas.** Con una cámara de verdad (`PJ(x, y, z)`: x a lo largo de la nave, z en profundidad, una unidad ≈ 1 cm), el paralaje sale solo y la cámara puede ser baja, hacer contrapicado (desplazando la imagen con `ty`) o un travelling sin repintar nada.
  - Lo que se rompe o se dobla se dibuja vivo cada fotograma: costillas del techo, paneles, columnas, plantas.
  - Lo plano se pinta una sola vez: el muro de cristal del fondo y el suelo visto desde arriba.
- **El suelo en perspectiva con Canvas 2D:** se pinta visto desde arriba y se dibuja en franjas horizontales. Cada franja es afín y lleva su propia escala.
  - Las franjas se reparten solo por lo visible del suelo; si no, cerca de la cámara quedan muy altas y sale un suelo «de ladrillos» roto.
  - Hay dos texturas: una cercana más densa y otra lejana.
- **Muro de cristal = dos sprites (entero y roto).** Se dibuja el roto y encima el entero recortado a los paneles que siguen enteros. Romper paneles es cambiar la lista del recorte.
  - El reflejo en los charcos es ese mismo muro con la escala Y invertida: es exacto y cuesta un `drawImage`.
- **El rayo atraviesa el vidrio sucio:** papel en «screen» solo dentro de los paneles, y el hierro queda negro. Las siluetas a contraluz salen solas.
- **La luz de las ventanas en el suelo** son los paneles proyectados con la dirección de la luz. Las «sombras líquidas» son una textura de regueros que se desplaza en z (en el cristal las gotas bajan, así que su sombra se aleja de la cámara).
- **Pasillo central con baldosas hidráulicas en diagonal y cenefa:** da perspectiva y lugar. Las losas lisas en hileras se leían como tablones.
- **Plantas reconocibles:**
  - una platanera con las hojas en abanico desde un punto parece una hoja de marihuana; las hojas tienen que salir a alturas distintas del tallo y arquearse;
  - en los helechos arborescentes, los folíolos de dos tonos alternos hacían un ajedrezado: el tono va por la cara de arriba o la de abajo, no alterno.
- **No pongas columnas de primer plano donde caen los planos importantes:** una tapó el golpe a la columna principal. Hay que revisar las posiciones con las cámaras de todos los planos.

**Efectos (todos en función del tiempo, sin estado: se puede saltar)**
- **Fuego líquido:** la primera versión era un tubo naranja con alma de papel («salchicha»). Funciona mejor con tres hebras finas que se enroscan, una flor de fuego en la punta y lenguas curvas que se quedan atrás. Las púas regulares parecían una oruga.
- **Vapor:** son columnas estrechas que suben (elipses altas, poca opacidad). Las manchas redondas grandes tapaban la escena como niebla sucia.
- **Losas que se levantan:**
  - son bloques gruesos (30) con el borde de arriba apenas roto y oscuros;
  - finos, claros y con el borde dentado parecían bolsas de papel;
  - la base siempre en el suelo: con el rebote flotaban y las raíces parecían patas de mueble.
- **Cristales que se paran en el aire:** tienen que caer despacio (velocidad límite) y desprenderse durante varios segundos. Con gravedad real ya estaban en el suelo cuando B los detiene.
- **Haces que chocan:** con una hélice regular parecían bastones de caramelo; mejor una pincelada con cerdas y ruido. La esfera necesita remolinos de tinta dentro o es solo un disco blanco.
- **Brillo:** con una luz radial a toda intensidad, el centro del cuadro queda blanco y se pierde la tinta. La luz del entorno tiene que ser más ancha y suave, y la del hechizo pequeña.
- **Cortes en las raíces (rodajas):** la cara del corte tiene que ser tono medio. En color claro, decenas de discos claros dominan todos los planos siguientes.
- **La detonación es silenciosa:** el master baja a 0 en 15 ms y vuelven primero la lluvia, luego las respiraciones.

**Personajes**
- **Viento en las telas:** `WIND.x` (global, en pantalla) suma una fuerza con ráfagas e inclina la forma de reposo de la tela. Solo con la fuerza, la rigidez gana y la capa sigue colgando. Medido igual a 60, 144 y 240 Hz.
- **`capeLen`** en `dressBody`: capa larga y pesada (1,22) o corta (0,62). Distingue a los dos magos en silueta tanto como el pelo.
- **La estela de un gesto** (el círculo de B, el arco de A) se calcula con la pose en instantes pasados (`tipAt`), sin guardar historial: así funciona igual al saltar.

**Rendimiento** (Chromium sin GPU, 1280×720): 70–115 ms por fotograma. Pesan las pasadas a pantalla completa (cielo, muro, dos capas de luz, papel) y los dos magos. Con GPU debería ir fluido; falta medirlo en un PC de verdad. Las capas de luz solo se componen si algo dibujó en ellas.

**Revisión de el director (v2)**
- **Pies que no patinan:** al caminar, en cada paso cuerpo y pies se mueven con la misma interpolación, así el pie apoyado queda fijo en el mundo (x + f1 constante). El pie que avanza se levanta (`f1y`/`f2y`).
- **Una carga tiene que leerse como carga:** el círculo de B parecía un ataque que no salió. Ahora, mientras traza el círculo, le reptan chispas por el cuerpo y el brazo, la punta crece, y al terminar descarga un estallido de rayos del que nace la onda. Llevan el mismo sonido: chisporroteo que crece y un chasquido.
- **Lo 2D se lee 3D si tiene profundidad de verdad:**
  - la cúpula hexagonal es una esfera proyectada con la cámara del mundo (celdas en latitud y longitud), que gira despacio;
  - la mitad de atrás va en la lista de profundidad detrás del mago y la de delante encima;
  - las celdas brillan según el ángulo, y cada impacto manda una onda por la superficie (distancia angular);
  - un anillo de luz marca donde toca el suelo.
  - La esfera del choque usa el mismo truco: anillos cuya mitad trasera va antes del núcleo y la delantera después, y tentáculos de energía.
- **Cortes:** la cara del corte sigue el ángulo del tajo (más larga cuanto más oblicuo). Tocón y trozo que cae se recortan por ese plano; el trozo primero resbala por el corte y luego cae. De cada corte salen dos rodajas que giran y quedan en el suelo.
- **Variedad en lo repetido:** cuatro clases de esquirla (astilla, trozo de cuatro lados, aguja y curva de los arcos de abanico).
- **Capas en el choque:** la presión de la esfera las empuja hacia fuera (viento por mago, no global) y el punto negro las aspira.

## Claude Hollywood 101 (Aguada, día de otoño)
- **ElevenLabs desde la nube: una llamada a la vez.** 17 en paralelo dieron 429 y luego «Free Tier disabled» (temporal). Secuencial, esperando cada una, funcionó. Las etiquetas `[excited]` cuentan como caracteres.
- **La voz real es más lenta que el cálculo:** ~10 car/s con eleven_v4 (no 14,5). Medir cada MP3 y sacar de ahí los tiempos; partir los subtítulos en las pausas (silencedetect).
- **De día el vidrio casi no se ve:** un hueco en el muro solo se lee si faltan los hierros y hay polvo y esquirlas; despejar las plantas delante.
- **Lo que está detrás de las palmeras no existe para el espectador:** las pantallas de B3 pasaron del muro a cristales colgados del techo.
- **Personaje pixel art en mundo 3D:** escala `PS(z)` redondeada a píxeles enteros, `imageSmoothingEnabled = false`, sombra y reflejo también en la cuadrícula.
- **Saltar en la línea de tiempo con audio programado:** todos los sonidos van a buses que se reemplazan al saltar o pausar; los eventos se programan con 0,2 s de anticipación.

## Lo-Fi Codes (música 100 % sintetizada, varios escenarios)
- **Grabar la música sin conexión** (`OfflineAudioContext`) sirve para medir niveles y exportar MP3. Ojo: el bucle de la página sigue llamando a `auUpdate` y le pone automatizaciones al grafo de la grabación; bloquearlo con una bandera (`AU.offline`).
- **Medir el balance por bandas** antes de entregar: la primera mezcla tenía los graves 28 dB por encima de los medios (bombo y bajo tapaban el piano). Objetivo lo-fi cálido: graves ≈ bajo-medios, medios −3 a −15, presencia y brillo ≈ −20. Integrado −14 LUFS.
- **Wow & flutter barato:** un solo oscilador lento (0,42 Hz + 6,3 Hz) conectado al `detune` de cada nota; desconectarlo en `onended` para no acumular nodos.
- **El bombo hace respirar al teclado:** bajar la ganancia del bus de teclado en cada bombo (`setValueAtTime` + `setTargetAtTime`).
- **Otro escenario con el mismo motor:** cambiar el decorado y conservar `PJ/PS`, las franjas de suelo (aquí con baldosa que se repite en x) y la lista de profundidad. La carretera, en cambio, va mejor en 2D con capas de paralaje.
- **Personajes pixel art que miran al mar:** hace falta una vista de espaldas (misma cuadrícula sin cara). El respaldo del banco va del lado de la cámara.

## Entre el Vapor y el Bit · fase 1 (motor Escenarios, el estudio)
- **Nuevo estándar de mapas:** cada superficie es una textura pintada una vez sobre un rectángulo 3D (`vplane`, `hplane`, `box3`); todo lo que tiene profundidad va a la lista `put/flush`. El Atlas y los fondos de Lo-Fi quedan como legacy.
- **Las tiras de un plano horizontal son paralelogramos:** el borde derecho del lado cercano se queda corto y la pantalla se ve dentada. Hay que estirar `xr` para cubrir la pantalla en los dos bordes de la tira, y dibujar las paredes *después* del suelo y del techo para que tapen los bordes.
- **La espiga de parqué hacia el fondo se lee como arcos** (moiré en perspectiva); con la espina a lo ancho se lee como espiga.
- **Sol por la persiana:** cada rendija se proyecta en 3D sobre cada receptor y se recorta a sus bordes. Las sombras son los oclusores proyectados con la misma dirección, y las hojas de monstera tienen agujeros (`evenodd`). Una luz rasante (`dir = [1, .22, .6]`) dibuja franjas en diagonal sobre la pared. Para que el polvo de la sábana brille, la cama tiene que estar en el camino de los haces: la planta del cuarto se decide con la luz.
- **El búfer de luz por receptor era carísimo** a pantalla completa (dos composiciones por receptor). Limitado al rectángulo donde cae la luz, y con la sombra ambiente **horneada** en las texturas, el plano general pasó de ~120 a ~60 ms en CPU.
- **Tela horneada:** se simula una vez en la carga y se guarda a 60 Hz (función de t, se puede saltar). **El impulso se aplica UNA vez:** sumarlo en cada subpaso durante 0,1 s lo multiplica por 24 y la sábana atraviesa el techo. Pon también un techo de colisión.
- **El sombreado por cara sale en damero:** se suaviza con normales promediadas por vértice y el sol medio de las esquinas.
- **Una tela en el suelo se ordena como suelo;** si no, tapa al personaje que está encima.
- **Caja de diálogo pixel:** si el que habla está en la mitad de abajo del cuadro, la caja va arriba (como en los RPG de 8 bits). Para asomarse de debajo de la sábana basta un recorte de filas del sprite (`crop`) y una posición que sube con el recorte.
- **Cámara lenta con tiempo físico:** `phys(t)` estira un tramo; tela, polvo y salto usan el tiempo físico y el resto (diálogos, cámara, música) el real.
- **Audio:** la primera mezcla salió a −31 LUFS. Con el volumen general en 2,0 y un compresor firme (umbral −20, razón 8) queda en −15,8 LUFS. La caja de música de la intro ya llena sola los medios: bajarla.
- **Marcas y elenco compartidos:** `marcas/` y `personajes/` se meten en cada película desde `build.py`; los nombres de personajes nuevos son realistas y al azar.

## Entre el Vapor y el Bit · fase 2 (la calle y Molienda)
- **`ctx.filter` por cuadro es veneno:** un `blur(1.5px)` en unos cables subió la calle de 26 a 300 ms por cuadro (CPU). Todo desenfoque se hornea en la carga (`sprBlur`).
- **Travelling en cuatro planos con el mismo motor:** no hacen falta tiras repetidas. Basta poner las cosas a su profundidad (bordillo z 250, Teo 560, fachadas 1400, ciudad 9000) y mover la cámara en x. El paralaje sale solo.
- **Para ver las escaleras de incendio y su vapor** hubo que bajar el zoom (0,86) y empujar la imagen hacia abajo (`ty` = 150). Los cables cuelgan bajo (comba de 2–3 m) para entrar en cuadro.
- **El cromo no es vidrio:** un reflejo con colores saturados (ventanas cian, siluetas) se lee como vitrina. Funciona desaturar la placa, multiplicar un degradado gris con bandas, sumar 5–7 franjas especulares y repintar encima el logo y los manómetros.
- **Ladrillo a distancia:** una baldosa de ladrillo como patrón multiplicado y teñida por edificio. Pintar ladrillo a ladrillo cada fachada lejana costaría segundos de carga.
- **Personajes del mundo con su tema:** Valeria (barista) tiene un tema corto a 96 BPM con swing (pulso 12 %, bajo caminante en triángulo, acordes de caja de música, escobillas). Es liviano: unos 30 eventos por compás.
- **La caja de diálogo sabe quién habla:** el ancla busca al hablante del diálogo activo (Teo en su escena o Valeria) para decidir si va arriba o abajo.

## Entre el Vapor y el Bit · fase 3 (el parque y el Invernadero de día)
- **Un estanque se ve solo si la cámara lo mira desde arriba:** con la cámara a la altura de Teo el agua era una tira. Hay que subirla (`y` −260) y compensar con `ty` negativo para que el personaje no se salga por abajo.
- **El reflejo de alguien que corre junto a un vidrio** va a la profundidad del espejo (`2·z_vidrio − z_personaje`) a la misma x, con poca opacidad y recortado por paneles, cada uno algo corrido (vidrios curvos). Se lee de inmediato.
- **Una hilera de un solo tipo de árbol parece papel tapiz:** hay que alternar sauces y árboles redondos con altura y profundidad al azar, también en el reflejo.
- **Los círculos de color desenfocados en primer plano distraen** (parecen manchas de la lente); en primer plano, verdes.
- **Un parque largo necesita un final:** la reja de salida con el escudo de la ciudad cierra el recorrido.
- **Personajes de paso:** un pato que solo dice «Cuac.» (voz de pulso grave, ánimo de sueño) y la respuesta seca de Teo funcionan mejor que un diálogo largo.

## Entre el Vapor y el Bit · fase 4 (la cocina Brasa y Bruma)
- **Lo que entra y sale por una puerta tiene que estar donde mira la cámara.** La cámara no gira; una puerta en la pared lateral, cerca del plano de cámara, queda fuera de cuadro en todos los planos. En la pared del fondo se ve en el general, en el plano medio y en la espera.
- **Personajes sobre muebles:** si están encima de un mostrador se dibujan dentro del callback de ese mueble (`onPass`, `onRange`), después de la caja; si no, la tapa del mueble les tapa los pies.
- **El mobiliario de delante tapa a quien está detrás.** Para ver a Teo en el fogón por encima del pase, la cámara sube (`y` −230) y `ty` muy negativo recentra la imagen: la impresora queda por debajo de sus pies.
- **Las luces aditivas escalan con el zoom.** Un `LGT` de radio `k·PS(z)` cubre toda la pantalla en un primer plano y lava la imagen (neblina rosa de las lámparas). Hay que bajar el alfa o el radio.
- **Llamas con `lighter`:** muchas lenguas superpuestas se queman a blanco. Con alfas de 0,25–0,5 y unas 45 lenguas se lee naranja, azul en la base y amarillo arriba.
- **Las sombras enormes de una llamarada** solo aparecen si los objetos están entre la llama y la pared y lejos de la pared (factor `(z_pared − z_luz)/(z_obj − z_luz)`). Cucharones pegados al azulejo dan sombras del mismo tamaño.
- **Insertos de receta a pantalla completa** (en unidades de pantalla, sin cámara 3D): el detalle de cocina (microgotas con rebote calculado sin estado, espuma con burbujas que crecen y revientan, láminas pintadas una vez) solo se lee de cerca. Un brillo rojo encima del plato negro lo vuelve marrón: la luz de las lámparas va **debajo** del plato y encima solo un `soft-light` suave.
- **Teo se asoma por el borde del inserto** (pixel grande, cortado): mantiene al personaje en los planos de manos sin dibujar manos.
- **Los textos de diálogo largos se salen de la caja:** tres líneas como máximo; recortar la frase.

## Entre el Vapor y el Bit · fases 5 y 6 (el turno en avance rápido y la noche)
- **Avance rápido con cámara fija:** todo es función de t (caos que crece y se limpia, manchas con hora de aparición y de limpieza, torres de platos, serpentina con largo creciente sobre una ruta 3D). Los personajes como **estelas** (tres copias semitransparentes a pocos milisegundos) leen «velocidad» sin animación nueva. Hay que apagarlas antes de que vuelvan los personajes sólidos o se ven duplicados.
- **Apagar una cocina:** cada luz con su interruptor (`power(t)`) y su «clack»; al final, un velo oscuro *encima* de lo pintado y *debajo* de las luces (`LGT`), y lo que queda encendido (matamoscas UV, cartel de SALIDA, displays de los roners) cuenta la hora.
- **Noche sobre un mapa de día:** el mismo parque con un `multiply` azul después de la lista de profundidad y las luces encima (farolas, luciérnagas, el brillo del invernadero). El personaje se vuelve a dibujar a medio alfa encima del velo para que se lea.
- **Un sprite girado gira sobre el 45 % de su altura:** para tumbar a Teo en la cama hay que bajarle el pie (y ≈ altura del colchón − 0,45·alto del sprite) o queda flotando.
- **Las luces aditivas y el zoom, otra vez:** el neón que entra por la ventana lavaba los primeros planos de cian. Se divide el radio y el alfa por el zoom de la cámara.
- **La tela se hornea otra vez para cada gesto:** la caída en la cama es una sábana nueva (reposo sobre el colchón, una esfera que baja y un empujón hacia arriba de los bordes lejanos), así se ve que se infla y se asienta.
- **La noche suena más baja a propósito** (−17 a −19 LUFS frente a −14/−16 del día), pero no menos: grillos, respiración, la nana. Por debajo de −20 se pierde.

## Entre el Vapor y el Bit · correcciones tras el estreno (notas de el director)
- **Otra vez un nombre repetido:** `paintShelf` de la cocina pisó al del estudio y la estantería de libros salió con frascos y platos. Antes de declarar una función, buscar el nombre en todos los módulos (`grep -n "function nombre"`). El build no avisa porque es JavaScript válido.
- **Suelo en trozos = triángulos vacíos:** cada tira de `hplane` es un paralelogramo; si su ancho sale del borde lejano, el cercano se queda corto y entre trozos contiguos aparece un triángulo. Ahora el ancho sale del borde **cercano** (el más largo): los trozos se solapan un poco en vez de abrirse.
- **Una estructura de vidrio necesita sus caras de cierre:** sin testeros en los extremos de las bóvedas ni laterales en el pabellón que sobresale, se ve hueca. Detrás del vidrio va siempre algo: follaje continuo en el techo, con claros que se abren poco a poco y nunca de golpe.
- **Una calle necesita vida, no solo fachadas:** calzada con tráfico (taxis, coches, furgonetas y autobús con marcas del mundo), vecinos que caminan y otros que esperan y miran pasar al protagonista. El vapor solo sale de donde tiene sentido: alcantarillas y registros, no de las fachadas.
- **Un sprite reflejado refleja también sus rótulos** («IXAT»). Los vehículos que miran a la derecha se pintan ya reflejados, con los textos y logos devueltos a su sentido.
- **Toda tienda que se usa necesita su puerta** (y si se entra por ella, que se vea dónde está).
- **La caja de diálogo admite tres líneas:** si el texto es más largo, sube como en los RPG. Aun así, mejor partir las frases largas en dos cajas.

## Interiores detrás de las ventanas (issue #1, banco en la calle Almagre)
- **No hace falta fingir:** el *interior mapping* de los juegos calcula en un shader qué pared «golpearía» cada píxel porque no hay geometría. Con nuestra cámara 3D basta poner la caja de la habitación detrás del vidrio y proyectarla con `PJ`. Perspectiva exacta, código que ya existía.
- **Dibujar el interior antes que la fachada,** con el vidrio troquelado en el sprite de la fachada: los hierros, marcos, aires acondicionados y macetas quedan delante sin ordenar nada. Troquelar **después** de pintar el marco pero **antes** de la escalera de incendios.
- **Recortar cada ventana a su hueco:** las cajas de habitaciones vecinas se solapan en pantalla, y sin recorte la pared de una se pinta en el hueco de la otra. Y solo se dibujan las caras que miran a la cámara (pared izquierda si `CAM.x > x0`, techo si `CAM.y > techo`…).
- **De día una ventana es oscura y refleja; de noche, al revés.** Interiores claros de día se ven falsos al instante.
- **El velo de noche tapaba el detalle de las encendidas:** sumarles luz uniforme encima las volvía rectángulos planos. Funciona dejarlas fuera del velo (`interiorNightVeil` con `evenodd`) y poner solo el brillo hacia fuera en la capa `LGF`.
- **La luz de un monitor en la capa `LGF` se veía fuera de la ventana** (rectángulos azules flotando en la pared): esa capa no tiene recorte ni la tapa la fachada. Lo que está dentro de la habitación se ilumina dentro del recorte; a `LGF` solo va lo que sale por la ventana.
- **Tamaño real en pantalla:** con la cámara de la película, una ventana mide unos 65 px a 1080p. El nivel completo empieza en 54 px; en planos abiertos (zoom 0,5) bajan a ~38 px y pasan a tarjeta sin que se note.
- **Coste:** ~3 ms con 30 ventanas completas (CPU); tarjeta 1,1 ms con 48; plano 0,8 ms. La calle en sí cuesta 40–50 ms en CPU: los interiores no son el problema.
- **Comprobar que una película no cambió** tras tocar un módulo compartido: renderizar los mismos instantes con el HTML publicado y con el reconstruido, y comparar píxel a píxel (aquí, diferencia cero).

## Fachadas con volumen y tiendas (banco en la calle Almagre)
- **Lo que vende el volumen son las sombras, no las caras.** Una cornisa de 40 cm vista de frente es una franja; su sombra barrida hacia abajo en la pared es lo que la despega. Todas las sombras de un edificio van en un solo `Path2D` con el mismo vector de sol y se pintan con un único `fill`.
- **Retranquear solo hacia atrás.** Con la acera fija, un edificio adelantado se come la acera; uno atrasado solo pide alargar la acera (`floorFx`) y deja ver la esquina del vecino, que es justo lo que quita el efecto cartón.
- **Las escaleras de incendios como losas se ven negras desde abajo.** La plataforma es una reja: un canto delgado delante y barras hacia la pared. Todo el hierro va en un solo trazo, y su sombra es el mismo trazo proyectado en la pared.
- **El velo de noche y lo que cuelga delante de lo encendido:** si el escaparate queda entero fuera del velo, el toldo se ve claro a medias. El rectángulo encendido empieza bajo el faldón.
- **Escalones que se solapan en volumen se pintan mal** por mucho que se ordenen: cada escalón ocupa solo su franja de profundidad y se pintan de la pared hacia fuera.
- **Variedad con baraja:** las tiendas salen de una baraja mezclada con la semilla (todas antes de repetir). Elegirlas al azar daba cuatro lavanderías en una manzana.
- **La gramática de estilos funciona mejor que el azar total:** cada estilo fija pisos, altura de piso, tamaño de ventana, cornisa y elementos propios; el azar solo elige dentro.
- **Lo caro de la calle no eran las fachadas:** al medir por `put`, los coches de noche costaban ~28 ms del cuadro en CPU. Hay que medir por pieza antes de optimizar lo que parece caro.
- **Un velo de noche con huecos tiene que ir en su sitio de la profundidad** (visto en un iPhone): con un solo velo al final del cuadro, un coche que pasaba delante de un escaparate encendido quedaba sin velo justo en ese rectángulo, y el brillo de la ventana le caía encima. Parecía una capa de papel con luz. Se arregla cortando en dos capas: el fondo recibe el velo con huecos y la luz de las ventanas; el primer plano, el mismo velo (multiplicar y luego `destination-in` con su propio alfa) por encima. La luz que sale de un escaparate a la acera va con el fondo (`LGF` antes del primer plano), no encima de los coches.
- **Desde arriba se acaba el decorado:** la manzana tiene 9 m de fondo (`FAC.DEEP`) y detrás no hay nada. Vale para la cámara de calle; un plano cenital necesita la manzana de atrás.

## ¡Tiembla, Fermín! (terror en Almagre, 7:12)
- **Interiores de verdad desde fuera:** cada sala de la mansión es un mapa completo con sus coordenadas propias (z = 0 es la pared de la fachada). Desde fuera se dibuja la misma sala con la cámara desplazada (`CAM − desplazamiento de la sala`), con su propia lista de profundidad, y se recorta a la unión de sus ventanas. Lo que se ve por la ventana es la sala real con quien esté dentro en ese instante (Evaristo leyendo, Pituca cruzando la galería, al amanecer los fantasmas que saludan).
- **Paredes que se alejan sin dientes:** una tira paralelogramo recortada al cuadrilátero deja escalones en la base. Funciona mapear cada tira con dos triángulos (transformación afín exacta por triángulo) y solapar las tiras un 30 %. Primero se pinta la tira entera con el triángulo de abajo; luego el de arriba encima.
- **Las tiras, iguales en pantalla, no en el mundo:** con tiras de 9 unidades había hasta 440 recortes por pared y picos de 200–500 ms por cuadro. El reparto en pantalla es `f = s·dA / (dB − s·(dB − dA))`, con dA y dB las distancias de los extremos a la cámara. Con eso bastan tiras de ~26 unidades (máximo 80) y no se ve la diferencia.
- **Los picos de un cuadro en Chrome sin GPU pueden ser falsos:** el lienzo acumula órdenes y las rasteriza de golpe (todo el tiempo cae en `restore`). Para medir de verdad hay que forzar el rasterizado con `getImageData(0, 0, 1, 1)` tras cada fase. La media real era de 25–50 ms.
- **Encuadrar al personaje, no la sala:** con `PS = FOC·zoom/d`, a 270 cm un flan de 1 m mide 500 unidades y los pies caen fuera del cuadro aunque la cámara «mire» al sitio correcto. Así salieron más de la mitad de los planos de la primera versión. La regla es `encuadre(x, z, d, {ys, sy, cy})`: la cámara se pone a distancia `d` y `ty` se calcula para que el punto `ys` del sujeto quede a la altura `sy` de la pantalla.
- **Lo que queda detrás de la cámara no se dibuja:** `PS` limita la distancia a 6 cm, así que una verja detrás del objetivo se agranda hasta tapar medio cuadro de negro. `bill` ya descarta lo que está detrás; las cajas y trazos propios (`facBox`, verjas) necesitan su propia comprobación.
- **Un objeto entre la cámara y el personaje en un primer plano** (el globo terráqueo de la biblioteca) se resuelve acercando la cámara más allá del objeto y bajando el zoom para conservar la escala.
- **Velo de noche con agujeros:** un velo multiplicado a media resolución con huecos `destination-out`. Los huecos son la linterna (un rayo contra las superficies de la sala, que proyecta una elipse), la luna (cada cristal proyectado en la dirección de la luz sobre suelo y paredes), las velas y el brillo de los fantasmas. La escena se pinta normal y la oscuridad se recorta encima.
- **Espejo de agua sin segundo motor:** se redefine `T0` para voltear alrededor de la línea del agua y se refleja `CAM.y`. La misma función de la sala dibuja el reflejo (`mirrorScene`).
- **Cámara lenta como función del tiempo:** `phys(t)` convierte el tiempo de la película en tiempo físico (más lento dentro de la ventana). El sonido usa la inversa (`real9`) para caer justo en el chapuzón.
- **Un personaje cómico que da miedo:** al piano le bastan la tapa como mandíbula (abierta solo ⅔, con el interior oscuro en degradado) y los colmillos dibujados *después* de la tapa. Con la tapa abierta del todo y roja se leía como una losa.
- **El retrato del cuadro de diálogo necesita `faceRect`:** sin él, el fantasma entero no cabía en la caja.
- **Una línea de diálogo lenta (`agotado`, 7 letras por segundo) tapa la siguiente:** comprueba `t + tw < siguiente − 0,35` para todas las líneas tras `dlgPrep`, y recorta `end` a la siguiente.
- **Correcciones tras el estreno (capturas de el director):**
  - el ventanal redondo de la torre dejaba ver el tejado de atrás: la sala de la torre se pintaba antes que el tejado. Las salas que asoman por encima de otras cubiertas se dibujan dentro del `put` de su muro;
  - el hueco negro de una puerta lateral (`doorX`) se pintaba sobre la pared: todo lo que hay «detrás» de un vano se recorta al vano (`clip3`);
  - Fermín pasaba por detrás de Severino y parecía flotar sobre él: dos personajes que se cruzan necesitan separación en x, y aquí es más natural que uno se aparte;
  - los churretes de la piedra eran rectángulos y se leían como barras: mejor cuñas finas y de poco alfa;
  - un piano negro en una casa a oscuras solo se veía como dientes flotando: le hace falta su propio halo en el velo de noche y un barniz con más reflejo;
  - una manta rectangular con una cabeza encima parece un error; una capucha con un hueco para los ojos cuenta lo mismo (tiene miedo) y se lee al instante.
- **Película → MP4 (`herramientas/video.py`):**
  - no se graba la pantalla: se llama a `drawFrame(t)` en cada tiempo exacto y se toma `cv.toDataURL('image/jpeg')`, así sale sin tirones aunque el ordenador sea lento;
  - el audio sale de `__renderSong` (sin conexión) a 48 kHz;
  - se trabaja en tramos paralelos (un navegador por tramo, medio segundo de calentamiento antes del primer fotograma) y se unen con el `concat` de ffmpeg sin recodificar;
  - el lienzo se fija a la medida pedida reemplazando `resize`, sin el tope de 1080p del reproductor;
  - el bucle `requestAnimationFrame` queda en reposo con `READY = false`.
  - **«Se queda en el 100 %»**: la barra contaba solo fotogramas y el sonido seguía renderizándose sin aviso.
    - El coste de `__renderSong` crece con el cuadrado de la duración: 30 s tardan 2,6 s, 60 s tardan 16 s y 120 s tardan 56 s. Una película de 7 min de una vez son unos 12 min.
    - Ahora se renderiza en tramos de 30 s con 12 s de colchón previo, para que las notas que empezaron antes sigan sonando, y las uniones se funden en 50 ms: 2,5 min en total, sin chasquidos y con el mismo LUFS.
    - Una tarea larga sin fotogramas que contar tiene que decir en qué fase está («Imagen lista ✓ · terminando el sonido (tramo 3 de 15)», «Uniendo imagen y sonido…»).
    - El ffmpeg final lleva `-nostdin` y su error se muestra en vez de esperar en silencio.
- **Una herramienta para todos necesita ventana y lanzador:**
  - `convertir-a-mp4.pyw` (Tkinter, que viene con Python en Windows y Mac) maneja a `video.py` desde un hilo aparte y se comunica por una cola: Tk solo se toca desde su propio hilo;
  - el ffmpeg puede venir con `imageio-ffmpeg`, y así no hay que configurar el PATH;
  - si `pip` falla sin permisos de administrador, se reintenta con `--user`;
  - los lanzadores de doble clic (`.bat`, `.command`, `.sh`) abren python.org si falta Python;
  - en Windows se usa `pythonw`/`pyw` y `CREATE_NO_WINDOW` para que ffmpeg no abra consolas negras;
  - `.gitattributes` fija CRLF para los `.bat`.

## Almagre Studios · imágenes del canal (banner y perfil)
- **El banner de YouTube es una película de un fotograma:**
  - se reutiliza la calle Almagre (fachadas con volumen y noche por capas) y se exporta con el mismo método que `video.py`: el lienzo a la medida exacta y `cv.toDataURL('image/png')`;
  - todo lo importante (letrero y reparto) va en la zona segura de 1546×423 del centro;
  - `?guias=1` la marca para revisar.
- **Quitar piezas de un mapa ajeno sin tocarlo:** `put` es `const`, pero `DLIST` es `let`. Una subclase de `Array` cuyo `push` descarta ciertas profundidades (el bordillo, z 250/410/420) deja fuera los parquímetros y los postes, y `flush()` la sustituye por una lista normal.
- **Un letrero de píxeles se mide por las dos cotas:** la escala de la letra sale del mínimo entre lo que cabe a lo ancho y lo que cabe a lo alto, o el subtítulo pisa las bombillas.
- **Foto de perfil:** se ve como un círculo de ~98 px. Una sola letra grande (Playfair, la de los títulos) con un personaje asomando se lee; un texto pequeño («STUDIOS») no, y se quita.

## ¿Para llevar? (comedia romántica en Molienda, 5:34)
- **Una semana de mañanas con la misma coreografía:** una sola función `teoRush(t, campanilla, o)` hace la visita entera (entra, derrapa, espera, salta al mostrador, coge el vaso, se va). Cada día cambia solo sus opciones: `wet` derrapa más y gotea, `noStop` no se para, `walk` entra caminando con la bandeja. Así los chistes cambian y el ritmo de la visita queda reconocible, que es parte del chiste.
- **Un mapa prestado con opciones en vez de tiempos fijos:** el café de la película original tenía a Iván y los sustos de los clientes clavados a sus segundos. La copia (`10_molienda.js`) los recibe como opciones (`ivan`, `startle`, `custo`, `viewTint`, `rain`, `bulbs`, `outside`) y sirve para seis días distintos.
- **La luz del día sin reconstruir el acabado:** `postFx` guarda su lienzo según el tono; cambiar de tono en cada día lo reconstruye en cada corte y en las cortinillas dos veces por cuadro. El café usa siempre el mismo tono y cada día pone encima un `multiply` y un `screen` baratos (`grade`).
- **`ctx.addPath` no existe:** solo `Path2D.addPath`. Para recortar varios huecos (los ventanales con lluvia) se juntan en un `Path2D` y se hace `ctx.clip(path)`.
- **Encuadrar a quien está sobre el mostrador:** el sprite tiene filas vacías arriba, así que el centro visible de Valeria está unos 20 cm por debajo de su centro teórico. Con `fr(x, z, zoom, yc, sy)` se encuadra el centro visible (y = −130), no el del sprite. El plano a dos (Teo en el suelo, Valeria arriba) necesita `ty` negativo para que no se corten los pies de Teo.
- **Lo que tapa al personaje está en el eje de la cámara:** la mesa con portátil del primer plano (x 520, z 300) quedaba justo entre la cámara e Iván. Se quita de la lista de clientes en lugar de mover la cámara en cada plano.
- **Los postes y parquímetros del primer plano de la calle se repiten cada 380 y 1300 cm:** para un plano corto de Teo parado, se elige su x de modo que la cámara caiga entre dos parquímetros y lejos de un poste.
- **Un texto que el público lee y el personaje no oye:** el miércoles, la confesión sale en la caja de diálogo mientras el molinillo y el vapor tapan los bleeps (volumen ×0,18 en esa ventana) y dos letreros gigantes tiemblan encima. El chiste se entiende sin explicarlo.
- **Las pistas vuelven como insertos:** los mismos insertos de la semana (la espuma, el vaso corrido, la galleta) se reutilizan el viernes con otra luz (`dried`, `grade` azul). Cuesta cero y hace que la deducción de Teo se vea.
- **Limitador suave en el motor:** el compresor (ataque de 4 ms, con ganancia de compensación automática) dejaba pasar picos de bombo y golpes que llegaban a 1,0. Un `WaveShaper` detrás, recto hasta 0,8 y con rodilla `tanh` hasta 0,99, quita la saturación sin cambiar el volumen (−15 LUFS de día). Con sobremuestreo `2x` los filtros volvían a pasar de 1,0: va sin sobremuestreo.
- **Medir dónde satura antes de bajar instrumentos:** el pico por segundo engaña; hubo que contar muestras. En 6 s de prisa solo 4 muestras tocaban el techo.

## Licencia para graznar (espías en Almagre, 6:06)
- **Personajes nuevos sin dibujar de cero:** Ramiro agente es el pato de siempre con opciones (`spy` cambia los colores del cuerpo por los de la gabardina y le pone la fedora en las filas vacías de arriba; `feet`, `step`, `kick`, `chop`, `shades`, `nohat`). Los becarios salen del constructor de NPC (`npcDef`) con un `extra` que pinta la cinta, la corbata y la diadema. El Doctor Beige se construye por código (rectángulos, juntas, ojos, monóculo, bigote) en lugar de con una cuadrícula a mano: así sus variantes (`laugh`, `point`, `party`) son dos líneas cada una.
- **Un «render 3D» a partir de un sprite pixel:** se agranda el cuadro ×8 con suavizado y se desenfoca una vez en la carga; con un umbral en el alfa queda una silueta lisa. Encima, `source-atop` con un degradado de estudio (luz arriba a la izquierda), un brillo especular, un borde oscuro radial y oclusión abajo. Sin cara ni píxeles se lee como un objeto de plastilina gris. La transición (`zapDraw`) funde los dos y pasa una barra de luz por encima; al revés, en arcoíris.
- **`pxFoot` devuelve píxeles de dispositivo; `PJ`, unidades de pantalla:** mezclarlos dentro de un `put` (que dibuja con la transformación del mundo) manda las líneas al otro lado del cuadro. La estela del pato salía cruzando la pantalla. Dentro de `put`, todo con `PJ`; con `setTransform(1,0,0,1,0,0)`, todo con `pxFoot` o `toPx(PJ())`.
- **Un ayudante de texto no debe llamar a `T0()`:** si lo hace, el dibujo en píxeles que lo llama sigue con la transformación del mundo y todo lo que viene detrás se desplaza medio cuadro (el inserto de la consola salía corrido). Los ayudantes de texto restauran su propio estado; el `T0()` va al final del inserto.
- **Colar personajes en un mapa ajeno sin tocarlo:** `drawParque` no tiene gancho de `items`, pero `put` antes de llamarlo funciona: la lista de profundidad no se vacía hasta su `flush()`. Para la noche, la copia de `parkNightPost` tiene un gancho (`PARK_AFTER`) que vuelve a pintar a los personajes por encima del velo, como la película original hacía con Teo.
- **Las cosas de oficina a escala de sus empleados:** con cajas de 63 cm, las mamparas de 75 cm las tapaban enteras. Todo el decorado de la guarida es bajito (mesas a 46 cm, mamparas a 50) y así se ven las cabezas sobre los cubículos.
- **Una película que vive en voz baja** (noche, mar, oficina) se queda en −17 LUFS con el volumen del motor. `AU.vol` se puede subir por película en `audioInit` (2,5 aquí): el limitador nuevo aguanta los picos.

## Frecuencia Medialuna (drama en Rejilla y Almagre, 6:28)
- **Un comienzo triste se cuenta con un número:** el contador de oyentes en cero aparece primero pequeño en la pared, luego a pantalla completa (`contadorBig`) mientras Lola sigue animando a nadie. En la segunda mitad, el mismo contador (y el recuadro «OYENTES» del montaje) sube 1 → 37 → 412 → 2048 → 4096. El público entiende el arco sin una línea de diálogo.
- **Rejilla y Almagre son el mismo motor con otra luz:** Rejilla es gris, con becarios clónicos y paraguas, música ahogada desde la calle y un `grade` frío; Almagre reutiliza la calle, el parque y Molienda de películas anteriores. El contraste visual hace la mitad del trabajo emocional.
- **Pocos planos largos en la parte triste:** la cabina tiene un plano general y un plano medio de Lola, la lluvia sube con `rainScreen` y el pop se ahoga (`muffle`) en cuanto sale a la calle. Las pausas largas (el «…¿Hay alguien?» del autobús, con 1 s de silencio) pesan más que cualquier efecto.
- **Personajes pequeños en un decorado de adultos se pierden:** Lola mide unos 60 cm y en la cabina quedaba diminuta tras la mesa. El taburete sube (y 46), la mesa baja (−58) y la cámara se acerca; en el autobús, el sprite se dibuja en pantalla con un tamaño fijo (H/62 por celda) en lugar de proyectarlo.
- **Lo que tapa al personaje es otra vez la utilería:** el kit en el tejado y el mostrador del hotel tapaban a Lola y a Doña Paz. Se mueve al personaje (al lado de la caja, Paz más alta y girada), no la cámara.
- **Un letrero de neón debajo de un `grade` pierde la luz:** el «RADIO MEDIALUNA 88.8» se pintaba antes de oscurecer la calle y casi no se leía. Se vuelve a pintar después del `grade`, dentro de `fx`, igual que las luces.
- **Encuadrar la fiesta de la calle:** con la multitud a 6 m (la acera de enfrente del bordillo) los personajes salían como puntos al pie del cuadro. A 3,3–3,8 m, delante de los postes, se leen enteros; la cámara empieza en el letrero, alto, y baja hasta ellos.
- **Fuegos artificiales que se vean:** a z 4000 y con partículas de 3 unidades eran puntitos. Funcionan a z 3000 con 36 chispas, una estela corta por chispa, frenado exponencial (`1 − e^(−2,6a)`), caída cuadrática, parpadeo al final y una luz grande al estallar; un cohete sube medio segundo antes. El sonido usa el mismo `FIRE_N`/`FIRE_DT` y empieza 0,5 s antes, para que el silbido acompañe al cohete y el golpe caiga en el estallido.
- **La personalidad de una locutora famosa, sin copiarla:** el pedido pedía una DJ al estilo de una emisora de un videojuego. Se toma solo el tono (pop entusiasta, muletillas, autoironía: «Literal», «¡Holiii!»), nunca el nombre, las frases ni la emisora.
- **Correcciones tras el estreno (capturas del usuario):**
  - **Desde un tejado no se ve la calle:** la azotea usaba los cartones de la calle con la base en el suelo, así que asomaban portales y escaparates. Ahora la ciudad son dos filas de fachadas del motor (`facadeStreet`) dibujadas con la cámara subida a la altura del tejado (`CAM.y −= 1560` y después se restaura): el pretil tapa los pisos bajos y se ven pisos altos, tejados, depósitos de agua y chimeneas. Como esas filas solo salen de noche, sus texturas se oscurecen una vez en la carga (`nightTex`: `multiply` + `destination-in` para no rellenar los huecos de las ventanas).
  - **La calle de verdad:** la calle Almagre pasa a ser fachadas con volumen e interiores (dos tramos a los lados del hotel, `streetSpan` recorta el último edificio para dejar el hueco). La fachada pintada del hotel lleva sus ventanas troqueladas (`S.wins`) y detrás de cada una hay una habitación (`interiorsOf` + `interiorWindows`); de noche, en la fiesta, todas encendidas: el hotel está completo. El hotel va en la lista de profundidad (`put`), no dibujado directamente, para que los cantos de los vecinos no lo pisen.
  - **Noche por capas también en una película:** el patrón del banco (`put(ZV, nightLayerSplit)` y `nightLayerCompose` al terminar) funciona dentro de `drawCalle`. Lo que debe brillar sobre el velo va a la capa `LGF` (el neón recibe la función de luz como parámetro) o se pinta después del compuesto (el texto del neón, las luces de colores de la fiesta).
  - **Rejilla con interiores de oficina:** bloques `corpo` propios de la película (`Object.assign(FAC_STYLES, …)`), generados sin el azar de estilos de `facadeStreet` (que convierte dos iguales seguidos en ladrillo). Al motor le bastaron cuatro opciones nuevas en `facadeDraw` → `interiorWindow`: `tipo` fijo ('oficina'), `litCol` y `glow` (luz fría en lugar de cálida) y `npc` (por las oficinas pasan becarios, no vecinos de Almagre). Con eso, más coches con faros y reflejos en el asfalto mojado, un letrero de cotizaciones LED, semáforo, paso de cebra, conos de luz bajo la lluvia y balizas rojas, la ciudad gris tiene vida sin dejar de ser gris.
  - **Coches que son cajas no son coches:** un `box3` de 4 m se leía como una losa gris. Un perfil pintado una vez (carrocería, ventanillas, ruedas) y reflejado con `sx` para el otro carril basta.
  - **Ojos «vacíos»:** los vecinos tenían ojos de 2×2 todo negro. Lo típico funciona mejor que inventar: mismo 2×2, con el píxel de arriba a la izquierda blanco. Probé ojos de 3×3 con el brillo en el centro (inquietantes) y de 3×3 con las esquinas redondeadas (raros en la mayoría). Los de Sinergia (`CORP`) conservan los ojos vacíos a propósito.
  - **La pareja baila junta:** Valeria salta del mostrador (un arco en 0,8 s) y bailan frente a frente, con los rebotes en contrafase y ojos de corazón cada cuatro tiempos; corazones de píxeles suben entre los dos (`pxHeart`). En la fiesta de la calle, uno al lado del otro.
  - **Nadie atraviesa los muebles:** Doña Paz cruzaba el mostrador en línea recta. Ahora baja de su escalón, va hasta el extremo, sale por delante y llega al abrazo (`route` con cinco puntos), en un plano abierto que se ve entero.
  - **Un vestíbulo con vida** son objetos con historia: la foto de Paz de niña con su radio, un bordado con su frase («Aquí nadie se queda en la calle»), la cesta de lana con las agujas, un gato que respira y mueve la cola cada siete segundos, el libro de huéspedes, reloj, alfombra, estantería y perchero.
  - **Una capa cara y quieta se guarda:** la ciudad del tejado costaba 50–110 ms sin GPU. Si la cámara no se mueve (casi todos esos planos), se reutiliza la imagen del cuadro anterior y también su brillo en `LGF` (`roofCityLayer`). Los planos fijos bajan a ~3 ms.

## Un alcalde de copa (comedia en Almagre, 6:32) y las zonas compartidas
- **Zonas pensadas para durar:** la plaza, la playa y la reserva no son decorados de una película, sino mapas con su planta escrita en la cabecera y opciones de estado. Así una misma zona sirve para «antes», «durante las obras», «después», la fiesta y la noche:
  - `ren` mezcla dos versiones pintadas en la carga (abandonada y renovada) y decide lo vivo: agua de la fuente, sombrillas, hierbajos, vidrios rotos;
  - un banco propio (`mapas/build.py`) las muestra sin película.
- **Una familia entera con un solo generador:** los Copete son cítricos (`citrusFrame`): radio, color, punta o rabito, sombrero de copa a medida, bigote, perlas, pecas y gorra. Añadir un pariente son cuatro líneas.
- **Un sombrero de 36 píxeles necesita su propio dibujo:** para que pueda volar, chocar y doblarse, el sombrero existe también suelto (`hatPx`/`hatAt`), con el mismo tamaño de celda que el personaje (`pxCell`) y una escala extra para los planos lejanos. El personaje lleva `noHat` para cuando lo pierde.
- **La utilería se mide con el personaje:**
  - Próspero mide 65 cm sin sombrero, así que la barandilla del balcón (70 cm) lo tapaba entero; ahora mide 45 cm;
  - la barrera de SALIDA tiene que apuntar hacia el coche para que la punta dé en la copa.
- **La gente no puede estar dentro de la fuente:** el pueblo de la fiesta estaba colocado dentro del pilón y Próspero lo atravesaba al bajar del balcón. Las rutas rodean la fuente (escalinata, lado, frente) y la multitud se pone delante del anillo de losas.
- **`(x / 50 | 0) % 2` con x negativo da −1:** una pierna «levantada −1» se salía de la cuadrícula y rompía el cuadro. Para fases alternas: `((a % 2) + 2) % 2`.
- **Calle cortada por obras:** para un plano sin tráfico se vacían las listas de coches de `LANES` antes de `drawCalle` y se devuelven después. El bache se coloca entre dos parquímetros y lejos de los postes del primer plano.
- **Personajes en el decorado de un mapa ajeno:** el parque infantil se mete con `put` antes de `drawParque` (su `flush` aún no ha pasado), así se ordena en profundidad con el parque.
- **La pantalla de píxeles no tiene comillas «»:** salían como «?». En los diálogos van sin comillas.

## Solo se nada dos veces (espías en Almagre, 6:06)
- **Una secuela crece con lo que ya existe:** el cuartel, la utilería, los títulos y la partitura de *Licencia para graznar*, la utilería de *Un alcalde de copa* y la plaza y la playa compartidas entran tal cual en `build.py`. Lo nuevo son cinco cosas: el Barón Secamanos, el Monte Toalla (fuera, el borde del cráter y la cueva), el carrito de helados, el patín-pato y la marea de la playa.
- **Busca los nombres antes de declararlos, también los cortos:** `ellP` (de `00_wc`) y `TT` (el reloj del reproductor) ya existían, y `node --check` los cazó. El buscador de duplicados ahora entiende `let a = 0, b = 1` en una línea.
- **Pantallas de otra película sin copiarla:** `cuScreen` acepta una función `(g, w, h, t)` en lugar del nombre de un modo. El cuartel de *Graznar* enseña los niveles de agua, la ficha del Barón y una cámara de la playa sin tocar su escena.
- **Una opción nueva en una zona compartida:** la playa tiene `o.tide` (0…1): la orilla, la arena mojada, el mar y las crestas se desplazan juntas hasta 36 m, y el fondo al aire se llena de charcas, estrellas y peces que saltan. No cambia nada si no se usa.
- **La barandilla del paseo corta a los personajes de la arena:** con la cámara en z 0, la barandilla (z 410) cruza el cuadro justo a la altura del carrito. En la arena se encuadra con la cámara adelantada pasado el paseo (`frz(…, cz = 440)`).
- **Mirar dentro de un cráter con una cámara que no se inclina:** desde el borde, la repisa tapa el lago (la línea de visión al agua pasa por debajo del canto). Hay que subir la cámara: si el lago está a una profundidad D, a una distancia dz_L, y el canto a dz_E, la altura h sobre la repisa tiene que cumplir h > D · dz_E / (dz_L − dz_E). Con h = 6 m, zoom 0,7 y `ty` −590 se ven la repisa, los personajes y el lago a la vez.
- **El zoom depende de la profundidad:** en la cueva (z 1300–2600) los zooms que valían para un cuarto (z 700) dejaban a los becarios del tamaño de una miga. Regla rápida para un plano medio de un personaje de 65 cm: zoom ≈ z / 250.
- **Un personaje girado 90° cambia de altura de boca:** el Barón apunta con la boquilla girándose sobre el centro del sprite (pivote a 0,45 de su alto), así que para «ponerse delante de la boquilla» tiene que bajar casi al suelo y el pato acercarse a menos de un metro.
- **Los picos de varios cientos de ms en Chromium sin pantalla no siempre son tuyos:** el render por software vuelca el lienzo cada pocos cuadros. Se mide el coste real forzando el volcado en cada cuadro (`ctx.getImageData(0, 0, 1, 1)`) y se compara con la película anterior antes de tocar el motor: aquí salió entre 3 y 39 ms de media, como *Un alcalde de copa*.
- **Un rótulo de hora y un diálogo arriba se pisan:** si el personaje que habla está en la mitad baja, su caja sube al mismo sitio que el rótulo. Se acorta el rótulo o se retrasa la primera frase de la escena.

## ¡Tic, tac, talento! (gala en el Teatro Principal, 6:52)
- **Un sitio para muchos números:** la gala necesitaba un escenario que cambiara ocho veces sin pintar ocho decorados. El Teatro Principal es una zona compartida (`mapas/src/40_teatro.js`) con tres vistas, la sala (`drawTeatro`), la platea vista desde el escenario (`drawPlatea`) y las bambalinas (`drawBastidores`), y una caja de efectos (cañón de seguimiento, cabezas móviles, láseres, bola de espejos, confeti, chispas frías, llamaradas, humo, serpentinas). Cada número es una combinación de opciones, más su pantalla LED (`teScreen`: logo, llamas, corazón, luna, dojo, disco, jardín, ecualizador, reloj o una función).
- **La oscuridad de la sala es un velo con agujeros:** se dibuja todo con luz y al final se oscurece con un velo a media resolución que tiene agujeros donde hay luz (`teHole`, `teHoleRect`): el escenario, los charcos de los focos, las candilejas, las lamparitas del foso. Así un mismo decorado sirve para «luces de sala», «apagón» y «solo el cañón».
- **La capa de luz va antes que el velo:** `lightsComp(0)` se compone en «screen» sobre todo el cuadro, butacas incluidas. Detrás del velo dejaba un resplandor lechoso sobre el público. Puesta antes, la oscuridad también apaga el resplandor y solo queda luz donde hay agujeros.
- **El humo va en la cola por profundidad:** pintado después de `flush()`, el humo del escenario quedaba encima de las cabezas de la primera fila. Con `put(z, …)` se mezcla con los personajes del escenario y queda detrás del público.
- **Un foco detrás de la cámara blanquea la pantalla:** el cañón de seguimiento sale de la cabina, detrás del público. Recortado a 40 u de la cámara, su boca tenía el ancho de toda la pantalla y el brillo máximo. Ahora el haz empieza 300 u delante de la cámara, con el ancho y el brillo que tiene en ese punto, y sin el destello de la lente.
- **Para ver el número, la cámara se sienta en el pasillo:** desde la fila 0, al acercar el zoom, las cabezas del patio tapaban medio escenario. Los planos de escenario usan `frc`, que es `frz` con la cámara en z 1000 y el zoom compensado (`zoom · (z − cz) / z`) para que el artista mida lo mismo. Los planos generales siguen detrás del público, porque las siluetas son parte del ambiente.
- **Busca cuando algo «se ve raro», no ajustes a ciegas:** para la niebla lechosa se anuló una función cada vez (`window[n] = () => {}`) y se compararon las capturas. En dos pasadas salió el culpable (`lightsComp`, luego `bill` del humo). Lo mismo sirve para el rendimiento: quitando funciones se vio que el humo costaba unos 25 ms en los planos cerrados (16 sprites gigantes, ahora 10).
- **Si el presentador está en el plano, tiene que estar en el decorado:** el plano de Severino («Haga lo que mejor sabe hacer») apuntaba a su atril, pero la escena de Fermín no lo dibujaba (`noHost`). `hostAt` lo deja en el atril hasta esa frase.
- **El jurado detrás de su mesa:** a 66 cm del suelo solo asomaban los ojos por encima del tablero; a 92 cm se ven las caras y las paletas.
- **Un comentario de línea en medio de una línea larga se come el resto:** al añadir `// …` al final de una sentencia que seguía en la misma línea (`… ; if (u1 >= 1) return null; …}`), el resto quedó comentado y el build falló con «Unexpected end of input». En este código de líneas largas, los comentarios van en su propia línea.
- **Con muchos préstamos, algo choca:** `45_reparto` de *¡Tiembla, Fermín!* chocaba con las utilidades de *Graznar*, así que no se tomó y `trem` se redefinió aquí. La canción de Lola se copió como `songL` porque la partitura de *Medialuna* chocaba con la de *Graznar*. Con muchos préstamos, el buscador de duplicados se pasa sobre el conjunto real de módulos antes de construir.
- **Los huecos de una zona prestada se limpian cada cuadro:** `ghostGlow`, `candleFlame` y `drawPiano` abren agujeros en `NOX`, el velo de *¡Tiembla, Fermín!*. En el teatro nadie los gastaba y la lista crecía sin fin. `noxBegin()` al empezar cada cuadro la vacía.

## Algo que traer (trama y subtrama en Almagre, 7:18)
- **Una trama principal y una subtrama que se cruzan una sola vez:**
  - la semana de Tito es la línea larga; el Expediente A.G.U.A. es un microcapítulo con cortinilla propia de entrada y de salida («Mientras tanto…», «Mientras tanto, en la Ribera…»), música propia (el tema de Ramiro) y su propio clímax;
  - el cruce visible es un chiste: la persecución pasa justo por detrás de Tito y él no se entera;
  - el cruce que importa es un objeto: el tarro que Tito suelta al saltar del porche baja por el río y Ramiro lo encuentra a la mañana siguiente. En la feria se lo devuelve. Sin ese tarro, las dos tramas solo comparten pueblo.
- **La pérdida no tiene culpable:** la tormenta es solo una tormenta. Ramiro no la provoca. Si el héroe de la subtrama causara la desgracia, el final feliz quedaría amargo.
- **Un personaje-recipiente cuenta la historia:** Tito es una cesta, así que «llegar con las manos vacías» se ve. La opción `fill` (ciruelas, pan, lana, tarro, todo) cambia lo que asoma por la boca, y en la feria la cesta se llena un regalo detrás de otro. La boca vacía tiene que verse oscura por dentro o parece una cesta cerrada.
- **El trenzado se come la cara:** en un sprite con textura fuerte (mimbre), los ojos de 2×3 se pierden. Se pinta una placa lisa debajo de la cara antes de los ojos.
- **Una zona compartida con estados:** La Ribera (`mapas/src/50_ribera.js`) sirve para el amanecer con niebla, el mediodía, el atardecer de los farolillos, la tormenta con crecida, la mañana gris con barro, la obra y la noche final. Sus opciones son `hour`, `storm`, `flood`, `house` y `build`. La casita está hecha de geometría viva (pilotes, tarima, paredes, hastial, tejado, porche, escalera), así que se puede arrastrar río abajo, romper y volver a levantar por fases.
- **Lo que brilla va después de la noche:** con un tinte de noche multiplicado, los farolillos y las ventanas encendidas se apagan con todo lo demás. Se guardan en una lista (`ORX.emit`) y se vuelven a pintar después del tinte. Si algo se dibuja girado (la casa a la deriva), su luz se pinta en el momento, porque la lista no conoce el giro.
- **Un farolillo encendido sigue siendo de su color:** si el cuerpo se aclara hacia blanco, todos parecen bombillas iguales. El brillo es un degradado del propio color y el halo de luz lleva ese color.
- **Las contraventanas cerradas tapan la luz:** la luz de la ventana se pinta después del tinte, encima de las contraventanas. Hay que bajarla con `shut`.
- **El orden en la lista para quien está encima de algo:** la cama se pone en la lista por su fondo (`z1`) para que Tito, tumbado encima, se dibuje después. Quien está subido a una escalera se ordena con otra z (`actor(…, { zs })`), porque los peldaños tienen el frente delante.
- **Un comentario de línea al final de una línea larga se come el resto, otra vez:** el comentario se puso detrás de `put(…, () => { const B = CSI.BED;` y comentó la cama entera. El build no falla, porque la función sigue cerrando en otra línea. Lo cazó la captura: la cama no estaba. Los comentarios van en su propia línea.
- **Las barandillas, a la altura del personaje:** con Tito de 75 cm, una barandilla de 80 cm le cruza la cara en todos los planos del porche; a 45 cm se le ve. La escala de la utilería es la del elenco, no la de una casa real.
- **El primer plano tiene que caber por debajo de la caja de diálogo:** con dos personajes muy cerca, la caja de arriba tapa al más alto. Para dos personajes de alturas distintas, zoom más bajo y el punto de mira más abajo (`sy` alto).
- **Una cámara alta no se mete en la copa:** `frh` (la cámara a 2,6–5,6 m) es para los planos generales de la Ribera; para un personaje bajo un árbol, la cámara va a la altura de siempre y más lejos, o la copa llena el cuadro.
- **Los bancos de la plaza tapan los puestos:** el patio de la plaza tiene bancos en z 760 y 1300. Los puestos van entre ellos o la cámara se adelanta pasado el banco (`frc` con `cz` 900).
- **Un cambio pequeño en un mapa prestado, sin romper nada:** Molienda tiene ahora `o.noGrinder` (el molinillo robado). Por defecto todo sigue igual en *¿Para llevar?*.
- **El texto de pantalla usa la fuente pixel:** el «…» y las notas musicales no existen en ella (salen como «?»). Se escriben tres puntos y las notas se dibujan a mano.


## El Juramento Roto en Almagre (trilogía en el Cine de Almagre: 6:34, 5:44 y 5:50)
- **Rehacer sin copiar: se queda la forma, cambia la identidad.** De la serie antigua solo quedan la forma de la historia (un juramento de niños, una traición, una deuda, un perdón) y sus motivos (el hilo rojo, el farol del porche, la carta medio quemada). Personajes, casas, escuela, hechizos y nombres son nuevos. Los magos son velas y su magia es su llama: el color de la llama dice la casa y se lee al instante en pixel. Las cuatro casas y la cuarta voz (Ofelia, la que no juró) salen de esa misma regla.
- **Una película dentro de otra:**
  - cada episodio es una función del Cine de Almagre en el Teatro Principal;
  - lo de dentro lleva bandas negras, parpadeo de proyector y rótulos propios (`cineBandas`, `rotuloPeli`);
  - el público corta la película en los momentos fuertes (Tito suelta las palomitas, Fermín se tapa los ojos);
  - cada función abre con un chiste que sigue la historia: Tito se ata un hilo de lana en la segunda y trae cinta verde en la tercera;
  - el final del tercero es una ovación de pie (`cinePlatea` con `cheer` creciente) y el alcalde cierra el ciclo que abrió cortando la cinta.
- **Una trilogía comparte todo menos sus escenas:**
  - `comun/` tiene los decorados, la magia, los insertos, el cine y la música;
  - cada `epN/` tiene solo sus escenas, su partitura y su guion de diálogos;
  - lo que un episodio toma de otro se muda a `comun` (`cartaMundo`, `cinePlatea`, `drawSeq`, `powerDownJ`). El build no avisa de una función que falta: aparece en el barrido como «X is not defined». **Después de mudar algo, se repite el barrido de los tres episodios.**
- **`destination-out` hereda el `fillStyle`:** los arcos del claustro no se recortaban porque el relleno era un degradado que acababa transparente. Antes de recortar: `g.fillStyle = '#000'`.
- **`evenodd` con polígonos que se solapan invierte el recorte:** las ventanas del pueblo se veían a través de la casa. Ahora cada punto de luz se comprueba con `isPointInPath` contra cada polígono que tapa.
- **Lo que queda detrás de la cámara se vuelve gigante:** `PS(z)` limita la distancia a 6 cm, así que una farola detrás de la cámara salía como un rectángulo que llenaba la pantalla. `putz` (el `put` de todos los decorados de Cirial) descarta lo que está a menos de 12 cm, y lo que se dibuja directamente lleva su propia guarda. Ojo: `putz` también descarta las claves simbólicas (`put(1, …)` para «dibujar primero»); esas piezas se dibujan directamente.
- **Lo que brilla después del tinte no sabe de profundidad:** las ventanas y llamas que se repintan después de la noche (`EMIT`) se veían a través de los muros. Cada caso se arregla aparte: una prueba contra el polígono que tapa (las torres detrás de la azotea), un recorte por encima del alero (la Torre Mayor) o dibujar lo lejano antes que lo cercano.
- **Encuadrar por escala de pantalla, no por zoom:**
  - las velas miden unos 90 cm y en los primeros montajes eran puntitos;
  - `fcm(x, z, ps, yc, sy, dx, cz)` fija cuántas unidades de pantalla mide un centímetro a la profundidad del sujeto: 1,2–1,7 para un general, 2,6 para un plano medio, 3,4–4,5 para un primer plano;
  - la cámara queda en `cz`, así que se puede acercar sin que nada de delante tape;
  - antes de un plano a tres, se suma lo que ocupan de punta a punta y se divide el ancho de pantalla entre eso: si sale menos de 1,5, se acercan los personajes o se parte en planos.
- **Un tríptico necesita desplazar cada cámara:** con tres franjas recortadas, la cámara centra al sujeto en el centro de la pantalla entera, así que las franjas de los lados salían vacías. Cada franja lleva `tx = ±W / U / 3`.
- **La luna se desplaza con el `ty` de la cámara como todo lo demás:** en un contrapicado (`ty` grande) la luna a 40 000 cm baja tanto como la casa y queda detrás del tejado. Para verla encima del tejado hay que subirla mucho (y −17 500), y no se ve en los planos normales.
- **En una sala pequeña, las luces se suman en niebla:** la sala Verdín (tres faroles, dos ojos de buey, el fuego y diez ondas del agua) salía lavada de verde. En un interior pequeño se bajan a la mitad el radio y el alfa de cada `LGT`, y se aclara el velo para que los personajes se vean sin tanta luz.
- **La utilería, a la escala del elenco, otra vez:** el pupitre de la biblioteca mide 82 cm y Candela 90, así que el tablero le tapaba la cara. Ahora lee sentada en el suelo, con el libro abierto delante. En un escalón, la huella del escalón tapa a quien se sienta: se dibuja después con `zs` por debajo del frente del escalón.
- **La documentación de un mapa también tiene errores:** el porche decía «escalón y 18 en z 1230» y era z 1150. Si un personaje «se hunde» en un escalón, antes de tocar la cámara hay que mirar la geometría (`box3` de los escalones).
- **Drama para niños sin violencia:** la maldición no apaga a nadie; le quita la magia a quien la atrae. La cerilla de la primavera le devuelve una llama pequeña, sin magia pero suya. El daño se ve como humo, una llama negra y motas de oro, nunca como herida.
- **Verificado:**
  - los tres episodios, sin errores en el barrido cada medio segundo y sin diálogos solapados;
  - audio: 1559, 1337 y 1442 eventos, todos sin fallos;
  - 30–65 ms por cuadro en el render por software;
  - volumen integrado: −15,7 LUFS (I), −16,3 LUFS (II) y −16,1 LUFS (III), con picos por debajo de 0,95.

## ¡Corten! (una película dentro de otra, en el Cine de Almagre, 7:24)
- **Una toma, dos cámaras:**
  - cada toma es una función de su tiempo de acción (`toma1(t, tl, v, o)`) que devuelve `items`, `fx` y la cámara del personaje (`film`);
  - el rodaje la llama con el equipo alrededor, y la película muda del festival la llama con `o.film`, sin equipo, a saltos (`mudoT`) y a otra velocidad (`tl = tl0 + (t − t0) · v`);
  - los gags que solo existen dentro de la película (el calcetín que se mete en el plano, las gotas en la lente) dependen de `o.film`;
  - así la película de Pipa son de verdad las tomas que vimos rodar.
- **Cine mudo sin `ctx.filter`:**
  - `saturation` con gris quita el color;
  - un `multiply` crema da la sepia;
  - el grano es un patrón de ruido pintado una vez y desplazado cada cuadro (`overlay`);
  - encima van rayas, polvo, parpadeo y la viñeta;
  - el iris es un rectángulo con un círculo en `evenodd`;
  - el 4:3 se hace con dos bandas negras.
  - Cuesta casi nada: lo caro sigue siendo el decorado.
- **El cuadro congelado:** se dibuja la escena con el tiempo parado (`tf = min(t, FREEZE)`), el blanco y negro entra poco a poco y el iris se cierra sobre el personaje. Su posición en pantalla se apunta dentro de la propia función de dibujo (`rp = toPx(PJ(...))`), que la lista ejecuta antes de que la escena termine.
- **Una constante en un módulo posterior deja la película colgada en «Preparando…»:** `SPY_R` se definía en `54_tomas.js` y `52_casting.js` la usaba al cargar. El error («Cannot access before initialization») no rompe el build, solo la carga. Las constantes que se usan fuera de una función van en el primer módulo, el de la utilería.
- **`CA` otra vez:** el nombre de la calle de *Vapor y Bit* volvió a chocar. El buscador de duplicados se pasa sobre el conjunto real de módulos antes de la primera captura, y las constantes de escena llevan nombres de dos o tres letras propios de la película (`CAS`, `T1`…`T5`, `FS`, `OV`, `FT`).
- **El equipo de rodaje no puede tapar la acción:** en el plano general del rodaje, la caja de Tito tapaba a Valeria y Teo. El equipo va a los lados y la línea de la cámara a la acción queda libre. En los planos cortos no se dibuja la pértiga, porque cerca de la cámara se convierte en una diagonal enorme.
- **La cámara no puede quedar detrás de un decorado:** para mirar el balcón «desde más cerca» se adelantó la cámara pasada la fuente, y la fuente quedó detrás de ella y salió como manchas gigantes. En la plaza, la cámara se queda delante del pilón (z < 770) y se acerca con la escala (`ps`), no avanzando.
- **Rótulo de día y diálogo a la vez se pisan:** el rótulo de arriba a la izquierda tapaba la caja de diálogo. Cuando una escena empieza hablando, no lleva rótulo, y la información la da la utilería (la claqueta con la escena escrita).
- **Escala del elenco, una vez más:** la mesa del casting mide 30 cm, porque Pipa mide 64.
- **Verificado:**
  - 0 errores en el barrido cada medio segundo;
  - 2123 eventos de audio, todos sin fallos;
  - ningún diálogo solapado;
  - 22–63 ms por cuadro en el render por software (picos de 92 en la tormenta de la película muda).
  - volumen integrado: −14,5 LUFS, con picos por debajo de 0,95. La tormenta y la crisis bajo la lluvia daban −10: la cama de lluvia (.06), el viento (.06) y el soplo de la ráfaga se bajaron a la mitad o menos, y ese tramo quedó en −13/−14. **Una cama de lluvia nunca pasa de .025.**

## Fermín, sin sustos (Almagre y Ciudad Rejilla, 7:50)
- **Un motivo que se cuenta con utilería:**
  - cada susto del prólogo se congela con un sello rojo, «SUSTO Nº 1…4»;
  - en Rejilla, el contador baja a «SUSTOS ESTA SEMANA: 0»;
  - al final vuelve: «SUSTO Nº 5 · Y CONTANDO».
  
  El público entiende el arco sin una palabra. Lo mismo pasa con el temblor (`trem(t, k)`): `k` baja día a día en la rutina, vuelve con el apagón y al final tiembla de risa.
- **El flashback enseña lo que el prólogo cortó:** cada susto se congela en el grito, y en el clímax se ve lo que pasaba justo después (la naranja que le devuelven, la manta, el helado, la risa compartida). Los planos son las mismas escenas con otra `t`, pasados por un `multiply` cálido y una viñeta ovalada (`recuerdoFx`), sin filtros por cuadro.
- **La cámara a 1,5 m no sirve en una oficina de flanes:**
  - `frz`/`ctEnc` fijan la cámara en `y` −150. Con personajes de 55–65 cm y mesas de 56, las mesas tapaban a todos (el becario solo asomaba una raya marrón);
  - `cEnc(x, z, ps, yc, sy, cz, cy)` encuadra igual con la cámara a la altura del elenco (`cy` ≈ −85).
  - El alto real de un sprite son sus filas × `cell` (un becario mide unos 55 cm, aunque `ALTO` diga 90). Para que se vean, se sientan en taburetes.
- **Lo que hay detrás del personaje va a la lista con su `z` del fondo:** el sofá (y la cama de la cápsula) se metían con su `z` delantera, se dibujaban después de Fermín y lo tapaban. Mueble en el que se sienta alguien: `put(zFondo)`.
- **Paredes laterales que empiezan detrás de la cámara dejan triángulos negros:** `vplane` con un extremo detrás del plano cercano se rompe. La pared empieza en `max(Z0, CAM.z + 20)`, con la `u` recortada en proporción.
- **Esconder a alguien no es hundirlo en el suelo:** con `y` negativa, los escondidos detrás de la mesa asomaban los pies por debajo del mantel. Se dejan de dibujar y salen de golpe con un saltito (`hop`). Además, la fuente (50 cm, con chorros) tapaba demasiado; la mesa larga con mantel de 36 cm se lee mucho mejor.
- **En un viaje en pantalla, el autobús mira hacia donde NO corre la carretera:** `carretera()` desplaza las rayas hacia la izquierda, así que el autobús debe mirar a la derecha o parece que va marcha atrás. La barrera de entrada se coloca con la integral del tiempo de carretera (`viajeT`): el autobús frena, se para y arranca sin saltos.
- **Un sprite dibujado después de un fondo «a pantalla completa» siempre queda delante:** las torres sobre las colinas de `carretera()` parecían postes flotando. O se pinta dentro del fondo, o no se pinta. Se quitaron.
- **Apagón en cadena:** `facadeDraw` por edificio con `litP · (1 − off(i))` apaga las ventanas de una en una (cada ventana compara su hash con `litP`). Las torres lejanas cambian a su versión pintada sin luces. Para la luz que vuelve se hace lo mismo al revés, con luz cálida.
- **`CU` ya existía** (`graznar/src/20_cuartel.js`): el buscador de duplicados lo encontró antes del primer build. Quedó en `CM`.
- **En los planos cortos de grupo, el que está cerca de la cámara sale gigante:** Severino, a 1,6 m de la cámara, ocupaba medio cuadro. Los que no hablan se quedan atrás o a los lados.
- **Una película íntima suena baja si no se compensa:**
  - la primera mezcla dio −19,4 LUFS, con la soledad y la fiesta vacía a −27;
  - se subieron la ganancia general (`AU.vol` 4,2) y la música de los tramos tranquilos, y se bajó la de los tramos que ya llegaban al limitador (reencuentro, fiesta, créditos);
  - integrado final: −16,5 LUFS, con picos de 0,95. Los silencios buscados (el chiste con el grillo, la cápsula a oscuras) se quedan en −22/−24.
- **Verificado:**
  - 0 errores en el barrido segundo a segundo;
  - 1492 eventos de audio, todos sin fallos;
  - ningún diálogo solapado;
  - 19–49 ms por cuadro de mediana en el render por software (picos de 76).

## Desde Rejilla con amor (Ramiro Lagos en la Torre Sinergia, 7:32; 8:12 con el duelo)
- **Una regla de mundo que se ve con un solo aparato:** la copiadora con espejo copia a quien escanea; las copias salen grises y, si se mojan o se atascan, se quedan en blanco. Se enseña tres veces antes del clímax (el título con su «(copia)», la copiadora de juguete del cuartel, la copia que sale por la ranura del vestíbulo), y el clímax solo la invierte: el haz rebota en el espejo y la máquina se copia a sí misma hasta atascarse.
- **Copias de un personaje sin dibujarlo dos veces:**
  - `copiaCanvas` pasa el sprite a gris con rayas de tóner, una vez, y se cachea por clave;
  - para los diálogos, `ELENCO.copia` es el mismo personaje con la paleta cambiada a grises. La cara del bocadillo dice quién habla sin texto extra.
- **El alto real manda, otra vez:** Ramiro mide unos 46–50 cm de sprite y Madame Dúplex 96. En la junta y en el tejado se encuadra con `cEnc` a la altura del elenco y se mide cada sprite (filas × `cell`) antes de colocar mesas y consolas.
- **Dos piezas de un mismo mueble, dos `z`:** la máquina de la ranura y el arco del escáner iban en un solo `put` y la máquina tapaba a la copia que salía por la ranura. Se separaron (`maquinaRanura` a `VE.SLOT.z + 50`): cada cosa que algo debe atravesar o rodear tiene su propia `z`.
- **La luz de un aparato lava los primeros planos:** con Ramiro colgado del espejo, el `LGT` del gran escáner, el haz completo y el brillo del espejo lo dejaban blanco. En el primer plano se apaga lo que no cuenta (escáner `dim`, haz reducido a una línea fina hasta el espejo, brillo 0) y se usa un encuadre propio (`hangC`) durante el primer segundo y medio.
- **El que está cerca de la cámara sale gigante (segunda vez):** Lina, junto a la cámara en los planos de Madame Dúplex, ocupaba medio cuadro. En los planos de un personaje, el resto se aparta al lado contrario o se queda atrás.
- **Ventana de autobús de noche:** el brillo del faro hecho con un rectángulo semitransparente se veía como un cristal gris. Un cono con degradado lineal funciona. La cabeza del pasajero se recorta del sprite (filas 0–12) con `cell` más pequeño y se apoya en una tira de caja, en vez de dibujarlo entero y taparlo.
- **El fondo que va «detrás de todo» se pinta antes que todo:** en el tejado, las colinas y la llanura se pintaban después de las torres y las cortaban con una banda verde; y el suelo empezaba demasiado cerca, así que las torres asomaban por debajo. El suelo arranca en `z` −800 y el paisaje se pinta antes de las torres.
- **Choques de nombres encontrados antes de compilar:** `TT` ya existía en el reproductor de Escenarios (quedó `TIT_D`) y `LINA_T` estaba dos veces (quedó `LINA_TJ`). Con 54 módulos concatenados, el buscador de duplicados se pasa antes de cada build.
- **`drawCuartel` espera funciones:** `o.screen` es una función que devuelve `'logo'` o un pintor `(g, w, h)`; pasarle la cadena rompe el plano.
- **Sprites que se leen mal en pequeño:** las pestañas sobre los ojos felices de Madame Dúplex parecían X y su cuerpo, una tostadora. Se rehicieron los ojos (párpado grueso y una sola pestaña) y se le puso una bandeja de papel arriba para que se lea como copiadora. La corbata rosa de Lina parecía una lengua; ahora es pajarita.
- **Medir en dos mitades:** el render de audio de 452 s de un tirón cerró el navegador de prueba a medio camino. En dos tramos de 226 s funciona y da lo mismo: −16,1 y −16,5 LUFS (unos −16,3 en conjunto), picos de 0,949. La parada bajo la lluvia queda en −12 por la lluvia y el tráfico, sin tocar el limitador.
- **Verificado:**
  - 0 errores en el barrido segundo a segundo;
  - 2215 eventos de audio, todos sin fallos;
  - ningún diálogo solapado;
  - hojas de contacto de cada escena revisadas, con los arreglos de arriba comprobados plano a plano.

## Al servicio secreto del estanque (Ramiro Lagos en el Pico Nevado, 10:20)
- **La más larga se planifica en bloques que se verifican por separado:** trece escenas en siete archivos (inicio, subida, huida, fiesta) y cuatro de decorados. Cada bloque se construyó, se fotografió en hoja de contactos y se corrigió antes de pasar al siguiente. Así los errores de un decorado no se descubren al final.
- **Una regla de mundo cotidiana sostiene una película larga:** «un congelador con la puerta abierta no enfría». Se enseña tres veces (la nevera de la Tetera, la cámara frigorífica, la puerta del Profesor), siempre con el mismo objeto (el paraguas de Lina) y con el mismo pitido. El público la reconoce antes que Ramiro.
- **Hielo recortado a una elipse:** el estanque es la nieve en `hplane` y, encima, el hielo con su propia textura dentro de `clip3(anillo)`. El borde blanco es el mismo anillo con `stroke`. Los reflejos de las farolas van dentro del recorte, como manchas alargadas.
- **Lo que queda entre la cámara y la acción la tapa:** bancos, papeleras, arbustos y juncos de la orilla de acá taparon a los personajes en los planos cortos sobre el hielo. Para los planos cortos, la cámara se pone delante del atrezo (`cz` mayor que su `z`), o el atrezo se aparta de las zonas de acción.
- **Plano sin cámara 3D para una ladera:** la persecución se dibuja en coordenadas de pantalla con la pendiente como función (`ladY(X)`), sprites girados con el ángulo (`ladAng`) y capas con paralaje. La primera escala (0,62 unidades/cm) dejaba a Ramiro en el 3 % del alto y los pinos de delante lo tapaban todo; con 1,5, un pino de cada cuatro delante y los perseguidores a menos de 800 cm, la persecución se lee.
- **Un alud no puede ganar a la cámara:** la primera versión crecía con `(t − t0)^1,6` y a los pocos segundos dejaba la pantalla en blanco. Ahora se acerca con una curva acotada (`X − 2000 + u^0,6 · 1600`) y se detiene en la cornisa.
- **Los dibujos «del mundo» dentro de una transformación de pantalla:** `motoNieve` y `munecoNieve` usan `PJ`, así que con una cámara falsa (`camPantalla`: `PS = 1` en `z = FOC`) sirven en planos 2D. Pero `pxDraw` y `pxBlit` dibujan en píxeles absolutos e ignoran la transformación: los jinetes se dibujan aparte, con su posición girada a mano.
- **Personajes helados sin estado:** `heladoCanvas` recolorea el sprite una vez (azul hielo con destellos) y `congelaDraw` funde del normal al helado con `u`. La ola de escarcha es una función de `t` y de `x`, y se deshiela en orden inverso.
- **Nombres que ya existían:** `filmEventsSS`, `placeSS`, `filmBedsSS` y `filmAudioInitSS` eran de *Fermín, sin sustos* (el buscador de duplicados lo vio antes del primer barrido). Quedaron con sufijo `SE`. `drSides` era de un módulo no prestado; en lugar de copiarlo con el mismo nombre se llama `ladosSala`.
- **Bocadillos y rótulos se pisan arriba:** el rótulo de hora va siempre arriba a la izquierda, y la caja de diálogo sube cuando el que habla está abajo. Si coinciden, se tapan. El primer diálogo de una escena con rótulo va después de que el rótulo se vaya, o el rótulo se acorta.
- **Voz lenta para el villano, con cuidado:** el ánimo `lento` (14 letras/s) le da peso al Profesor, pero sus frases largas se pisaban con la siguiente. Las frases largas van en ánimo normal o se acortan.
- **Verificado:**
  - 0 errores en el barrido segundo a segundo de los 620 s;
  - 3333 eventos de audio, todos sin fallos;
  - ningún diálogo solapado;
  - de 2 a 52 ms por cuadro de mediana en el render por software;
  - volumen medido en dos mitades: −16,8 y −15,2 LUFS (unos −16 en conjunto), con picos de 0,949;
  - hojas de contacto de todas las escenas revisadas, con los arreglos de arriba comprobados plano a plano.
- **Las voces no se programan solas (las tres últimas salieron mudas):** `dlgPrep(DLG)` prepara los bleeps en `FILM.bleeps`, pero el reproductor no los toca: la lista de eventos de la película tiene que añadirlos (`for (const b of FILM.bleeps) E.push([b.t, at => bleep(at, b)])`). *Fermín, sin sustos*, *Desde Rejilla con amor* y esta lo habían perdido al copiar la partitura de una película que no hablaba en el bucle de eventos. `__audioTest` no lo detecta (prueba lo que hay, no lo que falta): compara `FILM.bleeps.length` con lo que entra en `FILM.events()`.
- **Los títulos de la serie tienen una forma reconocible:** cuatro fondos de color planos, siluetas en pose, formas del tema que caen y «ALMAGRE STUDIOS PRESENTA» → «RAMIRO LAGOS» → «EN» → el título, sobre el tema de surf con batería y acordes. Las intros de *Desde Rejilla* y de esta se rehicieron así, con la misma duración, para no mover nada detrás. Las siluetas a `H/42` por píxel; a `H/30` tapaban el texto.

## Revisión de calidad de las dos últimas de Ramiro (fase 1)
- **Nada flota: todo nace del suelo.** En el teleférico, los pinos se colocaban a alturas fijas de pantalla y, al subir la cabina, se veían colgados del aire. Ahora cada pino se planta en una ladera, con `gy(x)` como función de la pendiente, y la ladera se dibuja antes que él. Con las cordilleras de fondo pasa lo mismo: tienen que arrancar del horizonte del valle (`H·0,68`), no de una línea suelta.
- **Una sala nueva necesita una idea propia.** Repetir la recepción con otro rótulo no basta: el público lo ve. El salón del Profesor tiene un ventanal en arco que mete luz en el suelo y haces de aire con polvo, columnas que se reflejan en el hielo pulido (`pxReflect`) y estandartes que ondean con `t`.
- **La velocidad se ve en lo que pasa por delante.** Si la cámara sigue a los personajes, la bajada parece lenta aunque vayan deprisa. Se nota la velocidad con:
  - una capa delante con paralaje mayor que 1 (pinos desenfocados una sola vez con `sprBlur`);
  - líneas de velocidad;
  - perseguidores más pegados.
- **El protagonista habla.** Las últimas películas dejaban a Ramiro en «Cuac» y él perdía carácter. Una o dos frases secas por escena, con el pico moviéndose (`hablaPico` lee el tiempo y la duración de cada línea del diálogo), lo devuelven al tono de *Licencia para graznar*.
- **La acción que promete la intro tiene que estar en la película.** La intro de *Desde Rejilla* enseñaba a Ramiro contra su copia, pero no había duelo. Se añadieron 40 s de duelo en el tejado y se desplazó todo lo de detrás:
  - el desplazamiento se hizo con un guion sobre los números decimales `≥ 350` de los cuatro archivos afectados;
  - los enteros sueltos (`win(t, 357, 361)`, `seg(t, 398 + …)`) se escaparon y hubo que buscarlos aparte;
  - las ventanas que cruzaban el punto de corte (`win(t, 349, 357)` → `349–397`) se estiraron y hubo que partirlas a mano.

  Escribe los tiempos como constantes de la escena (`DUE.HITS`, `TS.SHOTS`) y no como números sueltos: así se mueven solos.
- **Un duelo en espejo se escribe una vez.** La copia es la misma coreografía reflejada en un centro: `xCopia = 2·centro − xRamiro`. Los golpes se definen como una lista de instantes, y en cada uno ambos se acercan, chocan y rebotan. El chiste final sale de la regla ya enseñada en la película («una copia no se moja»): si lo imita todo, también salta al charco.
- **Charcos con reflejo, dentro de su forma:**
  1. Se dibuja una elipse irregular con `poly3`.
  2. Se rellena con el degradado del cielo.
  3. Se recorta (`clip`) y se dibujan las filas invertidas del sprite de quien esté cerca, en su propia `z`. El reflejo de un espejo plano está en el mismo sitio, con la altura cambiada de signo.
  4. Se añaden un brillo, el borde mojado y ondas que se abren desde un instante.

  Los personajes van después y tapan su propio reflejo. `reflejoPx` hace lo mismo que `pxReflect`, pero con un lienzo ya hecho (así sirve para la copia gris).
- **La consola tapaba el duelo.** El primer encuadre ponía el duelo detrás de la consola y de Lina, y con escala 2,7 los patos medían 40 px. El duelo se movió a la zona libre del tejado, a escala 5 y con la cámara a 300–450 cm. Así el atrezo queda fuera del cuadro.
- **Los rótulos de golpe no van donde salta el personaje:** un ¡ZAS! a media altura tapaba el salto. Los golpes llevan el rótulo abajo, en el suelo vacío.
- **Verificado:** en *Desde Rejilla* (8:12):
  - 0 errores en el barrido;
  - 3434 eventos de audio, 964 de ellos bleeps;
  - sin solapes;
  - volumen: −15,5 y −16,0 LUFS por mitades.

  En *Al servicio secreto*:
  - 0 errores;
  - 4894 eventos de audio;
  - sin solapes.

## La cima, rehecha de verdad (fase 1, segunda vuelta)
- **Las montañas no son triángulos.** Los dientes de sierra con un casquete blanco se leen como decorado de cartón. Probé a pintar la silueta y el relieve con ruido sobre una imagen plana, pero seguía pareciendo cartón: picos de aguja y todo del mismo tono. Lo que funcionó fue un terreno alpino de verdad:
  1. Un mapa de alturas con ruido «ridged» multifractal y el dominio deformado, más una envolvente grande para que haya macizos.
  2. Cada celda recibe color según:
     - la luz del sol, en tres bandas suaves para que siga pareciendo ilustración;
     - la pendiente: en invierno la nieve cubre lo suave a cualquier altura y la roca asoma solo en las paredes;
     - la altura: bosque abajo;
     - la concavidad: las canaladas, más oscuras.
  3. Se dibuja columna a columna, de delante hacia atrás, con un búfer de altura (como los simuladores de vuelo antiguos) y bruma según la distancia.

  Es `paintCordilleraVox` (en `servicio-secreto/src/21_cumbres.js`), una vez en la carga y unos 300 ms por cordillera.
- **Tres trampas del dibujo por columnas:**
  - La pendiente para la luz y la nieve no puede medirse con la altura ya escalada a la pantalla, o todo sale vertical y no cuaja la nieve. Usa un factor de relieve propio (`relief`).
  - Si se suaviza el borde de cada tramo (alfa parcial), salen curvas de nivel claras por toda la ladera. Solo se suaviza el borde final de la columna.
  - Lo que queda delante del primer tramo debe quedarse transparente, y el decorado lo tapa con su propio suelo. Guarda la línea de base (`c.bot`) para plantar ahí el bosque.
- **El cable de un teleférico es una recta del mundo en la dirección del viaje.** Si la cámara viaja con la cabina, todo el mundo se desplaza en esa dirección y el cable se queda quieto en pantalla. Las torres se plantan con la base en la ladera y la cabeza en el cable. El cable se comba entre torre y torre, y la cabina sube y baja al pasar. El carro (dos ruedas encima del cable, inclinadas con él) es lo que hace creíble que cuelga.
- **Un pino flota si detrás de él no hay suelo.** En la ladera de lado, los pinos «de detrás» estaban sobre el cielo. Se añadió la franja de la montaña que sigue subiendo detrás de la pista, con su cresta, y cada pino se planta dentro de ella con su sombra azul.
- **Las paredes laterales en perspectiva salen con dientes con `vplane`:** cada tira es un rectángulo y el borde de abajo hace escalones. `vplaneC` (de la mansión) mapea cada tira con dos triángulos exactos y no deja dientes. Ahora lo usan todas las salas de la cima.
- **El hielo pulido refleja la sala entera:** `mirrorScene(0, …)` vuelve a dibujar la arquitectura reflejada y el suelo se pinta encima con alfa 0,75. Para los personajes, un envoltorio de `actor` deja su reflejo debajo mientras `SUELO_ESPEJO.on` está encendido. Hay que encenderlo **antes** de llamar a `o.items`, que es cuando se encolan los personajes, no antes de `flush`. Una lista fija de reflejos deja el reflejo donde estaba el personaje cuando este se mueve.
- **Lavado no es lo mismo que luz.** Las salas de hielo salían blanquecinas por tres causas:
  - luces `LGT` enormes de la lámpara y del ventanal, que con `screen` aclaran todo;
  - niebla en óvalos grandes que se suman;
  - texturas demasiado claras.

  El hotel de hielo pide un ambiente azul oscuro (tinte `multiply` de 0,4), bloques con luz dentro que no toca los bordes, velas cálidas pequeñas y la luz del atardecer solo en el suelo.
- **Interiores a la altura de la mansión:**
  - **salón de hielo:** bloques translúcidos con juntas de nieve, zócalo y friso tallado, pilastras con apliques de vela, vigas en la bóveda, ventanal con jamba, estandartes, alfombras de piel, mesitas con cócteles y el tablero de llaves colgado en la pared (antes flotaba);
  - **cámara frigorífica:** paneles aislantes con escarcha que crece hacia abajo, chapa estriada, estanterías de rejilla con patas en el suelo, evaporador con dos ventiladores, luces enjauladas con su cono, cortina de tiras que se aparta al abrir, termómetro de la puerta y niebla a ras de suelo;
  - **exterior:** un palacio de hielo con torres, almenas, arco de dovelas, banderas al viento, antorchas de llama fría y la estación del teleférico con ventanas y nieve en el tejado.
- **Verificado:**
  - 0 errores en el barrido segundo a segundo;
  - 4894 eventos de audio, sin solapes;
  - unos 25 ms de mediana por cuadro en las salas con espejo, con render por software;
  - hojas de antes y después de toda la cima en `capturas/cima/`.

## Motor vivo y zonas compartidas (fase 2)
- **Lo bueno de una película pasa al motor.** Las paredes sin dientes y el espejo de suelo de la mansión vivían en `tiembla-fermin/src/12_salas.js`. Los charcos con reflejo vivían en el duelo de *Desde Rejilla*. Así, las demás películas no los tenían, o los copiaban con otro nombre. Ahora están en `escenarios/src/24_vida.js`, con el viento, la luz por ventanas, la sombra de una retícula y el cielo vivo.

  Al subirlas hay que **quitarlas del archivo de origen** (o se declaran dos veces) y reconstruir todas las películas que usan el motor. La comprobación de duplicados se hace sobre el HTML final de cada película (`dupsHtml.py`), no módulo a módulo.
- **El viento como función de `t`, no como estado:** `vientoAt(t, x)` suma una base, ráfagas lentas que viajan por el escenario (la fase depende de `x`) y ruido. Todo lo que se mueve lo lee:
  - los árboles se dibujan en tiras horizontales y cada tira se desplaza más cuanto más alta (cuadrático, con el tronco rígido);
  - la bandera se estira más con más viento;
  - el farolillo se inclina.

  Como todos leen la misma función, una ráfaga cruza la plaza de un lado a otro.
- **Un charco necesita reflejar algo con forma.** Un degradado de cielo dentro de una elipse se lee como una mancha de agua. Lo que lo convierte en charco es reflejar algo reconocible, recortado a su forma:
  - el Ayuntamiento (`billMirror` dentro del recorte);
  - las farolas de noche;
  - los personajes que pasan.

  También ayuda que el adoquín se oscurezca un poco cuando está mojado. Los charcos tienen que ser grandes (3 m o más en una plaza vista de lejos) o desaparecen en el plano general.
- **El invernadero del alcalde frente al de la pelea:** la diferencia no estaba en las plantas, sino en el hierro y la luz. Ahora tiene:
  - vidrieras con montantes, travesaños, una banda de arquillos y círculos, zócalo de ladrillo, vidrio con brillos y condensación (y versión abandonada con mugre y huecos);
  - costillas gruesas y costillas intermedias;
  - ménsulas caladas donde el muro se junta con la bóveda;
  - un testero con abanico de radios y rosetón.

  En el suelo, el sol dibuja la retícula de hierro (`sombraReja`: luz por vidrio y sombra por barra). Las palmeras se mecen, hay mesas de trasplante junto a los muros y charcos del riego en la pasarela.
- **Un degradado que termina en un color opaco deja un borde.** La bruma baja de la Reserva acababa en un rectángulo con el último color, y se veía una línea horizontal a media pantalla. Los degradados de bruma deben volver a 0 por los dos lados.
- **Verificado:**
  - las 16 películas que usan el motor, reconstruidas y barridas cada 2 s de principio a fin, sin errores;
  - sin nombres duplicados en ninguna.

## Las películas con el motor vivo (fase 4)
- **Un efecto del motor entra en una película por sus parámetros, no copiándolo.** Las calles con lluvia ya tenían su propio bucle de charcos (Medialuna) o no tenían ninguno (las paradas de Rejilla, la plaza de *¡Corten!*). Ahora todas llaman a `charcoPx` con lo que refleja cada sitio:
  - en Medialuna, las torres, el neón rosa y las farolas;
  - en Rejilla (`drawRJ` con `o.wet`), los edificios del medio, las farolas y quien espera;
  - en la plaza (`o.wet`, `o.rain`), el Ayuntamiento.

  El reflejo de cada personaje se pasa con `reflDe(id, f, x, y, z, flip)`, con la misma cara y el mismo giro que el `actor`, o el reflejo parpadea a destiempo.
- **Un charco grande se prueba en el plano más cercano, no en el general.** En la parada de *Desde Rejilla* los charcos funcionaban en el plano general. En el plano medio de Lina (escala 5), en cambio, uno de 4 m ocupaba media pantalla y el reflejo de las torres se veía como una cuadrícula dura de píxeles. Se arregló así:
  - el espejo de fondo, a alfa 0,12;
  - los charcos del primer término, más pequeños.

  Lo que se reconoce en un charco cercano es el personaje, no el fondo.
- **Luz de ventana también de día:** la oficina de Sinergia lleva `luzVentana` después del `flush()`, con la mancha en el suelo y el polvo. Se apaga con `o.night`, para que no haya sol en las escenas de noche.
- **Verificado:**
  - todas las películas del motor reconstruidas, copiadas a `peliculas/` y barridas de principio a fin, sin errores;
  - hoja de antes y después en `capturas/zonas/peliculas-antes-despues.png`.

## La luz de ventana con polvo, en más interiores
- **La luz de ventana se adapta a cada sitio con su color y su hora, no con un valor fijo.** Ahora `luzVentana` entra en:
  - el piso de Fermín: la luna;
  - la cápsula: el gris de la mañana, y la luna en el apagón (de noche, con el panel del techo, nada);
  - la sala de la Junta: la noche fría de la ciudad;
  - el café Molienda (*Vapor* y *¿Para llevar?*): el sol del ventanal lateral;
  - la guarida del Doctor: el atardecer del mar;
  - la cabina de Medialuna: la ciudad de noche, y el día plano en el epílogo gris;
  - la celda del *Juramento*: solo el polvo, porque el haz y los barrotes ya estaban.

  En *¿Para llevar?* el color y la fuerza salen del tinte de la calle de cada día (`viewTint`). La luminosidad decide cuánta luz entra y la lluvia la apaga, así que el lunes temprano no hay sol y el jueves entra dorado.
- **La luz va después del `flush()` y, si hay velo de noche, después del velo.** Debajo del velo, el haz de luna desaparece.
- **Una ventana en una pared lateral también vale.** Las cuatro esquinas se dan en la pared x = cte y la dirección apunta hacia dentro (`[1, .6, .2]`).
- **Las motas solo se ven si el haz entra en el plano.** En los planos cercanos del mostrador del café no salen. Se comprueba con el plano general.
- **No se repite lo que ya existe.** La mansión de *Tiembla, Fermín* ya tenía su luna por paneles con polvo, y las salas de hielo del Pico Nevado, sus haces con escarcha. A esas no se les añadió nada.
- **Un nombre del motor puede chocar con una película que no se reconstruyó.** `farolillo` (fase 2) pisaba al farolillo del escalón del *Juramento* ep. III. No se notó porque ese episodio no se había vuelto a construir. Se renombró a `farolilloEscalon`.

  Regla: al añadir un nombre al motor, se reconstruyen **todas** las películas que lo usan, con todos sus episodios (`build.py 2`, `build.py 3`), y se pasa `dupsHtml.py` a cada HTML.
- **Verificado:**
  - las 17 películas del motor, barridas de principio a fin sin errores ni nombres duplicados;
  - hoja de antes y después en `capturas/zonas/luz-ventana-antes-despues.png`.

## Vertical para móvil y clips (Reels, Shorts, TikTok)
- **Una película del motor ya es vertical si el lienzo lo es.** Las unidades se miden por la altura (alto = 1000), así que en 9:16 los personajes tienen el mismo tamaño y solo se estrecha el ancho. Los planos de un personaje salen bien sin tocar nada; los de dos personajes los dejan en los bordes.
- **Reencuadrar, no recortar:** la ventana vertical se desliza dentro del encuadre 16:9 original (`CAM.tx`) y nunca sale de él, así no aparece decorado sin construir. Se dibuja a resolución completa: no es un recorte reescalado.
- **A quién se sigue:**
  - al grupo más grande que quepa en la ventana, con ventaja para quien habla (la lista de diálogos ya lo sabe, `d.who`) y para la ventana de antes, así no salta;
  - si nadie cabe con nadie, corta de uno a otro, como plano y contraplano.
- **En una pelea, seguir a quien habla no basta.** En el duelo de Ramiro la frase «Dos patos. Un tejado.» seguía en pantalla durante el primer golpe y la cámara se quedaba con él: la copia, que es la mitad de la acción, no salía. Ahora, antes de elegir ventana, la cámara se aleja lo justo para que quepan todos:
  - el límite lo pone el tamaño de los sprites (que no bajen de 90 unidades de alto) y nunca pasa de 0,35;
  - en un plano general los sprites ya son pequeños, así que no se aleja;
  - al alejarse, el grupo se queda a la misma altura que en el plano original (`CAM.ty`), o quedan arriba con medio cuadro de suelo debajo;
  - si aun así no caben, se elige ventana con la ventana ya ensanchada: centrar el punto medio de dos que no caben deja el cuadro vacío.
- **Una cámara que decide en cada fotograma tiembla y marea.** El encuadre se recalculaba de cero 30 veces por segundo y cualquier paso, saltito o cambio de quién habla lo movía. Medido a 30 fps en «Sin sustos»: 4207 fotogramas con tirones y 374 saltos. Con lo de abajo quedan 130 y 57, y casi todos esos saltos son cortes de la propia película:
  - **zona muerta:** el encuadre elegido solo cambia si se mueve más de 40 unidades (o un 8 % de alejamiento);
  - **tiempo mínimo:** como mucho un cambio cada 0,4 s, y 1,2 s si es para irse a otro grupo;
  - **apego:** quedarse con el grupo de antes suma 0,9, así que para cambiar hace falta un personaje más o que hable otro;
  - **dos suavizados encadenados** (0,28 s cada uno): arranca y frena suave; se calcula con el tiempo transcurrido, no con los fotogramas;
  - **corte mejor que barrido:** si el grupo nuevo queda lejos, la cámara corta en vez de cruzar el cuadro a toda velocidad;
  - **solo un cambio de cámara es un corte.** Que aparezca o se vaya un personaje (una copia impresa, una que se derrite) obliga a redibujar con las posiciones nuevas, pero no a recolocar de golpe; antes cada copia que nacía hacía saltar el plano.
- **Se anotan los sprites, no los nombres:** `pxBlit` guarda dónde y a qué alto se dibuja cada sprite (también la copia, que no pasa por `pxDraw`); `pxDraw` solo dice quién es quién para encontrar a quien habla.
- **Las posiciones salen del fotograma anterior**. En un corte de plano no sirven, porque son de la escena de antes. Si cambian la cámara o los personajes, el fotograma se dibuja dos veces; solo ocurre en los cortes.
- **Lo que se dibuja en pantalla y no en el mundo no se reencuadra solo:**
  - los títulos se encajan en 16:9 sobre su propia imagen difuminada (reducir y ampliar; nada de `ctx.filter`);
  - la bajada en trineo pasa su foco a `laderaDraw`.
- **La letra se mide por el ancho en vertical:** con la medida por la altura cabían 10 letras por línea en el diálogo y el rótulo de hora se salía de la pantalla. La caja va arriba, lejos de los botones y del texto que las apps ponen abajo y a la derecha.
- **Clips que se entienden solos:**
  - de 25 a 60 s;
  - un rótulo de gancho los primeros 3 s, todas sus líneas en grande;
  - la tarjeta «episodio completo» al final;
  - el sonido entra y sale suave.
- **El rótulo del clip se parte también en la línea pequeña:** «Al servicio secreto del estanque» no cabía en una línea a lo ancho del móvil y la caja se salía por los dos lados. El nombre de la película se parte como el título (`dlgWrap`).
- **Renderizar no gasta tokens,** pero los MP4 pesan (unos 20 MB por clip de 40 s) y no van al repositorio (`*.mp4` en `.gitignore`). El modo vertical y los clips se comprueban con capturas aquí, y las películas completas se renderizan en el equipo del usuario.

## Planta 99 (Ramiro Lagos en la Torre Vértigo, la primera hecha en vertical, 4:10 en cuatro capítulos)
- **Pensada en vertical, no reencuadrada.** `FILM.vertical = true` apaga el reencuadre automático (`vertOn()`); diálogos, rótulos y clips siguen midiéndose por el ancho (`portrait()`). La página es 9:16 (`<meta name="formato" content="9:16">`), en un monitor sale como una columna centrada y `video.py` la saca siempre a 1080×1920, sin `--vertical`.
- **Una historia vertical:** la subida por el hueco del ascensor. La pantalla alta enseña lo que en 16:9 no cabe: la cabina que cae desde arriba, el contrapeso que sube a la vez, el agua que sube por el hueco, tres cabinas que se cruzan. La cámara se mueve de arriba abajo (`CAM.y`), sin girar.
- **El decorado se dibuja por plantas:** el hueco son 99 tramos iguales de 350 cm y solo se pintan los que se ven (`huecoRange()` con la altura de la pantalla en la pared del fondo y en la boca). La subida rápida de la 0 a la 99 en dos segundos y medio cuesta lo mismo que un plano quieto.
- **El corte de la torre como casa de muñecas:** a los lados del hueco, el corte del muro y del forjado y los pasillos del hotel de cada planta (con su número). En los planos generales es lo que dice «estás dentro de un edificio de 99 plantas».
- **Cuatro capítulos que funcionan solos:**
  - la etiqueta «PLANTA 99 · n/4» los primeros 3 s, arriba del todo, para que no tape a nadie ni choque con la caja de diálogo;
  - una frase que dice qué pasa;
  - una trampa con su solución;
  - el final congelado (destello, desaturado) con «CONTINUARÁ · n+1/4».
  Seguidos, son el episodio entero. Los cuatro están en `clips.json` sin título, porque ya traen su rótulo.
- **El congelado se hace con el tiempo:** a partir del instante de congelar, la escena se dibuja con `t = FREEZE`. Si `FREEZE` es anterior a `CONT`, la acción sigue entre los dos y luego salta hacia atrás: tienen que coincidir (o casi).
- **Cámara lenta sin trucos:** la cabina que cae va más despacio entre el final del capítulo 1 y el salto del 2 (su planta es una función del tiempo con un tramo lento) y se oscurecen los bordes (`slowVig`). El contrapeso va atado por el cable: planta de la cabina + planta del contrapeso = 33, así se cruzan justo donde está Ramiro.
- **Mirar desde abajo para que algo «caiga encima»:** a la altura de Ramiro, el fondo de la cabina era una franja de dos píxeles. Con la cámara 110 cm por debajo de él, se ve el fondo entero acercándose.
- **El agua se ve sola en la oscuridad:** con el hueco a oscuras, el agua azul no se distinguía del hormigón. Ahora brilla (luces de piscina en la capa de luz, encima del velo oscuro) y lleva ondas de luz que bajan. Bajo el agua: `screen` turquesa y rayos que entran desde arriba.
- **La superficie del agua va en tiras por profundidad:** quien flota tiene que quedar medio dentro. Una sola capa delante lo tapa entero y una detrás no lo moja: la superficie se pone en la lista en ocho tiras, cada una a su `z`.
- **Lo que tapa a un personaje es lo que va después en la lista:** el motor de la polea (una caja en z 700) tapaba a Ramiro, que caminaba en z 703 por detrás de su borde. Y en las cabinas exprés, el travesaño del techo se lo comía: se le pone en el techo, a un lado.
- **Un pato no tiene brazos.** El ala levantada para trepar era una columna de dos píxeles y se leía como un brazo. Ahora es un abanico ancho con las puntas de las plumas sueltas, por detrás de la cabeza y del sombrero (solo ocupa huecos vacíos del cuadro): se lee como un ala que se agarra.
- **Las onomatopeyas se miden por el ancho** (`bigW`): «¡TA-TA-TA-TA!» medido por el alto ocupaba 936 px en una pantalla de 540.
- **La trampa que ayuda al héroe, tres veces, y la cuarta la elige él:** la cabina trae el contrapeso, el agua hace de ascensor para un pato y la cabina que frena en seco lo lanza a la siguiente. Al final no hay trampa: Ramiro usa lo que se enseñó en el vestíbulo (pulsar todos los botones le hace cosquillas a una botonera).
- **El tema del villano es hilo musical de ascensor:** una bossa con vibráfono (`bossaP9`), en mayor cuando hace de amable y en menor cuando amenaza. El mismo hilo musical, amable, cierra la película en la cabina.
- **La primera vez que se dibuja un plano cuesta mucho más** (78 ms frente a 5): se construyen los sprites de cada cara y gesto. Para medir el coste de un plano, mide después de calentarlo.
- **Para móvil, algo más de volumen:** −15 a −16 LUFS integrados, con los tramos bajo el agua a −19/−20 a propósito.

## Almagre Studios (presentación del canal, 1:20)
- **Un vídeo de canal se hace con el reparto, no con el estudio.** Los personajes presentan los géneros (espías, sustos, amor, cine, villanos) haciendo cada uno su número en 3–5 s. La llamada a suscribirse es un chiste del propio mundo: el botón es Monsieur Botones y Ramiro pulsa solo uno.
- **Un decorado compartido y la utilería de otra película bastan.** El vídeo reutiliza el Teatro Principal (`mapas/`) y los módulos de *¡Tic, tac, talento!* sin su montaje (`build.py` salta `60_pelicula.js`), y le pasa a `galaShot` el reloj, el aplausómetro y el presentador explícitos (`clock: null`, `noHost`), porque los automáticos dependen del horario de la gala.
- **Tomar un archivo de otra película trae sus supuestos.** La utilería de *¡Corten!* espera una tabla `ALTO` que allí declara su reparto. Aquí se declara vacía en `00_previo.js`, que se carga justo antes.
- **La utilería en la mano va a la altura del escenario.** El megáfono de *¡Corten!* se dibujó en `y 64`, la altura de la mano en la plaza. En el teatro el suelo está a `STG` (110 cm), así que quedaba debajo de las tablas. En el teatro, todo va a `STG + …`.
- **En el teatro, el plano que parece cercano es lejano.** `CAMG.stage(…, 2.6)` deja a Severino en una quinta parte del alto. Para un plano medio de un personaje pequeño hace falta zoom 5–6. Con 4,5–5 caben dos personajes.
- **La fila de delante tapa a la de detrás.** Con la cámara en el pasillo, los villanos en la fila del fondo quedaban detrás de los héroes. La solución es de puesta en escena: cuando salen los villanos, los héroes retroceden asustados 4,8 m (`asAtras`) y los villanos ocupan la primera fila.
- **Verificado:**
  - barrido cada 0,25 s sin errores;
  - 659 eventos de audio;
  - diálogos sin solapes;
  - −15,0 LUFS integrados, pico 0,95.

## Solo las puntas (especial de Ramiro Lagos fuera de canon, 6:34)
- **Un especial fuera de canon deja su reparto fuera del catálogo.** Don Nack y los Rulos se declaran en el propio especial (`solo-las-puntas/src/05_nack.js`, `ELENCO.nack` y `ELENCO.rulo`), no en `personajes/src/elenco.js`. Así no aparecen en otras películas ni en el catálogo.
- **Un objeto-personaje se diseña desde su forma de trabajar.** Las tijeras están de pie sobre las hojas:
  - las hojas son las piernas, y abrirlas sirve para andar (`step`) y para cortar (`open`);
  - los aros son las gafas, con los ojos dentro;
  - el peinado es su punto débil: el tupé tiene tres estados (`frizz` 0, 1 y 2).
- **La regla del mundo, local y visible:** la neblina encrespa el tupé.
  - Se enseña en el prólogo, cuando un Rulo abre la ventana.
  - En el clímax es la misma ventana, y Ramiro es de A.G.U.A.
- **Un mapa de broma necesita costa de verdad.** La cinta de Chile recorre una lista de puntos de la costa del Pacífico (lon, lat) medida por longitud de arco. El avance `prog` corta la cinta en cualquier punto y el ancho se saca de la normal hacia el interior. Al encogerse, un muelle amortiguado la deja pasar un poco de largo antes de volver (`progAt`).
- **Cambiar de ciudad es cambiar la regla y el decorado, no solo el rótulo.** El especial pasó de Valparaíso a Santiago (Cerro Navia):
  - la camanchaca es niebla de la costa, así que en Santiago pasó a ser la neblina de invierno;
  - el ascensor del cerro no tiene sentido en una comuna llana, así que se cambió por la micro y el paradero;
  - la bahía del ventanal pasó a ser la ciudad baja con la cordillera, que al atardecer se pone rosa.

  La dirección vive en un solo sitio (`00_direccion.js`) y de ahí la toman la puerta, el letrero de la esquina, la ficha del cuartel, el rótulo y el diálogo.
- **Lo que está entre la cámara y la acera tapa a quien baja.** La micro se para entre la cámara y la vereda, así que Ramiro no se ve bajar: aparece en la vereda cuando la micro se va, y al final «se lo lleva» igual. Con la cámara en la calzada, una puerta en la cara visible de la micro no tenía sentido.
- **Alargar una película ya montada con insertos, sin retocar cien tiempos.** La versión larga pasó de 4:30 a 6:34 con siete escenas nuevas en medio, y ninguna escena vieja cambió sus tiempos. Todo sale de una tabla (`58_insertos.js`):

  ```js
  const NK_INSERTS = [{ A: 56.4, base: 0, D: NKNT.END, scene: sceneNoticias, events: evNoticias, dlg: DLG_NOTICIAS, bed: 56.3 }, ...];
  const realOf = o => o + NK_INSERTS.reduce((a, I) => a + (I.A <= o ? I.D : 0), 0);   // tiempo viejo → real
  function nkWhere(t) { /* → { old } o { ins, local } */ }
  const insToReal = (I, td) => td - I.base + I.start;                                 // tiempo del inserto → real
  ```

  - Cada inserto entra en un tiempo viejo `A` y dura `D`. Dos insertos con la misma `A` van uno detrás de otro.
  - Las escenas nuevas se escriben en tiempo local desde 0, con sus diálogos y eventos; `base` sirve para un inserto que sigue un reloj de diseño propio (la tortuga empieza en 95,6).
  - Diálogos, rótulos, capítulos y eventos viejos pasan por `realOf`; los del inserto, por `insToReal`; los bleeps se generan al final, ya en tiempo real.
  - La cama de sonido de un inserto dice qué tiempo viejo imitar (`bed`).
  - Lo que mira el reloj de verdad, como las bocas que hablan, usa el tiempo real (`NK_TNOW`).

  El primer intento era un solo desplazamiento (`NK_INS`). La tabla es lo mismo generalizado; empieza por ella.
- **Separa el reloj de la animación del estado de la historia.** La tortuga y los perros dormidos salen en cinco escenas. `tortugaYPerros(put, t, clock)` recibe dos tiempos: `t` anima los ronquidos y las colas, y `clock` dice dónde está la tortuga y quién duerme. Antes del inserto, `clock = t`; después, `NKX.END` fijo, y la escena sigue viva sin que nada se mueva de sitio.
- **Un personaje nuevo que cambia el final necesita sembrarse.** Cachupín sale de la pila de perros dormidos, sigue a Ramiro, recibe nombre, se esconde detrás del lavacabezas durante el duelo y es quien roba la tarjeta. Sin las tres primeras apariciones, el robo sería un truco; con ellas, es el pago.
- **Un obstáculo nuevo en el clímax vuelve a usar lo que ya existe.** La cerradura de tarjeta es la acreditación de Sinergia que Don Nack lleva colgada desde el primer plano (`badge`). La cuenta atrás (ALASKA EN 0:15) sale en el mismo mapa de la pantalla (`cuenta`).
- **En un interior, la z crece hacia la pared del fondo.** «Junto al ventanal» es z alta, así que queda detrás de todo lo que está más cerca de la cámara. Ramiro, en `NK_WIN = [-430, 930]`, quedaba detrás del lavacabezas (z 880) también en la versión ya entregada. En la calle pasa lo mismo: para que un personaje quede delante de los perros dormidos, se le baja la z. Comprueba el orden en la hoja de contacto, no en el número.
- **Una condición repetida deja una rama muerta sin dar error.** Dos `else if (t < NKX.WALK2[0])` seguidos: el segundo, donde Ramiro le dice «...No» a Cachupín y se da la vuelta, no se ejecutaba nunca. Solo lo delató la hoja de contacto.
- **Un instrumento prestado de otra película no viene con el build.** `jingleEvents` y `shimmer` existen en otras películas pero no en los módulos de este especial. El barrido de imagen no falla, porque los eventos solo se crean al iniciar el audio: lo detecta `__audioTest()`. Pasa la prueba de audio cada vez que añadas una función de eventos, o escribe el instrumento en local (`noticiasJingleN`, `brilloN`).
- **Al caer, que caiga hacia el lado libre.** Don Nack resbalaba y caía hacia Ramiro, con las hojas tapándolo. Se cambia el signo del giro y se coloca un poco a la derecha, y al levantarse acaba donde lo deja la escena vieja (−230). Así el corte de vuelta no salta.
- **Una persecución en círculo se lee en una elipse alrededor de algo grande.** Los diez perros siguen el ángulo de Ramiro con retraso, frenan con una deceleración integrada (sin estado), se marean y caen donde paran. Las mismas posiciones de reposo sirven para dejarlos dormidos en los planos de después.
- **Un bucle que recoloca la x debe comprobar de qué lado está.** Al acortar la casa que chocaba con la peluquería, las casas de después tenían anchos negativos y el bucle no terminaba. La condición correcta es `x < tienda.x0 && x + w > tienda.x0`.
- **Una ladera llena de casas se hace por gradas.** Para cada x, las casas se apilan desde el suelo de la ladera hasta la calle; las de más abajo van un poco más cerca y todas quedan detrás de la vía del ascensor. Con una sola fila de casas, la ladera era un triángulo marrón vacío.
- **Lo que está delante tapa la acción:**
  - las casas en primer plano tapaban la estación del ascensor;
  - las escaleras de colores seguían el mismo trazado que la vía y la tapaban;
  - la baranda del mirador quedaba por delante de quien estaba en la puerta;
  - la silla de barbero tapaba el ventanal donde acaba el duelo.

  Se arregla recolocando, no con la cámara: hay que mirar qué hay entre la cámara y el personaje en cada plano.
- **Un nombre de otra película entra con los préstamos.** `drawSeq` ya existía en un módulo prestado; el del especial se llama `drawSeqN`. Igual que `ROSA` y `TET`, que viven en el montaje de *Licencia para graznar* y no en sus decorados.
- **Un recorrido con `.entries()` desestructura el índice:** `for (const [i, dx] of [[0, -1], [1, 1]].entries())` da a `dx` el par entero y los Rulos de los títulos desaparecían. Lo correcto es `[-1, 1].entries()`.
- **Verificado (versión larga, 6:34):**
  - barrido cada 0,5 s sin errores;
  - 3510 eventos de audio sin errores;
  - diálogos sin solapes;
  - hojas de contacto de cada inserto y de la película entera;
  - −16 LUFS integrados, pico 0,95.

  El cuartel, que solo tenía voces, quedaba en −21; se le puso debajo el tema de espías sin melodía.

## El Pato de Oro (sexta de Ramiro Lagos, película de atracos al revés, 10:12)
- **Un género nuevo pide sus convenciones, no una película concreta.** Del género de atracos salen el equipo presentado con tarjetas («LA AGENTE», «EL ARCHIVO», «LAS MANOS»), el plan sobre una maqueta de tazas y azucarillos, el camión blindado, los láseres y la cuenta atrás. El giro («hay que robar lo que ya robaron» y «dejarse robar») es lo que lo hace de la serie.
- **Tres reglas, tres siembras.**
  - El oro no flota: se enseña con la moneda de chocolate de Pipa.
  - Fermín abre cerraduras temblando: se enseña con la hucha.
  - La pintura de la Tetera se quita con agua.

  Las tres se pagan en el mismo minuto del clímax. La mosca que se posa en el pico durante el cebo es la cuarta: se paga con el ¡ACHÍS!
- **Antes de declarar, compara los nombres con todo lo prestado.** La película toma prestados 20 módulos. `TIT`, `SPY` y `moneda` ya existían, y el build se paró uno a uno. Un script de veinte líneas saca los nombres de nivel superior de `src/` y los busca en los prestados; hay que pasarlo antes del primer build.
- **Una variable local puede tapar una función.** La cámara del plano de la hucha se llamaba `hucha` y pisaba la función `hucha()` solo dentro de esa escena. El barrido lo dio como «hucha is not a function» entre 57 y 124 s.
- **En la partitura, todo sonido va dentro de `at(t, a => …)`.** Una llamada directa a `rollE(t, …)` en `filmEvents` se ejecuta al crear la lista, sin contexto de audio. Falla `__audioTest` («Overload resolution failed»), no el barrido de imagen.
- **`fill()` y `fadeTo()` llaman a `T0()`, que devuelve la transformación del mundo.** Dentro de un inserto que ya hizo `translate`/`rotate`, el periódico salía en una esquina. En un inserto, primero `fill()` y después la transformación.
- **Un foso visto con la cámara baja no enseña el agua.** El borde del suelo de este lado proyecta casi a la misma altura que el pie del muro del otro lado. Con el agua a 70 cm bajo el suelo y la cámara a 1,8 m, el agua desaparecía. Sube el agua hasta casi el borde (18 cm) o sube la cámara. Compruébalo con una captura, no con la planta.
- **Lo que está encima de un puente se ordena con el puente.** El tablero de la Reserva va a la lista con `z0 − 1`. Un personaje de pie sobre él en z 1660 se dibujaba antes y el tablero lo tapaba. El personaje lleva `zs` menor que el del tablero.
- **Mira la planta de la zona compartida antes de poner utilería.** El pedestal, en (520, 840), quedaba detrás del banco de la plaza (560, 760) en todos los planos. Se movió a (320, 780), entre la fuente y el banco. Lo mismo con los mástiles y las farolas del paseo de la playa.
- **El tamaño de un personaje nuevo se decide junto al reparto.** Don Caudal a `cell` 2,8 medía 1,18 m y tapaba la mesa de la Junta y los pedestales. A 2,0 (84 cm) queda a la altura de Beige, que también es un mueble de oficina.
- **Las siluetas de los títulos se escalan por personaje.** `cell = H / 42` está pensado para Ramiro (13 filas). Lina, Beige y Fermín tienen el doble de filas y salían como manchas que llenaban la pantalla. Usa `cell × 0,3–0,42` para ellos.
- **La fuente pixel no tiene «−» (el signo menos).** «PLANTA −3» salía como «PLANTA ?3». Escribe «SÓTANO 3» o usa el guion normal.
- **Dorar un personaje es cambiar la paleta, no redibujarlo.** `goldPal(pal, wash)` lleva cada color a una rampa de oro según su luz; negros (gafas, cinturón) a oro muy oscuro. Para que la pintura «se vaya con el agua», se dibuja el Ramiro normal y encima el dorado con alfa `1 − wash`, en el mismo sitio y con la misma pose.
- **Bajo el agua, a pantalla.** El hundimiento, la nube de pintura, la estatua que cae al fondo y Caudal que la abraza se dibujan en coordenadas de pantalla, con haces, burbujas, piedras y paredes de foso, como la ladera de la cuarta película. Es más claro que un corte del foso en 3D y cuesta menos.
- **Verificado:**
  - barrido cada segundo sin errores;
  - 4730 eventos de audio sin errores;
  - diálogos sin solapes;
  - hojas de contacto de toda la película (una captura cada 3 s);
  - −16,5 LUFS integrados, pico 0,95 (medido en dos mitades: la película entera de una vez pasa del límite de tiempo de la medición).

## ¡A la playa! (episodio de playa de Almagre, sin espías, 7:00)
- **Un episodio de playa vive de sus gags clásicos, pero necesita una regla y un protagonista.** La regla («la marea sube a las seis en punto») se enseña dos veces, con Severino y su tabla y con la marea baja de mediodía, antes de usarla. El protagonista es el Doctor Beige, que no sabe tener vacaciones. Lo que lo hacía villano, el orden, es lo que salva la playa: cadena de cubos por orden alfabético y dique con la arena de sus cajones. Los cajones se siembran dos veces (la ficha del prólogo y la concha «por si acaso») antes de pagarse.
- **Lo que queda detrás de la cámara no siempre se descarta solo.** `pxDraw`, `bill` y `pxShadow` lo comprueban, pero las líneas a mano no. La barandilla del paseo (z 412) quedaba detrás de una cámara en z 440 y `PS` la proyectaba con la distancia mínima (6): sus postes eran trazos enormes de color crema que tapaban medio cuadro.
  - Se arregló en la zona compartida: la barandilla solo se dibuja si `CAM.z < PY.ZB1 − 20`.
  - En la utilería propia, cualquier función que dibuje con `PJ` y `PS` sin pasar por `poly3` necesita la misma guarda.
- **Para encontrar quién pinta un cuadro roto, apaga funciones en la página.** Las funciones de nivel superior son propiedades de `window`: se sustituyen por `() => {}`, se vuelve a dibujar con `__seek(t, 0)` y se lee un píxel. Apagar `flush` (la lista de profundidad) dijo en un paso que el culpable era un objeto ordenado por `z`. El barrido no lo veía porque no había ningún error.
- **Las cámaras no se llaman como funciones (otra vez).** La cámara del plano general se llamaba `isla` y tapaba la función `isla()` en dos escenas. Desde ahora, las cámaras terminan en `C` (`islaC`).
- **La comprobación de nombres solo mira el primer nombre de cada declaración.** `node --check` detecta los `const` repetidos (`CAST` ya estaba en «¡Corten!», `TIT` en «Licencia para graznar»). Una `function` repetida pisa a la otra en silencio: para eso está el script.
- **La playa no admite la cámara pasada la orilla.** El degradado del mar se calcula con la línea de la orilla; si la orilla queda detrás de la cámara, el mar llena la pantalla. Para el plano de Ramiro flotando contra el sol, la cámara se queda en la arena mojada con teleobjetivo (`ps` 3 a 14 m) y muy baja (5 cm): el pato corta el horizonte delante del sol.
- **`bigWord` se mide al revés:** `size` mayor da letras más pequeñas (`p = H / size`). Además, a `y` 0,2 choca con la caja de diálogo cuando esta sube arriba. Para rótulos sobre diálogo, usa `y` entre 0,5 y 0,76.
- **Montones del mismo color que el suelo desaparecen.** Los montículos del dique, mojados, tenían el color de la isla y no se veían. Llevan degradado fuerte (+0,28 / −0,3), contorno oscuro y solo media mezcla hacia lo mojado. La isla, un tono más claro.
- **Un accesorio en la cara es una variante del sprite.** Las gafas de sol de los Ulloa son `ELENCO.evaristoSol`, una envoltura del `frame` que pinta la montura sobre los ojos. Con nombre propio, la caché de lienzos y el retrato del diálogo salen bien sin tocar el catálogo.
- **Los figurantes no van delante del primer plano de otro.** El pánico de la marea alta ponía a diez vecinos entre la cámara y Severino: un fantasma gigante le tapaba la cara. Los figurantes solo aparecen desde el plano general y se mueven detrás de los protagonistas (z mayor).
- **La marea como función del tiempo.** `mareaAlta(t)` vuelve deprisa (1 → 0,2), avanza despacio mientras se hace el dique y, tras la ola, baja a 0. El polígono de la isla se dibuja encima del agua que vuelve, así los castillos quedan en una isla sin recortar el mar.
- **Verificado:**
  - barrido cada segundo sin errores;
  - 4590 eventos de audio sin errores;
  - diálogos sin solapes;
  - hojas de contacto de toda la película (una captura cada 3–4 s) y planos corregidos;
  - −15,4 LUFS integrados, pico 0,95 (medido en dos mitades).

## Agua pasada (séptima de Ramiro Lagos, slow burn de 18:00)
- **Dieciocho minutos se sostienen con un reloj en pantalla.** Cada escena abre con un rótulo de hora (21:10, 22:00, 23:05, 23:20, 00:00, AL DÍA SIGUIENTE): el espectador sabe que todo pasa en una noche y la lentitud se lee como tensión, no como relleno. La lluvia hace lo mismo: `lluviaK(t)` sube durante toda la película y se corta en seco con la última gota (`LLU_FIN`).
- **Pedir prestados módulos de tres películas multiplica los choques de nombres.** «Agua pasada» toma reparto, cosas, bóveda y música de «El Pato de Oro», «Al servicio secreto del estanque» y «¡A la playa!». Salieron tres choques:
  - `DRX` (de «Desde Rejilla») → `DIRX`;
  - `INT` (del motor) → `INTL`;
  - `puesto` (de «Algo que traer») → `puestoCalle`.

  Pasa `dupsBuild.py` cada vez que añadas un préstamo, no solo al final.
- **Una función que no está en los préstamos solo aparece en el barrido.** `flanSquish` vivía en `20_castillos.js` de la playa, pero no en la lista de préstamos al principio: «not defined» solo en el instante en que se usa. Se copió con nombre propio (`flanAplasta`) para no depender de un módulo entero por una función.
- **Las lámparas en un interior oscuro de ladrillo se suman.** Una lámpara colgante por mesa, con el radio y el alfa de una sola, quemó la comisaría en blanco. Con muchas luces, baja el radio y el alfa de cada `LGT` hasta que el ladrillo vuelva a leerse entre los conos.
- **Los haces de sol junto a la ventana lavan el plano.** Con la cámara cerca del ventanal, los haces de `solShafts` se acumulan delante del objetivo y todo queda color crema (el plano de Rosa en el calabozo). `drawAlma` acepta `shaft` para bajarlos solo en ese plano (0,17 → 0,07).
- **Las montañas lejanas se pintan en píxeles, en el horizonte.** Proyectar un lienzo de cordillera con `drawImage` en 3D daba cuentas raras y saltos con la cámara. `montesPx` las dibuja en el espacio de la pantalla anclándolas a la línea del horizonte.
- **En la reserva, el estanque se encuadra desde arriba y a la derecha.** Con la cámara baja junto al puente, los arbustos y la barandilla tapaban a los personajes y salían franjas enormes. Funciona con `cEnc(360–380, 1700, 2–2,4, −30, 90, 1050–1200, −300 a −340)`, los personajes en z 1650–1700 y el agua solo en su franja de x.
- **Un negro largo parece un vídeo roto.** El apagón tras el corcho duraba 11 s; se quedó en 2,4 s (388,6–391) y el miedo lo hace el trueno, no la pantalla negra.
- **El pueblo que entra no se queda entre la cámara y el primer plano (otra vez).** Los vecinos que llegan a A.L.M.A. acababan en z 230–260, justo delante de la cámara del plano de Ramiro: una cesta y un sombrero de copa gigantes tapaban medio cuadro. Ahora terminan en z 470–520, detrás de él.
- **Las hojas de contacto, con teselas de 480 px como mucho.** Una hoja de 80 capturas a 2400 px por tesela no se podía abrir para revisarla.
- **Una traición sin vuelta necesita su última línea.** Rosa no se redime: termina en el calabozo de la comisaría que ayudó a fundar sin querer. Dos frases cortas («Yo solo quería que nos necesitaran» / «Ya no») cierran su arco sin explicar nada más.
- **Verificado:**
  - barrido cada medio segundo sin errores;
  - 4297 eventos de audio sin errores;
  - diálogos sin solapes;
  - hojas de contacto de toda la película (una captura cada 3 s) y planos corregidos;
  - −15,4 LUFS integrados (−17,1 en la primera mitad, lenta, y −14,2 en la segunda, la batalla), pico 0,95.

## Agua pasada v2 (rehecha en modo asistido, 18:15)
- **«Escenas planas» casi siempre son decorados de un solo plano frente a la cámara.** La revisión de la v1 trajo quince notas, y la mitad eran lo mismo: fachada plana, presa sin laderas, dique pequeño, calabozo de rincón. La v2 rehízo menos decorados, pero en volumen:
  - el exterior de A.L.M.A. es un edificio de esquina: chaflán hacia la cámara y dos fachadas que se alejan (una función `alfP(lado, u, y, salida)` da cualquier punto de cada fachada);
  - la presa encaja entre tres capas de roca por lado, con bordes dentados, y lleva chorros en arco, aliviadero y regla;
  - el dique es una muralla de sacos de verdad (tono propio por saco, costura, estacas, lona), con agua alta detrás;
  - el calabozo es una sala propia con celdas, catre, lavabo, ventana enrejada y cono de luz.
- **El modo asistido funciona si se dibuja antes de programar.** Tres bocetos de composición (presa, A.L.M.A. por fuera, dique) y tres variantes de la gabardina, como PNG, bastaron para que el usuario eligiera y corrigiera detalles («los toldos van alineados con la fachada») antes de construir nada.
- **Lluvia que sube: un signo.** En este motor `y` crece hacia abajo. La gota debe ir de `CAM.y − 700` hacia abajo con `+ t · velocidad`; con el módulo restado, la lluvia subía.
- **`destination-out` borra con la opacidad del relleno que haya.** Los recortes de la roca (bordes dentados) apenas borraban porque el último `fillStyle` era un degradado casi transparente. Antes de recortar: `g.fillStyle = '#000'`.
- **`texShade` (multiply) rellena lo transparente.** Si se sombrea una textura después de recortarla, los huecos vuelven opacos. Primero se sombrea y luego se recorta.
- **Un plano largo en profundidad necesita muchas tiras.** Las estanterías del archivo (2300 de largo) se veían torcidas con 40 tiras; con 180 quedan rectas. Y nada de líneas que empiecen detrás de la cámara: `PS` se recorta a 6 y las curva como un túnel. Recorta el punto de inicio a `CAM.z + 30`.
- **Volumen real en vez de pintado.** Los montantes y los cantos de las baldas como `box3` delante de la textura dan más profundidad que pintarlos en ella.
- **Rehacer sin tirar lo que funciona: una lista de cortes.** `EDL = [[inicioNuevo, finNuevo, inicioViejo | null, escenaNueva]]`.
  - Los tramos viejos se dibujan con su tiempo viejo.
  - Sus diálogos, rótulos y eventos de sonido se recolocan con la misma lista (`edlRemap`, `edlRemapEvents`); lo que cae fuera de un tramo se descarta solo.
  - Dos trampas:
    - la boca que habla debe mirar el tiempo nuevo (`CUR_T`), no el de la escena vieja;
    - lo que depende de la historia (la gabardina de Ramiro) va por tiempo nuevo con una función (`ramCoat`).
- **Beat 'em up con sprites pixel.** No hacen falta articulaciones:
  - aplastar y estirar desde los pies (`flanAplasta`), girar y voltear;
  - onomatopeyas ancladas al mundo (`ono`), chispas y salpicaduras;
  - una cámara lateral cerca (ps ≈ 2);
  - enemigos como **árbol de golpes**: cada nodo tiene su hora de golpe y dos hijos más pequeños. El Barón «evapora» por barrido (hora según x) y Témpano congela los que se marcan. Así cien gotas salen de ocho entradas de una tabla.
- **El guiño de recreativa cuenta la historia.** La barra de vida del jefe (con barra fantasma que baja con retraso) y la de Ramiro, el «CONTINUE? 9…» cuando cae y el «INSERT COIN» que paga Don Tarifa («Esta la pago yo») convierten la llegada del equipo en un chiste que también emociona.
- **Mira la altura del personaje antes de colocarlo.** Ramiro mide 40 (`ALTO.ramiro`), no 70. Colgado del pretil apenas asomaba el sombrero. Para esconder el cuerpo tras una pared es más fácil repintar ese trozo de pared encima del sprite que recortar.
- **Una luz cerca de la cámara lo lava todo.** El radio de `LGT` escala con `PS(z)`: un foco a 30 cm de la cámara llena la pantalla de blanco. Aparta los focos de los planos cercanos. La ribera en tormenta ya trae neblina; con `mist: 0` y menos focos, el dique se lee.
- **La motivación del traidor se siembra y se paga.** Rosa (el «síndrome del bombero pirómano»):
  - una carta de PRESUPUESTO EN REVISIÓN en su mesa en el acto I;
  - el cajón lleno de cartas en el acto III;
  - un segundo de duda («Nadie dijo nada de inundar el pueblo») antes de cerrar la puerta.

  Con eso, «Yo solo quería que nos necesitaran» del epílogo llega cargada.
- **El puente entre dos tonos no se acelera.** El banco dura 35 s casi mudos: plano fijo, el charco, «Necesito ayuda», cinco segundos incómodos. El silbido de Beige es el primer golpe de la percusión nueva. Las llegadas van acortándose (9, 7, 6, 5, 4 s) y la batería acelera con ellas.
- **Verificado (v2):**
  - barrido cada segundo sin errores;
  - 6094 eventos de audio sin errores;
  - diálogos sin solapes;
  - hojas de contacto de toda la película (una captura cada 4 s) y planos corregidos;
  - −15,5 LUFS integrados (−16,9 en la primera mitad y −14,5 en la segunda, la de la acción), pico 0,95;
  - render a MP4 de 18:15.

## Agua pasada v3 (suelos que llegan a la cámara y una pelea de verdad)
- **«El suelo no carga» = el suelo empieza delante de la cámara.** Los mapas compartidos (plaza, ribera, playa, coronación de la presa) ponían el suelo desde z 150; con la cámara más atrás, debajo se veía el cielo o un color plano. Regla: si `CAM.z + 12 < z0`, se añade una franja delante con la misma escala de textura (`hplane(T, x0, x1, z0 − largo, z0 + 6, y)`). Nada de rellenar con un polígono de color: se lee como una banda muerta.
- **Paredes en escorzo con «pelos» o dientes de sierra: tiras de paralelogramo.** `vplane` pega cada tira como un paralelogramo; cuando los dos bordes de la tira miden distinto (pared muy en escorzo y cerca), el pie y la cabeza salen en sierra. Ahora el motor arma el paralelogramo con el borde más alto (cubre todo) y lo recorta al cuadrilátero real (ensanchado 1,2 px para que no queden rendijas). Cuesta un 5–20 % más en los planos con muchas paredes.
- **Una fila de cosas en el suelo dice qué es el suelo.** El asfalto liso y oscuro delante de A.L.M.A. parecía un vacío; con paso de cebra, bordillo mojado, sumidero y reflejos temblorosos de farolas y neón se lee como calle. Los reflejos en franjas separadas parecían una escalera: mejor columnas finas pegadas.
- **Personajes que caminan «dentro» del río.** Antes de poner a alguien en un decorado grande, mira qué hay bajo sus pies: el equipo iba por el agua. Camino de servicio en la orilla y cámara más baja.
- **Una pelea no es «se acerca y la parte».** Lo que la hace intensa (y se puede escribir como tablas en función de `t`):
  - **los enemigos atacan**: amago con «!» y cuerpo encogido, embestida estirada con líneas de velocidad, vuelta a su sitio; el protagonista recibe, sale despedido, parpadea y a veces cae al suelo;
  - **variedad de golpes**: carrerilla, combo con gancho que lanza al aire, coz, salto que hace chocar a dos, patada voladora, giro contra un corro, agarre y lanzamiento en bolera;
  - **cada golpe fuerte congela la acción** un instante (hit-stop: `tf = hitStop(t)` devuelve la hora del golpe durante 0,05–0,13 s) y empuja la cámara;
  - **cuadro de impacto** en los golpes grandes: destello y líneas de foco hacia el punto;
  - **jefe con ataques avisados**: cada ataque se anuncia (tiembla, «!», mofletes) y se puede esquivar o devolver;
  - **HUD que cuenta la pelea**: vida que baja, combo, puntos, «ROUND 1», «¡OLEADA SUPERADA!», «¡CUIDADO! JEFE».
- **La coreografía como datos.** Tres tablas: el recorrido de Ramiro (con los empujones dentro), sus movimientos `[hora, tipo, dirección]` y las gotas `[nace, x, lado, distancia, z, tamaño]` con lo que les pasa (golpes, ataques, cómo acaban). La posición de cada gota sale de una formación alrededor de Ramiro y, antes de cada golpe, se planta donde él estará en ese instante. De ahí salen también la lista de golpes (`IMP`), que mueve la cámara, el hit-stop, las onomatopeyas, el combo, los puntos y los sonidos.
- **Un zoom de golpe es alrededor del centro de la pantalla.** Si solo se multiplica `CAM.zoom`, el desplazamiento `ty` no escala y, con cámaras picadas (`ty` grande), el personaje se sale del cuadro. Hay que multiplicar también `tx` y `ty`.
- **Escala en la pelea.** Con la cámara lateral a ps 2 Ramiro (40 de alto) se perdía entre gotas más grandes que él. Gotas al 80 % y cámara a ps 2,9 en la fase 1; los derribos, a ras de suelo (ps 4,6).
- **Verificado (v3):**
  - barrido cada segundo sin errores;
  - 6156 eventos de audio sin errores;
  - diálogos sin solapes;
  - hojas de contacto cada 6 s de toda la película y de la pelea golpe a golpe;
  - −16,9 LUFS en la primera mitad y −14,5 en la segunda (≈ −15,5 integrados), pico 0,95.

## Agua pasada v4 (interiores al nivel del estándar, más intriga y una pelea con más golpes)
- **Paredes en escorzo sin dientes: se pintan por software.** El recorte de la v3 no bastaba: las tiras de `vplane` (y los triángulos de `vplaneC`) aproximan la perspectiva por trozos, y en una pared cercana y alta las hiladas salían dobladas en «v». Ahora `vplane` pasa las paredes en escorzo a `vplaneSW`:
  - en una pared vertical, cada columna de pantalla es una columna de la textura escalada, así que el mapeo es exacto;
  - rip-mapas (`texPx`) prefiltrados a lo ancho y a lo alto por separado: sin moiré de lejos y sin emborronar lo que se ve muy de lado;
  - bordes suavizados por cobertura y un solo `drawImage` desde un búfer del tamaño de la pantalla (`PXBUF`); redimensionar un lienzo por llamada salía más caro;
  - `strips: true` vuelve al camino viejo si hace falta.
- **En un plano fijo, la pared ya pintada se reutiliza** (`SWC`). La clave es la textura, la pared y la cámara. Se guarda a la segunda vez que se pide lo mismo (una cámara en movimiento no reserva nada), con un tope de ocho pantallas de píxeles.
- **Para medir lo que cuesta dibujar hay que forzar el dibujo.** Sin un `getImageData` al final, el perfil solo mide grabar las órdenes. Y con otros procesos usando la CPU (agentes haciendo capturas), los números absolutos no sirven: se comparan dos versiones en la misma tanda.
- **Cada escena enciende su propia luz.** Las escenas que ponían `SOL.on = 0` apagaban la luz de la Dirección; ahora la enciende `drawDireccion`. Y el tinte de color va antes de los haces, o los lava.
- **Escaleras y barandillas, pieza a pieza en la lista de profundidad.** `escalera3D` devuelve `{ put, pos, key, near }`: cada peldaño, zanca y tubo con su clave, la barandilla cercana después del personaje y la lejana antes, y `pos(u)` dice dónde (y con qué clave) va quien sube. Los tubos son `cil3` con sombreado, no líneas.
- **Jaulas con volumen:** `jaula3D` mete cada barrote en la lista, así quien está dentro queda entre los de delante y los de detrás. `jaulaOcc` hace que la jaula también tape los haces de luz.
- **El polvo brilla solo dentro de la luz.** `conoLuz`/`conoVol` registran cada cono y `volIn(p)` dice si una mota está dentro; `dustPut` la colorea con el color del cono.
- **Un cartel cortado por el borde se lee como un fallo.** En el plano cerrado de Ramiro colgado, del cartel «PELIGRO» solo se veía el canto de abajo: parecía una barra amarilla del HUD. En los planos cerrados hay que mirar qué queda cortado por el borde y sacarlo o encuadrarlo entero.
- **`pxDraw` sube con `y` positiva; `PJ`, con `y` negativa.** Se confunde al poner a alguien en una escalera.
- **Intriga: lo que se guarda pesa más que lo que se cuenta.** Lo que funcionó:
  - el prólogo sin caras: los diálogos sin retrato (`face: false`) y una silueta sin sombrero;
  - la mitad del plan («A medianoche…») y el resto descubierto tarde, con un objeto (el dorso de la factura);
  - una pista falsa a la vista: el mismo sello en las cajas de la Tetera;
  - una ficha boca abajo en el corcho que se da la vuelta justo en el sacrificio;
  - el motivo de la antagonista guardado hasta el epílogo; en la traición solo abre un cajón y lo cierra;
  - preguntas sin respuesta en boca de un personaje («¿Qué pasa a medianoche, señor?»).
- **El símbolo del cambio no tiene que ser el vestuario.** Cambiar la gabardina rompía la silueta del personaje. La placa (la de metal colgada en el perchero, la de cartón que le recorta Lina, la vieja enmarcada) cuenta lo mismo sin tocar el sprite.
- **Una pelea plana pide más verbos, cámara lenta y daño a la vista:**
  - tipos de movimiento nuevos en la tabla: deslizarse, montarse, salir lanzado, golpes en el aire, aterrizar, voltereta, parar, empujar;
  - el ralentí es otra función del tiempo (`tf = hitStop(ralenti(t))`) y durante él el cuadro de impacto se suaviza;
  - en vez de barras de vida, el daño se ve en el jefe (abolladuras que echan vapor) y en el escenario (cascotes, chispas de latón).
- **Una inundación se lee por franjas de profundidad.** Una superficie plana de un color tapaba todo. Por franjas, lo sumergido sale teñido y lo que asoma queda limpio, con reflejos, ondas y espuma contra las paredes. Y el nivel se mide en el personaje: Ramiro mide 40, así que «el agua por el pecho» es 16–28, no 70.
- **Un mueble que dibujan dos funciones se dibuja dos veces.** Si la escena pide la mesa de Rosa dentro del cuartel, `mesaRosa` solo apunta su estado (cajón, cartas) y el cuartel la dibuja una vez, en su sitio de la lista.
- **A medio montar se cuenta con objetos, no con oscuridad.** El cuartel nuevo de A.L.M.A. es un almacén de objetos perdidos: bombillas desnudas en vez de lámparas, una lona pintada a mano en vez de neón, ventanas con tablas, una puerta sobre dos cajones como mesa, sillas desparejadas que trae el pueblo. Así el capítulo siguiente puede enseñar cómo mejora.
- **Una sala dentro de otra: la misma geometría con otra cámara.** El calabozo es la esquina de la jaula del mismo almacén, dibujada con la cámara desplazada (`CB_OFF`): las coordenadas de las escenas no cambian y la jaula está donde estaba en los planos generales.
- **Cada pared por software cuesta unos 3 ms fijos en CPU.** Para cristales, mallas y costados de cajas, que son pequeños, sale más a cuenta `strips: true`; el software, para las paredes grandes.
- **Lo que queda a menos de 1,5 m delante de la cámara no se dibuja:** tapa medio cuadro y no cuenta nada.
- **La fuente pixel no tiene «&».** Un rótulo «CAUDAL & HIJOS» salía «CAUDAL ? HIJ»: «Y» en los rótulos de la fuente pixel.
- **Un punto detrás de la cámara dibuja trazos gigantes.** El triángulo beige del archivo en la v3 era la escalera apoyada: proyectaba con `PJ` puntos que quedaban detrás de la cámara. Todo lo que se proyecta a mano se recorta antes contra el plano cercano (`CAM.z + 12`).
- **Suelos de damero vistos de cerca: fila a fila.** `hplane` en un suelo de baldosas grandes y muy cerca dejaba dientes en las juntas; pintado por filas de pantalla (como las paredes por columnas) sale limpio.
- **Haces hacia la cámara.** `solShafts` supone la luz entrando hacia +z; con la luna al fondo del archivo (hacia −z) hace falta recortar los haces contra los planos que tocan y apagarlos cuando pasan por la cámara.
- **El polvo pegado a la cámara se ve como manchas.** Se limita el tamaño de las motas cerca del objetivo.
- **A veces la calidad cuesta lo que cuesta.** Las estanterías ocupan el 60 % del plano general del archivo: pintarlas varias columnas a la vez abarataba, pero devolvía los dientes a 1080p. Se dejó la versión limpia; el plano cuesta lo mismo que en la v3.
- **Una tapa no es una elipse lisa.** La trampilla de vapor era un óvalo amarillo; ahora tiene marco, pernos, anillos, volante y una tapa redonda que gira sobre la bisagra del fondo y se queda detrás del agujero, sin tapar el plano.

- **Un rip-mapa se reduce en una sola dirección por nivel.** En `texPx`, el nivel (ku, kv) sale de (ku − 1, kv) reduciendo solo el ancho; antes se reducía también el alto, que ya venía reducido, y la pared mostraba la mitad de arriba de su textura estirada. Solo pasa cuando la pared se encoge en las dos direcciones a la vez (ventanas pequeñas, paredes lejanas), así que a 1280 no se veía: el zócalo bajo el ventanal del cuartel desaparecía en negro en una ventana de 550 px. **Revisa siempre también a tamaño pequeño.**
- **Una bóveda de cañón necesita su tímpano.** El medio punto entre lo alto de la pared del fondo y la bóveda quedaba en negro; se pinta con su propia textura (sin los rótulos de la pared, que salían repetidos) y un arco de remate.
- **Una lona no es un cuadrilátero de un color:** borde de arriba que cuelga entre ojales, pliegues que se abren hacia abajo, brillo de mojado, gotas que resbalan y cuerdas a las estacas.
- **Verificado (v4):**
  - barrido cada 0,5 s sin errores; nombres sin duplicar; diálogos sin solapes;
  - 6141 eventos de audio sin errores;
  - hojas de contacto cada 8 s de toda la película y de cada escena tocada;
  - −17,0 / −18,0 / −15,4 / −15,3 / −14,5 / −16,2 LUFS por tramos (la noche, más baja a propósito), pico 0,95;
  - en CPU sin GPU, el cuadro más caro es el plano general del archivo (≈ 65 ms, igual que en la v3); el resto, 20–45 ms;
  - el mismo cuadro llegando de un salto, a 60 Hz o a 144 Hz (12 momentos, 0 % de diferencia);
  - MP4 1920 × 1080 a 30 fps, 18:15 exactos, −17,2 LUFS integrados (render en 33 min con tres navegadores).
- **La lluvia de fondo pesa en el volumen.** Con la lluvia a un cuarto (lo pidió el usuario: «más de fondo, no tan pesada»), cada tramo bajó de 1 a 3,7 dB. Subir el volumen general 2,3 dB solo recuperó 0,3–1,4 dB: el compresor del máster (umbral −20, razón 8) se come la subida. Si una capa de fondo domina el volumen, hay que medir de nuevo después de tocarla, y la compensación sale mejor en la música y los efectos que en el máster.
- **Un archivo de más de 400 MiB no se puede enviar por el chat.** 18 minutos a 1080p con CRF 18 son 462 MiB; la copia para enviar va con CRF 20 y el original se queda en `peliculas/`.

## Cuac-fu (short vertical de Ramiro Lagos fuera de canon, 0:52, en bucle)
- **El personaje de la casa se queda como es.** El primer corte rehízo a Ramiro en alta (un rig por piezas de 60 × 60 con el espejuelo, el vermiculado y la pluma rizada). Quedaba bien, pero no era Ramiro: el autor lo pidió con el sprite original. Regla: un personaje del elenco conserva su resolución, su contorno y su paleta en todas las películas, también en los especiales fuera de canon; el detalle se pone en el decorado y en el movimiento, no en el personaje.
- **Las poses nuevas se hacen editando el cuadro original,** como `chop`, `kick` y las alas de *Planta 99* (`kfBuild`):
  - se toma `ELENCO.ramiro.frame(...)` sin patas y se ensancha seis columnas por lado;
  - la cabeza (con sombrero y collar) se baja y se adelanta para la reverencia y para agacharse;
  - cada ala es una cápsula de píxeles desde el hombro, con contorno propio y la punta oscura. La lejana y las que suben por detrás de la cabeza solo ocupan huecos vacíos, así quedan detrás; para que asomen por encima de la cabeza hay que alargarlas;
  - las patas tienen sus posturas: abiertas, a la pata coja, patada alta (la pata sale de la barriga y sube por delante del pecho) y recogidas en el salto;
  - la cinta roja ocupa la fila de la frente, con un nudo y dos colas que ondean.
  
  Las poses son discretas: `kfMix` cambia de cuadro a mitad del tramo, nada se interpola. Los patitos son el mismo cuadro con `chick` a escala 0,55.
- **Lo que el personaje sostiene sale de la pose, no a ojo.** `kfBuild` devuelve, junto al cuadro, dónde quedan la punta de cada ala, la coronilla, el pico y el ala del sombrero, y `kfW` lo pasa al mundo. Así las tazas siguen las alas, el cuenco va en la cabeza, la libélula se posa en el pico, los palillos salen del ala y la gota cae del sombrero. Un punto suelto, sin el alto ni la escala del cuadro, da `NaN` y rompe el degradado del destello (lo cazó la hoja de contacto, no el barrido).
- **`pxBlit` gira alrededor de un punto fijo** (al 45 % del alto del lienzo). Un patito, que ocupa la parte baja de su lienzo, salía volando al rodar. Se compensa el pie con `d·sin θ` y `d·(1 − cos θ)`, donde `d` es la distancia del cuerpo a ese punto.
- **`FILM.draw` tiene que llamar a `T0()` al empezar.** Sin eso, todo se dibuja en píxeles desde la esquina: el acantilado salía en el sitio equivocado y la cámara «no hacía caso».
- **La cámara lenta frena los efectos, no la coreografía.** Un reloj de efectos (`kfClock`, la integral de un ritmo por tramos) mueve la cascada, la espuma, los pétalos y el shishi-odoshi. La gota y el ala que la parte siguen el tiempo real, así que el golpe cae donde se escribió.
- **`__seek` precalienta con tiempos negativos.** `(x) % 1` da negativo, el radio de un degradado sale negativo y salta una excepción. El barrido rápido (`__seek(t, 1)`) no lo vio; las capturas (`__seek(t)`, 30 fotogramas atrás) sí. Usa `x − floor(x)` y `t = max(0, t)` en `draw`.
- **Bandas semitransparentes que se solapan dejan rayas.** La cascada en 60 franjas tenía líneas horizontales. Ahora cada mitad es un solo `Path2D`, rellenado con un degradado, unas cuerdas de agua más claras y un patrón de hebras que corre con `pattern.setTransform`.
- **Una cascada que se parte necesita algo detrás.** El hueco es función de la altura y de dos frentes: abre de abajo arriba y cierra de arriba abajo. En la roca hay un ensō tallado que solo se ve al abrirse, más una onda, el arcoíris en la bruma y el ¡CHOF! cuando se cierra encima.
- **La utilería, a la escala del personaje.** La tarima es de personas, pero lo que usa Ramiro (el muñeco de madera, el perchero, el shishi-odoshi) va a escala de pato. Con el muñeco a 1,5 m, Ramiro parecía un juguete.
- **Lo que está entre la cámara y la acción la tapa.** Los postes del estanque cruzaban el plano medio de la roca. Con la cámara adelantada (`cz` 1250) quedan detrás de ella y no se dibujan.
- **En vertical, los textos se pelean por la parte de arriba:**
  - la caja de diálogo va a 0,1·H y choca con la etiqueta de la escena;
  - un grito de patito se lee mejor como onomatopeya que como diálogo;
  - `labelDraw` (a 0,58·H) tapaba a los patitos de los postes en el plano general: el reloj del avance rápido va arriba, como etiqueta.
- **El bucle:** los últimos 0,8 s dibujan el primer fotograma del gancho bajo un destello blanco que se apaga, y el gancho empieza sin etiqueta. Al repetirse, el corte no se ve.
- **Tres horas en cinco segundos se cuentan con todo a la vez:**
  - el reloj de la etiqueta;
  - el cielo, del rosa al dorado;
  - las nubes que corren (su tiempo va 40 veces más rápido);
  - el vapor del té que se apaga;
  - las sombras de los postes que giran sobre el agua;
  - un tic-tac que se acelera.
  
  Ramiro no se mueve: ese es el chiste.
- **Verificado:**
  - barrido cada 0,1 s sin errores;
  - 347 eventos de audio sin errores;
  - hojas de contacto de cada escena;
  - −14,4 LUFS integrados, pico −0,5 dBFS;
  - MP4 1080 × 1920 a 30 fps.

## Agua pasada · El arcade (el primer juego: sala de pruebas en el Invernadero)
- **Un juego no es una función del tiempo, pero sí de los pasos.** La simulación va a pasos fijos de 1/60 s con acumulador. El dibujo va a lo que dé la pantalla. Nada depende de los Hz. Las pulsaciones se guardan hasta el siguiente paso y **no se consumen durante el hit-stop**: si no, el golpe pulsado justo después de acertar se perdía.
- **El bot tiene que llevar el reloj.** Con `page.evaluate` paso a paso, el bucle real (`requestAnimationFrame`) seguía simulando entre llamada y llamada: G.t avanzaba 0,1 s por paso y la carrerilla «no salía». `__step` pone `MANUAL = true` y el bucle deja de simular. Para jugar minutos enteros, el bot vive dentro de la página (`__stepRaw`) y sale de ella cada 10 s.
- **Un `//` en una línea con varias sentencias se traga el resto, y `node --check` no lo ve.** Un comentario añadido al final de `resize` dejó sin escalar la resolución interna; otro, en `ramAtk`, se comió la llave de cierre. En código denso, comentarios `/* */`.
- **Las piezas prestadas leen cosas de su película.** Los efectos del Invernadero piden `FILM.DUR`, `agAt` y las pantallas colgadas. Lo que hay que hacer:
  - un `FILM` mínimo;
  - no llamar a sus `…Init`;
  - un reloj del decorado que dé la vuelta antes de que la película encienda sus pantallas (98,4 s) y mucho antes del derrumbe.
- **Las franjas del suelo dependen de la cámara.** Con la cámara del juego, más cerca y más picada, las 70 franjas del suelo lejano hacían escalones, y la luz del sol en modo `screen` se sumaba dos veces en cada solape de 1,2 unidades: rayas brillantes. Ahora las franjas miden unas 2,5 unidades de pantalla y la luz va sin solape. Se reasigna `drawFloor`, como el reproductor reasigna `resize`, sin tocar el módulo prestado.
- **Un sprite que gira, rueda o se tumba pivota en lo pintado, no en el lienzo.** El lienzo lleva márgenes (las alas de Cuac-fu ensanchan seis columnas por lado). El centro es el de la caja de lo que no es «.», y la altura de ese centro es la media altura de la caja girada: tumbado, rodando o de pie, siempre toca el suelo.
- **Los enemigos de un beat 'em up no reculan.** Con un sitio fijo a cada lado del protagonista, se alejaban cuando Ramiro se acercaba, y el combo nunca entraba. Además, al cambiar de lado al azar le pasaban por encima. Las reglas:
  - su lado es donde están;
  - si él se acerca, se quedan;
  - solo se apartan si se le meten dentro.
- **El combo pide golpes que empujan poco y un paso adelante.** Con el empujón de la película (70), la segunda ala dejaba la gota fuera del alcance del gancho. Con 22 y un paso de Ramiro en cada golpe, los tres entran.
- **El combo sigue aunque el golpe haya terminado.** Si el ala acertó, la siguiente pulsación en los 0,24 s siguientes sigue la cadena, como en las recreativas. Si falló, vuelve a empezar.
- **La dificultad se mide con un bot torpe.** Uno que solo persigue, pega y salta cuando hay un aviso llegaba a la oleada 14 sin despeinarse. Lo que la ajustó:
  - enfriamiento de 0,7–1,8 s entre ataques;
  - tres atacantes a partir de la tercera oleada;
  - ritmo que sube un 7 % por oleada;
  - un café de la Tetera al terminar cada oleada.

  Con eso, el bot pierde la primera vida hacia la décima.
- **El texto pixel no baja de 2 px por píxel de fuente.** En una ventana de 560 px todo se pisaba. La resolución interna queda entre 960 × 540 y 1280 × 720, y el navegador escala el lienzo.
- **La fuente pixel no tiene « » × © ni «…».** Salían como «?». En el HUD van comillas rectas, «X» y tres puntos.
- **El compresor tiene que ver la señal fuerte.** Con la ganancia después del compresor, este no hacía nada: −25,6 LUFS con pico 0,95 (bombo y caja muy picudos). La cadena buena: ganancia → compresor (−22 dB, 8:1) → recuperación → limitador suave, con la batería más baja frente al bajo y la melodía. Así queda a −14,9 LUFS con golpes y −16,9 solo la música.
- **Un juego se mide grabando sin tiempo real.** `__renderAudio(seg)` monta la misma cadena en un `OfflineAudioContext`, toca la música y una ráfaga de golpes a horas fijas (`AU2.tOver`) y devuelve un WAV para `ffmpeg ebur128`.
- **Verificado:**
  - bot de los verbos (14 situaciones con captura);
  - el bot jugando solo 4 minutos, más de 10 oleadas;
  - teclado real a 1280 y a 560 px;
  - móvil emulado con los botones táctiles;
  - 31 efectos y la música;
  - todo sin errores.

## Archivos de A.G.U.A. (el primer juego de pasear: Almagre de punta a punta, cinco expedientes)
- **Las zonas de las películas sirven para un juego sin tocarlas.** La Ribera, la Plaza, la Playa y la Reserva (`mapas/src`), la calle y el parque de *Entre el Vapor y el Bit*, Molienda y el cuartel de *Licencia para graznar* compilan juntos en un build, como en *Agua pasada*. Lo que hay que dejar fuera:
  - `19_reproductor.js`, que espera los botones de la película;
  - `25_vertical.js`, que envuelve su `drawFrame`.
- **Una zona sin gancho de personajes también sirve.** `drawParque` no tiene `o.items`, pero su lista de profundidad es global y se vacía en su único `flush`. Si los personajes se meten con `put` antes de llamarlo, salen ordenados con todo lo demás.
- **Una calle de película es demasiado larga para un juego.** La calle Almagre mide 125 m: cruzarla andando costaba casi un minuto. Lo que funcionó:
  - recortar cada zona al tramo con más vida (la calle, de 5 000 a 11 300);
  - andar un 45 % más deprisa cuando no hay gotas a la vista.
- **La cámara de cada zona se busca con capturas.** La de la película (zoom 2,2) dejaba el banco del parque tapando medio cuadro; zoom 1,5 con el horizonte alto se lee como un lugar.
  - **En los exteriores**, la cámara frena a 2 m del borde: si frena antes, Ramiro queda medio fuera de cuadro justo al salir.
  - **En la playa** la barandilla del paseo quedaba entre la cámara y la arena. La cámara se adelanta (`zcam`) por detrás de la barandilla, que así no se dibuja.
- **Las fachadas de la calle están al otro lado de la calzada** (z 1 400) y Ramiro anda por la acera de acá (z 560). Para entrar en Molienda «cruza la calle» con una acción.
- **Un bot que juega la partida entera, andando, es la mejor prueba.** `pruebas/recorrido.js` va de zona en zona por los bordes y las puertas (busca la ruta en el grafo de salidas), habla, pelea y cierra los cinco expedientes. Encontró lo que las capturas no ven:
  - la mesa del laboratorio bloqueaba tanto que no se podía llegar a la Tetera;
  - al caer, Ramiro se reanimaba con un `setTimeout`, que va por el reloj real; con el bot llevando los pasos no llegaba nunca. **En un juego, todo lo que pasa «después» va por el reloj de la simulación**, aquí en el propio fundido de vuelta al cuartel.
- **El bot también se equivoca.** Usaba la lista de cosas cercanas del paso anterior, que un diálogo había dejado vieja. Tenía que pedirla de nuevo (`cosasZona()`).
- **`pkill -f texto` se lleva por delante el comando que lo contiene** si el texto aparece en él.
- **Lo que el modo de una pantalla prestada pide de su película.** La pantalla de misión del cuartel en modo `mapa` lee `SC2` de *Licencia para graznar*. `cuScreen` acepta una función que pinta: con ella van los expedientes del año.
- **El volumen por modo de música.** Paseo −16,9 LUFS, pelea con golpes −14,5, café −18,2 y cuartel −20,3 (subido desde −22,8: por debajo de −20 se pierde), pico 0,95. `__renderAudio(seg, conFx, modo)` graba cada modo. *(Ojo: estas cifras llevaban encima la música de la portada; ver la segunda vuelta.)*
- **Verificado:**
  - la partida entera por el bot (5 expedientes, unos 14 minutos de juego, una caída con vuelta al cuartel), sin errores;
  - 39 efectos y los cuatro modos de música;
  - guardar y «Continuar»;
  - teclado real, ventana de 560 px y móvil emulado;
  - unos 32 ms por cuadro en CPU sin GPU.

### Segunda vuelta: una canción por zona, el tema de Ramiro en las peleas, vecinos que se asustan, enemigos nuevos y volumen
- **Grabar sin tiempo real con el bucle en vivo encendido mezcla las dos cosas.** `__renderAudio` cambia el contexto de audio global por un `OfflineAudioContext`; mientras graba, `requestAnimationFrame` sigue llamando a `musTick`, que ve ese contexto y le programa la música de lo que esté en pantalla (la portada). Las medidas de la primera vuelta salían con la portada encima. **Regla: al cambiar el contexto global para grabar, todo programador en vivo se calla** (aquí, `AU2.grabando`). Se nota porque dos canciones con la misma ganancia miden distinto según el orden.
- **Una canción = bpm, pasos por pulso, pasos por compás y una función por paso.** Con tres pasos por pulso salen gratis el swing (la calle) y el 6/8 (la giga de la Ribera); con dos y seis por compás, el vals. `vuelta` dice a qué compás vuelve al repetir, así la intro de la pelea no se repite. Al cambiar de canción se empieza por el compás 0: cada pelea arranca con su intro.
- **Una versión extendida se construye con secciones, no alargando el riff.** El tema de *Licencia para graznar* (cuatro compases) da 24: intro con el acorde de espías, A, A doblada con acordes a contratiempo, una B nueva (Lam · Do · Re · Si7), un puente que sube por cromatismos hasta el fa (que lleva al riff un tono más arriba) y un final con paradas. El espectrograma (`showspectrumpic`) confirma la forma sin oírla.
- **Igualar canciones en LUFS pide dos pasadas.** El compresor no es lineal: bajar 3 dB la entrada baja menos la salida. Medido: canciones de paseo −16,2 a −17 LUFS, Molienda −18, la Reserva −18 (ambiente), el cuartel −20, la pelea con golpes −14,3, pico 0,95.
- **Una familia de enemigos es una sola entidad con variante.** Barro, granizo, chorro y nubarrón son gotas con `g.v`: comparten golpes, combo, agarre, charcos y oleadas; cada una cambia solo lo suyo (vida, velocidad, cómo ataca, cómo muere). El nubarrón flota a la altura de un salto: la comprobación de altura de los golpes ya obliga a la patada en el aire, sin código nuevo. Las migas no miran la altura, así que también lo bajan (y está bien).
- **Un enemigo que espera debe tener un final.** El charco que mira se levanta cuando Ramiro pasa cerca o, si no, a los 6 s: si no, la oleada podía quedarse esperando para siempre.
- **El bot aprende cada enemigo nuevo.** Con el nubarrón se quedaba debajo dando puñetazos al aire; con los charcos, quieto (no son golpeables). Ahora salta y patea lo que está alto y se acerca a los charcos.
- **Un aviso que no para el juego tiene que verse.** El primer bocadillo de los vecinos salía debajo del cartel de la zona, o de un vecino fuera de cuadro. Espera a que acabe el cartel y a que el vecino esté dentro del cuadro.
- **El volumen del jugador, aparte de la partida.** Música y efectos de 0 a 10 (2 dB por punto, el 8 es la mezcla medida) en su propia clave de `localStorage`: borrar la partida no cambia el volumen.

### Tercera vuelta: cinco jefes, cinemáticas, el mapa de las tuberías, la noche y un sexto expediente
- **Una cinemática es una lista de planos como datos** (zona, cámara de x a x2 y de zoom a zoom2, actores, subtítulos, efectos a tiempo, carteles) y corre con su propio reloj a pasos de 1/60 s: el bot las ve igual que una persona, y lo que cambia el juego va en `alAcabar`, que también se ejecuta si se saltan.
- **Los subtítulos van en la franja negra, no en una caja.** La caja de diálogo del juego tapaba la mitad del plano; en una franja inferior más alta que la superior se lee y se ve todo.
- **Cada plano necesita su altura de encuadre.** Con la cámara de la zona, los planos cerrados dejaban al personaje en el borde de abajo; `yc` y `sy` por plano lo ponen donde toca.
- **Los jefes hablan con su cara.** Si `retrato()` sabe pintar al jefe con su propio sprite (`JEFES[id].cara`), sus frases dejan de ser del narrador entre comillas y ganan voz (bleeps con su tono).
- **Un jefe es una gota más** (`g.v = 'jefe'`): los golpes, las migas, las gotas lanzadas, los encuentros y el bot les llegan sin código nuevo.
- **La armadura tiene que doler poco.** Con el golpe acorazado al 30 % el bot tumbaba a tres jefes en unos 30 s, dando golpes sin parar. Al 12 % (y al 140 % en su momento de flojera) cada pelea dura entre medio minuto y dos y medio, y hay que aprender cuándo pegar.
- **La flojera tiene que pillar a mano.** Don Hidrante embestía 1000 unidades y se quedaba destapado fuera del cuadro: nadie llegaba a tiempo. Ahora frena 260 unidades después de pasar a Ramiro.
- **Los avisos, como datos.** Cada ataque deja en `G.peligros` lo que va a doler (rectángulo o círculo en rojo: apártate; amarillo: salta). Se pintan en el suelo y el bot los lee: aviso y bot no pueden discrepar.
- **El bot también se queda enganchado en un combo.** No le daba tiempo a cambiar de carril ante una embestida; ahora la salta en el último momento (la embestida no alcanza a Ramiro en el aire, como a una persona).
- **Ojo con las pruebas que llaman al bot paso a paso.** `P.pelear(1)` reiniciaba su contador en cada llamada y el bot no golpeaba nunca (golpea cada siete pasos): parecía que los jefes eran inmortales.
- **Un reintento solo si no hay pelea.** Tras una caída, el bot volvía a por el jefe; si la pelea seguía en marcha, el mapa (con razón) no le dejaba viajar.
- **La noche que no se veía:** el parque solo pasaba a noche a las 21:00 y la calle no tenía noche. Ahora el parque es de noche desde las 19:30 (con atardecer naranja antes) y las zonas sin noche propia llevan un velo azul que multiplica (con un poco de luz alrededor de Ramiro).
- **Ramiro, tranquilo:** la cara de enfado era la de siempre; ahora solo la pone si hay gotas cerca o un encuentro en marcha.
- **Un mapa con nombres largos se pisa.** Nombres cortos y, alternando, encima o debajo de cada zona.
- **Renumerar expedientes pide migrar las partidas guardadas.** El 005 era la crecida y ahora es el 006; `migraPartida` lo mueve, da por vencidos los jefes de lo ya cerrado y marca las zonas como visitadas.
- **Curarse solo, pero con tope.** Tras 5 s sin golpes Ramiro recupera 5 de vida por segundo, hasta el 75 % paseando y el 50 % peleando: perdona los errores sin quitarle sentido al té de la Tetera ni al café de Valeria. El reloj es el de la pelea (`G.t`), así que no corre en diálogos ni cinemáticas, y la muesca en la barra dice hasta dónde llegará.

### Cuarta vuelta: todos los sitios de la serie, un año de uno en uno, herramientas y jefes secretos
- **Un punto de entrada invisible «desaparece».** La puerta del Invernadero seguía ahí, pero sin dibujo y con un disparador de 40 cm en el borde de la franja: nadie la encontraba. Toda puerta se dibuja (puerta, cartel, felpudo) y se activa en un radio generoso.
- **Los escaparates necesitan su atlas.** `interiorWindow` sale sin pintar nada si nadie llamó a `interiorAtlas(...)` en la carga: las películas lo hacen, el juego no lo hacía, y la plaza perdió los ventanales sin un solo error.
- **Cuando dos películas usan el mismo nombre, un ámbito propio.** Juntar casi toda la serie chocaba en nombres (`vestibuloPaint`, `drawGaleria`, `drawSotano`…). Los módulos de *¡Tiembla, Fermín!* y el vestíbulo del Medialuna van envueltos en `const ULLOA = (() => { …; return { … }; })()` y solo sale lo que se exporta. Un adaptador dentro del mismo ámbito (`adaptadores/ulloa.js`) usa lo de dentro (`SALAS`, la noche, la luna) sin sacarlo. Si un módulo de fuera llama a uno de dentro (`drawHotel` → `lobbyDecor`), una función puente con ese nombre.
- **Si un módulo prestado usa el reloj de su película** (`dustPut` lee `T`), el juego tiene que dárselo: un `ReferenceError` en el primer cuadro del sitio nuevo.
- **Pintar al entrar, por pasos.** Pintar todos los decorados en la carga la alargaría un minuto; pintarlos de golpe al entrar congelaba diez segundos la mansión. Ahora el fundido se queda en negro y pinta un paso por cuadro de simulación, con un rótulo y una barra.
- **Un suelo alto, con la cámara.** En el teatro las tablas están a 1,10 m: en vez de tocar la física, todo lo del juego se dibuja con `CAM.y` bajada esa altura, que en perspectiva es lo mismo que subirlo.
- **`fr()` pone la cámara en z 0.** Para un decorado que se mira desde dentro (la platea, el jardín de la mansión, las salas con la fachada a la espalda) hace falta una cámara a una z fija o que siga a Ramiro (`frZ`), con su propia altura.
- **En un interior caben pocos metros.** A 3 m de la cámara se ven unos 5 m de ancho: en las cinemáticas de la cocina y la azotea, el jefe y los vecinos quedaban fuera del cuadro. Cámara al punto medio y repartir a la gente en ±2 m.
- **El tamaño del jefe depende de la sala.** Con la misma escala que en la plaza, la olla exprés ocupaba media cocina: el `k` de cada jefe se ajusta a la cámara de su sitio (y su caja de golpes con él).
- **Un año de uno en uno es más claro que tres casos abiertos.** El siguiente expediente es siempre el primero que no está cerrado: las partidas antiguas siguen valiendo (lo cerrado, cerrado; los casos nuevos quedan por delante) y no hace falta otra tabla de orden.
- **La mañana como molde.** Hoja del calendario, Almagre esa mañana y el teléfono rojo: siete mañanas distintas son siete listas de frases, no siete cinemáticas escritas a mano.
- **Un juego de golpes para todos los jefes nuevos.** Chorro, arcos, ola, embestida, giro, géiseres, remolino, bumerán, telón y llamada, como datos (`MOV`): un jefe nuevo son su sprite, su ciclo por fase y su estado flojo.
- **Lo que cae a lo ancho se esquiva de lado.** El telón ocupa toda la profundidad del escenario y el bot, que huía siempre hacia el fondo o hacia delante, se lo comía dieciocho veces: los avisos que cubren toda la franja se esquivan en x.
- **Probar los jefes con el encuentro de verdad.** El banco de pruebas los lanzaba con otro nombre de encuentro y sin el multiplicador de dificultad del Rey: allí ganaba siempre y en la partida caía cinco veces. El bot ahora abre el paraguas cuando algo le va a caer encima, como haría una persona.

### Quinta vuelta: ayuda al apuntar
- **En un beat 'em up con profundidad, el carril exacto frustra.** Con el golpe limitado a ~33 cm de profundidad, rodeado de gotas en carriles distintos se falla casi siempre. La ayuda alarga el alcance en z (46 cm más) solo para los golpes de Ramiro, nunca para los de las gotas, y acerca medio carril a la que recibe el golpe para que el combo siga. Activada de serie y desactivable, con su clave aparte en `localStorage`, como el volumen.

### Sexta vuelta: la calle renovada, entradas de verdad y el primer episodio jugable (Licencia para graznar)
- **Las entradas, como en la serie.** Los postes con rótulo que puse para llevar a cada sitio no salen en ninguna película. Ahora se entra como en Molienda: se cruza la calle hacia la fachada del edificio (un paso de cebra delante dice dónde), y los sitios tienen el rótulo que tienen de verdad (la marquesina del teatro, el letrero de Brasa y Bruma) en su propia fachada.
- **La calle renovada sale de los ganchos de la de siempre.** `drawCalle(t, { facades, facadesMirror, floorFx })` cambia los cartones pintados por edificios con volumen e interiores (23_fachadas) sin tocar la película; Molienda y el Hotel Medialuna entran en ese mismo gancho con su fachada pintada.
- **Repintar un edificio ya pintado deja restos.** `facadePaint` guarda en el edificio el escaparate (`shopW`), las ventanas y la puerta: al convertir una tienda de la plaza en portal hay que borrar esas claves antes de volver a pintarlo, o el escaparate sigue ahí sin tienda y revienta en `sh.tipo`.
- **Un módulo que añade a otro tiene que ir detrás.** El episodio añade sus tapas y nodos al mapa: en `63_` la carga se paraba con «Cannot access 'TAPAS' before initialization» y el juego no llegaba a la portada. Pasó a `77_`. (Y el bot, que esperaba la portada, se quedó mudo cinco minutos: la prueba de carga primero.)
- **Un episodio es un expediente más.** Con `episodio: true` en la tabla de casos, el episodio hereda el dormir en el estanque, su «mañana» (el prólogo de la película), el objetivo, el mapa y el guardado; solo hay que pedir que el año esté acabado.
- **Un personaje del elenco como jefe.** El Doctor Beige no es un sprite de jefe pintado en cuadrícula: el jefe usa el juego de golpes común y se dibuja con `pxDraw('beige')`; las cinemáticas preguntan al jefe cómo dibujarse (`actorCine`).
- **Lo gris del Rayo Sinergia, como estado.** Si el rayo toca, Ramiro se dibuja con el «render» de plastilina de la película (`plasticDraw`) y anda lento sin poder pegar un par de segundos: el chiste de la película convertido en mecánica.
- **Donde no hay alcantarilla, se levanta allí.** Caer en la Isla Gris mandaba al cuartel, sin camino de vuelta (la isla aún no está en el mapa): ahora se levanta en la misma zona y la pelea vuelve a empezar.
- **El bot no espera al «hit-stop».** Tras el último golpe del entrenamiento quedan unos cuadros congelados (`G.hs`): el bot pulsaba M, elegía el estanque y pulsaba E en esos cuadros; el mapa se abría después con la selección reiniciada a «estás aquí» y se tragaba la E. Toda la partida siguiente fallaba en cadena desde ahí. El piloto espera a que pase la pausa y a que el mapa esté abierto antes de elegir. Para un jugador no pasa: las pulsaciones esperan y la mano no es tan rápida.

### Séptima vuelta: el jefe del río es difícil (y se queda así)
- **Ayudar sin bajar la dificultad.** Hubo quejas del Rey Gotón de la crecida. En lugar de quitarle vida o golpes, Ramiro lleva ese día una herramienta más: **trozos de pan** que curan. Comer cuesta: quieto casi un segundo y, si le pegan, se le cae. El jefe es el mismo; lo que cambia es el margen del jugador, y hay que elegir el momento.
- **El chiste sale del reparto.** Rosa es un pancito de masa madre: la herramienta nueva trae una escena de silencio (sin música) en la que Ramiro se come el pan delante de ella, con los párpados a media asta (`tired`). Antes de inventar un gag, leer la ficha del personaje en el elenco.
- **Un nombre corto choca seguro.** `PAN` ya existía en las recetas de *Vapor y bit*; el control de nombres repetidos de `build.py` lo paró. Pasó a `PANES`.
- **Un objeto en el pico, a escala de la celda.** El primer trozo de pan medía una celda de Ramiro por píxel y le tapaba la cara entera, como una caja. A 0,6 de la celda, a la altura del pico y algo por delante, se lee como pan.

### Octava vuelta: el episodio 2, *Frecuencia Medialuna* (una película sin villano)
- **Si la película no tiene malo, el juego no se lo inventa en la historia.** *Frecuencia Medialuna* es triste y nadie es malo: Ramiro echa una mano (busca piezas, protege el soldador). El rival sale del ambiente: una semana de lluvia, y de ella **Doña Borrasca**, «siete días lloviendo y nadie la mira». Su derrota repite el tema de la película: nadie la escuchaba, y la primera canción va para ella.
- **El orden de la serie manda en el mapa.** La azotea del hotel (la antena de Lola) estaba abierta desde *Licencia para graznar*; ahora se abre dentro del episodio 2, cuando Lola tiene las piezas, y la lavadora secreta llega después.
- **Un encuentro con «hasta».** Proteger algo un rato no se cuenta en oleadas: `ENCUENTROS[id].hasta()` hace que las oleadas vuelvan a empezar hasta que se cumple, y entonces se evaporan todas. La barra (la antena que sube) baja si una gota llega al soldador.
- **Planos de película en la cinemática del juego.** Un plano puede llevar `cam(t, u)` con las cámaras de la película (`camKeys`), y una zona puede existir solo para las cinemáticas (Rejilla, la cabina) con sus pinturas perezosas, sin salir en el mapa.
- **Un jefe que flota no puede ser enorme ni ir pegado a la pared.** Doña Borrasca empezó al doble de tamaño y se iba al borde del tejado, medio fuera de cámara: el bot no conseguía acabar con ella. Más pequeña, más baja y con la x limitada a lo que se ve. El dibujo flota; la caja de golpes sigue en el suelo y baja de verdad cuando está flojo («¡SIN CHISPA!»).
- **Para fotografiar una cinemática, lánzala a mano.** El piloto pasa las cinemáticas dentro de su pelea (`dialogos`), así que las capturas «a media duración» no llegan nunca. Y si se salta de zona con `__ir` justo antes de una cinemática, la lista de cosas que se dibuja es la de la zona anterior (Rosa apareció en la azotea): es un artefacto de la prueba, no del juego.

## Campaña del final de temporada (cuatro shorts verticales con escenas de *Agua pasada*)
- **Un montaje vertical de una película horizontal no vuelve a dibujar nada.**
  - Se concatena la película entera, sin tocarla, y después un módulo que guarda su `FILM.draw`, `FILM.events` y `FILM.beds` y los sustituye.
  - Cada toma es la película dibujada a su hora (`AP.draw(src)`).
  - La página es 9:16 y la película no lleva `FILM.vertical`, así que el motor reencuadra cada plano solo.
- **El reencuadre busca a quien habla con la hora del cuadro.** En un montaje esa hora es la del short, no la de la película: hay que darle la de la película (`VERT.speaker = vertSpeaker(src)`). Si no, sigue a quien no habla.
- **Cambiar `FILM` después de `bootFilm()` funciona.** La carga lee `FILM.load` después de su primer `await`, y el bucle lee `FILM.DUR` en cada cuadro. Las marcas de capítulo sí hay que rehacerlas (`chap.innerHTML`).
- **El sonido de una toma son los eventos de la película que caen dentro, movidos a su sitio,** más los lechos a la hora de la película. Las notas largas que empezaron antes del corte no suenan. Lo tapan un «tic» de gota en cada corte y un golpe grave al empezar cada short.
- **Las tomas se eligen en la película compilada, no en el guion.** La v4 de *Agua pasada* había cambiado:
  - el prólogo («Siete expedientes… Siempre él», sin caras);
  - la traición (el motivo de Rosa pasa al epílogo);
  - el plan, que se queda en «A medianoche…»;
  - el símbolo del cambio, que pasa de la gabardina a la placa.

  Los tiempos se sacan del `DLG` de la página construida.
- **Vista previa en vertical (`?ap`):** la película entera, a su hora, en la página 9:16. Las capturas de la página original salen en 16:9 porque su escenario es 16:9, y no sirven para elegir encuadres verticales.
- **Una campaña necesita una idea que se repita y avance.** Aquí es la regla del río del episodio: el agua sube un poco en cada tarjeta (3 días → 2 → mañana → hoy) hasta rozar la raya roja. Lo demás también se repite:
  - el gancho, en la mitad de abajo, porque en vertical la caja de diálogo va arriba;
  - la etiqueta FINAL DE TEMPORADA con la cuenta, en la esquina de arriba;
  - el parpadeo negro en cada corte;
  - el mismo cierre de sonido (subida, golpe, neón que zumba y un acorde que se queda).
## Motor · el tope de 1080p que nunca se aplicó
- **El mismo `//` que en el arcade, pero en el reproductor del motor.** Al añadir el tope vertical, `resize` quedó así: `const k = …;   // tope: 1080p, también en vertical (1080×1920) w = Math.round(w * k); h = Math.round(h * k);`. El escalado era parte del comentario y nunca se ejecutaba. En una pantalla 4K, o con `devicePixelRatio` 2, el lienzo salía a resolución completa y cada cuadro costaba mucho más. Ni `node --check` ni el build lo ven, porque la sintaxis sigue siendo válida. Tampoco las capturas: solo cambia el coste, no la imagen. El arcade ya lo había sufrido en su propia `resize`, pero el arreglo no llegó al motor.
- **La regla:**
  - el comentario va al final de la última sentencia de la línea, o en su propia línea;
  - si tiene que ir en medio, como `/* … */`.
- **Cómo buscarlo:** `grep -rnE "; *// .*; " --include=*.js Claude-Hollywood` da los candidatos. Hay que mirarlos a mano, porque casi todos son comentarios con «;» en el texto. Lo que delata el fallo es código detrás del comentario: una asignación, una llamada o una llave.
- **Cada película construida lleva su propia copia del motor.** Arreglar `19_reproductor.js` no arregla `peliculas/*.html` ni los `dist/`. Reconstruirlas tampoco era buena idea: algunas `dist/` están desfasadas respecto al motor, y Cuac-fu habría cambiado 315 líneas. Se cambió solo la línea rota en las 43 copias y se comprobó cada una con Playwright.
- **Cómo comprobar el tope:** abrir la película en una ventana grande (2560 × 1440 con `deviceScaleFactor` 2) y leer `cv.width` y `cv.height`. Con el arreglo dan 1920 × 1080; en vertical, 1080 × 1920.


## ¿Truco o pato? (especial de la Noche de Ánimas, 13:32, la primera tras la temporada)
Hecha en modo asistido: propuesta, notas del director (la segunda Noche de Ánimas, porque la primera se jugó en *Archivos de A.G.U.A.*; Rosa se queda en la jaula, pero ayuda desde ella; el abrazo y el perdón; un tema por personaje en su primer plano) y luego producción.
- **La lista de módulos del juego sirve de base para una película con todo Almagre.** *Archivos de A.G.U.A.* ya concatena sin choques los decorados de toda la temporada. Copiar su `PRESTADOS` y su comprobación de nombres repetidos ahorró la búsqueda a mano. Aun así, `TIT` (los tiempos de los títulos) chocó con `graznar/src/30_insertos.js`: la comprobación lo cazó al primer build.
- **La Mansión Ulloa entra en una película por su ámbito.** Como en el juego, `tiembla-fermin/src/*` va dentro de `const ULLOA = (() => { … })()` con un adaptador propio (`truco-o-pato/ulloa/adaptador.js`: `salaFilm`, `mansionFilm`, `valsUlloa`) que solo exporta lo que la película necesita.
- **Encuadrar por la altura del personaje, no a ojo.** `cuTP(id, x, z, k)` saca la escala de `ALTO[id]` (k = 1: el personaje ocupa un tercio del alto) y pone la cámara a `d` cm. Antes, cada primer plano necesitaba tres pruebas. Lo que sigue fallando es lo que queda delante: una columna de A.L.M.A. (`AL.COLS`) tapaba a Beige, una estantería a Tarifa, un banco a Rosaura y un puesto a Severino. **Antes de colocar a alguien, mira qué hay entre él y su cámara.**
- **`cEnc` no vale con la cámara muy cerca y el decorado lejos.** En Brasa y Bruma el zoom salía a 0,24 y la cocina parecía una maqueta al fondo de una nave. Los decorados con cámara propia (la cocina usa `z: 0` y zoom 0,9) se encuadran con su cámara nativa, calculando `ty` para que los pies caigan donde quieres.
- **Un tinte `screen` en una escena de noche la vuelve lechosa.** Con niebla y halos encima, la plaza parecía vista a través de un cristal. De noche: niebla ≤ 0,25, sin `screen` global, y los halos de las bombillas de los puestos con radio y alfa bajos (los cerca de la cámara crecen con `PS`).
- **Para una escena íntima en una jaula, la cámara va dentro.** Con la cámara fuera, la malla se come el perdón y el abrazo. Con la cámara pasado el frente (`z > AL.CAGE.z0`) y a 60–70 cm, los dos personajes llenan el cuadro y la malla solo aparece a los lados.
- **Disfraces sin tocar los sprites:** sombreros de bruja, fedora de papel, cuernos, sábanas y capas se dibujan en pixel art encima de cada sprite, colocados con su caja real (`cajaTP` lee el contorno opaco una vez y lo guarda). Así cualquier personaje del elenco se disfraza con una línea.
- **Pipa y Tito de Pato de Oro:** la misma ficha con la paleta pasada a cartón dorado según la luz de cada color (`oroPalTP`), manteniendo el contorno y los ojos.
- **Opciones que no son booleanas:** `botones` con `lit: true` rompe el cuadro (espera una lista de botones). Mira la ficha antes de pasar una opción nueva.
- **Un tema por personaje en su primer plano funciona como montaje de equipo.** Quince primeros planos de 5 s, cada uno con su motivo de 4–5 s, sobre un lecho del tema de la noche en voz baja (sin melodía), leen como un desfile y no como quince cortes sueltos.
- **Verificado:** 0 errores en el barrido segundo a segundo (748 s); 5167 eventos de audio sin errores; entre −14,5 y −16,9 LUFS de día y en la fiesta, −17,2 a −18,6 en la Ribera, la jaula y la Junta (a propósito); unos 3 ms de mediana por cuadro en las escenas más cargadas (CPU, sin GPU).
### Segunda vuelta: las notas del director
- **El tono lo marca lo que acaba de pasar.** La primera versión era una fiesta alegre; el director la quiso más dura: Almagre acaba de estar a punto de perderlo todo y la fiesta es para distraerse. Teo y Rosa lloran (una lágrima en pixel art que baja por la mejilla, `lagrimaTP`) y Ramiro dice por fin lo que siente («Mi agencia era mentira. Y mi jefa... La echo de menos»). En una serie cálida, el episodio después de la gran crisis puede y debe doler.
- **El orden de las causas importa.** Rosa no puede estar cocinando antes de que nadie se lo pida: la primera versión le quitaba a Teo su gesto. Ahora está sola y triste, Teo dice «Mi segunda está en una jaula», le pide a Ramiro que se lo pregunte, y solo entonces Rosa se levanta. Revisa que cada acción tenga su causa en pantalla antes.
- **El sonido de ambiente, muy por debajo de la música.** Los lechos (gente, río, cocina, noche) se oían demasiado: van al 10 % de la primera mezcla (`AMB_TP`). Al bajar tanto el ambiente, la película queda entre −15 y −19 LUFS sin tocar la música.
- **Un personaje anda al revés si su `flip` no sigue a su movimiento.** En la plaza, Ramiro caminaba hacia la izquierda mirando a la derecha. Regla: `flip` es `true` cuando la x baja. Repásalo en cada desplazamiento.
- **Los decorados con escalera ocupan su sitio.** En el vestíbulo de la mansión, la escalera empieza en z 260 y ocupa el centro: quien está ahí la atraviesa. Y quien «sale» no puede ir hacia una pared: Ramiro sale hacia la puerta, que está detrás de la cámara (z baja), y se funde.
- **Las puertas que se abren de canto parecen varas.** Al abrir del todo, las hojas de la Mansión Ulloa quedaban casi de perfil; y las dos columnas interiores del pórtico, pegadas a la puerta, se leían como dos varas. Se quitaron solo en esta película con un parche de build (`PARCHES` en `truco-o-pato/build.py`, que exige encontrar el texto exactamente una vez), sin tocar *¡Tiembla, Fermín!*.
- **El motor: `jaula3D` con la puerta abierta dejaba los travesaños cruzando el hueco.** Ahora, con `door.open > 0`, los travesaños de ese lado se cortan en el hueco. Ninguna otra película abre esa puerta, así que no cambia nada más.
- **El horizonte de la ciudad, detrás de la plaza, parecía un esqueleto de cristal.** `CAX.skyline` está a 90 m y con transparencia; detrás del Ayuntamiento se leía como un edificio hueco. En la plaza se quita mientras se dibuja (`plazaSinHorizonteTP`), y se usan las fachadas del juego (el Teatro Principal y Brasa y Bruma con su rótulo).
- **De noche, la noche es azul.** A.L.M.A. de noche usa la farola de sodio (naranja), que se leía como luz de día. Para esta película se envuelve `almaSol` y se cambia a luz de luna mientras dura la escena (`NOCHE_AZUL_TP`).
- **Las cosas del agua no pueden quedar sobre el prado.** Las barquitas del río, con la cámara baja, caían en pantalla por debajo del borde de la orilla y parecían flotar en el pasto. Si el punto queda por debajo del borde del talud (`PJ(x, 0, ORI.BANK)`), no se dibuja: el talud lo tapa.
- **Un corro alrededor de alguien no se resuelve con primeros planos.** Con quince personas en la plaza, cada primer plano de un villano tenía a otro delante. Funcionó que cada uno se adelante hasta Rosa cuando le habla y vuelva al corro, con un plano a dos fijo.
- **Un disfraz no debe tapar la cara si el personaje tiene que emocionarse, ni parecerse a otro efecto.** Las vendas de momia de Teo le tapaban los ojos (y la lágrima); bajadas al cuerpo, las rayas horizontales se leían como las estelas de correr. Teo va de diablillo, con cuernos encima del gorro: un disfraz que se lee en la silueta y deja la cara libre.

- **Verificado (v2):** 0 errores en el barrido de 812 s; 5360 eventos de audio sin errores; de −15,1 a −16,9 LUFS en la mayoría de secciones, −17,2 en la jaula y −18,7 en la Junta (a propósito); el cartel, −14,7.

## Mapa de Almagre (el datapad de Ramiro)
- **El mundo se pinta una vez en un lienzo pequeño (640×360) y se amplía sin suavizado.** El zoom es solo el rectángulo de origen de `drawImage`; el píxel sigue siendo píxel a cualquier aumento.
- **Lo que tiene que leerse va en la pantalla, no en el mundo.** Nombres, chinchetas, Ramiro y las tuberías se dibujan en coordenadas de pantalla (`aPantalla`), con tamaño fijo; si se pintaran en el mundo crecerían con el zoom y taparían el mapa.
- **El terreno con `ImageData` y tramado de Bayer.** 230 000 `fillRect` de un píxel son lentos; un bucle sobre `ImageData` con una rejilla de Bayer 4×4 da los tonos de hierba, arena y mar en un instante y con aspecto de 16 bits.
- **La noche es una copia del día:** `multiply` con un azul y luego las ventanas, farolas y neones que se apuntaron al pintar (`luz(x, y)`). Se mezcla con `globalAlpha`, sin repintar nada.
- **Los rótulos de 3×5 se pisan con las ventanas** si la fachada se pinta después del letrero (pasó con HOTEL y MOLIENDA): primero las ventanas, luego la caja del rótulo, más ancha que el texto.
- **Las chinchetas cercanas se montan en el móvil.** Los nombres de los sitios solo salen siempre en pantallas anchas; en el móvil, al señalar uno. Separar los sitios de una zona pequeña al menos 12 px del mundo.
- **Un sitio fuera de la vista no se aprieta contra el borde:** las guaridas fuera de pantalla se saltan, porque pegadas al borde se pisaban unas con otras.
- **Un mapa web y el mapa de un juego pueden ser el mismo mundo.** *Archivos de A.G.U.A.* toma `mapa-almagre/src` en su propio ámbito (`DATAPAD`, como `ULLOA`), porque nombres como `ZONAS`, `GUARIDAS`, `TAPAS` o `clamp` ya existen en el juego. Solo salen las funciones de la lista; la pantalla web (`40_datapad.js`) se queda fuera.
- **En un mapa de juego, los nombres de las puertas se pisan.** En la calle hay cinco sitios en pocos píxeles: las zonas llevan siempre su nombre, y las puertas solo cuando están elegidas.
- **En una zona compartida, solo lo del motor.** `txt` (la letra pixel) es de los juegos, no de Escenarios: el rótulo de la cocina de Brasa y Bruma va con `fillText`, para que la zona sirva en cualquier película.
- **La bruma que cruza la pantalla va en su profundidad.** Pintada al final, una banda de niebla del mar pasaba por delante de la fachada; metida en la lista con la z del mar, queda detrás del restaurante.
- **Un decorado que el juego necesita cambiar se cambia con una opción, no con una copia.** El sótano inundado de *¡Tiembla, Fermín!* tiene que vaciarse en *Archivos de A.G.U.A.* (el desagüe del episodio 3): `drawSotano` aprendió `o.baja` (cuánto ha bajado el agua: los muros mojados, el suelo con charcos, seis peldaños más, los toneles que se posan) y `o.piano`, recortado en la línea del agua. Sin esas opciones, la película se dibuja igual que antes: se comprobó con el barrido de toda su línea de tiempo.

