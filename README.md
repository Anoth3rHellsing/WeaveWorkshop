# Weave Workshop

Módulos y skills para [Weave](https://github.com/Anoth3rHellsing/WeaveCLI). Se instalan desde el propio
cliente, en la pestaña UPGRADES → workshop.

| Carpeta | Qué hay |
|---|---|
| `modulos/<id>/` | Un módulo: una pestaña de Weave. Su backend no corre hasta que quien lo instala lo aprueba. |
| `skills/<id>/` | Una skill de Hermes: instrucciones que siguen los agentes. |
| `workshop.json` | El catálogo. Lo genera `python -m weave workshop publicar …`; no se edita a mano. |

## En la tienda

- **Laboratorio MT5** (`modulos/mt5-trading-lab`, 1.1.1): Desarrollo e investigación de bots de MT5: importa informes del Strategy Tester, deals, .set y optimizaciones; compara, busca mesetas robustas, cruza real contra backtest y exporta informes. No ejecuta nada ni gasta saldo.
- **sumi-e-canvas-film** (`skills/sumi-e-canvas-film`, CC-BY-NC-SA-4.0): Crear películas, cortometrajes, intros o fondos animados en un solo HTML con Canvas 2D y sonido 100 % sintetizado: acuarela / sumi-e, papel recortado o mapas 3D detallados con luz por persianas, polvo, tela, agua y personajes pixel con diálogos de bleeps de 8 bits (motor Escenarios, plantilla incluida). Guion en actos, cámara, transiciones, música y foley procedural, verificación con capturas. Modos: control (por defecto), auto y asistido; puede leer un tiquete de producción.
