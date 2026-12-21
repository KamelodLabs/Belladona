# Editor de Belladona · Escritura y revisión por cláusulas

Rama local `codex/galeeuz-integral-ux`. El commit `81e9aaa` sustituye la composición de escritorio del [piloto anterior](editor-piloto.md). [Matriz de la jornada](galeeuz-integral.md).

## Decisión de producto

En la vista anterior a 1440 px, el despacho ocupaba 62 px a la izquierda y el inspector de formato usaba unos 266 px a la derecha. El índice y la conversación competían por el espacio restante. Cambiar el formato del contrato para la captura habría confundido el aspecto del archivo con el diseño del editor. Las dos capturas iniciales muestran el mismo contrato de suministro sin aplicar estilos.

Abrí las demostraciones públicas de [Tiptap DOCX](https://template.tiptap.dev/docx) y [Page AI Toolkit](https://template.tiptap.dev/page-ai-toolkit) a 1280 × 800. Observé la apertura, la superficie de escritura y la posición de las herramientas. La primera mostraba un acuerdo de seis páginas y una barra compacta. La segunda dejaba una entrada flotante para preguntar sobre el texto. No probé su conversión de archivos ni envié contenido del despacho. Las referencias anteriores de Word y ONLYOFFICE están en el piloto.

En Belladona, el despacho se abre desde el menú. El índice sigue disponible para recorrer cláusulas. En pantallas amplias la cinta muestra fuente, párrafo, estilos y formato contractual. La columna derecha permite cambiar de actividad. Al abrir el agente lateral se retira la cinta y la hoja se reajusta. A cambio de recuperar anchura, la cinta abierta ocupa más altura que la anterior fila de acciones. El botón Formato permite ocultarla. En móvil se mantienen los controles de navegación conocidos y se abren el índice y el formato a demanda.

## Recorrido reproducible

Desde la raíz, comprobar la rama con `git status --short --branch`, ejecutar `pnpm --filter @belladona/web build` y después `pnpm --filter @belladona/web exec next start -H 127.0.0.1 -p 3840`. Abrir `http://127.0.0.1:3840/studio/doc0` en una ventana privada para usar la muestra sin preferencias anteriores. Detener con Ctrl+C.

1. Pulsar Ctrl+Mayús+K, escribir «renovacion» y pulsar Intro. En móvil usar el teclado junto al índice.
2. Abrir Revisión por cláusulas desde el índice. Filtrar por Importes y volver al párrafo del 12 %. Comprobar la selección.
3. Abrir Plazos, elegir el aviso de 30 días y comentar el párrafo. Revisar la nota en Pendientes. El filtro usa expresiones locales sobre el texto. Puede omitir monedas, cantidades en letras o fechas implícitas. No calcula vencimientos.
4. Abrir el agente y contrastar el texto con la consulta. La muestra identifica la extracción local. Conservar el original y revisar cualquier propuesta antes de aplicarla.

## Archivos

- En `apps/web/src/features/overview/`, `overview.tsx` y `studio.tsx` gestionan navegación, controles y selección. `studio-commands.tsx` busca acciones y secciones. `document-map.tsx` y `clause-review.tsx` permiten pasar del índice al párrafo.
- En `apps/web/src/app/`, `globals.css`, `studio.css` y `manuscript.css` definen la disposición adaptable y los estados de diálogo.
- `apps/web/e2e/manuscript.e2e.ts` comprueba el recorrido con teclado y puntero a 1440 y 390 px, el ancla del comentario y la conservación del texto.

## Evidencia local

- `node scripts/doctor.mjs` confirmó Node y pnpm. Go local 1.26.7 difiere de la versión 1.26.11 indicada por el repositorio.
- `pnpm --filter @belladona/web lint`, `pnpm --filter @belladona/web check-types`, `pnpm --filter @belladona/web test` y `pnpm --filter @belladona/web build` pasaron durante el desarrollo. 29 pruebas unitarias.
- En PowerShell se usó `$env:CHROMIUM_PATH="C:/Program Files/Google/Chrome/Application/chrome.exe"`. Con el commit 81e9aaa, `pnpm --filter @belladona/web test:e2e --reporter=list manuscript delivery format-desk document-map accessibility workspace-writing comments ribbon selection-agent zoom-access styles supply-review long-session` pasó 56/56. Incluye exportación DOCX, selección, navegación, sesión larga y zoom. No se abrió el archivo en Word de escritorio.
- `pnpm verify` y `pnpm smoke` pasaron en el árbol aislado .cache/galeeuz-verify en 81e9aaa. Cuatro comprobaciones de arranque y API. Se preservó el archivo ajeno apps/web/AGENTS.md del árbol principal.
- Después se ajustaron la celda de cita, la cabecera móvil y el compositor adaptable. Se repitió `pnpm --filter @belladona/web build`. Los auxiliares locales `node .cache/galeeuz/ms.cjs` y `node .cache/galeeuz/ms-navigation.cjs` comprobaron los contenedores principales a once anchos entre 320 y 1920 px, el menú y el acceso a revisión por teclado. Capturas locales en .cache/galeeuz, sin incluir en Git. Comparar desk-1440.png con ms-1440.png y desk-390.png con ms-390.png. Ver también ms-review.png, ms-review-390.png y ms-agent.png.
- En la versión final, `pnpm --filter @belladona/web test:e2e --reporter=list manuscript workspace-writing format-desk delivery zoom-access` pasó 22/22. Se verificaron los cambios de espacios con `git diff --check 9a5ba2a HEAD` y la rama con `git status --short --branch`.
