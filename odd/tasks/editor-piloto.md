# Piloto de Estudio · revisión de un contrato

## Prueba de producto

Abre /studio/doc0 en un perfil de prueba con los datos de demostración. El caso de trabajo consiste en localizar el aviso de renovación sin conocer el número de la cláusula, pedir una confirmación y recuperar el pasaje al volver al documento.

1. Busca «anticipacion» en Documento. En móvil abre Índice del texto. El resultado conserva la frase alrededor de «anticipación» y resalta la coincidencia.
2. Pulsa el resultado y limpia el filtro. El índice señala TERCERA. Renovación. Elige Seleccionar sección y verifica que la selección termina antes de CUARTA. Penalización.
3. Usa Anotar o Ctrl + Alt + M. Escribe «Confirmar si el aviso debe ser de 30 o 60 días» y publica con Ctrl + Intro. Cierra el panel y abre Pendientes. Pulsa el comentario para recuperar el pasaje y el hilo.
4. Selecciona solo «30 días» y usa Sugerir para proponer «60 días». Comprueba el original antes de aceptar o rechazar. El seguimiento global se activa aparte con Registrar cambios.
5. Cambia a Leer. Comprueba que no puedes escribir. Vuelve a Redactar. En ventanas estrechas el selector de modo sigue en Archivo. Para escribir sin paneles, usa Concentración y regresa con Escape.

## Qué cambió

Antes, para encontrar una cláusula por estructura era necesario abrir Explorador, atravesar los documentos del asunto y reconocer el encabezado. La búsqueda y la revisión estaban separadas. Ahora el índice propio del texto y los hilos abiertos comparten un panel. La selección de una sección utiliza posiciones del documento incluso si hay texto repetido. La revisión solo enlaza comentarios cuya cita sigue coincidiendo con su ancla. Cuando esta se pierde, el hilo sigue disponible sin saltar a otra coincidencia.

En escritorio se compacta la barra del despacho mientras se trabaja en un documento. Se puede expandir y no se altera la preferencia general. La cinta ampliada y Concentración ocultan la fila de acciones. El índice lateral se muestra desde 1200 px y el desplegable en pantallas más estrechas de al menos 540 px de alto. Con poca altura se conserva el índice de Explorador. El botón Compartir y la descarga siguen en la cabecera.

## Referentes y decisiones

- [Word](https://support.microsoft.com/en-us/word/use-the-navigation-pane-in-word) y [Google Docs](https://support.google.com/docs/answer/6367684) orientaron la navegación por estructura. Se revisó la captura de navegación de Word. El índice jurídico reconoce también encabezados de cláusulas en texto plano. El indicador sigue al cursor. Desplazar la página por sí solo no mueve la selección.
- [ONLYOFFICE](https://helpcenter.onlyoffice.com/docs/userguides/document-editor/program-interface) separa herramientas, paneles y estado. Se inspeccionó la captura de su interfaz. Estudio conserva la cinta desplegable y da acceso directo a tareas de revisión. En la comparación con [Pages](https://support.apple.com/guide/pages/quick-navigation-tan72488052/mac) se priorizó llegar a una cláusula frente a añadir miniaturas de páginas.
- [Tiptap DOCX](https://tiptap.dev/docs/ui-components/templates/docx-editor) y [AI Toolkit](https://tiptap.dev/blog/release-notes/ai-toolkit-now-in-beta) sirvieron para revisar la separación de edición, entrega y sugerencias. Se mantienen los comandos existentes de formato, exportación y agente sobre la selección. No se añadió una dependencia comercial.
- [Spellbook](https://help.spellbook.legal/en/articles/13875622-first-party-playbooks-redline-review) y [Harvey](https://www.harvey.ai/blog/the-brief-july-2025) sirvieron para estudiar la revisión antes de aplicar cambios. El panel distingue propuestas y comentarios y permite regresar a su contexto. No se automatizó la decisión jurídica.

Se consultaron materiales públicos y capturas oficiales. No se hicieron pruebas autenticadas en esos productos ni sesiones con abogados. Los nombres de controles y las condiciones de activación son propios de Estudio.

## Alcance y límites

La lista de resultados agrupa por párrafo y muestra la primera coincidencia de cada uno. No reemplaza la función Buscar y reemplazar. Seleccionar sección abarca desde el encabezado hasta antes del siguiente encabezado reconocido, incluidos los de menor nivel. Un comentario puede cubrir varios párrafos. Sugerir mantiene el requisito de un único fragmento de formato uniforme. La vista de pendientes recoge los hilos abiertos del documento actual. No abarca tareas del expediente ni valida la corrección jurídica de un contrato.

Los cambios de interfaz no modifican los formatos guardados ni el motor de conversión a Word o PDF. Las capturas, trazas y registros se guardan localmente en .cache/galeeuz. La aceptación del diseño por la persona que utilizará el producto sigue siendo independiente de las pruebas automáticas.

## Evidencia local

Desde la raíz de la rama codex/galeeuz-integral-ux se ejecutó PowerShell con `$env:CHROMIUM_PATH='C:/Program Files/Google/Chrome/Application/chrome.exe'`. Los registros mencionados están en .cache/galeeuz. Las baterías se solapan y no se suman.

| Comando                                                                                                                                                                              | Resultado                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node scripts/doctor.mjs`                                                                                                                                                            | Node y pnpm coinciden con las versiones fijadas. Advertencia por Go local 1.26.7 frente a 1.26.11.                                                                                                         |
| `pnpm --filter @belladona/web test`, `pnpm --filter @belladona/web lint`, `pnpm --filter @belladona/web check-types`, `pnpm --filter @belladona/web build`                           | 29/29 unitarias. Lint, tipos y compilación de producción pasaron con la corrección de teclado.                                                                                                             |
| `pnpm --filter @belladona/web test:e2e --reporter=list document-map workspace-writing delivery comments history fields ribbon selection-agent views paper zoom-access accessibility` | 58/58 antes del ajuste de numeración y navegación de contratos largos. pilot4.log.                                                                                                                         |
| `pnpm verify` y `pnpm smoke`                                                                                                                                                         | En el árbol aislado .cache/galeeuz-verify con 5609448 pasaron controles, pruebas, compilaciones y 4/4 comprobaciones de arranque. Se conservó el archivo local apps/web/AGENTS.md en el árbol principal.   |
| `node .cache/galeeuz/editor.cjs`                                                                                                                                                     | Inspección de cabecera, acciones, navegación, edición y contenedor principal a 320, 360, 390, 768, 900, 1024, 1200, 1280, 1440 y 1920 px. 10/10 sin desbordamiento horizontal detectado. editor-final.log. |
| `node .cache/galeeuz/diag.cjs`                                                                                                                                                       | En un documento de 61 secciones, Ctrl + Inicio dejaba el cursor en el artículo 54 tras retroceder desde el 55. Reproducido 4/4 antes y retorno al título 4/4 después. diag.log y diag-after.log.           |
| `pnpm --filter @belladona/web test:e2e --reporter=list document-map comments --repeat-each=2`                                                                                        | 16/16 tras corregir el salto al inicio. pilot7.log.                                                                                                                                                        |
| `pnpm --filter @belladona/web test:e2e --reporter=list document-map long-session supply-review editor-safety templates styles toolbar drafting`                                      | Primera pasada 28/29. Tras corregir Ctrl + Inicio, 29/29 en 118cadd. pilot5.log y pilot8.log.                                                                                                              |
| `git diff --check 61fcab6 HEAD` y `git status --short --branch`                                                                                                                      | Sin errores de espacios ni cambios en archivos ajenos.                                                                                                                                                     |

La implementación está en apps/web/src/features/overview/document-map.tsx, studio.tsx y overview.tsx, con estilos en apps/web/src/app/studio.css y pruebas en apps/web/e2e/document-map.e2e.ts. El commit 5609448 introduce el espacio de trabajo y 118cadd corrige la navegación. Para reproducirlo tras compilar, ejecutar `pnpm --filter @belladona/web exec next start -H 127.0.0.1 -p 3840` y abrir http://127.0.0.1:3840/studio/doc0.

## Segunda intervención · composición, formato y agente

La primera versión mantenía las herramientas de párrafo dentro de menús y la conversación abierta debajo de la hoja. La nueva versión separa el despacho y el formato con una barra de navegación oscura, una cabecera de documento y una barra clara de herramientas. El centro se reserva para la página y la revisión. El índice ocupa la izquierda. A partir de 1360 px el inspector de la derecha permite cambiar el estilo sin volver a abrir el menú en cada operación. Si se expande la cinta, las herramientas pasan a ella. La conversación comparte el lateral con el inspector cuando no hay otro panel abierto.

**Recorrido de aceptación**

1. Abre el contrato de suministro en un perfil de demostración. Comprueba que la fecha, el importe, el contenido y los estilos anteriores se mantienen al entrar.
2. En Formato abre Dar formato al contrato. Revisa el recuento, pulsa Aplicar al documento y observa qué encabezados se convirtieron en Título 2. Deshaz con Ctrl + Z y rehace con Ctrl + Mayús + Z. Recarga para comprobar la persistencia.
3. Selecciona un fragmento y cambia la fuente y el tamaño. Prueba una alineación, interlineado y sangría. Al seleccionar otro párrafo los controles reflejan el nuevo contexto.
4. Abre el agente, elige Busca fechas y plazos y modifica la consulta antes de enviarla. La sugerencia rellena el borrador. Minimiza y vuelve a abrir para comprobar que se conserva.
5. En teléfono abre Formato desde la franja del índice. Desplázate dentro del panel inferior para llegar a los estilos y ciérralo para continuar escribiendo.

**Decisiones y límites**

El formato masivo requiere una acción explícita. La detección de cláusulas utiliza el índice del editor y no interpreta obligaciones jurídicas. Cambia solo los párrafos de primer nivel con texto. Excluye títulos ya estructurados, listas, citas en bloque y tablas. No cambia los márgenes ni sustituye el contenido. La operación modifica el documento local y puede deshacerse antes de recargar. El historial de deshacer no se conserva entre recargas. La sugerencia del agente no inicia por sí sola una consulta ni activa un proveedor externo.

En ventanas estrechas se conserva la conversación inferior. Los comandos de redacción con barra y las propuestas siguen anclados al texto. Con poca altura se conservan los menús de formato de la cabecera. El rediseño no añade un motor de paginación ni de conversión DOCX.

Los cambios de esta intervención se encuentran en apps/web/src/app/studio.css, apps/web/src/features/overview/assistant.tsx, format-desk.tsx, selection-properties.tsx y studio.tsx, además de apps/web/e2e/format-desk.e2e.ts.

### Verificación de la segunda intervención

Se utilizó Chrome instalado con el mismo ajuste de CHROMIUM_PATH de la primera ejecución. Los artefactos locales se conservan en .cache/galeeuz. Los grupos se solapan.

| Comando desde la raíz                                                                                                                                                            | Resultado                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `node scripts/doctor.mjs`                                                                                                                                                        | Node y pnpm correctos, aviso de Go local 1.26.7.                                                                                                                                                                                                                         |
| `pnpm --filter @belladona/web build`, `pnpm --filter @belladona/web lint`, `pnpm --filter @belladona/web check-types`, `pnpm --filter @belladona/web test`                       | Pasaron los cuatro, 29/29 unitarias. desk-build.log, desk-results y desk-final-test.log.                                                                                                                                                                                 |
| `pnpm --filter @belladona/web test:e2e --reporter=list format-desk accessibility styles ribbon document-map long-session comments selection-agent workspace-writing zoom-access` | 45/45. Las primeras pasadas detectaron una discrepancia de nombre accesible y un recorte al entrar en Concentración. Ambos se corrigieron. desk3.log.                                                                                                                    |
| `pnpm --filter @belladona/web test:e2e --reporter=list format-desk supply-review`                                                                                                | 7/7 incluida la comprobación adicional del XML del DOCX descargado. Seis títulos de nivel 2, seis alineaciones justificadas y seis valores de interlineado 360. Sin inspección en Word de escritorio. desk-export.log.                                                   |
| `node .cache/galeeuz/desk-clean.cjs`                                                                                                                                             | 11/11 anchos sin desbordamiento horizontal observado en cabecera, barra de acciones, pestañas del índice, zona de edición, paneles, contenedor principal y lienzo. La prueba de agente comprueba por separado la separación entre lienzo y conversación. desk-clean.log. |
| `pnpm verify` y `pnpm smoke`                                                                                                                                                     | Pasaron en el árbol aislado .cache/galeeuz-verify con d180ff3. 4/4 comprobaciones de arranque y API. desk-verify.log y desk-smoke.log. Después se añadió la aserción sobre el DOCX y este registro, sin cambiar la aplicación.                                           |
| `git diff --check a0ed55f HEAD` y `git status --short --branch`                                                                                                                  | Sin errores de espacios. Se mantuvo el archivo previo apps/web/AGENTS.md sin rastrear.                                                                                                                                                                                   |
