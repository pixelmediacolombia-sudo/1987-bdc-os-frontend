# APX-G07 · embudo, tareas y agenda · QA local

El usuario autorizó continuar **solo en QA local**, conservando cuentas, datos y estilo Raster. El alcance usa un inventario operativo sintético normalizado; el dealer real, sus registros GHL y el corte de producción siguen pendientes. No se accede a GHL ni a un DMS real.

## Implementación

- Administrador global: **Dealers → ficha del dealer QA → Embudo y agenda**. Preparar demostración o cargar JSON, validar referencias y fechas, revisar conteos y mapeos, confirmar importación, consultar conciliación y revertir un lote intacto.
- Gestor: **Configuración → Respaldo GHL → Embudo, tareas y agenda**. Consulta de sus lotes, correspondencia e historial. Las escrituras se reservan al administrador global; el asesor conserva las operaciones nativas de sus registros asignados.
- Oportunidades: contacto, etapa, responsable, importe/moneda, próxima acción y fechas. Cada etapa de origen se mapea explícitamente a una clave existente; no se renombran las etapas configuradas por el dealer.
- Tareas: origen y contacto relacionados, responsable, descripción, estado, vencimiento y finalización. Se conservan abiertas, en curso, completadas y canceladas.
- Citas: contacto/oportunidad, calendario de origen, zona horaria, responsable, horario y estado; historial cronológico de confirmación, reprogramación, cancelación, finalización o no asistencia. Reprogramar conserva una sola identidad de cita.
- Evidencia independiente: llegada con fuente/referencia y venta QA con fecha, VIN, referencia y verificación explícita. Una llegada y una oportunidad ganada no generan evidencia de venta. La evidencia nativa se marca `qa_import`; no acredita una venta real conciliada con DMS.

El contrato es `schemaVersion: 1`, `kind: qa`, `scope: operations`, ubicación QA y hasta 600 kB/300 registros. Los IDs originales, mapas de etapas/usuarios/calendarios y cronología quedan archivados. Los campos no admitidos, referencias ausentes y fechas inválidas bloquean el lote completo; no se omiten datos silenciosamente. Se reutilizan usuarios activos del dealer y no se crean cuentas.

La importación es atómica e idempotente por dealer/origen/contenido, con checksum de la vista previa. Un origen con contenido distinto o un lote revertido requiere conciliación y no se sobrescribe. La consulta compara los campos nativos con el origen y detecta cambios posteriores contra la instantánea guardada.

La reversión retira solo los registros propios que siguen intactos y sin vínculos posteriores. Un cambio manual, un registro ausente o una dependencia bloquean la reversión entera. Se comprueban también las relaciones ocultas por RLS y las referencias polimórficas de tareas. Se conservan el origen, el mapa de IDs y el registro de reversión para auditoría.

Las escrituras históricas usan el guard existente `app.history_import` dentro de su transacción. Las citas se crean sin recordatorios activos. No se activan workflows ni envíos a clientes, modelos, GHL o DMS. El resultado genera un aviso interno para el gestor.

## QA permanente y conservación

El seed aditivo utiliza el dealer **HGS Apex · DEMO QA permanente**, el administrador global y el asesor QA existentes. Crea un comprador, cinco oportunidades (una por etapa), cinco citas y cuatro tareas, más dos registros de evidencia independientes. Incluye confirmación/reprogramación, cancelación, no asistencia, solo llegada y venta QA verificada.

Los casos se identifican con **APX-G07 QA** en Oportunidades, Tareas y Visitas. Las citas usan el 29 de diciembre y la reprogramación del 30 de diciembre de 2026. La consulta de migración muestra su procedencia, correspondencia e historial. El lote permanente es `9a05c90e-2bb0-4aa4-9910-7ce741c7b305`: repetir la preparación lo reutiliza sin reiniciar responsables, credenciales, sesiones anteriores ni cambios manuales; conserva 17 registros conciliados y cero diferencias.

Se capturó una referencia de **108 filas existentes**, incluidas cuentas, membresías y workflows previos. Las pruebas temporales usan un prefijo propio `qa-g07-…`; su limpieza se limita a sus registros y sesiones. Los casos permanentes de APX-G01/02/03/05/06 se conservan.

## Validación

- Frontend: **224/224 pruebas en 51 archivos**; cinco pruebas específicas del panel repetidas tras mejorar la recuperación de errores. Compilación correcta y lint sin errores, con advertencias de hooks.
- Backend: **54/54 pruebas dirigidas en la imagen final**: contrato APX-G07, comparación por campo, zonas horarias, agenda, snapshots de importación, guardas de entrega QA y automatizaciones anteriores.
- **Integración HTTP/PostgreSQL sobre el contenedor final aprobada**: permisos y dealer aislado; vista previa con rechazos; checksum vigente; importación concurrente idempotente; fallo real de base de datos sin escrituras parciales; estados/fechas y evidencia separada; tareas visibles para gestor y asesor asignado; cero eventos de automatización; RLS forzado sin contexto; cambios manuales y dependencias posteriores ocultas por RLS bloquean la reversión; repetición de rollback idempotente y origen revertido terminal.
- **Chrome: 17 casos aprobados**: cuatro recorridos APX-G07 (administrador/gestor, ES escritorio/EN móvil), cuatro regresiones APX-G02, cuatro APX-G06 y cinco Raster. APX-G07 comprueba carga con teclado, vista previa, confirmación/Escape, importación, conciliación, historial, consulta y reversión. Sus cuatro recorridos se repitieron para inspeccionar capturas del viewport real del contenedor desplazable, sin el recorte vacío de una captura de elemento largo. Sin desbordamiento horizontal de la página; la tabla conserva scroll nativo.
- **Conservación final aprobada**: las 108 filas anteriores y las membresías no cambiaron. APX-G05 mantiene sus dos conversaciones y seis hechos por caso; APX-G06 conserva sus tres orígenes y dos borradores sin publicar. El PNG/OGG de APX-G03 conserva bytes y SHA-256 tras recrear contenedores. APX-G07 deja un lote permanente y cero lotes temporales.
- Al completar la validación local, ambos contenedores estaban saludables y ejecutaban las imágenes finales compiladas. Backend (`8a57c87`) y frontend (`10f02c4`) seguían en los commits anteriores y el índice permanecía vacío. Tras ese cierre, el usuario autorizó publicar APX-G07 con Conventional Commits en ambos repositorios. La publicación conserva las cuentas y casos QA y no implica un despliegue a producción.

## CraftReport

**Checked:** adaptación Raster HGS, controles cuadrados, paleta existente, carga de archivos con teclado, jerarquía moderada, mapas y tabla con scroll nativo, escritorio/móvil, ES/EN, consulta por rol, vista previa, confirmación y errores recuperables.

**Verdict:** aprobado en QA local. El panel conserva la identidad HGS/Raster: controles alineados, reglas suaves, paleta existente y lectura por etapas. Las vistas de escritorio y móvil mantienen sus controles y el acceso por rol; los datos sintéticos se distinguen de una migración real. El inventario del dealer real, la conciliación con GHL/DMS y el corte productivo siguen pendientes.

## Archivos modificados · backend

- [src/features/identity/presentation/http/identity.routes.ts](/C:/dev/1987-bdc-os-backend/src/features/identity/presentation/http/identity.routes.ts)
- [src/features/ghl-backups/backup.migration.ts](/C:/dev/1987-bdc-os-backend/src/features/ghl-backups/backup.migration.ts)
- [src/features/operation-migrations/operation-comparison.ts](/C:/dev/1987-bdc-os-backend/src/features/operation-migrations/operation-comparison.ts)
- [src/features/operation-migrations/operation-contract.test.ts](/C:/dev/1987-bdc-os-backend/src/features/operation-migrations/operation-contract.test.ts)
- [src/features/operation-migrations/operation-contract.ts](/C:/dev/1987-bdc-os-backend/src/features/operation-migrations/operation-contract.ts)
- [src/features/operation-migrations/operation-controller.ts](/C:/dev/1987-bdc-os-backend/src/features/operation-migrations/operation-controller.ts)
- [src/features/operation-migrations/operation-migration.ts](/C:/dev/1987-bdc-os-backend/src/features/operation-migrations/operation-migration.ts)
- [src/features/operation-migrations/operation-qa.ts](/C:/dev/1987-bdc-os-backend/src/features/operation-migrations/operation-qa.ts)
- [src/features/operation-migrations/operation-repository.ts](/C:/dev/1987-bdc-os-backend/src/features/operation-migrations/operation-repository.ts)
- [src/features/operation-migrations/operation-routes.ts](/C:/dev/1987-bdc-os-backend/src/features/operation-migrations/operation-routes.ts)

## Archivos modificados · frontend

- [src/core/container.ts](/C:/dev/1987-bdc-os-frontend/src/core/container.ts)
- [src/domain/dealer/operation-migration.ts](/C:/dev/1987-bdc-os-frontend/src/domain/dealer/operation-migration.ts)
- [src/infrastructure/dealer/http-operation-migration-repository.ts](/C:/dev/1987-bdc-os-frontend/src/infrastructure/dealer/http-operation-migration-repository.ts)
- [src/presentation/features/admin/DealerDetails.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/DealerDetails.tsx)
- [src/presentation/features/dealer-settings/GhlBackupsPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/GhlBackupsPanel.tsx)
- [src/presentation/features/dealer-settings/OperationMigrationPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/OperationMigrationPanel.tsx)
- [src/presentation/features/dealer-settings/OperationMigrationPanel.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/OperationMigrationPanel.test.tsx)
- [src/presentation/features/dealer-settings/operation-migration.css](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/operation-migration.css)
- [src/presentation/i18n/regression-english.ts](/C:/dev/1987-bdc-os-frontend/src/presentation/i18n/regression-english.ts)
- [scripts/apx-g07-qa-fixture.cjs](/C:/dev/1987-bdc-os-frontend/scripts/apx-g07-qa-fixture.cjs)
- [scripts/seed-apx-g07-qa.cjs](/C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g07-qa.cjs)
- [scripts/audit-apx-g07-qa.cjs](/C:/dev/1987-bdc-os-frontend/scripts/audit-apx-g07-qa.cjs)
- [e2e/apx-g07-local.integration.cjs](/C:/dev/1987-bdc-os-frontend/e2e/apx-g07-local.integration.cjs)
- [e2e/apx-g07-local.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-g07-local.spec.ts)
- [docs/cierre-apx-g07-operaciones-local-2026-12-29.md](/C:/dev/1987-bdc-os-frontend/docs/cierre-apx-g07-operaciones-local-2026-12-29.md)
- [docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md](/C:/dev/1987-bdc-os-frontend/docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md)
- [docs/qa-cuentas-permanentes.md](/C:/dev/1987-bdc-os-frontend/docs/qa-cuentas-permanentes.md)

La autorización posterior para publicar comprende APX-G07 y la revisión de formato, en commits separados por alcance. Las capturas y resultados QA permanecen en local; los cambios anteriores ajenos a estas tareas quedan fuera de la publicación.
