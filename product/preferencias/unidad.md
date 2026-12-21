# 10. Acceso, búsqueda y preferencias

A1/A2, X1 · R1/R6 · Propietaria, editora y lector · `/settings y /today`

## Decisión

Identificar a quién afecta un ajuste y retomar la búsqueda tras cambiar de vista.

La sección de preferencias no situaba siempre el rol. Ahora muestra el contexto y conserva la búsqueda al navegar. La jornada permite entrar por teléfono o correo corregido.

## Alternativas y prueba adversa

Una lista única economiza navegación pero oculta el ámbito de edición. Mantener secciones con búsqueda y comprobar que un diálogo abierto no sobreviva con privilegios antiguos.

Raycast asocia acciones al resultado y Linear diferencia accesos personales. Identificar el alcance antes de confirmar, sin añadir navegación por comandos obligatoria. Véanse las [fuentes y sus límites](../plataforma.md#referencias).

## Implementación y contraste

Archivos principales en la web — settings.tsx, overview.tsx, workday.tsx.

Escenarios de [prueba](../../apps/web/e2e) — access-complete, preferences, context, input-focus. Los nombres corresponden a archivos con sufijo `.e2e.ts`. La [matriz](../plataforma.md) separa los recorridos integrados de las comprobaciones por superficie.

Inicio de sesión, permisos e integraciones se verifican dentro de la demostración local.
