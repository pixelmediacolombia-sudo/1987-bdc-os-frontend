# APX-G09 · formularios y páginas · avance local del 30 de diciembre de 2026

Estado: implementación y comprobaciones locales del alcance QA terminadas. El usuario autorizó
después publicar los archivos de aplicación y Markdown en GitHub, sin evidencias ni temporales.
No se operó un dealer real de GHL ni se cambió su tráfico.

## Publicación autorizada

La entrega incluye únicamente los 12 archivos backend y 17 frontend, pruebas, scripts permanentes
y Markdown del inventario inferior. Destinos: backend en
[1987-bdc-os, rama master](https://github.com/pixelmediacolombia-sudo/1987-bdc-os/tree/master) y frontend en
[1987-bdc-os-frontend, rama main](https://github.com/pixelmediacolombia-sudo/1987-bdc-os-frontend/tree/main).
Se excluyen capturas, logs, temporales, compilados, credenciales y cambios ajenos a APX-G09.
Las referencias locales de evidencia se conservan en este informe; los archivos referenciados
no se incluyen en el commit. La autorización no activa proveedores ni acredita despliegue productivo.

## Resultado local

- Inventario por dealer/origen con formularios, páginas en uso, campos obligatorios, mapeo,
  consentimiento y enlace de cada página a su formulario. Vista previa y registro confirmado.
- Contrato hgs_capture_qa_v1, scope qa_only, máximo 30 activos y 100 KB. Solo URLs HTTPS .invalid,
  sin parámetros, secretos ni código ejecutable. No se descargan ni visitan estas URLs.
- Un cambio de obligatoriedad, texto de consentimiento o política bloquea el registro de la
  alternativa activa. Se rechazan IDs duplicados, mapeos que sobrescriban campos y referencias ajenas.
- Ensayo de captura que conserva los campos originales literalmente y su versión normalizada,
  formulario/página de origen, consentimiento de tratamiento, elección de marketing, actor y fecha.
  No aceptar tratamiento impide guardar. Rechazar marketing conserva la captura y su negativa.
- Cada captura válida crea un contacto sintético propio con consentimiento global unknown. No
  fusiona contactos ni modifica opt-out/datos previos; no genera conversación, cita, CAPI ni envío.
- Repetir el ID y contenido conserva la misma captura/contacto, incluso concurrentemente. Reutilizar
  el ID con otros campos, origen o consentimiento se rechaza y conserva el registro original.
- Preparar alternativa requiere ensayar cada formulario y página en uso. Selección y retorno usan
  versión, motivo y confirmación; no sobrescriben una selección posterior. Un fallo al registrar
  historial revierte la operación completa. Las capturas y consentimientos no se borran al retornar.
- Inventario inmutable por API; capturas e historial sin actualización/borrado por el rol runtime,
  incluso después del grant general. Aislamiento RLS por dealer y lectura consistente del detalle.
- El administrador global opera solo en desarrollo local; el gestor consulta su único dealer y
  recibe avisos persistentes. El asesor y usuarios sin sesión no acceden a estas herramientas.
- Interfaz ES/EN, teclado, Escape y retorno de foco en confirmaciones, casillas alineadas y tablas
  con scroll horizontal nativo. Un error conserva el borrador; actualizar selección permite reintentar.

## Qué quedó en las cuentas QA

Se reutilizaron qa.meta.gestor@hgs.test, qa.meta.asesor@hgs.test y el administrador global existente.
Se conservaron contraseñas, IDs, pertenencias, sesiones anteriores, datos y casos de las otras
entregas. No se creó ninguna cuenta nueva en la aplicación. Los tests de API aislados copiaron solo
los IDs/nombres/roles de esas identidades a una base vacía, sin copiar contraseñas.

El caso permanente APX-G09 QA · formularios y páginas tiene dos formularios y una página, dos
capturas/contactos sintéticos, una negativa y una aceptación de marketing como evidencia QA. Su
historial conserva preparación y retorno: selección local GHL v2 con entrega desactivada. Los
contactos pueden buscarse en Contactos por APX-G09 QA; sus correos diferencian vehículo y visita.
El inventario y sus capturas se conservan si el usuario hace cambios manuales en los contactos.

Comandos: node scripts/seed-apx-g09-qa.cjs prepara el caso solo si no existe; --check lo consulta
sin escritura. No reinicia la selección, capturas o datos manuales de un origen existente.

## Dónde verlo

En [la app local](http://localhost:4173):

1. Administrador global: Dealers → HGS Apex · DEMO QA permanente → Formularios y páginas → Ver inventario.
2. Gestor: Configuración → Respaldo GHL → Formularios y páginas → Ver inventario.
3. Abrir Capturas conciliadas para comparar campos y revisar tratamiento/marketing y origen. El
   Historial de selección QA muestra preparación y retorno, con actor, motivo y versión.
4. El administrador puede cargar un JSON QA o preparar el ejemplo, validar y confirmar el registro.
   Ensayar captura QA permite probar campos/consentimiento; preparar alternativa permanece bloqueado
   hasta cubrir todos los activos en uso. No se publica un formulario ni se aplican redirecciones.

## Comprobaciones

- Frontend: 243/243 pruebas, 55 archivos. Tras el ajuste final de actualización sin pérdida de
  borrador, 5/5 pruebas focalizadas aprobadas. Compilación y npm run format / format:check aprobados.
- Backend: 17/17 resultados APX-G09 (8 de contrato y 9 de integración contando el conjunto padre),
  aprobados nuevamente contra la imagen final. Regresiones: 55/55 de identidad, respaldos,
  operaciones, workflows y señales comerciales. Total de resultados verificados: 72.
- Chrome: 12 recorridos aprobados: 5 APX-G09, 4 de regresión APX-G07, 1 de roles Meta y 2 de
  consulta del caso permanente. Se inspeccionaron las capturas de escritorio y móvil. Los ensayos
  usan endpoints y PostgreSQL reales locales; no se sustituyen
  las respuestas APX-G09 por dobles. Los perfiles/idiomas se prueban sin guardar preferencias.
- Backend y frontend reconstruidos y recreados tras los cambios de aplicación; seis servicios
  sanos. Los diez módulos backend de la entrega coinciden con la compilación local.
- Lint frontend sin errores, con 117 avisos. El build conserva el aviso de tamaño de bundle.
- Conservación: 137 filas anteriores verificadas sin diferencias, con las mismas cuentas y
  membresías QA. El caso permanente termina con 2 contactos/capturas, 2 registros de historial,
  una negativa y una aceptación sintética de marketing, selección GHL v2 y entrega desactivada.
  La auditoría confirma cero eventos de automatización, entregas CAPI y señales comerciales para
  los contactos nuevos. APX-G08 conserva su selección WhatsApp GHL v2 y cero efectos externos.
- La base po_m02_qa_g09_checks_20261230 se creó con esquema y sin registros de negocio. Solo allí
  se ensayaron concurrencia, permisos y fallos inyectados de base. Se eliminó al terminar. Los
  escenarios Chrome temporales se retiraron por origen exacto, junto con sus propias sesiones.
  PostgreSQL local, su volumen y los casos permanentes se conservaron.

## Límites y dependencias

Este es un contrato y ensayo QA local. El comparador valida el mapeo local declarado; no demuestra
que un formulario externo desplegado capture lo mismo. No es un importador de una exportación real
de GHL, un constructor de páginas HGS, un endpoint público de captación o un sistema de redirección.

APX-G09 real requiere dealer piloto, inventario real de formularios/páginas y su uso, alternativa
aprobada (construida o contratada), contratos de captura/consentimiento, dominios/activos y accesos,
pruebas de tráfico y conservación real, aceptación y autorización de corte/retorno. El constructor
HGS propio continúa como fase posterior. No se declara independencia ni retiro de GHL.

## Archivos modificados y nuevos

**12 backend y 17 frontend, pruebas, scripts y Markdown.** No se incluyen
cambios anteriores ajenos (plan-cierre del 18/12, avance-semanal, entregables, referencias), evidencias,
temporales, archivos .env o compilados. Al concluir las comprobaciones locales todavía no se había
hecho staging, commit ni push; la autorización posterior se registra arriba.

### Backend

- [src/features/capture-migrations/capture-controller.ts](/C:/dev/1987-bdc-os-backend/src/features/capture-migrations/capture-controller.ts) — Autenticación, autorización, validación de peticiones y delegación al repositorio.
- [src/features/capture-migrations/capture-domain.test.ts](/C:/dev/1987-bdc-os-backend/src/features/capture-migrations/capture-domain.test.ts) — Ocho pruebas del contrato, integridad y conservación literal.
- [src/features/capture-migrations/capture-domain.ts](/C:/dev/1987-bdc-os-backend/src/features/capture-migrations/capture-domain.ts) — Contrato QA estricto, mapeo, consentimiento, origen y conservación de valores originales.
- [src/features/capture-migrations/capture-migration.ts](/C:/dev/1987-bdc-os-backend/src/features/capture-migrations/capture-migration.ts) — Tablas, aislamiento RLS y protección de capturas e historial.
- [src/features/capture-migrations/capture-qa.ts](/C:/dev/1987-bdc-os-backend/src/features/capture-migrations/capture-qa.ts) — Inventario sintético: dos formularios y una página; URLs reservadas .invalid.
- [src/features/capture-migrations/capture-repository.ts](/C:/dev/1987-bdc-os-backend/src/features/capture-migrations/capture-repository.ts) — Registro idempotente, capturas, contactos QA, selección versionada, retorno y avisos al gestor.
- [src/features/capture-migrations/capture-routes.ts](/C:/dev/1987-bdc-os-backend/src/features/capture-migrations/capture-routes.ts) — URLs y enlace a funciones de control.
- [src/features/capture-migrations/capture.local.e2e.test.ts](/C:/dev/1987-bdc-os-backend/src/features/capture-migrations/capture.local.e2e.test.ts) — API real y PostgreSQL aislado con los IDs de las cuentas QA existentes.
- [src/features/identity/presentation/http/identity.routes.ts](/C:/dev/1987-bdc-os-backend/src/features/identity/presentation/http/identity.routes.ts) — Registro del router APX-G09 dentro de la API autenticada.
- [src/infrastructure/database/migrate.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/database/migrate.ts) — Migración de las nuevas tablas sin modificar registros anteriores.
- [src/infrastructure/database/runtime-role.migration.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/database/runtime-role.migration.ts) — Conservación de los permisos restrictivos tras el grant general del runtime.
- [src/infrastructure/startup/database-initializer.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/startup/database-initializer.ts) — Inicialización de las tablas APX-G09 con el rol configurado.

### Frontend

- [docs/avance-apx-g09-formularios-paginas-local-2026-12-30.md](/C:/dev/1987-bdc-os-frontend/docs/avance-apx-g09-formularios-paginas-local-2026-12-30.md) — Este informe y el inventario completo de la entrega.
- [docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md](/C:/dev/1987-bdc-os-frontend/docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md) — Estado local APX-G09 y dependencias del piloto real.
- [docs/qa-cuentas-permanentes.md](/C:/dev/1987-bdc-os-frontend/docs/qa-cuentas-permanentes.md) — Cuentas, caso visible, accesos y comandos de auditoría.
- [e2e/apx-g09-local.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-g09-local.spec.ts) — Cinco recorridos Chrome mediante API real: administrador, gestor, asesor, ES/EN y móvil.
- [e2e/apx-g09-permanent.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-g09-permanent.spec.ts) — Dos consultas Chrome del caso permanente, sin cambios al inventario ni capturas.
- [scripts/apx-g09-qa-fixture.cjs](/C:/dev/1987-bdc-os-frontend/scripts/apx-g09-qa-fixture.cjs) — Sesiones propias sobre las mismas identidades QA y limpieza limitada al origen temporal exacto.
- [scripts/seed-apx-g09-qa.cjs](/C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g09-qa.cjs) — Demostración permanente aditiva y auditoría --check sin escritura.
- [src/core/container.ts](/C:/dev/1987-bdc-os-frontend/src/core/container.ts) — Enlace del servicio de formularios y páginas.
- [src/domain/dealer/capture-migration.ts](/C:/dev/1987-bdc-os-frontend/src/domain/dealer/capture-migration.ts) — Tipos del inventario, capturas, consentimiento e historial.
- [src/infrastructure/dealer/http-capture-migration-repository.ts](/C:/dev/1987-bdc-os-frontend/src/infrastructure/dealer/http-capture-migration-repository.ts) — Servicios HTTP del módulo.
- [src/presentation/features/admin/DealerDetails.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/DealerDetails.tsx) — Pestaña Formularios y páginas por dealer para el administrador global.
- [src/presentation/features/dealer-settings/CaptureMigrationPanel.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/CaptureMigrationPanel.test.tsx) — Cinco pruebas de permisos visuales, confirmación, errores, borrador y cambio de dealer.
- [src/presentation/features/dealer-settings/CaptureMigrationPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/CaptureMigrationPanel.tsx) — Inventario, carga JSON, confirmación, ensayo de captura e historial; ES/EN y control de borradores.
- [src/presentation/features/dealer-settings/GhlBackupsPanel.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/GhlBackupsPanel.test.tsx) — Regresión del respaldo con el nuevo módulo de consulta.
- [src/presentation/features/dealer-settings/GhlBackupsPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/GhlBackupsPanel.tsx) — Consulta del gestor en Configuración → Respaldo GHL.
- [src/presentation/features/dealer-settings/capture-migration.css](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/capture-migration.css) — Presentación Raster/HGS responsive; tablas con scroll nativo y casillas alineadas.
- [src/presentation/i18n/regression-english.ts](/C:/dev/1987-bdc-os-frontend/src/presentation/i18n/regression-english.ts) — Nombre de la nueva pestaña en inglés.

## Evidencia solo local

- [Inventario de logs, auxiliares y capturas](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/generated-files.txt).
- [Suite frontend](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/unit-frontend-final.log).
- [Pruebas focalizadas finales](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/focused-final.log).
- [API/PostgreSQL y contrato contra imagen final](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/backend-isolated-final.log).
- [Regresiones backend](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/backend-regressions.log).
- [Chrome y regresiones](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/chrome-final.log).
- [Chrome del caso permanente](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/chrome-permanent.log).
- [Auditoría permanente](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/qa-permanent.json).
- [Conservación de datos anteriores](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/preservation-final.json).
- [Coincidencia de módulos compilados](/C:/dev/1987-bdc-os-frontend/tmp/apx-g09/image-verification.json).
- [Inventario · administrador escritorio](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g09-local/ADMIN-es-inventory.png).
- [Captura permanente · gestor móvil](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g09-local/MANAGER-permanent-capture.png).
- [Historial permanente · administrador](/C:/dev/1987-bdc-os-frontend/output/evidence/apx-g09-local/ADMIN-permanent-history.png).

Los contenidos de tmp, dist, test-results y output/evidence son auxiliares o evidencia local; no
forman parte de una publicación de aplicación. La publicación autorizada se limita al inventario
de archivos de aplicación y Markdown descrito arriba.
