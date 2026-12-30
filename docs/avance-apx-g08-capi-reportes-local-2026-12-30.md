# APX-G08 · CAPI y reportes · avance local del 30 de diciembre de 2026

Este documento conserva el primer avance y sus resultados de ese momento. La conciliación
operativa, el historial, el retorno y las comprobaciones posteriores se detallan en el
[cierre local actualizado con inventario completo](cierre-apx-g08-comprobaciones-locales-2026-12-30.md).
Las limitaciones de interfaz descritas abajo corresponden al primer avance.

Se continúa la prioridad del cierre del 29/12 entregado por el usuario. Este avance corresponde a
implementación y ensayos en QA local. No acredita entregas reales a Meta/GHL, ventas conciliadas con
DMS, aceptación productiva, selección del dealer piloto ni corte de GHL. No se hizo staging, commit,
push ni despliegue.

## Qué cambió

- Meta muestra denominadores de todo el conjunto filtrado, independientes de la página: señales,
  contactos, conversaciones, oportunidades, citas, llegadas y folios. Cada entidad se cuenta por su
  ID, sin multiplicar señales por sus citas. La fuente y la fecha de consulta siguen visibles.
- Los acuses sintéticos se identifican como QA y se excluyen del conteo de acuses reales. Las
  llegadas/folios incluyen registros QA y manuales, expresamente pendientes de verificación/DMS.
  No se calculan gasto, costo por venta ni tasas con denominadores no conciliados.
- La atribución admite VIN, referencia y clase de evidencia declarada opcionales. No se infiere un
  VIN desde el texto del comprador. El reporte diferencia el VIN del anuncio del VIN de la cita;
  una diferencia se muestra como alternativa registrada, sin acreditar una venta real.
- Solo un rechazo explícito de límite de solicitudes (429) permite reintento automático. Un error
  de transporte, servidor, acuse parcial o escritura fallida después de enviar queda pendiente de
  conciliación. No se reinicia automáticamente una reserva vencida: se marca resultado incierto.
- La ruta de entrega directa se serializa por dealer/canal/evento. Una oportunidad adicional con
  el mismo mensaje de origen no vuelve a enviar una conversión ya intentada. Se conservan los IDs
  por oportunidad; el segundo registro queda disponible para revisión. Los reintentos admitidos
  conservan ID, carga útil y destino. Los acuses tardíos no sobreescriben la cuarentena.
- La preparación de emisor bloquea estados pendientes, comparados, fallidos, enviados o confirmados
  que requieren conciliación, además de los eventos del outbox anterior. Preparar una selección
  mantiene la entrega desactivada. No se borran señales para desbloquear el cambio.

## Acceso confirmado por el usuario

| Perfil | Meta/reportes y señales | Operación diaria |
| --- | --- | --- |
| Gestor | Consulta y preparación de su único dealer | Conservada |
| Administrador global | Ficha de cada dealer, incluyendo preparación de emisor | Administración global |
| Asesor | Menú/herramientas ocultos y APIs rechazadas con 403 | Calificación, bandeja y registros asignados conservados |

La restricción también se aplica a consultar/comparar señales dentro de la calificación de la
bandeja, no solo al menú Meta. Los archivos de rutas conservan el registro de URLs y enlaces;
las validaciones se mantienen en controladores y la agregación nueva en un repositorio.

## Qué se hizo con las cuentas QA

Se reutilizaron **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test** y el administrador global
existente. No se cambiaron contraseñas, identidades, membresías, dealer ni sesiones anteriores.
Las sesiones propias de las pruebas se cerraron/retiraron por su identidad exacta.

Se añadieron únicamente estos registros permanentes al mismo dealer **HGS Apex · DEMO QA permanente**:

- Contacto/conversación **APX-G08 QA-018 · anuncio B y alternativa**, asignado al asesor existente.
- Dos mensajes entrantes sintéticos, de anuncios A/B; dos referencias de atribución QA.
- Tres oportunidades/señales: alternativa del anuncio B, resultado incierto y acuse sintético.
- Dos citas del **30/12/2026**: solo llegada; alternativa con llegada y folio sintético.
  El VIN B `1HGCM82633A004352` difiere del VIN de la alternativa `1HGCM82633A004353`.
- Dos registros de evidencia QA independientes; cero recordatorios activos y cero envíos.

El seed usa IDs estables e inserta solo registros ausentes. No reinicia modificaciones manuales.
Los datos de esta demostración no se eliminan al terminar. La auditoría previa contenía 123 filas
de cuentas, membresías, contactos, conversaciones, mensajes, oportunidades, citas, tareas y
workflows anteriores; la comparación final verifica su conservación sin diferencias.

## Cómo revisarlo en la app

1. Abrir [la app local](http://localhost:4173) con el gestor habitual y entrar en **Meta**.
2. Revisar **Conciliación de señales** y abrir la trazabilidad de **APX-G08 QA-018 · alternativa al anuncio B**.
   Comprobar anuncio B, referencia QA, VIN anunciado, citas y folio sintético de la alternativa.
3. Con el administrador global, abrir **Dealers → HGS Apex · DEMO QA permanente → Meta**.
   Al final se encuentra **Emisor de señal comercial**. Los pendientes impiden cambiar la selección.
4. Con el asesor habitual, revisar la conversación en **Bandeja** y sus citas en **Visitas** del
   30/12/2026. La calificación comercial permanece disponible; la revisión de señales no aparece.

Comandos de consulta: `node scripts/seed-apx-g08-qa.cjs --check` y `node scripts/audit-apx-g08-qa.cjs`.
Para preparar solo registros ausentes: `node scripts/seed-apx-g08-qa.cjs`.

## Validación

- **Frontend: 229/229 pruebas en 52 archivos**, con repetición focalizada final **11/11**
  para Meta y los permisos de calificación/señales. Build aprobado.
- **Backend: 24/24 pruebas dirigidas**: 20 unitarias de CAPI/señales/reintentos; una integración
  HTTP/PostgreSQL de reportes; una de calificación/permisos/aislamiento; una de entrega directa,
  ID estable, origen repetido y cuarentena; una del flujo CAPI anterior con rol runtime `bdc`.
  Los proveedores de entrega en estos ensayos son dobles locales; sus logs de envío no acreditan
  envíos a Meta ni GHL.
- **Chrome: ocho casos únicos aprobados**: cinco APX-G08 (administrador/gestor ES escritorio de
  1440 px y EN móvil de 390 px; asesor bloqueado); una regresión real de permisos por dealer;
  dos regresiones con respuestas controladas de calificación y preparación de emisor.
  Las dos regresiones antiguas se adaptaron al dashboard, rol y panel de detalles vigentes y se
  repitieron 2/2. Los datos del dealer y los mensajes mantienen su contenido literal al cambiar ES/EN.
- Revisión visual de capturas de Chrome: resumen y trazabilidad en escritorio/móvil, VIN de
  origen y citas, controles cuadrados, reglas suaves y estilo HGS/Raster conservados. Las páginas
  mantienen desplazamiento nativo; sin desbordamiento horizontal en los recorridos APX-G08.
- `npm run format` y `npm run format:check` aprobados en ambos repositorios. Lint frontend sin
  errores, con 114 advertencias; el build conserva la advertencia de tamaño del bundle.
- Backend/frontend reconstruidos y recreados antes de la validación final. Los nueve módulos
  compilados de aplicación modificados coinciden con el contenedor que ejecuta la app. Los tests
  y el fixture finales ajustados después de la compilación de imagen se montaron en solo lectura
  para sus ensayos; no sustituyeron módulos de aplicación. Seis servicios locales saludables.
- **Conservación: 123 filas anteriores sin diferencias**, cuentas con una membresía en el dealer
  esperado, APX-G05/06/07 conservados. El caso nuevo registra **cero eventos de automatización,
  cero entregas en el outbox anterior, cero intentos directos y cero recordatorios activos**.
  La selección WhatsApp conserva GHL v2 y `delivery_enabled=false`.
- Los ensayos de escritura se ejecutaron en bases propias de esta sesión; el esquema vigente
  se preparó sin filas de cuentas/dealers/negocio. Las dos bases temporales se retiraron al finalizar.
  La base y el volumen permanentes de la aplicación se conservaron. Los índices Git siguen vacíos.


## Límites y siguiente puerta

La restricción `delivery_enabled=false` permanece en la base de la aplicación. Solo la base
temporal de ensayo permite probar un emisor habilitado contra un proveedor de prueba. El adaptador
GHL real y su contrato D-04, las credenciales/activos por dealer, el acuse real, la conciliación de
emisores externos y la evidencia DMS siguen pendientes. No se habilita producción ni se declara
cerrado el corte real de APX-G08. Messenger/Instagram no reciben un adaptador CAPI nuevo en este avance.

Antes de activación real se requiere inventario del dealer elegido, contrato y credenciales,
conciliación de eventos en vuelo y ensayo autorizado de corte/retorno. Los resultados inciertos se
investigan antes de reenviar; este avance no añade un botón para descartarlos o sobrescribirlos.

## Archivos de aplicación, pruebas y documentación modificados

Se listan exclusivamente los archivos de esta continuación. Los documentos/evidencias que ya
estaban pendientes antes de comenzar quedan fuera de este inventario. Las listas permiten decidir
qué subir posteriormente; actualmente no hay staging, commit ni push.

### Backend · 14 archivos

- [src/features/contacts/presentation/http/controllers/commercial-signal.controller.ts](/C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/commercial-signal.controller.ts) — Permisos de consulta y comparación: gestor y administrador global.
- [src/features/contacts/presentation/http/commercial-qualification.local.e2e.test.ts](/C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/commercial-qualification.local.e2e.test.ts) — Regresión de calificación, señales, aislamiento y dealer único.
- [src/features/reports/presentation/http/meta-signal-summary.repository.ts](/C:/dev/1987-bdc-os-backend/src/features/reports/presentation/http/meta-signal-summary.repository.ts) — Nuevo repositorio de denominadores del conjunto filtrado.
- [src/features/reports/presentation/http/meta-signals.controller.ts](/C:/dev/1987-bdc-os-backend/src/features/reports/presentation/http/meta-signals.controller.ts) — Resumen, identificación QA y procedencia del VIN declarado.
- [src/features/reports/presentation/http/meta-signals.local.e2e.test.ts](/C:/dev/1987-bdc-os-backend/src/features/reports/presentation/http/meta-signals.local.e2e.test.ts) — Pruebas HTTP de totales, filtros y paginación.
- [src/features/reports/presentation/http/meta-signals.local.fixture.ts](/C:/dev/1987-bdc-os-backend/src/features/reports/presentation/http/meta-signals.local.fixture.ts) — Datos temporales de reportes sin activar automatizaciones.
- [src/modules/control/infrastructure/commercial-signal.worker.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/commercial-signal.worker.ts) — Resultado incierto sin reintento automático; reintento explícito de 429.
- [src/modules/control/infrastructure/commercial-signal.worker.test.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/commercial-signal.worker.test.ts) — Seis casos de error, acuse parcial y persistencia.
- [src/modules/control/infrastructure/persistence/postgres/commercial-signal-direct.local.e2e.test.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/persistence/postgres/commercial-signal-direct.local.e2e.test.ts) — ID estable, emisor exclusivo, duplicado de origen, reserva vencida y acuse tardío.
- [src/modules/control/infrastructure/persistence/postgres/postgres-commercial-signal-delivery.repository.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/persistence/postgres/postgres-commercial-signal-delivery.repository.ts) — Serialización por ruta, deduplicación y cuarentena de reservas vencidas.
- [src/modules/control/infrastructure/persistence/postgres/postgres-qualification-signal.repository.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/persistence/postgres/postgres-qualification-signal.repository.ts) — Protección del flujo anterior ante reservas vencidas, entregas directas y acuses tardíos.
- [src/modules/control/infrastructure/qualification-signal.worker.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/infrastructure/qualification-signal.worker.ts) — Clasificación conservadora de errores del flujo anterior.
- [src/modules/control/presentation/http/controllers/commercial-signal-routes.controller.ts](/C:/dev/1987-bdc-os-backend/src/modules/control/presentation/http/controllers/commercial-signal-routes.controller.ts) — Gestor/administrador y bloqueo por estados pendientes, enviados o confirmados.
- [src/modules/webhooks/infrastructure/persistence/postgres/marketing-attribution.migration.ts](/C:/dev/1987-bdc-os-backend/src/modules/webhooks/infrastructure/persistence/postgres/marketing-attribution.migration.ts) — Tres columnas opcionales para VIN, referencia y clase de evidencia declarada.

### Frontend · 18 archivos

- [src/domain/reports/meta-signals.ts](/C:/dev/1987-bdc-os-frontend/src/domain/reports/meta-signals.ts) — Contrato del resumen, marca QA y vehículo anunciado.
- [src/presentation/features/admin/DealerDetails.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/DealerDetails.tsx) — Preparación de emisor en la ficha global del dealer.
- [src/presentation/features/dealer-settings/CommercialSignalRoutesPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/CommercialSignalRoutesPanel.tsx) — Nombre preciso del conteo que exige conciliación.
- [src/presentation/features/inbox/CommercialQualificationPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/CommercialQualificationPanel.tsx) — Oculta señales sin permiso y distingue referencias QA/resultado incierto.
- [src/presentation/features/inbox/CommercialQualificationPanel.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/CommercialQualificationPanel.test.tsx) — Calificación disponible y señales restringidas según permiso.
- [src/presentation/features/inbox/InboxView.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/InboxView.tsx) — Permiso de señales vinculado al rol gestor del dealer.
- [src/presentation/features/meta/MetaView.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/meta/MetaView.tsx) — Resumen, evidencia separada y trazabilidad del VIN alternativo.
- [src/presentation/features/meta/MetaView.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/meta/MetaView.test.tsx) — Conteos completos, QA, incertidumbre y procedencia del VIN.
- [src/presentation/features/meta/meta.css](/C:/dev/1987-bdc-os-frontend/src/presentation/features/meta/meta.css) — Resumen responsive con reglas y controles Raster/HGS.
- [src/presentation/i18n/regression-english.ts](/C:/dev/1987-bdc-os-frontend/src/presentation/i18n/regression-english.ts) — Textos nuevos ES/EN; no traduce los mensajes del dealer.
- [scripts/seed-apx-g08-qa.cjs](/C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g08-qa.cjs) — Demostración aditiva; --check consulta sin escribir.
- [scripts/audit-apx-g08-qa.cjs](/C:/dev/1987-bdc-os-frontend/scripts/audit-apx-g08-qa.cjs) — Roles, membresías y ausencia de entregas/automatizaciones/recordatorios.
- [e2e/apx-g08-local.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-g08-local.spec.ts) — Cinco recorridos locales de administrador, gestor y asesor.
- [e2e/apx-commercial-qualification.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-commercial-qualification.spec.ts) — Fixture gestor y recorrido de calificación en la bandeja actual.
- [e2e/apx-commercial-signal-route.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-commercial-signal-route.spec.ts) — Fixture completo de dashboard y rol gestor.
- [docs/qa-cuentas-permanentes.md](/C:/dev/1987-bdc-os-frontend/docs/qa-cuentas-permanentes.md) — Acceso, casos visibles y comandos de revisión APX-G08.
- [docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md](/C:/dev/1987-bdc-os-frontend/docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md) — Estado de APX-G08 y límites de activación.
- [docs/avance-apx-g08-capi-reportes-local-2026-12-30.md](/C:/dev/1987-bdc-os-frontend/docs/avance-apx-g08-capi-reportes-local-2026-12-30.md) — Este informe y el inventario completo de la continuación.

## Evidencia y auxiliares locales

No forman parte de una publicación de la app. El inventario siguiente incluye capturas,
logs, scripts auxiliares y artefactos generados; `dist/` y resultados Playwright son compilación/QA,
no archivos de código para subir. No se incluyen credenciales ni archivos `.env`.

- [Inventario de todos los auxiliares y evidencias locales](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/generated-files.txt).

Compilación regenerada: `C:/dev/1987-bdc-os-backend/dist/` y `C:/dev/1987-bdc-os-frontend/dist/`.
Estas carpetas se regeneran desde el código; no se seleccionan como fuente para publicar.

- [output/evidence/apx-g08-local/ADMIN-en-summary.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/ADMIN-en-summary.png)
- [output/evidence/apx-g08-local/ADMIN-en-trace.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/ADMIN-en-trace.png)
- [output/evidence/apx-g08-local/ADMIN-en-visits.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/ADMIN-en-visits.png)
- [output/evidence/apx-g08-local/ADMIN-es-summary.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/ADMIN-es-summary.png)
- [output/evidence/apx-g08-local/ADMIN-es-trace.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/ADMIN-es-trace.png)
- [output/evidence/apx-g08-local/ADMIN-es-visits.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/ADMIN-es-visits.png)
- [output/evidence/apx-g08-local/MANAGER-en-summary.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/MANAGER-en-summary.png)
- [output/evidence/apx-g08-local/MANAGER-en-trace.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/MANAGER-en-trace.png)
- [output/evidence/apx-g08-local/MANAGER-en-visits.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/MANAGER-en-visits.png)
- [output/evidence/apx-g08-local/MANAGER-es-summary.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/MANAGER-es-summary.png)
- [output/evidence/apx-g08-local/MANAGER-es-trace.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/MANAGER-es-trace.png)
- [output/evidence/apx-g08-local/MANAGER-es-visits.png](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g08-local/MANAGER-es-visits.png)
- [output/evidence/meta-reportes-roles-admin-meta-dealer-aislado-local-2026-12-28.png](/C:/dev/1987-bdc-os-frontend/output/evidence/meta-reportes-roles-admin-meta-dealer-aislado-local-2026-12-28.png)
- [output/evidence/meta-reportes-roles-admin-meta-dealer-qa-local-2026-12-28.png](/C:/dev/1987-bdc-os-frontend/output/evidence/meta-reportes-roles-admin-meta-dealer-qa-local-2026-12-28.png)
- [output/evidence/meta-reportes-roles-admin-meta-movil-local-2026-12-28.png](/C:/dev/1987-bdc-os-frontend/output/evidence/meta-reportes-roles-admin-meta-movil-local-2026-12-28.png)
- [output/evidence/meta-reportes-roles-admin-resultados-dealer-aislado-local-2026-12-28.png](/C:/dev/1987-bdc-os-frontend/output/evidence/meta-reportes-roles-admin-resultados-dealer-aislado-local-2026-12-28.png)
- [output/evidence/meta-reportes-roles-admin-resultados-dealer-qa-local-2026-12-28.png](/C:/dev/1987-bdc-os-frontend/output/evidence/meta-reportes-roles-admin-resultados-dealer-qa-local-2026-12-28.png)
- [output/evidence/meta-reportes-roles-asesor-sin-reportes-meta-local-2026-12-28.png](/C:/dev/1987-bdc-os-frontend/output/evidence/meta-reportes-roles-asesor-sin-reportes-meta-local-2026-12-28.png)
- [output/evidence/meta-reportes-roles-gestor-meta-local-2026-12-28.png](/C:/dev/1987-bdc-os-frontend/output/evidence/meta-reportes-roles-gestor-meta-local-2026-12-28.png)
- [output/evidence/meta-reportes-roles-gestor-resultados-local-2026-12-28.png](/C:/dev/1987-bdc-os-frontend/output/evidence/meta-reportes-roles-gestor-resultados-local-2026-12-28.png)
- [test-results/.last-run.json](/C:/dev/1987-bdc-os-frontend/test-results/.last-run.json)
- [test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/commercial-qualification-desktop.png](/C:/dev/1987-bdc-os-frontend/test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/commercial-qualification-desktop.png)
- [test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/commercial-qualification-mobile.png](/C:/dev/1987-bdc-os-frontend/test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/commercial-qualification-mobile.png)
- [test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/commercial-signal-comparison-desktop.png](/C:/dev/1987-bdc-os-frontend/test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/commercial-signal-comparison-desktop.png)
- [test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/commercial-signal-comparison-mobile.png](/C:/dev/1987-bdc-os-frontend/test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/commercial-signal-comparison-mobile.png)
- [test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/conversation-full-mobile.png](/C:/dev/1987-bdc-os-frontend/test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/conversation-full-mobile.png)
- [test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/inbox-full-list-mobile.png](/C:/dev/1987-bdc-os-frontend/test-results/apx-commercial-qualificati-b138e-al-desktop-and-mobile-inbox-chromium/inbox-full-list-mobile.png)
- [test-results/apx-commercial-signal-rout-a60d1-and-mobile-without-delivery-chromium/emitter-preview-desktop.png](/C:/dev/1987-bdc-os-frontend/test-results/apx-commercial-signal-rout-a60d1-and-mobile-without-delivery-chromium/emitter-preview-desktop.png)
- [test-results/apx-commercial-signal-rout-a60d1-and-mobile-without-delivery-chromium/emitter-staged-mobile.png](/C:/dev/1987-bdc-os-frontend/test-results/apx-commercial-signal-rout-a60d1-and-mobile-without-delivery-chromium/emitter-staged-mobile.png)
- [tmp/apx-g08/access-backend.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/access-backend.py)
- [tmp/apx-g08/attribution-backend.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/attribution-backend.py)
- [tmp/apx-g08/backend-final.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/backend-final.log)
- [tmp/apx-g08/backend-isolated-final.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/backend-isolated-final.log)
- [tmp/apx-g08/backend-legacy-final.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/backend-legacy-final.log)
- [tmp/apx-g08/chrome-final.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/chrome-final.log)
- [tmp/apx-g08/chrome-regressions-final.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/chrome-regressions-final.log)
- [tmp/apx-g08/dedup-backend.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/dedup-backend.py)
- [tmp/apx-g08/dedup-test-backend.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/dedup-test-backend.py)
- [tmp/apx-g08/docker-build-final.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/docker-build-final.log)
- [tmp/apx-g08/docker-build.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/docker-build.log)
- [tmp/apx-g08/edit-backend.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/edit-backend.py)
- [tmp/apx-g08/finalize-report.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/finalize-report.py)
- [tmp/apx-g08/format-backend.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/format-backend.log)
- [tmp/apx-g08/format-check-backend.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/format-check-backend.log)
- [tmp/apx-g08/format-check-frontend.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/format-check-frontend.log)
- [tmp/apx-g08/format-frontend.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/format-frontend.log)
- [tmp/apx-g08/generated-files.txt](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/generated-files.txt)
- [tmp/apx-g08/image-verification.json](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/image-verification.json)
- [tmp/apx-g08/isolated-clean-migrations.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/isolated-clean-migrations.log)
- [tmp/apx-g08/isolated-migrations.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/isolated-migrations.log)
- [tmp/apx-g08/lint-frontend.log](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/lint-frontend.log)
- [tmp/apx-g08/prepare-isolated.cjs](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/prepare-isolated.cjs)
- [tmp/apx-g08/preservation-before.json](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/preservation-before.json)
- [tmp/apx-g08/preservation-final.json](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/preservation-final.json)
- [tmp/apx-g08/preservation.cjs](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/preservation.cjs)
- [tmp/apx-g08/qa-final.json](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/qa-final.json)
- [tmp/apx-g08/refine-backend.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/refine-backend.py)
- [tmp/apx-g08/report-fixture-backend.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/report-fixture-backend.py)
- [tmp/apx-g08/signal-access-backend.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/signal-access-backend.py)
- [tmp/apx-g08/single-dealer-test-backend.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/single-dealer-test-backend.py)
- [tmp/apx-g08/update-qualification-test.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/update-qualification-test.py)
- [tmp/apx-g08/verify-image.cjs](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/verify-image.cjs)
- [tmp/apx-g08/write-report.py](/C:/dev/1987-bdc-os-frontend/tmp/apx-g08/write-report.py)
