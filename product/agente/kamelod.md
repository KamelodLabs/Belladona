# Agente y sistema visual de Galeeuz

## Qué debe poder hacer una abogada

Al preparar una consulta sobre renovación, puede escoger el expediente, comprobar el anexo antes de incluirlo, dejar la pregunta a medias y volver a la misma selección en esa pestaña. El control «Ver» abre el lector sin incluir el archivo. La casilla lo incluye. La respuesta conserva el acceso a las fuentes. En el escritorio, el lateral explica el asunto y su próximo compromiso. En móvil la consulta se puede formular y comprobar sin ese lateral.

El buscador global abre expedientes, documentos y compromisos. Escape devuelve el foco al botón. El atajo Ctrl + / queda reservado a la navegación fuera de campos de escritura. La entrada principal sigue siendo el agente.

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
