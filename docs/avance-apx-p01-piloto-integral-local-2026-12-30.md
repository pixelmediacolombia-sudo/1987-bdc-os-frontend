# APX-P01 y notificaciones toast · entrega local · 30 de diciembre de 2026

Alcance: expediente integral QA local y corrección de avisos toast. Se reutilizan las cuentas QA
existentes, su dealer y sus datos. El usuario autorizó después publicar la entrega en GitHub,
incluyendo solo aplicación, pruebas, scripts y Markdown, sin evidencias ni temporales.

## Publicación autorizada

La publicación comprende los 16 archivos backend y 26 frontend del inventario inferior. Destinos:
[backend, rama master](https://github.com/pixelmediacolombia-sudo/1987-bdc-os/tree/master) y
[frontend, rama main](https://github.com/pixelmediacolombia-sudo/1987-bdc-os-frontend/tree/main).
Las capturas y logs referenciados se conservan únicamente en local. También se excluyen compilados,
dependencias, credenciales y cambios anteriores ajenos. La autorización no activa proveedores ni
acredita un despliegue productivo; las cuentas y casos QA permanecen conservados.

## Dónde revisar

- Administrador global: **Dealers → HGS Apex · DEMO QA permanente → Piloto integral → Ver expediente**.
- Gestor: **Configuración → Respaldo GHL → Piloto integral → Ver expediente**.
- Caso: **APX-P01 QA-018 · piloto integral**, clave `qa-p01-permanent`.
- Asesor: no accede al expediente de migración; conserva acceso a sus registros nativos asignados.
- Toast: campana del encabezado en los tres perfiles. Los pendientes recientes aparecen al entrar;
  un aviso nuevo aparece automáticamente con la app visible, sin abrir la campana ni recargar.

## Resultado APX-P01

Se agrega un escenario sintético propio con 20 registros en las tablas nativas. Conserva el
origen A/B del mismo comprador y el anuncio B como origen comercial; dos unidades de inventario
QA distinguen el vehículo anunciado de la alternativa; conversación asignada al asesor QA,
atención humana y calificación BDC revisada; oportunidad ganada, tarea y dos citas completadas
con evidencias independientes de llegada y venta QA. La calificación registra la política actual
del dealer, sin modificarla.

La respuesta humana es una fila de historial sintético, rotulada como tal y sin ID de mensaje o
acuse de proveedor. Su estado histórico no acredita entrega. La venta y el folio también son QA;
no son una venta confirmada por DMS. No se ejecuta un modelo, webhook real o envío para construir
el caso.

El expediente compara los valores originales y actuales de cada registro y las selecciones de
emisor. Expone 13 comprobaciones agrupadas en las cuatro puertas del PO. Una diferencia se muestra
con sus campos y queda registrada; no se corrige el dato nativo para producir una aprobación.
Los cambios manuales, vínculos adicionales, actividad pendiente, evidencia antigua o selección
de emisor modificada bloquean el cierre.

Preparar es atómico e idempotente por clave. Conciliar y registrar retorno requieren versión,
huella de evidencia, motivo y confirmación. Los registros se bloquean durante la comprobación
para evitar certificar una edición concurrente. El historial y las copias originales son de
solo adición para el rol de aplicación, incluso tras reaplicar los permisos generales.

El **retorno QA** registra el cierre local del expediente conservando el caso y las rutas
anteriores. **No cambia ni restaura un emisor real**. El caso permanente queda en versión 3,
con preparación, conciliación y retorno QA; sus 20 registros coinciden y no hay salidas adicionales,
acuses reales, automatizaciones ni recordatorios activos. Su única señal comercial queda congelada
desde su creación, con cero intentos.

## Corrección de notificaciones

La versión anterior descartaba los avisos del primer GET como historial; además, ocultaba la
campana al administrador global y rechazaba ese perfil en la API. Ahora se muestran hasta tres
pendientes recientes al entrar y las novedades se consultan cada cinco segundos con la ventana
visible y al recuperar el foco. Una consulta lenta no queda invalidada por consultas superpuestas.

Los identificadores vistos se guardan por destinatario en el navegador, sin texto ni credenciales.
Descartar no marca como leído y recargar no vuelve a mostrar los mismos avisos. Si el navegador
impide guardar, permanece la deduplicación en memoria durante la vista actual. La pestaña oculta
no consume avisos nuevos y pausa el cierre del toast. Se mantienen los ocho segundos, la pausa
por foco/cursor, máximo tres simultáneos y la lectura persistente al abrir la campana.

El administrador global consulta y lee únicamente sus propios avisos. No recibe automáticamente
los dirigidos a gestores o asesores. Los usuarios de dealer conservan aislamiento por destinatario,
dealer activo y pertenencia única. La política RLS nueva permite descubrir solo los propios avisos;
el nombre del dealer y sus datos se consultan dentro del contexto de ese dealer. Las rutas solo
enlazan funciones, el controlador autoriza y el repositorio accede a PostgreSQL.

Los toast funcionan dentro de la web abierta o al volver a ella. No se implementaron notificaciones
del sistema operativo con la aplicación cerrada.

## Comprobaciones y conservación

- Frontend: **252/252 pruebas en 56 archivos**. Las 12 pruebas focalizadas de notificaciones
  también pasan. Build, `npm run format` y `npm run format:check` aprobados.
- Backend: **20/20 resultados APX-P01 y notificaciones**, incluyendo el conjunto padre:
  contrato, permisos de los tres perfiles, preparación concurrente/idempotente, recorrido nativo,
  consulta del asesor, diferencias manuales, selección de emisor, señal incierta, cierre concurrente,
  fallo atómico de auditoría, carrera con edición y RLS/historial protegido. Se ejecutaron sobre una
  base desechable vacía con el esquema actual, sin copiar datos de negocio ni contraseñas.
- Regresiones backend: **51/51 resultados**, de autenticación, respaldos/importación, operaciones,
  captura, calificación y revisión/elegibilidad de señales. Total backend: **71 resultados**.
- Chrome instalado: **11/11 recorridos APX-P01/toast** en la ejecución final, más **8/8 regresiones**
  de notificaciones y consulta permanente APX-G08/G09. Son 19 recorridos distintos aprobados:
  administrador/gestor ES/EN en escritorio y móvil, asesor sin herramientas del piloto,
  consulta permanente sin cambios, pendientes y llegada automática en los tres perfiles sin
  filtrar la lista, recarga sin repetición y aviso al gestor generado por la API real de preparación.
  La regresión conserva lectura persistente, error/reintento y aislamiento por destinatario/dealer.
- La expectativa del test de asesor se corrigió para comprobar que **no** existe Configuración en
  su menú; el cierre de varios toast de prueba se cambió para no apuntar a índices que ya habían
  desaparecido. Ambos recorridos pasan al repetir la suite final. No se cambió la aplicación para
  acomodar esas expectativas erróneas.
- Se inspeccionaron capturas de escritorio, móvil y toast. Los 20 registros y las cuatro puertas
  se adaptan sin desbordamiento horizontal; el checkbox de confirmación mide 16 px y queda alineado.
  Las respuestas de APX-P01 y los tres ensayos de llegada automática usan HTTP/PostgreSQL reales
  locales. Las cuatro regresiones antiguas filtran únicamente sus avisos propios para no leer los
  anteriores y simulan un fallo controlado de lectura.
- Backend/frontend reconstruidos y recreados; los seis servicios están saludables. Los **16 módulos
  backend modificados coinciden** con la compilación local y ambos contenedores usan las imágenes
  finales. Lint frontend sin errores, con 119 avisos; permanece el aviso de bundle mayor de 500 kB.
- Caso permanente auditado: 20 registros coincidentes, tres eventos, versión 3, cero salidas
  adicionales/acuses/automatizaciones/recordatorios, una señal congelada y cuatro bloqueos reales.
  Repetir el seed conserva los mismos IDs y versión sin reescribir datos. APX-G08/G09 conservan
  selección WhatsApp GHL v2, entrega desactivada y cero efectos adicionales en sus casos.
- Auditoría sobre **2.911 filas anteriores**: 2.902 idénticas; tres avisos solo cambiaron su
  `read_at` durante la sesión; seis filas de la cola de archivado tienen estado técnico mutable
  del worker y se reportan aparte, sin certificarlas idénticas byte a byte. No hay otras diferencias
  de negocio o identidad. Cuentas, credenciales, sesiones anteriores, membresías, mensajes y casos
  previos permanecen conservados. No se restablecieron las lecturas actuales para forzar la auditoría.
- Las pruebas APX-P01 limpian sus casos, avisos y sesiones propios por clave/IDs exactos. La base
  `po_m02_qa_p01_checks_20261230` se eliminó al terminar. PostgreSQL principal, su volumen y los casos
  permanentes se conservaron. Las sesiones de login de las regresiones antiguas siguen el flujo
  habitual de autenticación; no se revocaron sesiones ajenas o anteriores.

La evidencia permanece únicamente en `output/evidence/apx-p01-local` y los logs en `tmp/apx-p01`.
No forma parte del inventario de aplicación/Markdown ni se ha publicado.

## Pendientes reales

Las cuatro puertas productivas permanecen abiertas: inventario y restauración reales del dealer;
aceptación operativa, proveedores y conciliación DMS; activos, credenciales y acuses por canal;
piloto real, corte y retorno autorizados. `productionReady: false` y `realReturnProven: false`
son límites explícitos del contrato. No se declara retiro de GHL ni finalización de APX-P01 real.

## Archivos modificados o nuevos

**16 backend y 26 frontend, incluyendo pruebas, scripts y Markdown.** Se excluyen del inventario
los cambios anteriores ajenos, evidencias, logs, temporales, dependencias, `.env` y compilados.
El plan del 18/12, avance semanal, entregables y referencias anteriores se conservan sin incluirlos
en esta entrega. El cierre local se realizó sin staging, commit ni push; la autorización posterior
de publicación se registra al principio de este informe.

### Backend · 16

- [pilot-controller.ts](/C:/dev/1987-bdc-os-backend/src/features/pilot-rehearsals/pilot-controller.ts) · autorización y peticiones.
- [pilot-domain.ts](/C:/dev/1987-bdc-os-backend/src/features/pilot-rehearsals/pilot-domain.ts) · contrato y comprobaciones del recorrido.
- [pilot-domain.test.ts](/C:/dev/1987-bdc-os-backend/src/features/pilot-rehearsals/pilot-domain.test.ts) · pruebas de dominio.
- [pilot-migration.ts](/C:/dev/1987-bdc-os-backend/src/features/pilot-rehearsals/pilot-migration.ts) · tablas, aislamiento e historial protegido.
- [pilot-repository.ts](/C:/dev/1987-bdc-os-backend/src/features/pilot-rehearsals/pilot-repository.ts) · preparación, conciliación y cierre transaccional.
- [pilot-routes.ts](/C:/dev/1987-bdc-os-backend/src/features/pilot-rehearsals/pilot-routes.ts) · URLs y enlaces al controlador.
- [pilot-scenario.ts](/C:/dev/1987-bdc-os-backend/src/features/pilot-rehearsals/pilot-scenario.ts) · escenario nativo aditivo QA.
- [pilot.local.e2e.test.ts](/C:/dev/1987-bdc-os-backend/src/features/pilot-rehearsals/pilot.local.e2e.test.ts) · HTTP, PostgreSQL, concurrencia y privacidad de avisos.
- [identity.routes.ts](/C:/dev/1987-bdc-os-backend/src/features/identity/presentation/http/identity.routes.ts) · montaje de las rutas del piloto.
- [database-initializer.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/startup/database-initializer.ts) · inicialización local.
- [migrate.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/database/migrate.ts) · inclusión de la migración.
- [runtime-role.migration.ts](/C:/dev/1987-bdc-os-backend/src/infrastructure/database/runtime-role.migration.ts) · conservación de permisos de historial.
- [notifications.migration.ts](/C:/dev/1987-bdc-os-backend/src/features/notifications/infrastructure/persistence/postgres/notifications.migration.ts) · lectura RLS del propio destinatario.
- [notifications.repository.ts](/C:/dev/1987-bdc-os-backend/src/features/notifications/infrastructure/persistence/postgres/notifications.repository.ts) · consultas por destinatario y dealer.
- [notifications.controller.ts](/C:/dev/1987-bdc-os-backend/src/features/notifications/presentation/http/notifications.controller.ts) · sesiones y permisos de los tres perfiles.
- [notifications.routes.ts](/C:/dev/1987-bdc-os-backend/src/features/notifications/presentation/http/notifications.routes.ts) · rutas delgadas de avisos.

### Frontend · 26

- [pilot-rehearsal.ts](/C:/dev/1987-bdc-os-frontend/src/domain/dealer/pilot-rehearsal.ts) · tipos del expediente.
- [http-pilot-rehearsal-repository.ts](/C:/dev/1987-bdc-os-frontend/src/infrastructure/dealer/http-pilot-rehearsal-repository.ts) · contrato HTTP.
- [PilotRehearsalPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/PilotRehearsalPanel.tsx) · vista de cuatro puertas, diferencias, confirmación e historial.
- [pilot-rehearsal.css](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/pilot-rehearsal.css) · estilo HGS y adaptación móvil.
- [PilotRehearsalPanel.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/PilotRehearsalPanel.test.tsx) · permisos, errores, cambios de contexto y confirmaciones.
- [container.ts](/C:/dev/1987-bdc-os-frontend/src/core/container.ts) · servicio del piloto.
- [DealerDetails.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/DealerDetails.tsx) · pestaña del administrador.
- [GhlBackupsPanel.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/GhlBackupsPanel.tsx) · consulta del gestor.
- [GhlBackupsPanel.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/features/dealer-settings/GhlBackupsPanel.test.tsx) · integración del panel.
- [regression-english.ts](/C:/dev/1987-bdc-os-frontend/src/presentation/i18n/regression-english.ts) · etiqueta en inglés.
- [useNotifications.ts](/C:/dev/1987-bdc-os-frontend/src/presentation/components/useNotifications.ts) · pendientes, consulta automática y coordinación de peticiones.
- [notification-toast-history.ts](/C:/dev/1987-bdc-os-frontend/src/presentation/components/notification-toast-history.ts) · deduplicación persistente por destinatario.
- [NotificationCenter.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/components/NotificationCenter.tsx) · contexto del destinatario.
- [NotificationCenter.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/components/NotificationCenter.test.tsx) · pendientes al entrar, recarga, pestaña oculta y consulta lenta.
- [NotificationToast.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/components/NotificationToast.tsx) · pausa al ocultar la pestaña.
- [NotificationToast.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/components/NotificationToast.test.tsx) · pausa y reanudación.
- [AppShell.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/layouts/AppShell.tsx) · campana para los tres perfiles y estado separado por cuenta.
- [App.test.tsx](/C:/dev/1987-bdc-os-frontend/src/presentation/app/App.test.tsx) · recuperación del directorio con consulta de avisos independiente.
- [apx-p01-qa-fixture.cjs](/C:/dev/1987-bdc-os-frontend/scripts/apx-p01-qa-fixture.cjs) · reutilización de identidades y limpieza de casos propios.
- [apx-p01-toast-fixture.cjs](/C:/dev/1987-bdc-os-frontend/scripts/apx-p01-toast-fixture.cjs) · avisos temporales para los tres perfiles.
- [seed-apx-p01-qa.cjs](/C:/dev/1987-bdc-os-frontend/scripts/seed-apx-p01-qa.cjs) · caso permanente aditivo y auditoría de solo consulta.
- [apx-p01-local.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/apx-p01-local.spec.ts) · Chrome con HTTP y PostgreSQL reales locales.
- [notifications-toast-local.spec.ts](/C:/dev/1987-bdc-os-frontend/e2e/notifications-toast-local.spec.ts) · actualización de la expectativa de pendientes al entrar.
- [qa-cuentas-permanentes.md](/C:/dev/1987-bdc-os-frontend/docs/qa-cuentas-permanentes.md) · caso y rutas de revisión.
- [backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md](/C:/dev/1987-bdc-os-frontend/docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md) · estado y límites de APX-P01.
- [Este informe](/C:/dev/1987-bdc-os-frontend/docs/avance-apx-p01-piloto-integral-local-2026-12-30.md) · resultado e inventario completo.
