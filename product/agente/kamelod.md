# Agente y sistema visual de Galeeuz

## Qué debe poder hacer una abogada

Al preparar una consulta sobre renovación, puede escoger el expediente, comprobar el anexo antes de incluirlo, dejar la pregunta a medias y volver a la misma selección en esa pestaña. El control «Ver» abre el lector sin incluir el archivo. La casilla lo incluye. La respuesta conserva el acceso a las fuentes. En el escritorio, el lateral explica el asunto y su próximo compromiso. En móvil la consulta se puede formular y comprobar sin ese lateral.

El agente abre el espacio de trabajo. La barra lateral agrupa plegado y creación sin logotipo, nombre ni buscador. Se localizan documentos, contactos y plazos dentro de sus respectivas vistas. El editor comparte el componente de menú de la cinta para las operaciones del documento y el índice de cláusulas.

## Servicio del agente

La conversación y Estudio consultan la misma disponibilidad. No se guarda una elección de proveedor. Al cargar registros antiguos se retiran las preferencias de conexión obsoletas de la copia de trabajo. La configuración de actividad muestra recuentos reales de conversaciones, consultas, informes y revisiones del espacio abierto.

La aplicación consulta GET /api/agent/status. Si el entorno carece de sesión o configuración, siguen disponibles las citas por coincidencia y las transformaciones de texto deterministas. No se presenta una respuesta generada como si fuera una extracción. Un fallo durante una consulta conserva el borrador y requiere un reintento.

El servidor acepta únicamente un origen HTTPS configurado por operaciones mediante GALEEUZ_AGENT_ORIGIN, sin ruta, barra final ni credenciales. El navegador nunca elige el destino o modelo. Las solicitudes POST de chat y herramientas requieren la cookie de sesión __Host-galeeuz y el origen de la aplicación. El intermediario reenvía la sesión como credencial al servicio, sin compartir las otras cookies. El servicio debe validar esa sesión, aislar despachos, autorizar cada operación, aplicar límites de uso y decidir qué modelo utilizar. El estado informa de la presencia de configuración y sesión. No demuestra autorización efectiva ni salud del proveedor.

El contrato de /chat recibe messages y tools y devuelve message con content o tool_calls. Una cita navegable requiere que se haya consultado documentos en ese turno, un identificador F válido y una cita literal única en el texto que se entregó. La versión se conserva para contrastar la respuesta tras editar. Esa comprobación acredita coincidencia literal, no interpretación jurídica. /tools admite inicialización, listado y ejecución de la herramienta autorizada. Los campos simples se presentan como formulario. Una estructura no compatible impide ejecutar la operación.

Las pruebas usan dobles de servicio. En este repositorio la autenticación y los permisos de la demostración se simulan. El inicio de sesión de la demostración no puede emitir la sesión real del servicio. No se conectó un proveedor ni se trasladaron datos del despacho.

## Evidencia y límites

- [Hermes Agent](https://github.com/NousResearch/hermes-agent/tree/fc99d59a2a40f83d4e04da6af2b51480253f3934). Se reutilizó el clon local. Se examinaron el bucle de ejecución, el estado de sesión, el diseño de escritorio, la captura del menú de perfiles y pruebas del compositor compacto y de la bandeja de resultados. Interesa la separación entre una sesión, sus documentos y sus resultados. En Galeeuz, el ámbito debe sobrevivir junto a la pregunta y el documento se puede abrir antes de usarlo.
- [Claude Cowork](https://claude.com/product/cowork). En la demostración pública se distinguen la tarea, el lateral y un estado de búsqueda. Se inspeccionaron estilos de la aplicación de escritorio. Galeeuz reserva la columna secundaria al expediente y evita mostrarla cuando falta contexto.
- [Grok Build](https://grok.com/product/build). La presentación pública separa proyecto, encargo y seguimiento. REA identificó el instalador de Windows. El contenido empaquetado impide atribuir a esa versión cada estado de la demostración pública.
- Grok Bot. REA inspeccionó el instalador. Se revisaron los estilos extraídos del renderer. Identificar selectores de atajos o paneles solo acredita que existen esos recursos.
- ChatGPT y Codex. En este equipo hay paquetes separados. Se inspeccionaron los recursos locales sin acceder a conversaciones. REA señaló una discrepancia en un complemento nativo de Codex. El segundo inventario conservó la advertencia. No se ejecutó el complemento ni se modificó su firma.

Se usaron archivos estáticos y material público. Las pruebas interactivas se hicieron en Galeeuz con datos ficticios. Quedan sin observar las sesiones autenticadas de terceros.

## Decisiones que deben sobrevivir a otros cambios

La base nativa fijada de Kamelod conserva su huella. La identidad A2 se define en [el tema](../../design-system/belladona/theme.css) y alimenta los roles semánticos nativos. Los componentes de la aplicación consumen esos roles. El papel impreso conserva fondo blanco y tinta oscura en ambos modos. Los colores de inserciones, eliminaciones y resaltado se definen junto al papel. El relleno neutro de una fila es independiente del estado hover de una acción primaria.

El contraste visual reveló dos defectos que una prueba de envío no detectaba. El compositor compacto del editor heredaba la disposición vertical del agente de inicio. Dos hojas del editor conservaban cabeceras opuestas, granate y azul oscuro. Se retiraron las declaraciones viejas y se separó la disposición compacta.

## Aplicación de las 23 guías de Emil Kowalski

Se consultó la [revisión fijada](https://github.com/emilkowalski/skills/tree/82d613b20ae1ef6e8c1951232d8f8edabf784f95). La clasificación distingue las recomendaciones aplicables de los entornos que este producto no usa.

- apple-design, emil-design-eng, learn-taste, ui-research, ask-emil, prototype y pick-ui-library orientaron la jerarquía del texto, los materiales, las comparaciones y la decisión de conservar Kamelod y los controles nativos.
- animate, animation-vocabulary, animation-performance, choreograph, improve-animations, find-animation-opportunities, review-animations y remove-animations guiaron la retirada del pulso permanente, la entrada breve de paneles y el respeto a la reducción de movimiento.
- break-ui, interrupt-ui, gestures y fix-layout-shift orientaron las pruebas de cancelación, teclado, vista estrecha y recuperación de foco y borradores.
- mobile-native, animate-expo, write-swift y ask-sonner se revisaron por aplicabilidad. No se incorporaron Expo, Swift ni Sonner al sitio.

## Cómo detectar una regresión

El test de Kamelod vigila las hojas de estilo de la aplicación y los módulos del producto. La prueba de navegador comprueba que los roles se resuelvan en ambos temas. Al revisar visualmente, abrir el editor a 1180 px, comprobar que la barra compacta cabe en una fila, abrir una consulta a 390 px, previsualizar el anexo, volver, seleccionar un documento y recargar. Confirmar también que un contexto ilegible exige una decisión antes de enviar.

## De la consulta a una minuta

El recorrido anterior obligaba a crear un documento para empezar a editar una respuesta. Ahora se puede redactar en paralelo, seguir preguntando, reunir fragmentos y guardar solo cuando el texto esté listo. En móvil alternar entre conversación y texto conserva las ediciones. El borrador temporal pertenece a la pestaña, la conversación y el asunto. Guardar crea un documento del expediente. La cita insertada conserva el nombre y la versión como texto, sin sincronización posterior.

| Evidencia observada                                                                                                       | Decisión de producto                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Hermes Desktop, apps/desktop/src/sdk/composer.ts, distingue una sesión nueva, una montada y el destino de cada inserción. | Separar la consulta del borrador y recuperar este último en su conversación.                                                       |
| Grok Bot contiene sand-task-thread__resize-handle y sand-attachment-chip.                                                 | Dar al profesional control del reparto del espacio con teclado y puntero. Mantener el documento activo visible en la conversación. |
| Los estilos de Claude incluyen cds-composer-actions-row y cds-attachment-shrunk.                                          | Separar sugerencias de inicio de las acciones de envío y ocultarlas cuando comienza la escritura.                                  |
| ChatGPT incluye artifact-preview-page y thread-composer-column.                                                           | Conservar el diálogo junto al resultado editable en escritorio. En móvil dar al texto el ancho disponible.                         |

REA volvió a identificar los instaladores GrokBuildSetup-x64-3.35.11.exe y Grok_Bot_1.14.0_Setup.exe. Los selectores observados en los recursos extraídos son indicios de estructura. No permiten atribuir a esos productos los comportamientos específicos implementados aquí. El ajuste de ancho y la inserción de citas son decisiones de Galeeuz. Los tres accesos iniciales preparan texto editable y nunca ejecutan una consulta por sí mismos.
