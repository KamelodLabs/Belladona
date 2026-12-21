# 2. Agente transversal

F1/F2 · R2/R7 · Abogada · `/assistant`

## Decisión

Confirmar la renovación en una sola fuente y pasar a la agenda general sin mezclar conversaciones.

La esfera y el saludo dejaban implícito el contexto. El agente ocupa el inicio. El campo de consulta integra expediente y fuentes sin exponer vencimientos al entrar. Las fuentes elegidas delimitan el encargo. El cambio explícito de asunto abre otro hilo.

## Alternativas y prueba adversa

Un chat universal minimiza pasos pero permite atribuir hechos al asunto anterior. Un bloqueo permanente impedía volver a consultar la agenda general. Se separó el alcance inicial de la continuidad del hilo. Probar sucesión después de suministro.

NotebookLM orienta la comprobación hacia la fuente. Projects aporta agrupación de archivos. Conservar la cita navegable y evitar asumir que todo el despacho es pertinente. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — assistant.tsx, agent.tsx, actions.tsx, engine.ts.

Escenarios de [prueba](../../apps/web/e2e) — agent, automatic, isolation, offline-agent, agent-workspace. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

Extracción local y respuestas controladas en pruebas. No se ha demostrado la calidad de un proveedor conectado.
