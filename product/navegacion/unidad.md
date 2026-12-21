# 0. Identidad y navegación

A1, X1 · R1/R2 · Asistente · `/today`

## Decisión

Localizar el contrato desde un correo y volver desde la hoja sin reconstruir la consulta.

El inicio dependía de saber qué preguntar o de entrar por el directorio. La jornada une contacto, responsable, compromisos y archivos. Se conserva el acceso directo al agente para la consulta libre.

## Alternativas y prueba adversa

Un inicio de módulos reduce densidad pero obliga a abrir el expediente para identificar su próximo plazo. El detalle vinculado mantiene la lista. Si se retira la selección, pide otra en vez de saltar de asunto.

Linear separa accesos personales de la lista. Raycast expone acciones del resultado. Adoptamos destinos estables y acciones del expediente sin incorporar otra paleta global. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — overview.tsx, workday.tsx, journey.css.

Escenarios de [prueba](../../apps/web/e2e) — workday, input-focus, continuity. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

Los filtros de la jornada viven en memoria durante la navegación. Una sesión nueva empieza limpia.
