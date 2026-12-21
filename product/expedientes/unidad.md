# 3. Expedientes y clientes

B1/B2 · R1/R2 · Responsable · `/cases/exp0`

## Decisión

Distinguir contactos parecidos y asignar el asunto sin duplicar al cliente.

Antes había que cruzar la ficha y la agenda. El resumen presenta vínculo al cliente, siguiente compromiso y entregas pendientes. La jornada añade folio y titular del asunto en la selección.

## Alternativas y prueba adversa

El índice por nombre es rápido para nombres únicos. Con homónimos exige comprobar el correo y el folio. La búsqueda conjunta mantiene ambos identificadores. Se retiraron dos enlaces repetidos a Agenda tras probar el alta vacía.

Clio separa el registro de contacto de su asunto. Conservar identidad compartida y corregir en origen. No fusionar por nombre. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — records.tsx, workday.tsx.

Escenarios de [prueba](../../apps/web/e2e) — client-link, recovery, context, workspace. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

La asignación local no equivale a una notificación enviada al nuevo responsable.
