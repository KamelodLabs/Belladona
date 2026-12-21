# 9. Flujos y automatizaciones

E2, F1 · R5/R7 · Responsable · `/flows y /today`

## Decisión

Comprobar entradas y retomar un encargo sin producir informes incompletos.

La etapa siguiente no explicaba el trayecto. Ahora se ven pasos y etapa activa, se puede reabrir la anterior y comprobar el estado tras recargar. Ejecuciones muestra documentos y entregas del encargo.

## Alternativas y prueba adversa

Un botón de ejecución inmediata es rápido pero puede omitir una fuente retirada. Se valida al ejecutar y se pausa si falta el expediente o una fuente explícita. Restaurarla no reanuda silenciosamente el trabajo.

n8n muestra ejecuciones por flujo. Notion permite pausarlas. Mantener historial, pausa y reactivación explícita sin prometer servicio en segundo plano. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — tools.tsx, engine.ts, actions.tsx, agent.tsx, workday.tsx.

Escenarios de [prueba](../../apps/web/e2e) — workday, automatic, agent. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

El programador requiere el despacho abierto. Reabrir una etapa no revierte efectos externos.
