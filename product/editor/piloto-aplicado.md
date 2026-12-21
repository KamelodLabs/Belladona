# Piloto del editor · Decidir cambios sin reconstruir una cláusula

## Hipótesis y caso de control

En el contrato de suministro, cambiar «automática» por «opcional» y proponer 60 días en lugar de 30. La persona quiere la nueva redacción y el plazo anterior. Debe poder elegirlos sin volver a escribirlos, entender el resultado antes de confirmar y recuperar el original. Una alerta por cifras, sin una forma de conservar el plazo, no basta.

La base c3e17c6 permitía ver el párrafo en una tarjeta y editar manualmente la propuesta. El tachado integral no identificaba los dos cambios y el cuadro ocultaba la cláusula siguiente. La [evaluación inicial](acceptance.md) conserva el razonamiento previo. La captura ms-before-r.png de .cache/galeeuz usa la misma propuesta literal local que ms-revised-r.png.

## Evidencia de referencias

El 20 de diciembre de 2026 se inspeccionaron las capturas del [control de cambios en Word](https://support.microsoft.com/en-us/office/track-changes-in-word-197ba630-0f5f-4a8e-9a77-3712475e806a). La cinta separa aceptar y rechazar de anterior y siguiente. La tarjeta concentra la decisión sobre una sugerencia. Se adoptó una decisión por diferencia visible y se mantuvo una confirmación conjunta para evitar escribir una cláusula a medias. La inspección no acredita una prueba de Word instalado.

En la [demo de Tiptap](https://template.tiptap.dev/page-ai-toolkit) se seleccionó texto de la muestra con el compositor disponible. La observación aporta proximidad entre entrada y selección. La generación remota y su aceptación quedaron sin verificar. Las referencias previas se documentan en [el piloto de escritura](../../odd/tasks/editor-manuscrito.md). El ejemplo local es reproducible sin enviar material del despacho.

## Dos alternativas navegables

El auxiliar local node .cache/galeeuz/opciones.cjs abrió en Chrome dos prototipos con el mismo párrafo. En ambos se eligió 30 en una sola acción y se obtuvo «opcional» con 30 días. Los prototipos eran maquetas con datos fijos, sin guardado. Capturas texto.png y lista.png en .cache/galeeuz.

| Decisión               | Elección en la frase                       | Lista de decisiones                           |
| ---------------------- | ------------------------------------------ | --------------------------------------------- |
| Leer de corrido        | Cada alternativa ocupa espacio en la frase | La frase se lee sin botones                   |
| Localizar el cambio    | Se ve en su posición                       | Hace falta relacionar la lista con el párrafo |
| Comparar varias cifras | Se recorre el texto en orden               | Las diferencias se ven juntas                 |
| Coste                  | Mueve el resto del renglón                 | Reduce el ancho de la hoja                    |

Se eligió la lista con marcas temporales dentro de la hoja. En móvil el panel ocupa la parte inferior y el fragmento se desplaza al área libre. La primera implementación superponía las cifras y ocultaba el botón final. La segunda separó las marcas y reservó espacio al panel, pero dejó el párrafo bajo el borde. El último ajuste centra el fragmento y verifica que tanto el párrafo como el botón estén a la vista. Comparar ms-mobile-r.png, ms-final-m.png y ms-revised-m.png.

## Recorrido de cinco minutos

Desde la raíz en codex/galeeuz-integral-ux, ejecutar `pnpm --filter @belladona/web build` y `pnpm --filter @belladona/web exec next start -H 127.0.0.1 -p 3840`. Abrir la ruta `http://127.0.0.1:3840/studio/doc0` en un perfil de prueba. Finalizar con Ctrl+C.

1. En Renovación, seleccionar el párrafo completo, pulsar Ctrl+J y elegir «Editar una copia». Cambiar automática por opcional y 30 por 60. Una alternativa reproducible es introducir la instrucción literal «Escribe: La renovación será opcional salvo aviso por escrito con 60 días de anticipación.»
2. Ver ambas diferencias sobre la hoja, conservar 30 y comprobar que desaparece el aviso de cifras. Pausar con Escape, retomar, verificar el resultado y aplicar. Deshacer y rehacer. Recargar y descargar Word.
3. Seleccionar de nuevo la cláusula. Abrir Herramientas del documento y elegir «Comparar selección con anexo u otro documento». Elegir Anexo de condiciones.docx y buscar «convenio renovacion». Comparar el pasaje recuperado, comprobar su origen y rechazar si no corresponde. No se infieren obligaciones ni se decide qué versión prevalece.
4. Consultar la jornada automatizada de supply-review.e2e.ts para el recorrido de campo, guardado fallido, comentario privado, versión, restauración, Word, PDF y regreso al expediente.

## Límites

Las diferencias se agrupan por texto contiguo. Una reformulación extensa puede resultar en un solo bloque. El editor exige un fragmento de un párrafo con formato uniforme, sin campos incrustados. Las diferencias son ayudas de revisión locales y desaparecen al aplicar o rechazar. No se exportan como control de cambios nativo de Word. Las decisiones pausadas permanecen en la sesión de edición, sin garantía de sobrevivir a una recarga antes de aplicar. La reapertura se prueba en Belladona. La prueba de negaciones e importes usa un texto nuevo repetido en el documento de prueba, no un segundo contrato de producción.

## Comprobaciones y archivos

En apps/web/src/features/overview se modificaron studio.tsx, studio-commands.tsx, assistant.tsx y drafting.tsx. review-choices.tsx dibuja marcas temporales sin escribir en el documento y agrupa diferencias. source-passages.tsx filtra texto del mismo expediente. La línea identifica texto extraído, no paginación del original. Si las frases solo comparten conectores o puntuación se ofrece un reemplazo conjunto. La búsqueda admite varias palabras en distinto orden. Se actualizó apps/web/src/app/manuscript.css y se añadieron las pruebas partial-review.e2e.ts y source-passage.e2e.ts. En reader.e2e.ts se identifica el diálogo por nombre y se verifica tanto la presencia del anexo como la ausencia de la anotación privada.

- `node scripts/doctor.mjs` confirmó Node y pnpm y avisó de Go 1.26.7 frente a 1.26.11. No se instalaron dependencias.
- `pnpm --filter @belladona/web build`, `pnpm --filter @belladona/web lint`, `pnpm --filter @belladona/web check-types` y `pnpm --filter @belladona/web test` pasaron durante la iteración, con 29 pruebas unitarias. En f60da66 se ejecutaron `pnpm verify` y `pnpm smoke` en .cache/galeeuz-verify. Pasaron la verificación y los cuatro controles de arranque. El árbol principal conserva apps/web/AGENTS.md ajeno sin rastrear.
- En PowerShell, `$env:CHROMIUM_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"`. La ejecución `pnpm --filter @belladona/web test:e2e --reporter=list partial-review delivery long-session paper output styles toolbar views zoom-access reader import-limits drafting selection-agent manuscript supply-review comments editor-safety history fields templates workspace-writing format-desk ribbon accessibility` dio 105/107. Se corrigieron los resultados duplicados del buscador oculto y el selector ambiguo de diálogo. El recorrido de impresión pasó sin cambiar su prueba.
- `pnpm --filter @belladona/web test:e2e --reporter=list source-passage reader output manuscript partial-review drafting selection-agent supply-review` pasó 33/33 tras las correcciones, incluidos ambos fallos anteriores. En las pruebas del agente se usa edición literal local o un modelo simulado. No se llamó a una IA externa.
- Capturas locales reproducidas con `node .cache/galeeuz/rdesktop.cjs revised-r`, `node .cache/galeeuz/rmobile.cjs revised-m` y `node .cache/galeeuz/source.cjs` durante el servidor temporal de Playwright. Los auxiliares y capturas en caché son locales. Los recorridos de aceptación quedan versionados.
- Tras ajustar la agrupación de textos sin palabras significativas en común, se repitió `pnpm --filter @belladona/web build` y `pnpm --filter @belladona/web test:e2e --reporter=list source-passage partial-review drafting selection-agent supply-review` pasó 20/20. También pasó `pnpm --filter @belladona/web exec eslint src/features/overview/review-choices.tsx src/features/overview/source-passages.tsx src/features/overview/drafting.tsx src/features/overview/studio.tsx src/features/overview/studio-commands.tsx e2e/source-passage.e2e.ts e2e/partial-review.e2e.ts e2e/reader.e2e.ts --max-warnings 0`. La verificación general y los 107 casos no se repitieron completos después del ajuste. Comprobar la documentación del último commit en el árbol aislado con `pnpm docs:check`.
