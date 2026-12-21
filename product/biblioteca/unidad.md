# 4. Biblioteca y lector

C1/C2 · R2/R7 · Asistente · `/library`

## Decisión

Elegir el anexo correcto por contenido y recuperar el original tras una operación por lote.

La lista por nombre obligaba a abrir candidatos. Buscar por folio o cliente, ordenar y leer el fragmento permite descartar resultados antes de entrar. El lector sigue siendo el lugar para comprobar la fuente.

## Alternativas y prueba adversa

Un explorador de carpetas conserva la organización física pero no decide entre títulos similares. La lista con contexto mantiene la selección visible. Filtrar una fila antes de borrar y recuperar desde papelera.

Drive distingue versiones de archivos y documentos editables. Docs permite revisar cambios. Separar la copia original del historial editable y no deducir vigencia jurídica de la fecha. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — records.tsx, workspace.css.

Escenarios de [prueba](../../apps/web/e2e) — reader, import-limits, continuity, agent-workspace, delivery. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

Una coincidencia textual no acredita el contenido de un escaneo sin texto.
