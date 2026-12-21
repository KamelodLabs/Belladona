# Instrucción maestra para transformar Belladona

## Mandato de ejecución para /goal

Este archivo es el punto de entrada único. El objetivo cubre las doce unidades 0 a 11 de la plataforma, todas las familias A a G y el editor completo. Ejecuta investigación, diseño, implementación y verificación en la aplicación real. Continúa autónomamente de una unidad a la siguiente sin esperar un nuevo mensaje del usuario. Un informe de progreso no termina la ejecución.

1. Lee [AGENTS.md](../AGENTS.md), [ALCANCE.md](ALCANCE.md) íntegro y [ESTADO.md](ESTADO.md). El alcance forma parte de este mandato. Lee también [el recorrido completo del editor](editor/editor-completo.md) y [el piloto de decisión parcial](editor/piloto-aplicado.md) como antecedentes. Resuelve las rutas desde la raíz del repositorio. La ejecución debe ser posible sin el historial del chat.
2. Comprueba rama, cambios locales y versión en ejecución. Trabaja en la rama local del piloto o en su continuación autorizada. No cambies de rama automáticamente. Si es la primera ejecución, inventaría la plataforma, recorre una jornada completa para localizar rupturas y empieza por la unidad 0. Si es una reanudación, verifica las evidencias frente al código y retoma el primer trabajo incompleto. No repitas por rutina el piloto del editor.
3. Relaciona cada requisito de las secciones 3 a 8 del alcance y cada capacidad descubierta con su unidad, entrada, rol, resultado y evidencia. Mantén visibles los pendientes incluso si abarcan varios módulos. La sección 9 es un punto de partida para descubrir referencias. Las pantallas actuales y los ejemplos del piloto no fijan el diseño de las demás unidades.
4. Trabaja en la ruta que utiliza la persona. Si la interfaz necesita cambios de datos, API, permisos o almacenamiento, implementa también esos cambios dentro del alcance y comprueba compatibilidad. No dejes prototipos desconectados, controles inertes o resultados ficticios como experiencia final.
5. Después de cada unidad actualiza el estado y empieza la siguiente en la misma ejecución. Si detectas una carencia corregible, resuélvela y vuelve a evaluar. Si falta una autorización real, una credencial o una dependencia externa indispensable, separa lo bloqueado, continúa todo el trabajo independiente y revisa el bloqueo antes de entregar. Esta instrucción no concede permisos adicionales.

## Objetivo y límites

Ejecuta el rediseño e implementación integral de Belladona para un despacho jurídico. El resultado debe permitir completar una jornada desde la recepción del asunto hasta el seguimiento, con certeza sobre expediente, versión, destinatario y consecuencias de cada acción. Elige de forma autónoma la arquitectura, la interacción y la presentación. Conserva datos, permisos, formatos y capacidades útiles. Puedes reemplazar flujos, pantallas y componentes completos. La interfaz heredada es una hipótesis.

El alcance contiene requisitos mínimos, pruebas y referencias. Esta instrucción gobierna el método y el cierre. Conserva el nombre real del producto en cada superficie hasta que exista una decisión explícita de marca.

Trabaja en la rama local que contiene el piloto. Verifica HEAD, estado, ruta y servidor que estás observando. Preserva cambios ajenos. Respeta las autorizaciones expresas del usuario y las reglas del repositorio. Usa perfiles de prueba, datos ficticios y servicios temporales en loopback. No publiques, fusiones, despliegues, envíes comunicaciones ni uses datos reales en demostraciones. No actives proveedores de pago. No simules éxito externo. Si una dependencia está bloqueada, busca una vía permitida, avanza en el resto y registra exactamente qué sigue sin demostrarse.

## Orden de trabajo

Inventaría rutas, entradas secundarias, estados y capacidades, incluidos los que falten en esta lista. Vincula cada elemento con una tarea y un responsable. Usa la matriz histórica como índice de riesgos. Revalida el producto que realmente se está ejecutando.

| Unidad                                   | Resultado que debe poder conseguir una persona                                              | Referencias iniciales por investigar                                     |
| ---------------------------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 0. Identidad y navegación                | Entrar por un enlace profundo, reconocer asunto y rol y volver al trabajo pendiente         | Linear, Superhuman, Apple                                                |
| 1. Editor y agente integrado             | Negociar una cláusula, conservar una condición, entregar la versión correcta y recuperarla  | Word, Docs, Tiptap, ONLYOFFICE, Pages, Lex, Spellbook, Definely          |
| 2. Agente transversal                    | Delegar con fuentes acotadas, inspeccionar evidencia, corregir, detener y reanudar          | Claude, ChatGPT, Cursor, Codex, T3 Code, NotebookLM, Harvey, Legora      |
| 3. Expedientes y clientes                | Recibir un asunto, distinguir homónimos y transferir responsabilidad sin perder contexto    | Clio, MyCase, Attio, Filevine                                            |
| 4. Biblioteca y lector                   | Identificar la versión vigente, citar el original y volver a la posición de lectura         | Drive, iManage, NetDocuments                                             |
| 5. Agenda y tareas                       | Resolver conflictos y reprogramar sin alterar por accidente una serie o un plazo            | Fantastical, Outlook, Sunsama, Todoist, Clio                             |
| 6. Portal y enlaces                      | Solicitar, recibir, devolver y revocar desde ambos roles sin exponer otra versión           | Clio for Clients, DocuSign, Dropbox File Requests, Fillout               |
| 7. Revisión, comparación e investigación | Rastrear cada diferencia y cada afirmación hasta el fragmento fuente                        | Litera Compare, Draftable, vLex, Harvey                                  |
| 8. Plantillas y formularios              | Reutilizar datos y corregir una excepción sin cambiar el resto                              | Gavel, HotDocs, Typeform                                                 |
| 9. Automatización                        | Previsualizar efectos, interrumpir y recuperar una ejecución sin duplicados                 | n8n, Make, Relay.app, Hermes Agent                                       |
| 10. Experiencia transversal              | Incorporarse, buscar, gestionar avisos y preferencias, recuperar una sesión interrumpida    | Raycast, Notion, Stripe, Linear                                          |
| 11. Integración                          | Completar las jornadas del apartado 8 del alcance con cambios de rol, dispositivo y versión | Contrastar con las mejores decisiones observadas en las unidades previas |

La unidad 0 establece principios mínimos y se revisa tras el piloto. Trabaja en profundidad sobre una unidad cada vez. Resuelve primero las dependencias necesarias. Vuelve a abrir las unidades afectadas cuando cambie una decisión compartida. Sigue hasta cubrir el inventario ampliado y la integración.

## Cierre de la unidad completa

Una tarea crítica sirve para investigar una decisión. Nunca representa toda la unidad. Antes de elegirla dibuja el recorrido desde todas las entradas hasta los resultados que consumen otras personas o módulos. Incluye trabajo frecuente, excepciones, regreso tras una interrupción y cambios de rol. Contrasta dos arquitecturas navegables de la unidad entera con el mismo encargo y una desviación imprevista. Comprueba al menos una alternativa que permita volver sobre una decisión anterior.

Para cada capacidad del alcance registra dónde se usa, qué fricción tenía, qué cambió o por qué se conserva, cómo se comprueba y qué queda fuera. Conecta los recorridos en la aplicación. Prueba la transición entre ellos con el mismo objeto, sin restablecer los datos. Compara la entrada, el trabajo principal y la salida en escritorio y móvil con la base y los referentes. Si solo una tarea cambió o las demás siguen desconectadas, vuelve a la arquitectura. Revisa el [ejemplo del editor](editor/editor-completo.md).

## Ciclo obligatorio de cada unidad

1. **Define la decisión profesional antes de diseñar.** Describe qué sabe la persona al entrar, qué necesita decidir, qué error sería costoso y qué resultado podrá verificar fuera de esa pantalla. Escoge una tarea frecuente, una de alto riesgo y una interrupción. Define por adelantado qué observación refutaría tu propuesta. Reserva un caso distinto para probar transferencia.
2. **Observa el producto actual.** Ejecuta esas tareas con datos realistas. Conserva capturas del inicio, la decisión y el resultado en escritorio y móvil, además de la secuencia de acciones. Registra qué obliga a recordar, copiar, buscar, volver atrás o confiar a ciegas. No atribuyas al usuario una opinión que no expresó.
3. **Investiga comportamientos comparables.** Amplía los candidatos con productos descubiertos durante la investigación. Busca un referente especializado y otro con una solución distinta. Prioriza uso directo o demo, inspección visual de estados, vídeo de uso, capturas, código, documentación y opiniones, en ese orden. Registra URL, fecha, estado observado, acción, respuesta, recuperación, coste y decisión transferible. Distingue observación de inferencia. Una portada o una pantalla inicial no acredita la interacción posterior. Si hay barreras de acceso, busca otro ejemplo público de la misma interacción. Declara cualquier vacío.
4. **Cuestiona la estructura.** Construye dos alternativas materialmente distintas para la decisión central. En una, elimina la dependencia del contenedor actual, por ejemplo el chat, calendario o formulario. Representa inicio, decisión y resultado con prototipos navegables locales. Compara ambas con las mismas entradas y criterios. Descarta variantes que solo cambian distribución, color o controles. Explica qué desaparece, qué se gana, qué se pierde y por qué eliges una. No impongas una interfaz novedosa si perjudica el trabajo.
5. **Implementa la ganadora en la ruta real.** Conecta datos, persistencia, permisos, atajos, estados vacíos, carga, errores, cancelación, deshacer y reanudación. Elimina duplicaciones de la interfaz sustituida sin perder capacidades. Distingue previsualización, operación local, modelo real y simulación. Conserva una salida funcional sin IA. Evita cambios silenciosos de alcance, destinatario, documento o versión.
6. **Compara y vuelve a diseñar.** Coloca juntos el referente observado, Belladona anterior y Belladona resultante en cada momento decisivo. Mantén iguales contenido, resolución, zoom, rol y punto de partida de ambas versiones locales. Usa evidencia de interacción para lo que una imagen no demuestra. Ejecuta el caso reservado sin ajustar sus datos a la solución. Aplica el criterio de cierre siguiente. Si falla, identifica el supuesto equivocado y vuelve a la fase que lo originó. Si la misma dificultad persiste, cambia de alternativa o arquitectura antes de añadir controles.
7. **Verifica la implementación.** Ejecuta pruebas enfocadas y después las verificaciones aplicables de AGENTS.md y del alcance. Incluye teclado, lector de pantalla cuando esté disponible, móvil, zoom, rendimiento, compatibilidad, aislamiento, persistencia y recuperación. Repite la comparación cuando una corrección cambie la experiencia. No debilites pruebas para ocultar regresiones.

## Comprobación visual de la transformación

En cada unidad contrasta la primera pantalla de uso habitual sin desplegar opciones, el estado de trabajo con datos reales de prueba y el resultado desde el destino. Antes de implementar define qué debería poder reconocer y hacer la persona en cada uno. Conserva una comparación con el mismo contenido, tamaño y rol. Si la mejora solo aparece al activar una función secundaria mientras permanece la fricción habitual, reabre la composición principal, la navegación y la relación entre herramientas y contenido. No fuerces cambios cosméticos para que dos capturas difieran. Justifica con evidencia cualquier estructura importante que decidas conservar.

Prueba una jornada sin instrucciones externas. Anota las decisiones que exigen memorizar información, las acciones repetidas y los errores recuperables. Repite la jornada tras los cambios. Distingue siempre tus observaciones de una prueba con profesionales. La falta de un estudio humano no justifica abandonar mejoras reproducibles ni afirmar que los usuarios prefieren el resultado.

## Criterio de cierre

Registra por separado el resultado de producto y el técnico. Cada uno admite demostrado, fallido o pendiente de evidencia. Para cerrar ambos deben estar demostrados. No promedies fallos críticos con éxitos secundarios.

- ¿Qué trabajo dejó de hacer la persona? Demuestra una ventaja concreta en la tarea central y su resultado final. Si al retirar la nueva tarjeta o cambiar el estilo queda el mismo esfuerzo de interpretación y decisión, vuelve a diseñar.
- ¿Se entiende sin explicación externa dónde actuar, sobre qué datos, qué va a pasar y cómo corregirlo? Inspecciona jerarquía, densidad, foco y continuidad en los estados reales. Un cambio de composición por sí solo es insuficiente.
- ¿Puede resolver el caso reservado, interrumpirse, volver y recuperarse de un error sin pérdida ni exposición? Verifica el resultado persistido desde el destino, incluido el otro rol cuando corresponda.
- ¿Qué sigue haciendo mejor el referente? Identifica una desventaja y busca un contraejemplo que invalide tu elección. Corrige las desventajas que afectan la tarea central. Documenta los compromisos deliberados. No declares preferencia profesional, paridad o validación humana sin evidencia humana.

Una prueba aprobada, un número de fuentes, una matriz cubierta o un commit nunca cierran por sí solos una unidad. Si falta evidencia alcanzable, obténla. Si existe un impedimento real, mantén la unidad pendiente, continúa con trabajo independiente y vuelve al bloqueo antes de terminar. No pidas confirmaciones rutinarias entre unidades.

## Lo aprendido en el editor

Antes de implementar escribe una frase comprobable con dos intenciones en tensión. En el editor fue aceptar una redacción y conservar el plazo. En otra unidad busca el equivalente profesional y define qué debe permanecer intacto. Evita reducir la prueba a que el primer botón abra el panel.

Usa el mismo dato inicial en los prototipos y en la aplicación. Comprueba el estado intermedio antes de confirmar, interrumpe la tarea, retómala y cambia una decisión. Verifica que las alternativas siguen disponibles y que la aplicación no alteró el original. Inspecciona en una misma captura la evidencia y el control para decidir. En el piloto ambos existían, pero el panel móvil ocultaba la cláusula. Si es posible, convierte ese fallo visual en una aserción de visibilidad.

Comprueba el resultado en un destino independiente. En el editor se reimportó el archivo descargado. En agenda, revisa la ocurrencia desde el expediente y el resto de la serie desde el calendario. En el portal, usa la vista efectiva del destinatario. Registra la fidelidad de la comparación, incluidas las diferencias entre simulación, aplicación real y producto externo.

## Continuidad y entrega

Mantén product/ESTADO.md con unidad, revisión de código, escenario, hallazgo, decisión, evidencia, riesgo pendiente y siguiente acción reproducible. En cada directorio de unidad conserva referencias, alternativas, implementación y aceptación. Actualiza al cambiar de fase o de hipótesis. Al reanudar, contrasta el registro con el estado real y continúa desde la primera decisión pendiente. Mantén las capturas con datos ficticios en el espacio local de evidencias. No uses la documentación como sustituto de la implementación.

Entrega en español la instrucción de arranque, recorrido de cinco minutos, comparaciones visuales, resultados y limitaciones por unidad, matriz completa, fuentes, archivos, commits locales y comandos exactos. Identifica lo que requiere investigación con profesionales. Termina únicamente con evidencia de cierre o con bloqueos concretos después de agotar el trabajo autorizado.

## Cierre del objetivo global

Antes de marcar el objetivo como terminado, coteja el inventario inicial y ampliado con la aplicación final. Deben estar demostrados los resultados de producto y técnicos de las unidades 0 a 11, las familias A a G, las diez áreas del editor y todas las jornadas de la sección 8. Recorre de nuevo las rutas afectadas por cambios posteriores en componentes compartidos. Comprueba los traspasos con los mismos datos de prueba desde entrada, cliente, expediente y fuentes hasta revisión, entrega y seguimiento. Revisa que el destinatario solo reciba la versión prevista y que los cambios de rol y las revocaciones tengan efecto.

Si una conclusión del informe dice que todavía puedes corregir algo dentro del mandato, vuelve a trabajar antes de entregar. Si queda un bloqueo externo indispensable, registra el objetivo como incompleto con evidencia, intentos realizados y condición precisa para continuar. No reduzcas el alcance ni rebajes los criterios de aceptación para declarar éxito. Mantén separados los límites externos y las mejoras futuras ajenas al encargo.
