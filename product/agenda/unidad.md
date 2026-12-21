# 5. Agenda y tareas

E1/E2 · R5 · Responsable · `/calendar`

## Decisión

Reprogramar una cita del asunto sin arrastrar ni alterar las demás.

El listado exigía recorrer filas o cambiar de vista. Una franja de siete días filtra la lista actual y da fecha al alta rápida. Quitar día recupera el conjunto. Semana y tablero conservan su propia organización.

## Alternativas y prueba adversa

Abrir directamente la primera cita de cada día escondía las siguientes. Filtrar permite compararlas y cambiar de decisión. Probar dos citas, una excepción de serie y una tarea completada desde otra pestaña.

Todoist organiza el trabajo por días. Outlook distingue ocurrencia de serie. Mantener separados el día consultado y el alcance del cambio. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — tasks.tsx, workspace.css.

Escenarios de [prueba](../../apps/web/e2e) — schedule, context, recovery, agent-workspace, continuity. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

Las fechas son las registradas por el despacho. No hay cálculo oficial de plazos procesales.
