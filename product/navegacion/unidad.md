# 0. Identidad y navegación

A1, X1 · R1/R2 · Asistente · `/` y `/cases`

## Decisión

Localizar el contrato desde un correo y volver desde la hoja sin reconstruir la consulta.

El agente es la entrada principal por decisión de producto. La navegación mantiene el trabajo por asunto en Expedientes. La agenda conserva los plazos. No añadir un tablero de inicio, favoritos, recientes ni accesos redundantes.

## Alternativas y prueba adversa

Un inicio de módulos reduce densidad pero obliga a abrir el expediente para identificar su próximo plazo. Probar volver al filtro tras consultar un asunto y abrir el contrato.

Linear separa accesos personales de la lista. Raycast expone acciones del resultado. Adoptamos destinos estables y acciones del expediente sin incorporar otra paleta global. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — overview.tsx, workspace.css.

Escenarios de [prueba](../../apps/web/e2e) — agent-workspace, input-focus, continuity. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

Los filtros de Expedientes viven en memoria durante la navegación. Una sesión nueva empieza limpia.
