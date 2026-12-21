# 8. Plantillas y formularios

G1, H2 · R3/R4 · Asistente · `/templates y /forms`

## Decisión

Preparar dos contratos con la misma plantilla sin pasar respuestas al siguiente cliente.

Al alternar de asunto un campo sin control podía conservar texto ajeno. Las respuestas se separan por asunto mientras se edita. La vista del cuestionario sigue los cambios. La plantilla conduce al primer valor pendiente.

## Alternativas y prueba adversa

Una única ficha reutilizada reduce escritura pero mezcla excepciones. Los borradores aislados recuperan la respuesta al volver. Comprobar el segundo cliente, el maestro y ambas salidas.

Typeform muestra una pregunta en contexto. La prueba conjunta permite detectar omisiones antes de generar. Conservar revisión global en vez de forzar una pantalla por pregunta. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — tools.tsx, workspace.css.

Escenarios de [prueba](../../apps/web/e2e) — templates, fields, agent-workspace, continuity. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

Cambiar de asunto en el formulario abierto conserva la respuesta en memoria. Para una copia duradera hay que preparar el borrador.
