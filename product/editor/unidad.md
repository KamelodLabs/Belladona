# 1. Edición jurídica

H1–H3 · R2/R3/R6 · Abogada · `/studio/doc0`

## Decisión

Aceptar texto del anexo conservando una condición y emitir una copia sin notas internas.

Desde Expedientes se abre la hoja del asunto. Se conserva la cinta y la decisión parcial ya implementada. El pasaje y el texto propuesto permanecen contrastables antes de aplicar. La revisión por partes evita reconstruir el plazo.

## Alternativas y prueba adversa

Sustituir todo en una conversación pierde la excepción. El inspector permite descartar, corregir, aplicar y deshacer. Probar otra cláusula, cambiar de documento y reimportar la descarga.

El piloto contrastó Tiptap y la cinta de edición con herramientas contextuales. Para revisión se conserva el original como en la comparación documental de Word. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — records.tsx y componentes del Estudio descritos en editor-completo.md.

Escenarios de [prueba](../../apps/web/e2e) — full-studio, source-passage, partial-review, templates, history, supply-review. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

La lectura del XML y la reimportación local no certifican fidelidad en Word de escritorio.
