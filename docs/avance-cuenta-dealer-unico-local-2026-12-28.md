# HGS Apex — una cuenta de dealer por dealer

Solicitud del usuario: retirar el selector y eliminar la posibilidad de que una cuenta de gestor administre varios dealers, también en backend y BD. Implementación y validación locales; publicación posterior en GitHub autorizada por el usuario con Conventional Commits, sin solicitar despliegue.

QA vigente: usar siempre `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, sin recrearlas ni cambiar contraseñas. Esta instrucción también rige los textos del asistente y archivos Markdown. Referencia: [cuentas permanentes para QA](qa-cuentas-permanentes.md).

## Resultado

Las cuentas de dealer (gestor o asesor) tienen una sola membresía. El administrador global conserva su directorio de dealers. Las pantallas operativas abren directamente el dealer de la cuenta y no ofrecen un selector. Una respuesta ambigua se rechaza antes de consultar datos.

PostgreSQL impide una segunda membresía mediante el índice único `user_tenant_memberships_single_dealer_uq(user_id)`. La migración audita conflictos antes de crear el índice y se detiene si encuentra alguno; no borra ni reasigna accesos. La revisión local previa encontró cero usuarios con múltiples membresías.

Crear o aceptar una invitación para otro dealer con un correo ya vinculado devuelve HTTP 409. Solicitar datos de un dealer ajeno devuelve HTTP 403. Se conserva la forma de la respuesta `dealers` por compatibilidad, con un máximo de un elemento para cuentas regulares.

Se conservan las mismas cuentas QA, sus contraseñas, su único dealer y los datos de demostración. Los escenarios temporales Meta se crean dentro de ese dealer con IDs, títulos y prefijo propios; se limpian únicamente esos registros y las sesiones de prueba. El dealer ajeno temporal no recibe membresías QA. Esta regla sustituye los casos anteriores PO-A01 de una cuenta con roles entre varios dealers.

## Validación

- Backend y frontend compilados, reconstruidos y recreados. Comprobación final: backend, frontend, PostgreSQL, Redis, Mailpit y receptor local saludables. El volumen PostgreSQL se conservó.
- Frontend: **154/154 pruebas** en **35 archivos**, repetición completa con `--maxWorkers=2`. La primera ejecución tuvo 153/154 y un tiempo de espera en la carga inicial del resumen; ese caso pasó aislado y después en la suite completa. No fue necesario modificar el comportamiento ni la prueba del resumen.
- Backend: **16/16 pruebas, sin omisiones**. Incluyen seis pruebas de esquema/bootstrap, siete de autenticación y administración HTTP, PO-A01 con rol runtime/RLS, el nuevo caso de dealer único con PostgreSQL real y la regresión Meta con preservación de QA.
- La prueba nueva intentó insertar una segunda membresía para ambas cuentas QA con rol gestor y asesor: PostgreSQL rechazó los cuatro intentos con `23505` y el índice esperado. Crear y aceptar invitaciones cruzadas devolvió `409`; consultar contactos del dealer ajeno devolvió `403`. El administrador global continuó viendo varios dealers.
- Chrome instalado: **12 escenarios únicos comprobados** en seis archivos E2E, con escritorio y móvil. Meta usa API, backend y PostgreSQL reales locales; las otras regresiones usan respuestas HTTP controladas. La primera corrida pasó 10/12: dos expectativas antiguas todavía buscaban el selector de Bandeja. Se corrigieron esas expectativas y el archivo PO-B02 completo pasó **3/3** en la repetición. No se ocultó ni omitió ningún caso.
- Formulario real de correo/contraseña en Chrome: **2/2 cuentas QA**, con el mismo dealer único. Gestor: tres señales demo. Asesor: una señal demo asignada. Contraseñas, roles, identidades, demo y sesiones anteriores se conservaron.
- Verificación final PostgreSQL: cero usuarios con múltiples membresías, cero dealers de prueba residuales y cero contactos con prefijo temporal `manual:meta-test:`. Índice único presente. Ambas cuentas QA activas y vinculadas a **HGS Apex · DEMO QA permanente**.
- Capturas de escritorio y móvil inspeccionadas visualmente: nombre fijo del dealer y únicamente filtros Canal/Estado en Meta, sin selector de dealer. Sin desbordamiento horizontal móvil.
- Diffs revisados sin errores de espacio. Al cerrar la validación, antes de autorizar la publicación, backend estaba en `55e61b5` y frontend en `8baa743`. No hubo envíos a Meta/GHL ni pruebas de producción.

## Backend: archivos de este ajuste

Raíz: `C:\dev\1987-bdc-os-backend`.

- `src/features/contacts/presentation/http/controllers/contact-directory.controller.ts`
- `src/features/identity/application/tenant-membership.service.ts`
- `src/features/identity/infrastructure/persistence/postgres/identity.migration.ts`
- `src/features/identity/infrastructure/persistence/postgres/identity.migration.test.ts`
- `src/features/identity/presentation/http/routes/controllers/admin-dealer-mutations.controller.ts`
- `src/features/identity/presentation/http/routes/controllers/invitation.controller.ts`
- `src/features/identity/presentation/http/single-dealer.local.e2e.test.ts` (nuevo)
- `src/features/identity/presentation/http/po-a01-access.local.e2e.test.ts`
- `src/features/reports/presentation/http/meta-signals.local.fixture.ts` (nuevo en APX-07, ajustado)
- `src/features/reports/presentation/http/meta-signals.local.e2e.test.ts` (nuevo en APX-07, ajustado)

Los archivos de la vista Meta previamente pendientes se detallan en [APX-07 segunda parte](avance-apx-07-meta-local-2026-12-28.md).

## Frontend: archivos de este ajuste

Raíz: `C:\dev\1987-bdc-os-frontend`.

- `src/domain/contact/single-dealer.ts` (nuevo)
- `src/infrastructure/contacts/http-contact-repository.ts`
- `src/infrastructure/opportunities/http-opportunity-repository.ts`
- `src/presentation/app/App.tsx`
- `src/presentation/layouts/AppShell.tsx`
- `src/presentation/features/automations/AutomationWorkflowsView.tsx`
- `src/presentation/features/automations/AutomationWorkflowsView.test.tsx`
- `src/presentation/features/calendar/CalendarView.tsx`
- `src/presentation/features/contacts/ContactsView.tsx`
- `src/presentation/features/conversation-agents/ConversationAgentsView.tsx`
- `src/presentation/features/conversation-agents/ConversationAgentsView.test.tsx`
- `src/presentation/features/dealer-settings/DealerSettingsView.tsx`
- `src/presentation/features/home/HomeDashboard.tsx`
- `src/presentation/features/inbox/InboxView.tsx`
- `src/presentation/features/inventory/InventoryView.tsx`
- `src/presentation/features/opportunities/OpportunitiesView.tsx`
- `src/presentation/features/reports/ReportsView.tsx`
- `src/presentation/features/reports/ReportsView.test.tsx`
- `src/presentation/features/tasks/TasksView.tsx`
- `src/presentation/features/meta/MetaView.tsx` (nuevo en APX-07, ajustado)
- `src/presentation/features/meta/MetaView.test.tsx` (nuevo en APX-07, ajustado)
- `src/presentation/features/meta/meta.css` (nuevo en APX-07, ajustado)
- `e2e/apx-07-meta-local.spec.ts` (nuevo en APX-07, ajustado)
- `e2e/apx-07-results.spec.ts`
- `e2e/apx-home-refresh.spec.ts`
- `e2e/local-bdc-dealer-policy.spec.ts`
- `e2e/po-a01-mixed-roles.spec.ts`
- `e2e/po-i02-inventory.spec.ts`
- `docs/bitacora-hgs-crm-2026-12-28.md`
- `docs/avance-apx-07-meta-local-2026-12-28.md`
- Este documento.

Los scripts de preparación en `tmp/single-dealer/` y `tmp/apx07-meta/` no son entregables para GitHub. `.env.qa.local` continúa excluido de Git y Docker; no se publica ninguna contraseña. Se preservan los cambios locales ajenos que ya existían, incluidos los de Gemini en Automatizaciones.

## Capturas finales de acceso permanente

- [Escritorio, sin selector](../output/evidence/cuenta-dealer-unico-escritorio-local-2026-12-28.png).
- [Móvil, sin selector](../output/evidence/cuenta-dealer-unico-movil-local-2026-12-28.png).
- [Demo permanente del gestor](../output/evidence/apx-07-meta-demo-gestor-permanente-local-2026-12-28.png).
- [Demo permanente del asesor](../output/evidence/apx-07-meta-demo-asesor-permanente-local-2026-12-28.png).

Las capturas de las regresiones conservan sus nombres históricos para facilitar la comparación; su fecha de regeneración corresponde a esta validación.

Capturas nuevas o regeneradas por esta corrección:

- `output/evidence/apx-07-meta-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-07-meta-demo-asesor-permanente-local-2026-12-28.png`
- `output/evidence/apx-07-meta-demo-gestor-permanente-local-2026-12-28.png`
- `output/evidence/apx-07-meta-error-movil-local-2026-12-28.png`
- `output/evidence/apx-07-meta-escritorio-local-2026-12-28.png`
- `output/evidence/apx-07-meta-movil-local-2026-12-28.png`
- `output/evidence/apx-07-meta-trazabilidad-escritorio-local-2026-12-28.png`
- `output/evidence/apx-07-meta-vacio-movil-local-2026-12-28.png`
- `output/evidence/apx-07-resultados-captacion-escritorio-qa-2026-12-28.png`
- `output/evidence/apx-07-resultados-error-movil-qa-2026-12-28.png`
- `output/evidence/apx-07-resultados-escritorio-qa-2026-12-28.png`
- `output/evidence/apx-07-resultados-movil-qa-2026-12-28.png`
- `output/evidence/apx-07-resultados-vacio-movil-qa-2026-12-28.png`
- `output/evidence/apx-bandeja-busqueda-completa-movil-qa-2026-12-26.png`
- `output/evidence/apx-hoy-actualizado-escritorio-qa-2026-12-26.png`
- `output/evidence/apx-hoy-actualizado-movil-qa-2026-12-26.png`
- `output/evidence/apx-hoy-busqueda-acotada-escritorio-qa-2026-12-26.png`
- `output/evidence/apx-hoy-busqueda-acotada-movil-qa-2026-12-26.png`
- `output/evidence/apx-hoy-ocho-pendientes-corregido-qa-2026-12-26.png`
- `output/evidence/apx-hoy-ocho-pendientes-desplazado-qa-2026-12-26.png`
- `output/evidence/apx-hoy-pendientes-escritorio-qa-2026-12-26.png`
- `output/evidence/cuenta-dealer-unico-escritorio-local-2026-12-28.png`
- `output/evidence/cuenta-dealer-unico-movil-local-2026-12-28.png`
- `output/evidence/po-b02-bandeja-dealer-b-desktop-qa-2026-12-23.png`
- `output/evidence/po-b02-bandeja-dealer-b-mobile-qa-2026-12-23.png`
- `output/evidence/po-b02-reglas-dealer-a-desktop-qa-2026-12-23.png`
- `output/evidence/po-b02-reglas-dealer-a-mobile-qa-2026-12-23.png`
- `output/evidence/po-b02-reglas-dealer-b-desktop-qa-2026-12-23.png`
- `output/evidence/po-b02-reglas-dealer-b-mobile-qa-2026-12-23.png`

## Publicación autorizada en GitHub

El usuario autorizó subir backend y frontend con Conventional Commits el 28 de diciembre de 2026. Se seleccionaron 12 archivos de backend y 67 de frontend: código, pruebas, documentación y 29 capturas vinculadas a esta tarea. Se excluyen credenciales, scripts temporales, los PDF eliminados y las evidencias ajenas anteriores. Los cambios de Automatizaciones se revisaron completos; el diff corresponde a dealer único y conserva el trabajo existente. Las ramas estaban alineadas con `origin/master` y `origin/main` antes de preparar los commits. Las pruebas locales ya aprobadas conservan su alcance; publicar no acredita conexión real a Meta, despliegue ni aceptación productiva.
