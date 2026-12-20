# Galeeuz · Belladona

Frontend en español de México. Para evaluar la interfaz utiliza exclusivamente datos de prueba.

## Demostración portátil

Con Node.js 24, extrae el ZIP completo y ejecuta `node portable.mjs` dentro de la carpeta extraída. Abre [Galeeuz](http://127.0.0.1:3840) en Chromium. El servidor estático solo escucha en la interfaz local. Usa Ctrl+C para detenerlo.

## Código fuente

Desde la raíz de Belladona, con Node 24.22.2 y pnpm 10.33.4, ejecuta `pnpm install --frozen-lockfile` y `pnpm --filter @belladona/web dev`. Abre [el entorno de desarrollo](http://127.0.0.1:3000). Para reproducir la demo compilada, ejecuta `pnpm --filter @belladona/web build` y luego `node apps/web/portable.mjs`.

## Recorrido recomendado

1. En Agente pregunta «¿Cómo se renueva el contrato de suministro?» y abre la fuente. Recupera la conversación en Historial.
2. En Expedientes abre Contrato de suministro. Revisa el plazo, los documentos y la agenda. Abre el estudio y elige el contrato. Usa Control de cambios, modifica el aviso y abre Revisión. Compara las versiones antes de aceptar cambios. La barra lateral se contrae manualmente. En móvil abre cada panel mediante su botón.
3. En Biblioteca selecciona el contrato y el anexo. Elige Revisión en tabla, ejecuta, abre una celda y corrígela. En Guías de revisión ejecuta la guía de suministro para ver las diferencias entre las posiciones del despacho y las del contrato.
4. En Compartidos dentro del expediente genera un enlace con cuestionario o solicitud de archivo. Usa Vista previa. En otra pestaña del mismo navegador completa la solicitud. En la pestaña del despacho acepta la entrega, prepara un borrador y revoca el enlace.
5. Configura el tema, la densidad y la fuente en Preferencias. Revisa el catálogo en `/lab`, la incorporación en `/onboarding` y el acceso en `/login`. En Privacidad y datos restablece el escenario de prueba.

## Límites de la simulación

- El espacio se abre como Ana Torres. El acceso, la identidad, los servicios en la nube de Preferencias y los roles son simulaciones. El agente usa extracción local por defecto y admite conexiones voluntarias a Ollama y servidores MCP locales. Verifica cualquier resultado en el original.
- El enlace de portal usa `/p/[token]` y requiere el mismo origen y perfil del navegador. Comparte una instantánea de texto y excluye las notas internas. La navegación, el PIN y los roles de muestra no constituyen aislamiento de datos. La entrega entre dispositivos y el control de accesos requieren servicios futuros.
- Registros y versiones se almacenan en localStorage. Los originales se conservan en IndexedDB. Los datos no se sincronizan entre perfiles. El límite de almacenamiento depende del navegador. Ante un aviso de cuota, conserva una copia antes de salir. El JSON de la demo excluye los binarios.
- PDF.js extrae texto de hasta 120 páginas, sin OCR. Se admiten archivos de hasta 20 MB y textos de hasta 300 000 caracteres. Las imágenes incrustadas en el editor están limitadas a 600 KB.
- El editor usa JSON de Tiptap. La conversión DOCX maneja texto, tablas y algunas marcas. La disposición de páginas es aproximada. Notas, imágenes, cambios pendientes, numeración compleja y comentarios de Word no tienen garantía de ida y vuelta. Conserva el original. Ocultar texto en un borrador no elimina versiones anteriores.
- El perfil A2 adapta los estilos de Kamelod. Los controles son propios. El registro de extensiones se encuentra en `src/features/overview/extensions.ts`. La búsqueda comunitaria usa `@sereneinserenade/tiptap-search-and-replace`. Los menús individuales se cargan desde la integración React. Las tablas, listas y el historial usan definiciones locales sobre ProseMirror. No se necesitan claves comerciales.
- La versión web cubre el espacio del despacho. No incluye aplicaciones nativas, un complemento de Word ni implementación de servicios en Go.

## Verificación local

Desde la raíz usa `pnpm --filter @belladona/web test`, `pnpm --filter @belladona/web lint`, `pnpm --filter @belladona/web check-types` y `pnpm --filter @belladona/web build`. Para las pruebas de navegador configura CHROMIUM_PATH con la ruta del ejecutable o instala el Chromium de Playwright. Ejecuta `pnpm --filter @belladona/web test:e2e`. El servidor de pruebas usa el puerto 3840. Las comprobaciones axe cubren los estados iniciales de ocho rutas y no sustituyen la revisión manual de accesibilidad.

## Navegación y trabajo en contexto

Los siete destinos principales son Agente, Estudio, Expedientes, Clientes, Biblioteca, Agenda y Herramientas. La acción Crear conserva el expediente para tareas y documentos. Biblioteca reúne la revisión en tabla y la comparación. Herramientas reúne guías, plantillas, cuestionarios y flujos. Los enlaces directos anteriores siguen disponibles.

En Biblioteca puedes arrastrar uno o varios documentos a una carpeta y deshacer el movimiento. Para subir un documento externo directamente a una carpeta, suéltalo encima de ella. La ruta superior sirve como destino para regresar al nivel anterior. Hay un selector alternativo al marcar documentos.

En Expedientes abre la consulta o una referencia sin abandonar la ficha. En Biblioteca pulsa un documento para leerlo y elige Editar en Estudio para cambiarlo. En Agenda cambia entre Lista, Semana y Kanban conservando los filtros. En Kanban usa el asa con ratón, toque o teclado (espacio, flechas, espacio). Escape cancela. El selector de estado ofrece la misma acción sin arrastrar.

### Referencias de diseño

- [Divulgación progresiva de Nielsen Norman Group](https://www.nngroup.com/articles/progressive-disclosure/) para situar acciones secundarias dentro de su contexto.
- [WCAG 2.2, movimientos de arrastre](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) para ofrecer alternativas sin arrastre.
- [View Transition API de MDN](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) para conectar visualmente la navegación y el título de la ficha. Las transiciones se omiten cuando el navegador carece de soporte o el usuario prefiere menos movimiento.

## Agente de Galeeuz

Escribe directamente. Cada turno puede consultar, preparar una entrega o programar una acción. Los adjuntos tienen prioridad, seguidos de las referencias a un asunto, folio o cliente y del contexto del hilo. En caso de empate puede aparecer una pregunta breve. La etiqueta de expediente abre la ficha. Di «todos los expedientes» para solicitar un resultado general. El contexto automático usa coincidencias de texto y puede equivocarse. Comprueba el asunto antes de usar los resultados.

- Pregunta «¿Cómo se renueva el contrato de suministro?». Continúa con «Ahora conviértelo en un informe» y después «Prográmalo cada lunes a las 9». Desde la tarjeta puedes revisar la hora local, editar la recurrencia, pausar, ejecutar, eliminar o ver entregas anteriores. La entrega queda en Biblioteca. «Recuérdame mañana a las 11 llamar al cliente» genera una tarea de Agenda cuando llega la hora.
- Pide «Compara en tabla todos los expedientes», «Checklist del contrato de suministro», «Cronología del contrato» o «Muéstrame mi agenda general». Puedes ordenar la tabla, marcar puntos, abrir tareas o cambiar su estado. «Cuando suba un documento genera un informe» observa incorporaciones locales del ámbito actual y excluye las entregas automáticas. No activa herramientas externas.
- El motor incorporado extrae hechos, citas y tareas con reglas en español. Los informes locales son extractos y requieren revisión. Los formatos de fecha admitidos incluyen horas de 24 horas, mañana, días de la semana, fechas ISO y fechas con el mes escrito. Sin hora explícita se propone normalmente 09:00. Las fechas no reconocidas pueden requerir reformulación. Las programaciones usan la hora local del navegador y no calculan plazos procesales.

- Escribe «Recuerda que el responsable es Diego». Cambia de expediente y pregunta «¿Qué recuerdas?». Administra las notas en Configurar agente. Las notas explícitas permanecen en el navegador incluso si borras el texto de la conversación.
- El reloj administra informes locales únicos, diarios, laborables, semanales y mensuales según la zona del navegador. Al reabrir se recupera una ejecución vencida por programación. La pestaña debe estar abierta para ejecutar. El navegador puede ralentizar temporizadores en segundo plano. Los informes se guardan en Biblioteca.
- Skills admite instrucciones en texto Markdown de hasta 64 KB. El contenido se inserta en la consulta para revisarlo antes de enviarlo. No se ejecutan scripts de archivos importados. Los conectores de archivos y calendario permiten importar documentos y exportar tareas en iCalendar.
- En Configurar agente y Modelo puedes indicar el nombre de un modelo de Ollama ya instalado que admita llamadas a herramientas. Requiere http://127.0.0.1:11434/api/chat con acceso CORS para el origen de la aplicación. Vacía el nombre para desconectar. El modelo recibe la pregunta, hasta cuatro intercambios del ámbito inferido y, cuando lo solicita, hasta 50 000 caracteres por herramienta de documentos, agenda o memoria. La memoria puede incluir extractos de hasta 40 intercambios anteriores. Las respuestas estructuradas aceptan tablas, listas y cronologías mediante un esquema restringido. Hay un límite de seis rondas. Los objetivos siguen activos al navegar entre pantallas en la misma pestaña. Se pueden detener desde Notificaciones. Cerrar o recargar interrumpe la inferencia.
- MCP admite descubrimiento y ejecución manual aprobada de herramientas por HTTP local con respuestas JSON o SSE. El servidor debe permitir el origen, los encabezados del protocolo y exponer Mcp-Session-Id cuando lo necesite. Usa servidores de confianza sin autenticación en la URL. Lee los argumentos antes de autorizar y revisa el resultado adjunto. El modelo no ejecuta herramientas externas por su cuenta.

Usa exclusivamente datos ficticios. El almacenamiento local carece de aislamiento entre usuarios del mismo perfil. No hay telemetría de producto.

## Navegación y acciones directas

- La pestaña conserva las vistas de cada lista mientras navegas. Se restablecen al recargar, salir al acceso o restablecer la demo. Escape limpia primero la búsqueda activa.
- En Expedientes puedes cambiar la etapa, consultar al cliente y abrir el vencimiento desde la fila. Biblioteca permite deshacer el envío a papelera y mover documentos a la raíz.
- En la lista de Agenda, escribe y pulsa Intro para crear una tarea. La fecha sugerida es mañana a las 09:00 locales. En Semana o Kanban, arrastra el asa o pulsa espacio, flechas y espacio. Semana mantiene la hora. Deshacer revierte el último movimiento.
- Estudio filtra por contenido, título y asunto. En comparación, pulsa de nuevo una decisión para retirarla. En revisión, los comentarios se guardan al salir del campo. Volver a ejecutar sustituye correcciones previa confirmación.
- En el portal se pueden acumular adjuntos mediante selección y arrastre y quitarlos antes de enviar. El envío sigue siendo explícito.
