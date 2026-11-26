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
