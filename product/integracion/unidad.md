# 11. Jornada completa

X1/X2 · R1–R7 · Equipo y cliente · `/today y destinos`

## Decisión

Retomar una negociación desde un contacto y comprobar la entrega desde otro rol.

Las herramientas separadas obligaban a reconstruir el asunto. El detalle de jornada enlaza agenda, documentos, consultas, ejecuciones, actividad, revisiones y portal. El retorno interno conserva filtro y pestaña.

## Alternativas y prueba adversa

Un asistente secuencial conduce el alta pero dificulta volver a una evidencia. La jornada admite retomar por objeto. Interrumpir con una consulta, corregir el documento, volver al correo y abrirlo de nuevo.

El contexto de asunto de Clio y la lista de Linear inspiran un lugar de retorno. Se mantienen entradas directas para trabajo especializado. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — workday.tsx, overview.tsx y workday.e2e.ts.

Escenarios de [prueba](../../apps/web/e2e) — workday, workspace, recovery, isolation, full-studio. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

Las jornadas son recorridos instrumentados con perfiles ficticios. Falta observación longitudinal de profesionales.
