# 11. Jornada completa

X1/X2 · R1–R7 · Equipo y cliente · `/cases y destinos`

## Decisión

Retomar una negociación desde un contacto y comprobar la entrega desde otro rol.

Las herramientas separadas obligaban a reconstruir el asunto. La ficha del expediente enlaza agenda, documentos, consultas, actividad, revisiones y portal. Las ejecuciones se gestionan en Programaciones del agente. El retorno interno conserva filtro y pestaña.

## Alternativas y prueba adversa

Un asistente secuencial conduce el alta pero dificulta volver a una evidencia. El expediente permite retomar por objeto. Interrumpir con una consulta, corregir el documento, volver al correo y abrirlo de nuevo.

El contexto de asunto de Clio y la lista de Linear inspiran un lugar de retorno. Se mantienen entradas directas para trabajo especializado. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — records.tsx, overview.tsx y office-day.e2e.ts.

Escenarios de [prueba](../../apps/web/e2e) — agent-workspace, workspace, recovery, isolation, full-studio. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

Las jornadas son recorridos instrumentados con perfiles ficticios. Falta observación longitudinal de profesionales.
