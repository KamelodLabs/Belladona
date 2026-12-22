# Galeeuz · Belladona

Frontend en español de México. Para evaluar la interfaz utiliza exclusivamente datos de prueba.

## Demostración portátil

Con Node.js 24, extrae el paquete portátil y ejecuta `node portable.mjs` dentro de la carpeta extraída. Abre [Galeeuz](http://127.0.0.1:3840) en Chromium. El servidor estático solo escucha en la interfaz local. Usa Ctrl+C para detenerlo.

## Código fuente

Desde la raíz de Belladona, con Node 24.22.2 y pnpm 10.33.4, ejecuta `pnpm install --frozen-lockfile` y `pnpm --filter @belladona/web dev`. Abre [el entorno de desarrollo](http://127.0.0.1:3000). Para reproducir la demo compilada, ejecuta `pnpm --filter @belladona/web build` y luego `node apps/web/portable.mjs`.

## Recorrido recomendado

1. **Agente.** Pregunta «¿Cómo se renueva el contrato de suministro?». Revisa los pasos, la respuesta y las citas «Cita N». Abre una cita para ver su pasaje en el documento. Escribe «/» para ver las acciones: Analizar, Comparar, Redactar, Cronología y Checklist. Recupera conversaciones anteriores con Historial.
2. **Expedientes.** Abre Contrato de suministro. Revisa el plazo, los documentos y la agenda. Abre el documento en Estudio, cambia a Revisar y activa Registrar cambios. Modifica el aviso. Compara las versiones desde el historial de versiones antes de aceptar cambios.
3. **Biblioteca.** Selecciona el contrato y el anexo. Con dos documentos, Comparar; con uno o más, Revisión en tabla. Pulsa Ejecutar, abre una celda y corrígela. En Herramientas › Guías de revisión abre la guía de suministro para ver sus posiciones Preferida, Alternativa y Escalamiento.
4. **Compartidos.** Dentro del expediente, abre Compartidos y genera un enlace con cuestionario o solicitud de archivos. Usa Vista previa. En otra pestaña del mismo navegador completa la solicitud. En la pestaña del despacho usa Aceptar y archivar, prepara un borrador y revoca el enlace.
5. **Agenda y preferencias.** En la lista de Agenda escribe una tarea y pulsa Intro. Cambia a Semana o Kanban. En Preferencias, accesibles desde la cuenta en la parte inferior de la barra lateral, ajusta tema, densidad, fuente y tamaño. Revisa `/lab`, `/onboarding` y `/login` desde Preferencias. En Privacidad y datos restablece la demostración.

## Límites de la simulación

- El espacio se abre como Ana Torres. El acceso, la identidad, los servicios en la nube de Preferencias y los roles son simulaciones. Verifica cualquier resultado en el original.
- El agente responde con reglas locales sobre los documentos del ámbito. Solo con el servicio gestionado conectado por el despliegue aparecen Integraciones y consultas al modelo. El cliente no configura modelos, Ollama ni servidores MCP.
- El portal usa `/p/<id>` y requiere el mismo origen y perfil del navegador. El PIN y los roles de muestra no constituyen aislamiento de datos. La entrega entre dispositivos y el control de accesos requieren servicios futuros.
- Registros y versiones se guardan en localStorage. Los originales se conservan en IndexedDB. Los datos no se sincronizan entre perfiles. Si otra pestaña cambia los datos, la escritura se rechaza. Si el navegador no tiene espacio, la aplicación lo indica; conserva una copia antes de salir.
- PDF.js extrae texto de hasta 120 páginas, sin OCR. Se admiten archivos de hasta 20 MB y textos de hasta 300 000 caracteres. Las imágenes incrustadas en el editor están limitadas a 600 KB.
- El editor usa JSON de Tiptap. La exportación a Word escribe texto, tablas, negritas, títulos de cláusula como estilos de encabezado y número de página. La disposición de páginas es aproximada. Notas, imágenes, cambios pendientes, numeración compleja y comentarios de Word no tienen garantía de ida y vuelta. Conserva el original. Ocultar texto en un borrador no elimina versiones anteriores.
- El perfil A2 adapta los estilos de Kamelod. El registro de extensiones está en `src/features/overview/extensions.ts`. La búsqueda y reemplazo usan `@sereneinserenade/tiptap-search-and-replace`.
- Usa exclusivamente datos ficticios. El almacenamiento local carece de aislamiento entre usuarios del mismo perfil. No hay telemetría de producto.
- La versión web cubre el espacio del despacho. No incluye aplicaciones nativas ni un complemento de Word. El contrato tipado en `apps/web/src/contracts` es la especificación para un backend en Go; esta versión no incluye ese servicio.

## Verificación local

Desde la raíz usa `pnpm --filter @belladona/web test`, `pnpm --filter @belladona/web lint`, `pnpm --filter @belladona/web check-types` y `pnpm --filter @belladona/web build`. Para las pruebas de navegador configura CHROMIUM_PATH con la ruta del ejecutable o instala el Chromium de Playwright. Ejecuta `pnpm --filter @belladona/web test:e2e`. El servidor de pruebas usa el puerto 3840. Las comprobaciones axe cubren los estados iniciales de nueve rutas y no sustituyen la revisión manual de accesibilidad.

## Navegación y trabajo en contexto

La barra lateral agrupa los destinos en Trabajo (Agente, Estudio, Expedientes, Clientes, Biblioteca y Agenda), Revisión (Revisión en tabla y Comparar versiones) y Herramientas. La barra lateral se contrae con su control. En móvil, la barra inferior muestra Agente, Estudio, Expedientes, Biblioteca y Agenda. Fuera de Agente y Estudio, un botón flotante abre el agente. Crear conserva el expediente activo para tareas y documentos. Historial registra la actividad. Se abre desde el encabezado del Agente y en la ruta `/history`; no aparece en la barra lateral. Los enlaces directos anteriores siguen disponibles.

- Biblioteca reúne Revisión en tabla y Comparar versiones sobre la selección. Puedes arrastrar uno o varios documentos a una carpeta y deshacer el movimiento. Para subir un documento externo a una carpeta, suéltalo encima de ella. También hay un selector alternativo al marcar documentos.
- Herramientas reúne Guías de revisión, Plantillas, Cuestionarios y Flujos de trabajo.
- En Expedientes puedes cambiar la etapa desde la fila.
- En Agenda cambia entre Lista, Semana y Kanban conservando los filtros. En Kanban usa el asa con ratón, toque o teclado: espacio, flechas y espacio confirman el movimiento, y Escape lo cancela. El selector de plazo y estado ofrece la misma acción sin arrastrar.
- Las vistas de cada lista, como el modo de Agenda, se conservan mientras navegas.

### Referencias de diseño

- [Divulgación progresiva de Nielsen Norman Group](https://www.nngroup.com/articles/progressive-disclosure/) para situar acciones secundarias dentro de su contexto.
- [WCAG 2.2, movimientos de arrastre](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) para ofrecer alternativas sin arrastre.
- [View Transition API de MDN](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) para conectar visualmente la navegación y el título de la ficha. Las transiciones se omiten cuando el navegador no tiene soporte.

## Agente de Galeeuz

Escribe directamente o escribe «/» para elegir una acción. Cada respuesta se muestra como un turno con su estado, una línea de pasos colapsable, la respuesta y las fuentes. Las citas aparecen como píldoras «Cita N» marcadas como verificadas o sin verificar. El panel de fuente muestra «Cita X de N» y permite ir a la anterior o a la siguiente. Las propuestas de cambio aparecen como tarjetas con Aceptar, Rechazar y Ver en documento, y también con Aceptar todos y Rechazar todos. Las preguntas del agente aparecen como tarjetas con opciones. Detener interrumpe el turno. Reintentar aparece tras un error.

Los adjuntos tienen prioridad, seguidos de las referencias a un asunto, folio o cliente y del contexto del hilo. Si el alcance no es claro, el agente pide confirmarlo. Di «todos los expedientes» para solicitar un resultado general. El contexto automático usa coincidencias de texto y puede equivocarse. Comprueba el asunto antes de usar los resultados.

- Pregunta «¿Cómo se renueva el contrato de suministro?». Continúa con «Ahora conviértelo en un informe» y después «Prográmalo cada lunes a las 9». Desde la tarjeta puedes revisar la hora local, editar la recurrencia, pausar o reactivar, ejecutar ahora, eliminar o ver entregas anteriores. La entrega queda en Biblioteca. «Recuérdame mañana a las 11 llamar al cliente» genera un recordatorio que llega a Agenda a su hora.
- Pide «Compara en tabla todos los expedientes», «Checklist del contrato de suministro», «Cronología del contrato» o «Muéstrame mi agenda general». «Cuando suba un documento genera un informe» observa incorporaciones del ámbito actual.
- El motor incorporado extrae hechos, citas y tareas con reglas en español. Los informes locales son extractos y requieren revisión. Los formatos de fecha admitidos incluyen horas de 24 horas, mañana, días de la semana, fechas ISO y fechas con el mes escrito. Sin hora explícita se propone normalmente 09:00. Las programaciones usan la hora local del navegador y no calculan plazos procesales.
- Escribe «Recuerda que el responsable es Diego». Cambia de expediente y pregunta «¿Qué recuerdas?». Administra las notas en Configurar agente. Las notas se guardan en el navegador.
- El reloj administra informes únicos (Una vez), diarios, laborables, semanales y mensuales según la zona del navegador. Al volver a abrir el despacho se recupera una ejecución vencida. La pestaña debe estar abierta para ejecutar. El navegador puede retrasar temporizadores en segundo plano. Los informes se guardan en Biblioteca.
- Skills importa texto Markdown (.md) de hasta 64 KB. La agenda se exporta en formato iCalendar (.ics).
- Integraciones aparece solo con el servicio gestionado. Muestra la herramienta y sus argumentos, y pide autorizarla antes de ejecutarla. Revisa los datos antes de autorizar la operación.
