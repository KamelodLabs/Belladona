# 6. Portal y enlaces

D1–D3 · R4/R7 · Despacho y cliente · `/cases/exp0/shared`

## Decisión

Solicitar el anexo y compartir solo el contrato elegido, incluso al revocar durante la carga.

La selección de archivos no anticipaba el conjunto recibido. La vista previa reúne destinatario, vencimiento, permiso de descarga, texto publicado, solicitud y preguntas. Cambiar un dato invalida la vista. El cliente puede saltar a documentos o solicitud.

## Alternativas y prueba adversa

Un resumen de casillas omite el texto efectivo. La vista de contenido permite detectar una copia equivocada. Contrastar la copia de la otra pestaña y revocar durante el envío. La clave nunca aparece en la prueba visual del destinatario.

Clio aporta el contexto del cliente y Dropbox la solicitud que puede cerrarse. Separar copia de trabajo y entrega. No tratar una URL local como un envío externo. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — sharing.tsx, workday.tsx.

Escenarios de [prueba](../../apps/web/e2e) — workspace, isolation, recovery, link-destinations, workday. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

La demo usa el mismo origen y perfil. No acredita autorización en servidor ni retira archivos ya descargados.
