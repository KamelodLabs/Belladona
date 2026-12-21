# El editor completo, desde Estudio hasta el archivo

Base local 212842b. Integración 76e496e en codex/galeeuz-integral-ux. El [primer piloto](piloto-aplicado.md) cubría negociar una cláusula. Quedaba sin explicar cómo elegir el archivo correcto, preparar datos, cotejarlo y entregar el resultado sin perder el hilo.

## Comparación de alternativas

Las [observaciones de las demos de Tiptap DOCX y AI Toolkit](../../odd/tasks/editor-manuscrito.md) muestran una hoja dominante y ayuda próxima al texto. Las [capturas de Word y la prueba de selección de Tiptap](piloto-aplicado.md) separan recorrer diferencias de decidir sobre una de ellas. Se conserva esa distinción. El [estudio anterior de la cinta y ONLYOFFICE](../../odd/tasks/editor-piloto.md) sirve para contrastar la densidad. Son observaciones de distinto alcance, no una evaluación de compatibilidad entre productos.

En Estudio la lista obligaba a abrir documentos para comprobar su contenido. En la hoja se repartían las acciones entre ambos bordes. El prototipo guiado y el de acceso libre permitían completar una fecha, consultar un anexo, resolver una nota, guardar una versión y llegar a la salida. Solo el segundo daba acceso directo al anexo desde la entrega. Es una diferencia de navegación de los prototipos locales, no una medición con usuarios. Se eligió el segundo porque una duda al final puede obligar a revisar la fuente.

Ahora se identifica el asunto y se lee un extracto antes de abrir. Una columna reúne etapas y modos junto al índice. La hoja conserva su posición al cambiar de tarea y deja espacio para cotejar. La contrapartida es que el índice abierto consume anchura. Puede ocultarse. En móvil se despliega a demanda. La primera prueba visual mostró que la plantilla sobrepasaba su panel. Se corrigió el ancho y se vinculó cada aparición del dato con su entrada.

## Cobertura y evidencia local

Las pruebas indicadas viven en apps/web/e2e y tienen sufijo .e2e.ts. Se distinguen los componentes nuevos de las capacidades anteriores que se preservan.

| Área            | Cambio o razón para conservar                                                                                                 | Comprobación                                 |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Jerarquía       | Etapas, cinta plegable y modos al lado del índice. Se conserva la barra compacta al estrechar.                                | ribbon, toolbar, format-desk                 |
| Escritura       | Mantener selección y formato del original al cambiar de actividad. Se conserva el motor enriquecido, el pegado y el deshacer. | workspace-writing, styles, long-session      |
| Papel y lectura | Entrada a la configuración, vista previa y lectura desde la salida.                                                           | paper, views, zoom-access                    |
| Exploración     | Filtrar por pendientes o versiones, previsualizar, abrir y cotejar un anexo sin sustituir la hoja.                            | document-map, source-passage, full-studio    |
| Variables       | Agrupar por identidad, localizar cada uso, corregir excepciones y revisar valores antes de exportar.                          | fields, long-session, full-studio            |
| Plantillas      | Acceso desde Estudio. El formulario muestra el progreso, resalta repeticiones y admite volver desde la hoja al campo.         | templates, full-studio                       |
| Agente          | Conservar el trabajo sobre selección, la pausa y la decisión parcial. La entrega advierte de propuestas pendientes.           | drafting, selection-agent, partial-review    |
| Comentarios     | Retomar hilos abiertos desde Revisar y distinguir anclas perdidas.                                                            | comments, manuscript, full-studio            |
| Versiones       | Nombrar un corte, comprobar el último y volver a comparar o restaurar.                                                        | history, paper, full-studio                  |
| Entrega         | Mostrar pendientes, revisar páginas, descargar y leer el XML del Word generado.                                               | delivery, output, supply-review, full-studio |

## Prueba de cinco minutos

1. Desde la raíz ejecuta pnpm --filter @belladona/web build y luego pnpm --filter @belladona/web exec next start -H 127.0.0.1 -p 3840. En una ventana privada abre http://127.0.0.1:3840/studio.
2. Abre Escrito inicial y pulsa la segunda aparición de cliente. Escribe un valor ficticio y comprueba ambas apariciones. Regresa a Estudio y previsualiza Contrato de suministro antes de abrirlo.
3. Al final escribe un espacio y @clien, confirma y en Datos localiza el campo. Cambia el valor en todo el documento. En Fuentes consulta el anexo. Cierra el panel.
4. Selecciona la frase de firma, usa Ctrl+Alt+M, escribe una nota y publícala con Ctrl+Enter. Cierra el panel, abre Herramientas del documento, despliega Cambiar de etapa y elige «Ir a etapa · Revisar». Abre la nota desde su texto. Guarda una versión con nombre.
5. En Entregar revisa la vista previa, vuelve a Fuentes si surge una duda y descarga Word. Comprueba el valor y la ausencia de notas internas. Detén el servidor con Ctrl+C.

## Límites

El extracto inicial es texto. El archivo Word tiene formato básico. La inspección del XML y la reimportación local no demuestran paginación idéntica en Word. El pegado usa marcado representativo, sin automatizar Office. Las pruebas del agente usan operaciones locales y respuestas controladas. No se midió preferencia profesional ni se enviaron documentos a un modelo externo. Las capturas de trabajo en .cache/galeeuz son locales y usan perfiles ficticios.

## Revisión de la primera pantalla a partir de 83b75ec

La mesa anterior resolvía transiciones, pero mantenía dos filas de formato, la columna vertical de etapas y el compositor flotante sobre la hoja. A 1440 × 900 se comparó el mismo contrato sin cambiar los estilos del documento. La hoja comenzaba en y=156. Con el inspector a la derecha y el selector de apartado central comienza en y=126. El texto ocupa la misma anchura física a 100 %. El pie concentra agente, zoom y estado. A cambio se reduce el espacio lateral para ampliar. El inspector se puede ocultar y cede su espacio al agente abierto. En el teléfono, Formato abre el inspector y el salto directo permite navegar sin desplegar el índice en ventanas de altura suficiente.

Para comprobar el cambio, abre Contrato de suministro y elige TERCERA en el selector sobre el papel. Avanza un apartado y abre Cifras y plazos. Usa Comentar fragmento en la penalización del 12 %. Comprueba la marca en ese párrafo. La extracción reutiliza las expresiones de la revisión por cláusulas y presenta la primera coincidencia de cada categoría por bloque. El texto del párrafo es la fuente. No ofrece una interpretación jurídica ni un cómputo de vencimientos.

Para futuros módulos, compara también el estado inicial sin abrir menús ni activar funciones opcionales. Si solo se distingue la mejora tras una secuencia especializada, revisa la distribución principal y las acciones más frecuentes antes de dar por terminada la unidad.

## Continuidad entre consulta y fragmento

Sobre 5185458 se comparó el contrato en 390 × 844. La versión previa mostraba cuatro filas encima del texto y tres debajo, incluida la navegación del despacho. Ahora el índice, el selector de cláusula y el formato comparten una fila. El menú superior conserva el acceso a las demás áreas. En la muestra se alcanza el título de firma sin desplazarse. La reducción de ancho del selector en 320 px implica que algunos títulos se leen completos al desplegarlo.

En TERCERA. Renovación escribe una pregunta sin enviarla. Abre Fragmento, avanza desde los 30 días hasta la penalización del 12 %, vuelve a Consulta y comprueba la pregunta y la posición de la hoja. La selección queda disponible para comentar o preparar una propuesta. Este recorrido local no envía texto a modelos externos. El recorrido de hoja vacía debe explicar la ausencia de párrafos y evitar acciones sin destino.

Archivos de esta iteración en apps/web. En src/features/overview se modificaron studio.tsx, assistant.tsx y agent-passage.tsx. Los estilos están en src/app/workbench.css y los recorridos en e2e/full-studio.e2e.ts.

```powershell
$env:CHROMIUM_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"
pnpm --filter @belladona/web build
pnpm --filter @belladona/web test:e2e --reporter=list full-studio drafting selection-agent workspace-writing manuscript format-desk document-map accessibility partial-review zoom-access
pnpm --filter @belladona/web lint
pnpm --filter @belladona/web test
pnpm --filter @belladona/web build
pnpm --filter @belladona/web test:e2e --reporter=list full-studio
```
