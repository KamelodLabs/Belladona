# 7. Revisión y comparación

G1, D3 · R2/R6 · Revisora · `/compare y /reviews`

## Decisión

Localizar una diferencia y corregir una conclusión sin perder la fuente.

Una comparación larga exigía desplazarse entre diferencias. El índice salta al cambio y respeta los filtros. La tabla conserva comentarios por celda y abre evidencia. La fuente original permanece independiente.

## Alternativas y prueba adversa

Un informe lineal facilita imprimir pero dificulta regresar al cambio previo. Un índice conserva el destino al filtrar. Probar dos versiones con texto idéntico y cambios de formato.

Word separa el resultado de comparación de los originales. Docs permite inspeccionar el historial. Mantener decisiones reversibles y distinguir diferencia textual de interpretación. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — review.tsx, workspace.css.

Escenarios de [prueba](../../apps/web/e2e) — history, workspace, recovery, continuity, source-passage. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

La comparación no certifica equivalencia jurídica ni consulta jurisprudencia externa.
