# APX-G08 · comprobaciones locales · 30 de diciembre de 2026

Estado: comprobaciones locales terminadas y aprobadas para el alcance descrito. El usuario autorizó
después publicar en GitHub los archivos de aplicación y Markdown, excluyendo evidencias y temporales.
Este cierre amplía el primer avance del día; no acredita cierre productivo de APX-G08.

## Publicación autorizada en GitHub

La entrega comprende los 24 archivos backend y 29 archivos frontend, pruebas, scripts permanentes
y Markdown del inventario inferior. Destinos: backend en
[1987-bdc-os, rama master](https://github.com/pixelmediacolombia-sudo/1987-bdc-os/tree/master) y frontend en
[1987-bdc-os-frontend, rama main](https://github.com/pixelmediacolombia-sudo/1987-bdc-os-frontend/tree/main).
No se incluyen evidencias, temporales, compilados ni archivos de credenciales. Las referencias a
capturas y logs locales se conservan como documentación; esos archivos no forman parte del commit.
La autorización no activa proveedores ni acredita un despliegue o aceptación en producción.

## Resultado funcional local

- Conciliación por dealer/canal, con nota, referencia, confirmación y control del estado consultado.
  Un resultado real incierto o de emisor externo sin contrato permanece en revisión. Una revisión
  congela reintentos; conserva ID, emisor, estado original, carga y acuse del evento.
- Evidencia sintética explícita con referencia qa:. No suma como acuse real de Meta/GHL.
- Preparación y retorno de selección con historial: comprueban nuevamente pendientes, eventos en
  vuelo y versión. El retorno no puede sobrescribir una selección posterior. Historial y revisiones
  se conservan sin actualización/borrado por el rol de ejecución.
- Los dos workers omiten eventos congelados. Bloqueos compartidos evitan carreras entre reserva,
  conciliación y cambio. Un fallo de base no deja una selección sin su historial.
- Reporte agregado sobre una instantánea consistente y denominadores de todo el filtro;
  conciliación vigente separada de resultado incierto, acuse real y evidencia QA.
- Controles exclusivos para gestor de su dealer y administrador global. Asesor rechazado por API;
  su calificación y operación diaria se conservan.
- Diálogo de retorno: Escape cierra solo la confirmación y devuelve el foco. Casilla alineada con
  la primera línea, también en móvil; la tabla usa desplazamiento horizontal nativo.

## Dónde revisar con las cuentas existentes

En [la aplicación local](http://localhost:4173):

1. **Gestor:** Meta → Emisor de señal comercial → canal Instagram → Consultar pendientes y
   Consultar historial de selección. El reporte del anuncio B sigue en Meta → Conciliación de señales.
2. **Administrador global:** Dealers → HGS Apex · DEMO QA permanente → Meta → los mismos controles.
3. **Asesor:** continúa con su bandeja y calificación; no tiene estas herramientas de Meta/CAPI.

Se reutilizaron qa.meta.gestor@hgs.test, qa.meta.asesor@hgs.test y el administrador global existente.
No se cambiaron contraseñas, identidades, pertenencias ni las sesiones anteriores. Las sesiones de
prueba propias se retiraron por su identidad exacta. Se conservó PostgreSQL y los casos anteriores.

Se agregó **APX-G08 QA · conciliación local** (familia de IDs 30900000): un contacto, conversación y
mensaje entrante sintético, una atribución y dos oportunidades/señales; tres revisiones, dos señales
congeladas y cero intentos/envíos/automatizaciones. El historial de Instagram muestra preparación GHL
y retorno a la ausencia original de selección. WhatsApp conserva GHL v2 y delivery_enabled=false.
El script no reinicia cambios manuales al repetirse. El caso del anuncio B (familia 30800000) se mantiene.

Comprobaciones de QA: node scripts/audit-apx-g08-qa.cjs y
node scripts/seed-apx-g08-operations-qa.cjs --check. Son consultas; no restablecen estados manuales.

## Validación y alcance de la evidencia

- Frontend: **238/238 pruebas**, 54 archivos, en la ejecución final con dos workers. Una ejecución
  simultánea anterior tuvo un timeout de 10 s en una prueba de automatizaciones; pasó aislada
  (34/34) y en la repetición completa final sin ampliar el timeout ni cambiar ese código.
- Backend: **52/52 resultados**: 33 unitarios, 17 de regresión/integración aislada, uno del worker
  legado y uno del reporte HTTP. Se verificaron permisos, aislamiento, identidad, evidencia,
  reintentos congelados, carreras, revisiones obsoletas, retorno e integridad ante fallo de base.
- Compilaciones backend y frontend aprobadas; frontend construido y recreado después de la última
  corrección de casilla. Ambos contenedores están sanos. Los 17 módulos backend de aplicación
  comprobados coinciden con la compilación local vigente.
- npm run format y npm run format:check aprobados en ambos repositorios. Lint frontend sin errores;
  conserva 114 avisos, que no se presentan como corregidos por esta entrega.
- Preservación: las **132 filas anteriores**, cuentas y membresías se mantuvieron sin diferencias.
  Auditoría de QA: cero envíos, intentos de entrega, automatizaciones y recordatorios propios del caso
  anterior. Caso nuevo: dos señales, tres revisiones, dos congeladas y cero intentos/envíos/eventos.
- Chrome: **14 recorridos distintos aprobados**: dos regresiones comerciales, cinco de reporte y
  permisos APX-G08, cuatro de revisión/retorno ES/EN en escritorio/móvil, dos del caso permanente
  mediante API real y uno de roles/aislamiento Meta. Los siete últimos pasaron sobre el frontend
  reconstruido con la casilla corregida; incluyen verificación de tamaño y alineación, Escape,
  devolución de foco, confirmación explícita y scroll nativo. Se inspeccionaron las capturas.
- git diff --check sin errores en ambos repositorios y área de staging vacía.

Las pruebas de integración usaron PostgreSQL y el rol real de ejecución sobre la base desechable
po_m02_qa_g08_checks_20261230, con copias de IDs QA existentes y sin contraseñas. Se eliminó solo esa
base al terminar. Los ensayos de entrega usaron dobles y nunca proveedores reales. La restricción
de entrega se retiró exclusivamente en esa base de pruebas para comprobar las colas; se mantuvo
en la base de la aplicación. La regresión HTTP de reporte montó únicamente su archivo de prueba
compilado actualizado en la imagen backend vigente.

Los recorridos Chrome de revisión/retorno con nombre controlled usan dobles HTTP de las operaciones;
consultan y comparan la configuración local real antes/después. Los recorridos permanent consultan
la API real y el caso permanente, sin modificarlo. El seed hizo un ensayo de selección/retorno
contra la API local real, mantuvo delivery_enabled=false y restauró la configuración inicial.

## Dependencias pendientes

La activación real requiere el contrato D-04 y el adaptador GHL correspondiente, credenciales y
activos por dealer, conciliación del inventario externo y pruebas con Meta/GHL/DMS y aceptación del
dealer piloto. Esto incluye trabajo de integración que depende del contrato; no se presenta como
si solo faltara pulsar un botón o ejecutar una prueba real. No hubo envíos a proveedores ni corte de GHL.

## Archivos modificados y nuevos pendientes de esta entrega

Inventario acumulado del primer avance y esta continuación: **24 backend** y
**29 frontend, pruebas, scripts y Markdown**. Se excluyen cambios ajenos que ya
existían, evidencia binaria y temporales. DealerDetails.tsx se tocó durante la integración pero
quedó igual a HEAD, por lo que no hay cambio pendiente para subir allí. Los archivos .env no se incluyen.

### Backend · C:/dev/1987-bdc-os-backend

- [src/features/contacts/presentation/http/commercial-qualification.local.e2e.test.ts](/C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/commercial-qualification.local.e2e.test.ts) — Prueba automatizada y regresión local.
- [src/features/contacts/presentation/http/controllers/commercial-signal.controller.ts](/C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/commercial-signal.controller.ts) — Validación, permisos y delegación a persistencia.
- [src/features/identity/infrastructure/persistence/postgres/tenant-transaction.ts](/C:/dev/1987-bdc-os-backend/src/features/identity/infrastructure/persistence/postgres/tenant-transaction.ts) — Transacción de lectura consistente para el reporte.
- [src/features/reports/presentation/http/meta-signal-summary.repository.ts](/C:/dev/1987-bdc-os-backend/src/features/reports/presentation/http/meta-signal-summary.repository.ts) — Agregaciones del conjunto filtrado y conciliación vigente.
- [src/features/reports/presentation/http/meta-signals.controller.ts](/C:/dev/1987-bdc-os-backend/src/features/reports/presentation/http/meta-signals.controller.ts) — Validación, permisos y delegación a persistencia.
- [src/features/reports/presentation/http/meta-signals.local.e2e.test.ts](/C:/dev/1987-bdc-os-backend/src/features/reports/presentation/http/meta-signals.local.e2e.test.ts) — Prueba automatizada y regresión local.
- [src/features/reports/presentation/http/meta-signals.local.fixture.ts](/C:/dev/1987-bdc-os-backend/src/features/reports/presentation/http/meta-signals.local.fixture.ts) — Datos temporales propios y limpieza conservando QA permanente.
- [src/infrastructure/database/migrate.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/database/migrate.ts) — Inicialización y migración local de esquema/evidencia.
- [src/infrastructure/database/runtime-role.migration.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/database/runtime-role.migration.ts) — Permisos de ejecución: historial sin actualización ni borrado.
- [src/infrastructure/startup/database-initializer.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/startup/database-initializer.ts) — Inicialización y migración local de esquema/evidencia.
- [src/modules/control/domain/signal-review.domain.test.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/domain/signal-review.domain.test.ts) — Prueba automatizada y regresión local.
- [src/modules/control/domain/signal-review.domain.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/domain/signal-review.domain.ts) — Evidencia admisible, estados inciertos y versión de revisión.
- [src/modules/control/infrastructure/commercial-signal.worker.test.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/commercial-signal.worker.test.ts) — Prueba automatizada y regresión local.
- [src/modules/control/infrastructure/commercial-signal.worker.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/commercial-signal.worker.ts) — Protección ante resultado incierto y reintentos.
- [src/modules/control/infrastructure/persistence/postgres/commercial-signal-direct.local.e2e.test.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/persistence/postgres/commercial-signal-direct.local.e2e.test.ts) — Prueba automatizada y regresión local.
- [src/modules/control/infrastructure/persistence/postgres/commercial-signal-operations.local.e2e.test.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/persistence/postgres/commercial-signal-operations.local.e2e.test.ts) — Prueba automatizada y regresión local.
- [src/modules/control/infrastructure/persistence/postgres/commercial-signal-operations.repository.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/persistence/postgres/commercial-signal-operations.repository.ts) — Persistencia, bloqueo, historial, conciliación y retorno atómico.
- [src/modules/control/infrastructure/persistence/postgres/commercial-signal-reconciliation.migration.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/persistence/postgres/commercial-signal-reconciliation.migration.ts) — Revisiones, historial, congelación y aislamiento por dealer.
- [src/modules/control/infrastructure/persistence/postgres/postgres-commercial-signal-delivery.repository.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/persistence/postgres/postgres-commercial-signal-delivery.repository.ts) — Acceso a datos y exclusión de eventos congelados del worker.
- [src/modules/control/infrastructure/persistence/postgres/postgres-qualification-signal.repository.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/persistence/postgres/postgres-qualification-signal.repository.ts) — Acceso a datos y exclusión de eventos congelados del worker.
- [src/modules/control/infrastructure/qualification-signal.worker.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/qualification-signal.worker.ts) — Protección ante resultado incierto y reintentos.
- [src/modules/control/presentation/http/commercial-signal-routes.routes.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/presentation/http/commercial-signal-routes.routes.ts) — Registro de URLs y enlace de funciones.
- [src/modules/control/presentation/http/controllers/commercial-signal-routes.controller.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/presentation/http/controllers/commercial-signal-routes.controller.ts) — Validación, permisos y delegación a persistencia.
- [src/modules/webhooks/infrastructure/persistence/postgres/marketing-attribution.migration.ts](/C:/dev/1987-bdc-os-backend/src/modules/webhooks/infrastructure/persistence/postgres/marketing-attribution.migration.ts) — Inicialización y migración local de esquema/evidencia.

### Frontend · C:/dev/1987-bdc-os-frontend

- [docs/avance-apx-g08-capi-reportes-local-2026-12-30.md](/C:/dev/1987-bdc-os-frontend/docs/avance-apx-g08-capi-reportes-local-2026-12-30.md) — Primer avance conservado y enlace al cierre posterior.
- [docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md](/C:/dev/1987-bdc-os-frontend/docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md) — Continuidad local y dependencias de activación.
- [docs/cierre-apx-g08-comprobaciones-locales-2026-12-30.md](/C:/dev/1987-bdc-os-frontend/docs/cierre-apx-g08-comprobaciones-locales-2026-12-30.md) — Cierre, límites, comprobaciones e inventario completo.
- [docs/qa-cuentas-permanentes.md](/C:/dev/1987-bdc-os-frontend/docs/qa-cuentas-permanentes.md) — Cuentas, acceso y demostraciones permanentes.
- [e2e/apx-commercial-qualification.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-commercial-qualification.spec.ts) — Prueba automatizada y regresión local.
- [e2e/apx-commercial-signal-route.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-commercial-signal-route.spec.ts) — Prueba automatizada y regresión local.
- [e2e/apx-g08-local.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-g08-local.spec.ts) — Prueba automatizada y regresión local.
- [e2e/apx-g08-operations-local.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-g08-operations-local.spec.ts) — Interfaz Chrome con transporte controlado, teclado, retorno y alineación de casilla.
- [e2e/apx-g08-permanent-operations.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-g08-permanent-operations.spec.ts) — Lectura Chrome del caso permanente a través de la API local real.
- [scripts/audit-apx-g08-qa.cjs](/C:/dev/1987-bdc-os-frontend/scripts/audit-apx-g08-qa.cjs) — Auditoría de roles y ausencia de efectos externos.
- [scripts/seed-apx-g08-operations-qa.cjs](/C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g08-operations-qa.cjs) — Caso aditivo de conciliación y ensayo local con retorno; auditoría --check.
- [scripts/seed-apx-g08-qa.cjs](/C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g08-qa.cjs) — Caso aditivo del anuncio B y alternativa de vehículo.
- [src/core/container.ts](/C:/dev/1987-bdc-os-frontend/src/core/container.ts) — Servicios HTTP de conciliación, historial y retorno.
- [src/domain/dealer/commercial-signal-operations.ts](/C:/dev/1987-bdc-os-frontend/src/domain/dealer/commercial-signal-operations.ts) — Tipos y contratos del servicio de conciliación.
- [src/domain/reports/meta-signals.ts](/C:/dev/1987-bdc-os-frontend/src/domain/reports/meta-signals.ts) — Reporte Meta, procedencia, permisos y estados QA.
- [src/presentation/components/useModalAccessibility.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/components/useModalAccessibility.test.tsx) — Prueba automatizada y regresión local.
- [src/presentation/components/useModalAccessibility.ts](/C:/dev/1987-bdc-os-frontend/src/presentation/components/useModalAccessibility.ts) — El modal exterior respeta Escape y Tab del diálogo nativo anidado.
- [src/presentation/features/dealer-settings/CommercialSignalOperationsPanel.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/CommercialSignalOperationsPanel.test.tsx) — Prueba automatizada y regresión local.
- [src/presentation/features/dealer-settings/CommercialSignalOperationsPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/CommercialSignalOperationsPanel.tsx) — Revisión con evidencia, historial y confirmación accesible de retorno.
- [src/presentation/features/dealer-settings/CommercialSignalRoutesPanel.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/CommercialSignalRoutesPanel.test.tsx) — Prueba automatizada y regresión local.
- [src/presentation/features/dealer-settings/CommercialSignalRoutesPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/CommercialSignalRoutesPanel.tsx) — Selección preparada, actualización de versión y panel operativo.
- [src/presentation/features/dealer-settings/commercial-signal-operations.css](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/commercial-signal-operations.css) — Presentación HGS/Raster, móvil y controles legibles.
- [src/presentation/features/inbox/CommercialQualificationPanel.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/CommercialQualificationPanel.test.tsx) — Prueba automatizada y regresión local.
- [src/presentation/features/inbox/CommercialQualificationPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/CommercialQualificationPanel.tsx) — Controles de señal solo para gestor y administrador global.
- [src/presentation/features/inbox/InboxView.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/InboxView.tsx) — Controles de señal solo para gestor y administrador global.
- [src/presentation/features/meta/MetaView.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/meta/MetaView.test.tsx) — Prueba automatizada y regresión local.
- [src/presentation/features/meta/MetaView.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/meta/MetaView.tsx) — Reporte Meta, procedencia, permisos y estados QA.
- [src/presentation/features/meta/meta.css](/C:/dev/1987-bdc-os-frontend/src/presentation/features/meta/meta.css) — Presentación HGS/Raster, móvil y controles legibles.
- [src/presentation/i18n/regression-english.ts](/C:/dev/1987-bdc-os-frontend/src/presentation/i18n/regression-english.ts) — Textos nuevos ES/EN, preservando mensajes del dealer.

## Evidencia local

- [Logs, resultados y auxiliares de esta continuación](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08-comprobaciones/generated-files.txt).
- [Imagen backend: coincidencia de 17 módulos compilados](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08-comprobaciones/image-verification.json).
- [Primer avance y evidencia anterior](avance-apx-g08-capi-reportes-local-2026-12-30.md).
- [Casilla corregida · escritorio](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-operations-local/ADMIN-es-controlled-confirmation.png).
- [Casilla corregida · móvil](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-operations-local/ADMIN-en-controlled-confirmation.png).
- [Historial permanente QA · móvil](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-operations-local/MANAGER-permanent-history.png).
- [Pruebas finales frontend](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08-comprobaciones/unit-frontend-verified.log).
- [Últimos siete recorridos Chrome](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08-comprobaciones/chrome-operations-verified.log).
- [Conservación final](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08-comprobaciones/preservation-final.json).

Las carpetas dist, test-results, output/evidence y tmp contienen compilación o QA local y no forman
parte de una publicación de código. Al concluir las comprobaciones locales aún no se había hecho
staging, commit, push ni despliegue; la autorización posterior de GitHub se registra arriba.
