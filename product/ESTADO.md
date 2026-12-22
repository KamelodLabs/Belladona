# Estado del programa

## Programa de producción de Galeeuz · 21 de diciembre de 2026

Rama `feature/galeeuz-production`. Seis flujos de trabajo (T1–T6) integrados; detalle en [odd/tasks/galeeuz-production.md](../odd/tasks/galeeuz-production.md).

- **Kamelod se edita directamente.** Los cambios de sistema de diseño van a [design-system/kamelod](../design-system/kamelod); la identidad del producto vive en [design-system/belladona](../design-system/belladona). Se actualiza el `source-sha256` fijado en `tokens.yaml` con cada cambio de `native.css`.
- **El contrato tipado es la especificación para el backend en Go.** Vive en `apps/web/src/contracts` y el repositorio asíncrono lo implementa en local.
- **Costura SSE del agente.** El motor local emite el flujo de eventos del contrato (`turn_start`, `step_start`/`step_done`, `content_delta`, `citation`, `edit_proposal`, `ask_input`, `turn_done`), así que la interfaz no depende de sus internos y un servicio Go puede ocupar su lugar.

Verificación final: `pnpm verify` y `pnpm smoke` pasan. Pasaron 153 pruebas unitarias y 304 de 305 pruebas de navegador; la única falla fue un tiempo de espera al abrir el navegador y la prueba pasó al repetirla (5 de 5). Hubo además un recorrido manual a 390 y 1280 px. Falta conectar un backend real.

## Decisión de producto vigente

El agente es la primera pantalla. El despacho consulta expedientes por contacto en Expedientes y gestiona encargos en Programaciones. Se retiraron el tablero alternativo, las estrellas y las listas de accesos personales. Conservar historial, actividad y versiones. La identidad A2 de Kamelod se define en [theme.css](../design-system/belladona/theme.css). Los tokens y componentes compartidos viven en [foundations.css](../design-system/kamelod/foundations.css) y [components.css](../design-system/kamelod/components.css); [chrome.css](../design-system/belladona/chrome.css) compone el shell del producto. Consulta [decisiones, referencias y límites](agente/kamelod.md). Los resultados posteriores a este apartado corresponden al ciclo anterior.

## Navegación y agente gestionado · 0270c99

Inicio abre el agente. La barra lateral empieza con contraer y crear. Se retiraron la marca, la búsqueda global y las paletas de comandos. La búsqueda por contenido sigue disponible en su contexto. En Estudio, Herramientas del documento reúne las acciones de selección, las cláusulas, las etapas y las versiones. Configurar página permanece en Archivo. Kamelod mantiene los estilos compartidos.

El cliente ya no configura modelos ni servidores locales. Consulta el [contrato del agente](agente/kamelod.md) y la [matriz de unidades y recorridos](plataforma.md). El indicador de disponibilidad solo constata configuración y presencia de una cookie con formato válido. La autenticación corresponde al servicio. La demostración no acredita aislamiento SaaS. Para verificarlo falta una sesión real de prueba por organización y el servicio gestionado autorizado. Comprobar acceso cruzado denegado, revocación, autorización de herramientas y respuesta con cita sobre datos ficticios antes de declarar cierre externo.

La inspección estática complementaria de frontend abarcó 931 archivos de Grok Bot, 5626 de Hermes Desktop y tres y dos recursos extraídos de Claude y ChatGPT respectivamente. Las coincidencias de texto permiten localizar patrones de interacción. No demuestran el funcionamiento de una sesión ni equivalen a una revisión manual completa. Evidencia local en frontend-markers.json dentro de la carpeta de capturas .cache/galeeuz.

En 40a02e8 pasaron las 229 pruebas de navegador. Tras separar el botón de revisión del generador de acciones en 0270c99, pasaron los 58 casos afectados, 39 pruebas web, pnpm verify y pnpm smoke en copia limpia para los dos últimos comandos. El conjunto de herramientas omitió una prueba de rutas con UTF-8 inválido. La comprobación final recorrió 51 rutas a 360, 390, 768, 1280, 1440 y 1920 px sin desbordamiento horizontal de página. Registros locales en .cache/galeeuz con nombres saas-clean.log, menu-e3.log, saas-v3.log, saas-s3.log y responsive.jsonl.

## Sesiones, memoria y autorización del agente

El historial cruza contenido, expediente y tipo de actividad. Configurar agente permite corregir notas en su ámbito. Cambiar de ámbito descarta el texto provisional del formulario. Programaciones muestra los encargos del expediente activo y permite distinguir las ejecuciones completadas de las pausadas. En el agente general se consultan todos los encargos. El motor actual necesita el despacho abierto y recupera vencimientos al volver. No garantiza ejecución con todas las sesiones cerradas.

La revisión de integraciones muestra la herramienta y los argumentos antes de pedir autorización. Cancelar o editar invalida la revisión. El ensayo usa una herramienta simulada. La autorización en el navegador no sustituye a la del servidor.

Pasaron la compilación web, 34 pruebas de navegador del agente y 39 pruebas web. Registros locales en .cache/galeeuz con prefijo sess-. El cierre SaaS sigue requiriendo identidad y servicio gestionados, aislamiento de dos organizaciones y prueba de ejecución sin navegador.

## Registro histórico de /goal

Integración de las unidades 0 a 11 en codex/galeeuz-integral-ux. Base 545c4bd, aplicación 11732e0, recorridos integrados 41f4b67. Consulta la [matriz de producto y evidencia](plataforma.md) para localizar la decisión y la prueba de cada unidad. El punto de reproducción es Expedientes, búsqueda por contacto0@example.test, anexo del expediente 0418, comentario, vuelta al filtro y entrega a otra pestaña.

## Contraste de la integración

- Producto local. Las siete jornadas R1–R7 tienen comprobaciones en la aplicación. Se corrigieron enlaces redundantes, cambio entre asuntos, consulta general, fuentes retiradas y una acción recortada en móvil. Las pruebas de homónimos y de orden incluida en un anexo usan datos sintéticos. Se conserva la separación entre actividad registrada y ejecución de encargos.
- Técnica. La primera pasada dejó cuatro fallos de 212 y la segunda uno de 218. Tras consolidar la navegación pasaron 218 de 218. Los seis recorridos adicionales de office-day pasaron en la misma compilación. En 8882dd6 pasaron pnpm verify y pnpm smoke. El cierre local se detalla en la [tabla de aceptación](plataforma.md#aceptación-local). El inventario de 51 rutas en seis anchos cubrió 306 de 306 combinaciones sin desbordamiento de página. Las comprobaciones específicas de paneles, roles y salida figuran en la matriz.
- Evidencia local. En .cache/galeeuz se conservan recheck-all.log, office-final.log, inventory-final.jsonl, las parejas ms-base0 y ms-done0 y las series through y transfer. Para revalidar desde un clon basta reconstruir y ejecutar la suite versionada. Los instrumentos auxiliares de comparación visual permanecen locales.
- Límites. La comprobación corresponde a la demostración de navegador. La preferencia profesional, la interoperabilidad con Word nativo y el aislamiento de un servicio multiusuario real requieren evidencia externa. No se envió información a proveedores ni se publicó el trabajo.

## Antecedentes del piloto

Rama local codex/galeeuz-integral-ux. El piloto se aplicó sobre c3e17c6 y el método de 10c8911. La implementación de revisión selectiva está en f60da66. El cambio posterior incorpora la comparación de fuentes y la verificación ampliada.

- [Evaluación inicial](editor/acceptance.md). La tarjeta de contexto anterior fue insuficiente para resolver la decisión profesional.
- [Piloto aplicado](editor/piloto-aplicado.md). Se ensayaron dos prototipos y se comprobó la decisión parcial en la ruta real, el caso alternativo, la interrupción y el destino del archivo. Se corrigieron defectos detectados visualmente además de los encontrados con pruebas.
- Estado de producto. Demostrada la tarea delimitada de negociar texto y conservar una condición sin volver a escribirla. La preferencia de abogados y la fidelidad en Word externo no se han demostrado. Una comparación textual no acredita significado jurídico.
- La base anterior a la integración es 545c4bd. Las pruebas del piloto acreditan únicamente sus recorridos.
- En cada transición registrar unidad, fase, revisión, tarea y rol, referencia, antes, alternativas, después, contraejemplo, decisión de producto, resultado técnico, bloqueo y siguiente acción.
- [Editor completo](editor/editor-completo.md). La integración 76e496e amplía el piloto a las diez áreas y conecta Estudio, plantilla, hoja, anexo, revisión y salida. La decisión parcial solo acredita su propio recorrido. Al retomar, cotejar la compilación activa con HEAD y repetir la entrega desde Estudio.
