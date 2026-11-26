# REGLAS · lo mínimo para arrancar una producción

Resumen de `LECCIONES.md` para empezar sin leer sus 1400 líneas. Son las reglas que más veces se rompieron.

> **Si al verificar algo se ve raro** (un plano lavado, un personaje que flota, un pico de ms, un sonido que falta, un texto que no se lee), **lee `LECCIONES.md` completo**: busca el síntoma en su catálogo de errores (§10) y en la sección de la película más parecida. Casi todo lo raro ya pasó una vez y tiene su arreglo escrito.

## Antes de escribir código
1. **Guion por tiempos antes que código:** escena, inicio, fin, transición, diálogo y eventos de sonido. La partitura se escribe al final, cuando los tiempos ya no se mueven.
2. **Los tiempos como constantes de la escena** (`DUE.HITS`, `TS.SHOTS`), nunca números sueltos: así se pueden mover sin buscar a mano.
3. **Reutiliza antes de pintar:** las zonas compartidas de `mapas/src/`, el motor (`escenarios/src/`), el elenco y las marcas. Una película nueva solo escribe sus mapas, escenas, partitura y `FILM`.
4. **La acción que promete la intro tiene que estar en la película.** Y el protagonista habla: una o dos frases secas por escena.

## Arquitectura y nombres
5. **Busca un nombre antes de declararlo** (`grep -rn "function nombre"`), también los cortos (`ellP`, `TT`). Los módulos se concatenan y uno pisa a otro sin aviso.
6. **Todo es función del tiempo `t`.** Nada de estado que dependa de los Hz de la pantalla. Partículas, viento, tela y estelas se calculan desde `t`.
7. **Los pasos de física se acumulan** (`acc += dt; ticks = floor(acc·60)`), nunca se redondean.
8. **Un comentario `//` al final de una línea larga** puede comerse el resto de la sentencia. Ponlo en su propia línea o como `/* */`.
9. **Fases alternas con x negativo:** `((a % 2) + 2) % 2`, no `a % 2`.

## Mapas y cámara
10. **Encuadra al personaje, no la sala:** copia un helper que calcule `ty` para el sujeto, como `encuadre` (`tiembla-fermin/src/45_reparto.js`) o `frz` (`nada-dos-veces/src/10_extra.js`). Plano medio de un personaje de 65 cm: zoom ≈ z / 250.
11. **La cámara no gira:** puertas, entradas y lo que importa van en la pared del fondo o donde mira la cámara.
12. **Las paredes van después del suelo y el techo;** las laterales en perspectiva, con `vplaneC` (sin dientes).
13. **Nada flota:** todo nace del suelo (pinos en su ladera, cordilleras desde el horizonte, utilería con patas).
14. **Lo que está encima de un mueble se dibuja en el callback del mueble;** una tela en el suelo se ordena como suelo.
15. **Lo que queda detrás de la cámara no se dibuja:** las cajas y trazos propios necesitan su comprobación (`bill` ya la tiene).
16. **Una calle necesita vida:** tráfico, vecinos que caminan y otros que miran. El vapor solo sale de donde tiene origen.
17. **Variedad con baraja, no con azar puro** (tiendas, árboles): todas antes de repetir; un solo tipo de árbol parece papel tapiz.

## Luz, noche y acuarela
18. **Nunca `ctx.filter` en cada cuadro.** Desenfoca una vez en la carga (`sprBlur`).
19. **Las luces aditivas escalan con el zoom:** divide radio y alfa por el zoom en los primeros planos, o lavan la imagen.
20. **Noche:** `multiply` azul después de la lista; lo que brilla (farolas, ventanas, farolillos) va después del velo (`EMIT`, `ORX.emit`). La luz de ventana va después del `flush()` y del velo.
21. **De día una ventana es oscura y refleja; de noche, al revés.**
22. **Los degradados de bruma vuelven a 0 por los dos lados,** o dejan una línea a media pantalla.
23. **Árboles, follaje, cielo y montañas de Almagre** se pintan con la acuarela de `00_wc.js`: antes de tocarlos, lee `FONDOS.md` §3 y `LEGADO.md` §3.

## Personajes y diálogos
24. **Escala en píxeles enteros,** `imageSmoothingEnabled = false`; sombra y reflejo en la misma cuadrícula.
25. **Separa a los personajes:** ≥ 110 u de pie; amontonados se leen como una mancha. Nadie cortado por el borde.
26. **Diálogo:** tres líneas como máximo por caja; mejor partir la frase. Sin comillas «» en la fuente pixel. Si hay rótulo de hora arriba, que no lo pise la caja.
27. **Un sprite girado pivota al 45 % de su alto:** baja el pie o queda flotando.

## Audio
28. **Toda nota usada existe en `NOTE`** (también las octavas graves); si no, el evento falla con un AudioParam no finito. Pasa `herramientas/notas.js`.
29. **Volumen:** −14 a −16 LUFS por sección; la noche más baja, pero nunca por debajo de −20.
30. **ElevenLabs: una línea por llamada, una variación,** sin reintentos; mide la duración real de cada MP3 y saca de ahí los tiempos.

## Rendimiento
31. **Mide por pieza antes de optimizar** (`objeto.draw = () => {}` y comparar). Lo caro casi nunca es lo que parece.
32. **En Chromium sin GPU los picos pueden ser falsos:** fuerza el rasterizado (`getImageData(0, 0, 1, 1)`) y mide tras calentar (`__perf(5)`, luego `__perf(20)`).

## Verificación y entrega
33. **Barrido de errores por toda la línea de tiempo, hoja de contacto por escena, `__audioTest()` y LUFS.** Las capturas con pasos fijos esconden fallos de tiempo: reproduce unos segundos a 60, 144 y 240 Hz.
34. **Un charco o un efecto grande se prueba en el plano más cercano,** no en el general.
35. **Reproduce exactamente el plano que el usuario señala;** sus capturas vienen de reproducción real.
36. **Al tocar el motor o una zona compartida:** reconstruye **todas** las películas que lo usan (con todos sus episodios), busca nombres duplicados en cada HTML final y compara píxel a píxel con la versión archivada en `AlmagreStudios-peliculas`.
37. **Cada película nueva deja sus lecciones** en `LECCIONES.md`.
