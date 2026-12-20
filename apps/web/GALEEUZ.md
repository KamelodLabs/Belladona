# Galeeuz · Belladona

Frontend en español de México. Para evaluar la interfaz utiliza exclusivamente datos de prueba.

## Demostración portátil

Con Node.js 24, extrae el ZIP completo y ejecuta `node portable.mjs` dentro de la carpeta extraída. Abre [Galeeuz](http://127.0.0.1:3840) en Chromium. El servidor estático solo escucha en la interfaz local. Usa Ctrl+C para detenerlo.

## Código fuente

Desde la raíz de Belladona, con Node 24.22.2 y pnpm 10.33.4, ejecuta `pnpm install --frozen-lockfile` y `pnpm --filter @belladona/web dev`. Abre [el entorno de desarrollo](http://127.0.0.1:3000). Para reproducir la demo compilada, ejecuta `pnpm --filter @belladona/web build` y luego `node apps/web/portable.mjs`.

## Recorrido recomendado

1. En Asistente selecciona Contrato de suministro. Pregunta «¿Cómo se renueva?» y abre la fuente. Recupera la conversación en Historial.
2. En Expedientes abre Contrato de suministro. Revisa el plazo, los documentos y la agenda. Abre el estudio y elige el contrato. Usa Control de cambios, modifica el aviso y abre Revisión. Compara las versiones antes de aceptar cambios. La barra lateral se contrae manualmente. En móvil abre cada panel mediante su botón.
3. En Biblioteca selecciona el contrato y el anexo. Elige Revisión en tabla, ejecuta, abre una celda y corrígela. En Guías de revisión ejecuta la guía de suministro para ver las diferencias entre las posiciones del despacho y las del contrato.
4. En Compartidos dentro del expediente genera un enlace con cuestionario o solicitud de archivo. Usa Vista previa. En otra pestaña del mismo navegador completa la solicitud. En la pestaña del despacho acepta la entrega, prepara un borrador y revoca el enlace.
5. Configura el tema, la densidad y la fuente en Preferencias. Revisa el catálogo en `/lab`, la incorporación en `/onboarding` y el acceso en `/login`. En Privacidad y datos restablece el escenario de prueba.

## Límites de la simulación

- El espacio se abre como Ana Torres. El acceso, la identidad, las claves, los conectores, los modelos y los roles son simulaciones. Las consultas y revisiones se resuelven con reglas locales. No hay investigación en línea, correo ni generación real. Verifica cualquier resultado en el original.
- El enlace de portal usa `/p/[token]` y requiere el mismo origen y perfil del navegador. Comparte una instantánea de texto y excluye las notas internas. La navegación, el PIN y los roles de muestra no constituyen aislamiento de datos. La entrega entre dispositivos y el control de accesos requieren servicios futuros.
- Registros y versiones se almacenan en localStorage. Los originales se conservan en IndexedDB. Los datos no se sincronizan entre perfiles. El límite de almacenamiento depende del navegador. Ante un aviso de cuota, conserva una copia antes de salir. El JSON de la demo excluye los binarios.
- PDF.js extrae texto de hasta 120 páginas, sin OCR. Se admiten archivos de hasta 20 MB y textos de hasta 300 000 caracteres. Las imágenes incrustadas en el editor están limitadas a 600 KB.
- El editor usa JSON de Tiptap. La conversión DOCX maneja texto, tablas y algunas marcas. La disposición de páginas es aproximada. Notas, imágenes, cambios pendientes, numeración compleja y comentarios de Word no tienen garantía de ida y vuelta. Conserva el original. Ocultar texto en un borrador no elimina versiones anteriores.
- El perfil A2 adapta los estilos de Kamelod. Los controles son propios. El registro de extensiones se encuentra en `src/features/overview/extensions.ts`. La búsqueda comunitaria usa `@sereneinserenade/tiptap-search-and-replace`. Los menús individuales se cargan desde la integración React. Las tablas, listas y el historial usan definiciones locales sobre ProseMirror. No se necesitan claves comerciales.
- La versión web cubre el espacio del despacho. No incluye aplicaciones nativas, un complemento de Word ni implementación de servicios en Go.

## Verificación local

Desde la raíz usa `pnpm --filter @belladona/web test`, `pnpm --filter @belladona/web lint`, `pnpm --filter @belladona/web check-types` y `pnpm --filter @belladona/web build`. Para las pruebas de navegador configura CHROMIUM_PATH con la ruta del ejecutable o instala el Chromium de Playwright. Ejecuta `pnpm --filter @belladona/web test:e2e`. El servidor de pruebas usa el puerto 3840. Las comprobaciones axe cubren los estados iniciales de ocho rutas y no sustituyen la revisión manual de accesibilidad.

## Navegación y trabajo en contexto

Los siete destinos principales son Asistente, Estudio, Expedientes, Clientes, Biblioteca, Agenda y Herramientas. La acción Crear conserva el expediente para tareas y documentos. Biblioteca reúne la revisión en tabla y la comparación. Herramientas reúne guías, plantillas, cuestionarios y flujos. Los enlaces directos anteriores siguen disponibles.

Prueba el contrato de ejemplo desde la pantalla inicial para obtener una respuesta con fuente en una acción. Es una medida del recorrido de demostración. Medir el tiempo real hasta el primer resultado útil requiere observar a usuarios representativos. Esta versión no envía telemetría.

En Expedientes abre la consulta o una referencia sin abandonar la ficha. En Biblioteca pulsa un documento para leerlo y elige Editar en Estudio para cambiarlo. En Agenda cambia entre Lista, Semana y Kanban conservando los filtros. En Kanban usa el asa con ratón, toque o teclado (espacio, flechas, espacio). Escape cancela. El selector de estado ofrece la misma acción sin arrastrar.

### Referencias de diseño

- [Divulgación progresiva de Nielsen Norman Group](https://www.nngroup.com/articles/progressive-disclosure/) para situar acciones secundarias dentro de su contexto.
- [WCAG 2.2, movimientos de arrastre](https://www.w3.org/WAI/WCAG22/Understanding/dragging-movements.html) para ofrecer alternativas sin arrastre.
- [View Transition API de MDN](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) para conectar visualmente la navegación y el título de la ficha. Las transiciones se omiten cuando el navegador carece de soporte o el usuario prefiere menos movimiento.
