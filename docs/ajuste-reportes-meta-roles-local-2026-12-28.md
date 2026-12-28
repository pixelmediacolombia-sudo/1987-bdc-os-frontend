# Reportes y Meta por rol y dealer · local

Decisión del usuario del 28/12/2026: los reportes de Meta corresponden al gestor y al administrador global, agrupados por dealer. Las secciones actuales **Reportes/Resultados** y **Meta** se reservan a esos perfiles. La información operativa de Inicio, Bandeja, Contactos, Oportunidades, Inventario, Tareas y Visitas permanece en el asesor con su alcance de registros asignados.

| Perfil | Acceso a Reportes/Resultados y Meta |
| --- | --- |
| Asesor · **qa.meta.asesor@hgs.test** | Sin enlaces en el menú. Las tres consultas de reportes responden 403, también por petición directa. Una sección Meta guardada anteriormente vuelve a Inicio. |
| Gestor · **qa.meta.gestor@hgs.test** | Consulta su único dealer. Se rechazan solicitudes a otro dealer; no se añade selector ni membresía adicional. |
| Administrador global existente | **Dealers → Ver dealer → Resultados / Meta**. Cada ficha consulta exclusivamente el dealer seleccionado, con filtros y estado independientes. No se agrega al administrador a los dealers como miembro. |

## Implementación

El backend valida la sesión activa y autoriza al administrador global o al gestor miembro del dealer solicitado. Los endpoints `GET /auth/reports/contacts`, `/auth/reports/cohorts` y `/auth/reports/meta-signals` conservan filtros, procedencia, límites, zona horaria y consultas bajo el contexto del tenant. Un dealer activo inexistente devuelve 404 al administrador; se conserva 401 cuando no hay sesión.

El panel global reutiliza las vistas de Resultados y Meta dentro de la ficha de cada dealer. No mezcla cifras ni señales de dos dealers. Los datos y errores se desmontan al cambiar de ficha o pestaña. La apertura operativa de una conversación desde Meta sigue disponible para el gestor; en la consulta global se conserva la trazabilidad de lectura dentro de la ficha.

## QA y conservación

Se usan las mismas cuentas **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**, más el administrador global existente para comprobar funciones exclusivas de ese perfil. No se crean cuentas, contraseñas ni membresías nuevas. La sesión temporal de la prueba del administrador se elimina por su hash exacto al terminar. No se cambian credenciales ni se cierran sesiones previas del usuario.

Se conservan la demostración **APX-W01 QA-018 · caso móvil**, su conversación de 38 mensajes, dos oportunidades y tres citas del 28/12/2026, además de las demostraciones anteriores. La preparación es idempotente y no reinicia los cambios manuales. Ver [regla QA vigente](qa-cuentas-permanentes.md). No se envían mensajes ni conversiones, no se ejecutan modelos de IA y no se publican workflows.

## Archivos modificados

Backend (`C:/dev/1987-bdc-os-backend`):

- `src/features/reports/presentation/http/report-access.ts` — nueva autorización compartida.
- `src/features/reports/presentation/http/contact-reports.controller.ts`
- `src/features/reports/presentation/http/cohort-reports.controller.ts`
- `src/features/reports/presentation/http/meta-signals.controller.ts`
- `src/features/reports/presentation/http/meta-signals.local.e2e.test.ts` — asesor denegado.
- `src/features/reports/presentation/http/results-reports.local.e2e.test.ts` — expectativas de la política vigente.

Frontend (`C:/dev/1987-bdc-os-frontend`):

- [navigation.ts](../src/presentation/app/navigation.ts)
- [ReportsView.tsx](../src/presentation/features/reports/ReportsView.tsx)
- [MetaView.tsx](../src/presentation/features/meta/MetaView.tsx)
- [DealerDetails.tsx](../src/presentation/features/admin/DealerDetails.tsx)
- [dealer-reporting.css](../src/presentation/features/admin/dealer-reporting.css) — nuevo.
- [meta-report-roles-local.spec.ts](../e2e/meta-report-roles-local.spec.ts) — nuevo; pruebas de API y Chrome con identidades existentes.
- Este informe, [bitácora](bitacora-hgs-crm-2026-12-28.md), [backlog](backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md) y [reglas QA](qa-cuentas-permanentes.md).

La conservación visible de APX-W01 agrega también [seed-apx-w01-qa.cjs](../scripts/seed-apx-w01-qa.cjs), [apx-w01-permanent-demo-local.spec.ts](../e2e/apx-w01-permanent-demo-local.spec.ts) y la preparación permanente al recorrido responsive. El [informe de APX-W01](avance-apx-w01-responsive-local-2026-12-28.md) mantiene su propio listado de archivos y capturas.

Al terminar la validación, estos cambios seguían locales. El usuario autorizó después los commits y pushes de ambos repositorios; la [bitácora](bitacora-hgs-crm-2026-12-28.md) registra su preparación. La publicación en GitHub no acredita despliegue ni validación productiva, fuentes publicitarias/DMS o aceptación del PO.

## Validación final

- Build Docker de backend y frontend aprobado; ambos contenedores recreados y seis servicios saludables.
- Suite frontend **176/176** en 39 archivos; lint sin errores, con 81 advertencias existentes.
- Regresión HTTP/PostgreSQL Meta **1/1**, sin omisiones, con las cuentas QA permanentes. Comprueba procedencia, evidencia manual, filtros, denegación del asesor y conservación de identidades, contraseñas y sesiones anteriores.
- Chrome de permisos **1/1**: asesor, gestor y administrador global; las tres APIs se verifican para el dealer propio y el aislado (18 respuestas en total). Se comprueba 403 del asesor, 403 del gestor ajeno y 200 del administrador con datos separados por dealer. Se inspecciona también la ficha global a 390 px, sin desbordamiento.
- Chrome de demostración permanente **1/1** y recorrido responsive APX-W01 **1/1**. Los datos de revisión siguen presentes al terminar. La prueba de la demostración repite la preparación y confirma que los IDs, fechas y estados no cambian.
- Se actualizan las expectativas del archivo histórico `results-reports.local.e2e.test.ts`; ese caso histórico no se ejecutó en este cierre. El acceso real de sus dos APIs se valida con las cuentas permanentes mediante el recorrido Chrome/API anterior.

La tabla del directorio global conserva su scroll nativo y contiene sus etiquetas accesibles, evitando que ensanchen la página al reducir el navegador. Las pruebas de móvil usan Chrome automatizado con tamaños representativos; no acreditan teléfonos físicos ni producción.

## Inventario de capturas Chrome

- [meta-reportes-roles-admin-meta-dealer-aislado-local-2026-12-28.png](../output/evidence/meta-reportes-roles-admin-meta-dealer-aislado-local-2026-12-28.png)
- [meta-reportes-roles-admin-meta-dealer-qa-local-2026-12-28.png](../output/evidence/meta-reportes-roles-admin-meta-dealer-qa-local-2026-12-28.png)
- [meta-reportes-roles-admin-meta-movil-local-2026-12-28.png](../output/evidence/meta-reportes-roles-admin-meta-movil-local-2026-12-28.png)
- [meta-reportes-roles-admin-resultados-dealer-aislado-local-2026-12-28.png](../output/evidence/meta-reportes-roles-admin-resultados-dealer-aislado-local-2026-12-28.png)
- [meta-reportes-roles-admin-resultados-dealer-qa-local-2026-12-28.png](../output/evidence/meta-reportes-roles-admin-resultados-dealer-qa-local-2026-12-28.png)
- [meta-reportes-roles-asesor-sin-reportes-meta-local-2026-12-28.png](../output/evidence/meta-reportes-roles-asesor-sin-reportes-meta-local-2026-12-28.png)
- [meta-reportes-roles-gestor-meta-local-2026-12-28.png](../output/evidence/meta-reportes-roles-gestor-meta-local-2026-12-28.png)
- [meta-reportes-roles-gestor-resultados-local-2026-12-28.png](../output/evidence/meta-reportes-roles-gestor-resultados-local-2026-12-28.png)
