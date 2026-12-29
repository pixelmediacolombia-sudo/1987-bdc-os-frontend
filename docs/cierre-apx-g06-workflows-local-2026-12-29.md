# APX-G06 · workflows de origen GHL · cierre QA local

Se implementa la continuación **solo QA local** elegida por el usuario. Hay inventario sintético normalizado, reconstrucción de workflows compatibles a borradores de Apex Flow Builder, comparación de casos, control del ejecutor, historial y restauración. El dealer real y sus workflows GHL quedan pendientes de selección e inventario; no se exportaron ni modificaron workflows reales de GHL.

Tras validar el cierre local, el usuario autorizó publicar APX-G06 en GitHub con Conventional Commits para backend y frontend. Las capturas, resultados QA y archivos temporales se conservan únicamente en local. Esta publicación no implica un despliegue a producción. Se conservan las cuentas QA existentes, su dealer, credenciales, sesiones anteriores, datos manuales y demostraciones de APX-G01/02/03/05.

## Recorrido de revisión

- **Administrador global → Dealers → HGS Apex · DEMO QA permanente → Workflows GHL**: preparar o cargar inventario QA, seleccionar un origen, reconstruir borrador, comparar casos, activar HGS QA con confirmación del ejecutor de origen detenido, detener HGS y restaurar una versión histórica.
- **Gestor → Automatizaciones → Workflows GHL**: consultar inventario, correspondencia, revisiones y estado. **Abrir en Flow Builder** permite revisar el borrador con las herramientas existentes, su simulación y el historial de ejecuciones. La operación de migración sigue reservada al administrador global.
- El asesor conserva sus operaciones habituales y sus datos; las consultas y escrituras de migración se rechazan para ese rol.

La carga de archivos usa un botón accesible del mismo estilo Raster, alineado con **Preparar inventario QA**. El formato, tamaño máximo y nombre del archivo aparecen separados. Funciona con teclado y se adapta al ancho móvil, sin mostrar el selector nativo en inglés dentro de la vista.

## Casos permanentes

Se conserva un origen **APX-G06 QA · origen sintético** con tres workflows:

1. **APX-G06 QA · asignación por canal**: WhatsApp → ronda → tarea; los demás canales terminan sin esas acciones.
2. **APX-G06 QA · espera y seguimiento**: Messenger → ronda → espera durable de un segundo → tarea; otra rama termina sin acción.
3. **APX-G06 QA · acción pendiente**: un webhook externo no compatible queda bloqueado y no se omite silenciosamente.

Los dos borradores compatibles quedan sin publicar, con ejecutor de origen y comparación QA aprobada. No se activan automáticamente al preparar la demostración. Se reutiliza el asesor QA existente; no se crean usuarios. La ronda conserva la lista y el orden del origen. Con el único asesor QA actual, la ejecución integrada vuelve a ese asesor; la conservación del orden de listas con varios IDs también se prueba en dominio.

[Preparación aditiva](../scripts/seed-apx-g06-qa.cjs) y [auditoría de conservación](../scripts/audit-apx-g06-qa.cjs). El seed no reinicia borradores, responsables, ejecutores o cambios manuales existentes.

## Controles implementados

El contrato de entrada es **inventario QA normalizado v1**, no un parser de una exportación arbitraria de GHL. Exige `schemaVersion: 1`, `kind: qa`, ubicación QA, identidad y revisión de cada workflow, pasos y casos esperados. Admite disparador de mensaje, condición de canal, ronda, espera, tarea y fin. Los pasos ajenos a esa lista se muestran como bloqueos. La captura es idempotente y no sobrescribe un origen con otro contenido.

La reconstrucción genera IDs estables y utiliza el validador nativo de Apex. La comparación conserva configuraciones, orden de asesores y conexiones; los cambios de posición del editor no invalidan la correspondencia. Se exigen un caso con acciones y ambas ramas de una condición. Cambiar una acción del borrador impide su reactivación como migración verificada.

Cada operación de migración comprueba la revisión vigente y guarda una instantánea en el historial. Las solicitudes mutantes llevan clave idempotente; reutilizarla para otra operación se rechaza. Activar requiere comparación aprobada de la revisión actual y confirmación explícita del ejecutor de origen QA detenido.

Los workflows migrados QA se excluyen del despacho automático de eventos. El motor solo admite ejecuciones QA explícitas, con revisión aprobada, origen de sistema y contacto fixture propio del workflow. La clasificación con modelos y la entrega externa de mensajes quedan bloqueadas para estos workflows. Las automatizaciones anteriores conservan su funcionamiento.

El motor usa una exclusión por workflow para coordinar acciones con cambios de ejecutor. Detener o restaurar cancela ejecuciones pendientes y suprime entregas pendientes. Una entrega en curso o incierta impide el cambio hasta conciliarla. Restaurar crea una nueva revisión **inactiva**, elimina la publicación y exige nueva comparación; conserva los efectos ya ejecutados y el cursor de ronda. No reproduce tareas previas.

La creación nativa de tareas desde mensajes valida que mensaje, conversación y contacto pertenezcan al mismo dealer. La tarea queda vinculada a esa conversación, usando el contrato existente de Tareas.

## Validación

- **Frontend: 219 pruebas en 50 archivos**, ejecución completa aprobada; cinco pruebas específicas del panel también aprobadas tras el ajuste de carga. Compilación correcta. Lint sin errores, con advertencias de hooks.
- **Backend: 66 pruebas dirigidas**, incluidas reconstrucción, validación, orden de ronda, permisos, ausencia de entregas QA, contratos del motor y regresión de borradores SofIA.
- **Integración HTTP y PostgreSQL reales**: administrador operador, gestor de consulta, asesor y otro dealer denegados; captura idempotente, origen protegido, acciones no compatibles bloqueadas y aislamiento RLS.
- **Motor nativo**: ronda, espera y tarea finalizan; repetir la misma solicitud conserva la ejecución y deja una sola tarea. Cambiar acciones nativas impide activar. El rollback deja una nueva revisión inactiva y conserva el cursor. Detener una ejecución pendiente la cancela antes de crear su tarea.
- **Chrome: cuatro casos APX-G06 aprobados** sobre el contenedor final: administrador y gestor, ES en escritorio y EN en móvil, carga, reconstrucción, comparación, confirmación, restauración, consulta y apertura en Flow Builder. La selección con teclado, el nombre del archivo y la alineación de ambos botones están verificados. También pasan los 16 casos de regresión de adjuntos APX-G03, SofIA APX-G05 y estilo Raster.
- **Conservación**: comparación de las 106 filas anteriores capturadas al comenzar, incluidas cuentas QA y membresías. Las demostraciones de SofIA y los bytes/SHA-256 del PNG y OGG permanentes se mantienen. Las pruebas limpian únicamente sus orígenes, workflows, contactos y sesiones temporales.

No hubo mensajes a clientes, llamadas a modelos ni ejecución de acciones en GHL. Estos resultados acreditan el flujo QA local. La equivalencia y el corte de workflows reales requieren inventariar el dealer elegido y comprobar sus condiciones, acciones y convivencia con GHL.

## CraftReport

**Checked:** adaptación Raster HGS existente, paleta, controles cuadrados, jerarquía moderada, administrador y gestor, escritorio/móvil, carga con teclado, estados de carga/error, origen bloqueado, revisión, confirmación y restauración.

**Verdict:** el flujo local es revisable y conserva la identidad de la app. El selector de archivo se presenta con los controles de HGS y evita el bloque nativo desalineado. El inventario real pendiente se distingue de los casos sintéticos.

## Archivos modificados · backend

- [src/features/identity/presentation/http/identity.routes.ts](C:/dev/1987-bdc-os-backend/src/features/identity/presentation/http/identity.routes.ts)
- [src/modules/automations/application/automation-engine.worker.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/application/automation-engine.worker.ts)
- [src/modules/automations/application/automation-message-delivery.worker.test.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/application/automation-message-delivery.worker.test.ts)
- [src/modules/automations/application/automation-message-delivery.worker.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/application/automation-message-delivery.worker.ts)
- [src/modules/automations/infrastructure/persistence/postgres/automation-engine.migration.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/infrastructure/persistence/postgres/automation-engine.migration.ts)
- [src/modules/automations/migration/workflow-authority.test.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/migration/workflow-authority.test.ts)
- [src/modules/automations/migration/workflow-authority.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/migration/workflow-authority.ts)
- [src/modules/automations/migration/workflow-migration.controller.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/migration/workflow-migration.controller.ts)
- [src/modules/automations/migration/workflow-migration.domain.test.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/migration/workflow-migration.domain.test.ts)
- [src/modules/automations/migration/workflow-migration.domain.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/migration/workflow-migration.domain.ts)
- [src/modules/automations/migration/workflow-migration.migration.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/migration/workflow-migration.migration.ts)
- [src/modules/automations/migration/workflow-migration.repository.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/migration/workflow-migration.repository.ts)
- [src/modules/automations/migration/workflow-migration.routes.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/migration/workflow-migration.routes.ts)
- [src/modules/automations/presentation/http/controllers/automation-workflows.controller.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/presentation/http/controllers/automation-workflows.controller.ts)

## Archivos modificados · frontend

- [src/core/container.ts](C:/dev/1987-bdc-os-frontend/src/core/container.ts)
- [src/domain/automation/workflow-migration.ts](C:/dev/1987-bdc-os-frontend/src/domain/automation/workflow-migration.ts)
- [src/infrastructure/automations/http-workflow-migration-repository.ts](C:/dev/1987-bdc-os-frontend/src/infrastructure/automations/http-workflow-migration-repository.ts)
- [src/presentation/features/admin/DealerDetails.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/DealerDetails.tsx)
- [src/presentation/features/automations/AutomationWorkflowsView.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/automations/AutomationWorkflowsView.tsx)
- [src/presentation/features/automations/WorkflowMigrationPanel.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/automations/WorkflowMigrationPanel.tsx)
- [src/presentation/features/automations/WorkflowMigrationPanel.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/automations/WorkflowMigrationPanel.test.tsx)
- [src/presentation/features/automations/workflow-migration.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/automations/workflow-migration.css)
- [scripts/apx-g06-qa-fixture.cjs](C:/dev/1987-bdc-os-frontend/scripts/apx-g06-qa-fixture.cjs)
- [scripts/seed-apx-g06-qa.cjs](C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g06-qa.cjs)
- [scripts/audit-apx-g06-qa.cjs](C:/dev/1987-bdc-os-frontend/scripts/audit-apx-g06-qa.cjs)
- [e2e/apx-g06-local.integration.cjs](C:/dev/1987-bdc-os-frontend/e2e/apx-g06-local.integration.cjs)
- [e2e/apx-g06-local.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/apx-g06-local.spec.ts)
- [docs/cierre-apx-g06-workflows-local-2026-12-29.md](C:/dev/1987-bdc-os-frontend/docs/cierre-apx-g06-workflows-local-2026-12-29.md)
- [docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md](C:/dev/1987-bdc-os-frontend/docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md)
- [docs/qa-cuentas-permanentes.md](C:/dev/1987-bdc-os-frontend/docs/qa-cuentas-permanentes.md)

Las capturas y resultados temporales permanecen en local. Los cambios previos ajenos a APX-G06 no forman parte de este inventario.
