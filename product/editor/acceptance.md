# Evaluación retrospectiva del piloto

Esta evaluación usa evidencia previa. No se construyeron los dos prototipos ni se aplicó el método prospectivamente. No demuestra todavía que la instrucción produzca el resultado esperado de forma autónoma.

## Decisión que se intentaba mejorar

Un abogado recibe una propuesta con dos modificaciones. Quiere aceptar un cambio de redacción, conservar el plazo original, comprobar el resultado en el archivo entregable y poder deshacer su decisión. El riesgo es cambiar una obligación por descuido. La facilidad para abrir el agente solo mide la entrada.

| Evidencia local en .cache/galeeuz         | Qué acredita                                                                                                                                                                 | Veredicto                                                                                                                 |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| desk-1440.png y ms-1440.png               | Desaparecen dos paneles fijos y cambia la distribución. El usuario reconoció avance en el editor.                                                                            | Conservar como candidata. La ventaja al negociar una cláusula sigue pendiente.                                            |
| ms-agent.png y ms-agent2.png              | La tarjeta muestra la cláusula y permite avanzar al siguiente párrafo. El usuario expresó que el cambio seguía siendo superficial.                                           | Mejora de localización. Rechazar como cierre de la experiencia del agente.                                                |
| ms-before-r.png                           | En la versión c3e17c6, «automática» pasa a «opcional» y 30 a 60. Se tacha el párrafo entero y la ventana cubre la cláusula posterior. Hay alerta de cifras y edición manual. | Fallo de producto. La persona debe reconciliar los dos textos y reconstruir a mano la combinación que quiere conservar.   |
| Prueba de navegación de manuscript.e2e.ts | Abre la instrucción y conserva el original.                                                                                                                                  | Evidencia válida hasta esa transición. Aplicación parcial, exportación y recuperación no se demostraron en ese recorrido. |

En la [demo de Tiptap](https://template.tiptap.dev/page-ai-toolkit) se observó la selección de un párrafo de ejemplo con la entrada inferior disponible. No se ejecutó una generación ni se observó aceptación parcial. Sigue pendiente estudiar esa decisión en un referente accesible. [Registro del piloto previo](../../odd/tasks/editor-manuscrito.md).

## Prueba prospectiva pendiente

Antes de programar, comparar una negociación directamente sobre el texto con una mesa de revisión por decisiones que permita recorrer el conjunto de cambios y consultar el original. Mantener constantes el contrato, la propuesta, los permisos y el resultado esperado. Evaluar cómo se identifica el plazo, cómo se conserva y qué contexto queda visible. No declarar ganadora anticipadamente.

La hipótesis falla si hay que reescribir la cláusula para conservar una cifra, recordar de memoria el original al avanzar, o si se altera texto antes de confirmar. Verificar rechazo, aceptación parcial, edición, deshacer, recarga, exportación y reapertura. Probar además un documento diferente con dos fragmentos idénticos, una negación y un importe, editado en otra pestaña antes de confirmar. El sistema debe impedir que la decisión se aplique a otro fragmento o a una versión obsoleta. Completar también el escenario de la sección 7 del alcance.

## Prueba de transferencia del método

En agenda, imaginemos que una tarjeta nueva muestra la hora y permite abrir un formulario más rápido, pero al reprogramar sigue siendo imposible distinguir si cambia una cita o toda la serie. La misma regla obliga a rechazar el cierre. El resultado observable es que al volver al calendario solo cambió la ocurrencia elegida, el resto sigue intacto y deshacer restaura la cita. Es un ejemplo hipotético, sin inspección de la agenda en esta evaluación.
