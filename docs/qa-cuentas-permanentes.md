# HGS Apex: cuentas permanentes para QA

Instrucción permanente del usuario, confirmada el 28 de diciembre de 2026. Se aplica a la preparación de QA, los textos del asistente, las bitácoras, los planes y los entregables Markdown del proyecto.

| Perfil | Cuenta de prueba |
| --- | --- |
| Gestor | `qa.meta.gestor@hgs.test` |
| Asesor | `qa.meta.asesor@hgs.test` |

Acceso local: `http://localhost:4173`. Ambas cuentas pertenecen únicamente a **HGS Apex · DEMO QA permanente**. El administrador global existente se conserva para comprobar funciones exclusivas de administración; no sustituye las cuentas de gestor y asesor.

## Reutilización obligatoria

1. Usar siempre estas mismas identidades en QA de gestor y asesor. Los correos de nuevos planes, instrucciones y archivos `.md` deben coincidir con los de esta tabla.
2. No crear cuentas alternativas, eliminar o recrear estas cuentas, cambiar sus contraseñas ni añadirles otros dealers.
3. Conservar sus roles, datos demo y sesiones anteriores del navegador. Si el acceso falla, recuperar la cuenta original antes de continuar; no reemplazarla silenciosamente.
4. Consultar las contraseñas en `.env.qa.local`, excluido de Git y Docker. No escribir contraseñas en Markdown, memoria, capturas ni archivos publicables.
5. Crear registros temporales identificables dentro de su único dealer cuando una prueba lo requiera. Limpiar solo los IDs y tokens generados por esa prueba; preservar los datos de demostración y las sesiones anteriores.
6. Para probar aislamiento, un dealer ajeno temporal no debe recibir membresías de estas cuentas. No borrar el volumen PostgreSQL ni reinicializar la base para limpiar pruebas.
7. Adaptar cualquier prueba heredada que cree identidades alternativas antes de volver a utilizarla para QA real. Los objetos simulados de pruebas unitarias no son cuentas de acceso ni credenciales que deban entregarse al usuario.

Los informes históricos conservan la evidencia de lo que se ejecutó en su fecha; no deben presentarse sus cuentas antiguas como instrucciones vigentes. Esta regla prevalece para las nuevas pruebas y documentación.

La validación del cambio a dealer único está cerrada localmente: frontend **154/154**, backend **16/16**, doce escenarios Chrome comprobados e inicio de sesión real de estas dos cuentas **2/2**. Ver [detalle y archivos](avance-cuenta-dealer-unico-local-2026-12-28.md) y [bitácora](bitacora-hgs-crm-2026-12-28.md). Tras cerrar la validación local, el usuario autorizó publicar el código de la tarea en GitHub con Conventional Commits. La publicación no cambia estas cuentas ni sus credenciales locales.

## Demostración de gestión de APX-08

Para la revisión directa con `qa.meta.gestor@hgs.test` se conservan el agente **APX08 QA · borradores del dealer** (apagado) y la carpeta **APX08 QA · gestión**, que contiene **APX08 QA · seguimiento revisado** (borrador sin publicar). Se conservan también las oportunidades, contactos y dos tareas demo de las partes anteriores. `qa.meta.asesor@hgs.test` mantiene sus permisos de asesor y no accede a la gestión de agentes, workflows o configuración.

Los IDs de la demostración están en `tmp/apx08/management-demo.json`. Las preparaciones posteriores deben reutilizarlos y respetar las modificaciones manuales del usuario: no reiniciar estados ni borrar estos registros como limpieza de QA. [Cierre local de APX-08, pruebas y archivos](avance-apx-08-sofia-automatizaciones-configuracion-local-2026-12-28.md). Esta continuación sigue local y sin publicar; la autorización histórica de APX-07 no autoriza su push.

Actualización posterior: el usuario autorizó expresamente publicar APX-08 después del [ajuste del zoom y las pruebas finales](ajuste-apx-08-zoom-canvas-local-2026-12-28.md). Esa autorización no cambia estas cuentas, contraseñas, sesiones, membresías ni datos permanentes. `.env.qa.local` y los scripts privados continúan excluidos de Git.
