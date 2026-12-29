# APX-G02 · importación y conciliación en QA local

Fecha: 29 de diciembre de 2026. Continuación del cierre del 28. **Solo datos sintéticos locales, sin commit, push, despliegue ni operación real en GHL.**

## Alcance y contrato

El administrador global existente valida un respaldo guardado, revisa el tratamiento y los rechazos por entidad, confirma el lote y consulta su conciliación. El gestor **qa.meta.gestor@hgs.test** consulta los resultados de su único dealer y recibe avisos internos persistentes. El asesor **qa.meta.asesor@hgs.test** no accede a las APIs de migración y conserva sus funciones operativas. No se crean cuentas ni membresías para importar responsables.

| Entidad del archivo QA | Tratamiento |
| --- | --- |
| Contactos | Registro nuevo con ID de origen conservado en el mapa, nombre, teléfono/correo si existen, idioma, consentimiento y fechas. |
| Conversaciones | Registro nuevo vinculado al contacto y a un responsable activo del mismo dealer; historial importado identificado. |
| Mensajes | Texto literal, dirección, estado y fecha de origen; sin reserva ni entrega de mensajes. |
| Citas | Contacto, responsable, título, inicio/fin con zona y estado; sin recordatorio ni evidencia de llegada/venta. El calendario de origen se conserva como inventario. |
| Consentimientos y procedencia | Datos originales vinculados al lote; consentimiento explícito aplicado al contacto. No acredita atribución publicitaria ni entrega de CAPI. |
| Responsables | Correspondencia por correo con miembros activos existentes de ese dealer. No importa roles, contraseñas ni cuentas. |
| Calendarios, workflows, números, formularios y páginas | Solo inventario en el respaldo; no crea agendas, conexiones, workflows o páginas operativas. |

Se valida cobertura completa, conteos del archivo, IDs, relaciones, contacto de cada mensaje, responsables, consentimientos no ambiguos, estados y fechas. El archivo APX-G01 anterior sigue intacto: su inventario no contiene todos los campos necesarios para importar citas/responsables y la vista previa lo rechaza explícitamente. El caso APX-G02 aporta esos campos sin inventar duración ni asignación. Si un registro admitido no tiene `createdAt`, la vista previa advierte que se usará la fecha de captura; el dato original y la decisión quedan conservados.

La vista previa no escribe registros. Importar vuelve a validar el archivo, su integridad y los responsables dentro de una transacción. Un bloqueo por dealer serializa importaciones/reversiones concurrentes. La identidad de origen incluye dealer, subcuenta, entidad e ID. Repetir el mismo respaldo reutiliza el lote; otro respaldo con IDs ya reclamados queda rechazado para conciliación previa. No se actualizan contactos previos por coincidencia de correo/teléfono ni se sustituyen datos de otro lote.

## Historial y reversión

Las escrituras históricas suspenden eventos de automatización y ciclos de espera mediante una opción **local a la transacción**. Las conversaciones importadas quedan identificadas para que la reconstrucción de esperas al reiniciar no convierta su historial en entradas nuevas. La operación normal fuera de esa transacción conserva sus disparadores. Las citas importadas no programan recordatorios. No se crean eventos de entrega ni se habilitan proveedores.

Cada lote conserva actor, respaldo, conteos, correspondencia origen/destino, datos originales y copia del registro operativo. La conciliación compara los registros actuales con esa copia y muestra registros modificados o ausentes.

La reversión bloquea los registros y comprueba cambios y referencias de BD posteriores, incluidas referencias ocultas por el aislamiento de otro dealer. Ante un conflicto conserva **todo** el lote. Cuando pasa la comprobación elimina solo sus registros operativos; conserva respaldo, mapa, procedencia, copias y estado de auditoría. Un lote revertido es terminal: repetir su importación devuelve conflicto y requiere una nueva decisión de conciliación. Repetir su reversión reutiliza el resultado.

Una falla de importación revierte todas las escrituras operativas y registra un resultado fallido y un aviso interno en una transacción separada. El usuario puede volver a validar/reintentar. La interfaz distingue importado, fallido y revertido. El registro de un aviso no acredita su lectura ni envío por correo/WhatsApp.

## Demostración permanente

App local: <http://localhost:4173>.

- Administrador existente: **Dealers → HGS Apex · DEMO QA permanente → Ver → Respaldo GHL**. Seleccionar **APX-G02 QA · importación permanente** y revisar **Importación y conciliación**.
- Gestor **qa.meta.gestor@hgs.test**: **Configuración → Respaldo GHL** y Notificaciones, solo consulta.
- Gestor y asesor **qa.meta.asesor@hgs.test**: buscar **APX-G02 QA · contacto importado** en Contactos. La conversación y cita del 29/12/2026 se asignan al asesor original para que ambos perfiles puedan consultarlas según sus permisos.

El archivo tiene 13 registros: cinco registros operativos (contacto, conversación, dos mensajes y cita), dos registros de metadatos, un responsable vinculado y cinco registros solo de inventario. `node scripts/seed-apx-g02-qa.cjs` conserva el mismo respaldo; no reimporta, reinicia ni revierte casos existentes. Las modificaciones manuales del usuario se respetan.

Se mantienen las cuentas, contraseñas, sesiones anteriores y dealer único; APX-07/APX-08/APX-W01/APX-Q01/APX-G01 permanecen separados. No se guardan contraseñas en Markdown. Las pruebas limpian únicamente lotes y registros temporales identificados; la demostración APX-G02 queda visible.

## Validación

| Comprobación | Resultado |
| --- | --- |
| Suite frontend completa | **189/189**, 43 archivos, dos workers. |
| Backend: respaldo, importación, esquema de conversación, eventos y motor | **20/20**. |
| APX-G02: transacciones, HTTP/PostgreSQL, Chrome admin ES/EN y gestor/asesor | **4/4 casos distintos**. |
| Regresiones Chrome APX-G01, gestión APX-08, roles Reportes/Meta y demo APX-W01 | **6/6 casos distintos**; Visitas repetida tras corregir la espera de carga y selección de fecha en el test. |
| Repetición de administrador y demo de Visitas | **2/2**. |
| Build de backend/frontend y recreación de contenedores | Correctos; seis servicios saludables. |
| Lint | Código 0; **81 advertencias existentes**, sin nuevas advertencias de este módulo. |
| Auditoría de importación permanente | Cinco registros operativos coincidentes, dos metadatos, ocho correspondencias, dos mensajes literales y cero diferencias. |
| Efectos automáticos del lote | Cero eventos, cero ciclos de espera y cita sin recordatorio; se verificó también después de recrear el backend. |
| Aislamiento y limpieza | Runtime sin dealer: cero lotes visibles. Cero respaldos/contactos temporales residuales. |

Las ejecuciones se repiten; no se suman como pruebas nuevas. La pasada conjunta inicial terminó con nueve casos aprobados y una falla en el guion de Visitas: seleccionaba la fecha antes de terminar la carga de referencias, que restablecía el día actual. El guion espera la agenda y abre la fecha conservada, sin alterar citas. La repetición focalizada aprobó tanto Visitas como administrador. El cambio final de presentación de botones deshabilitados se valida de nuevo en Chrome de escritorio/móvil ES/EN; sus capturas se renuevan.

Se verifican Chrome de escritorio y ventanas emuladas de 390 px en ES/EN, navegación, confirmación explícita y Escape, persistencia, rechazo del archivo APX-G01 incompleto, error/reintento del servicio y ausencia de desbordamiento interno del panel. La transacción de importación falla deliberadamente después de crear contactos/mensajes y revierte todo; una repetición simultánea reutiliza el mismo lote. Se ensaya una modificación posterior y una referencia de otro dealer, ambas bloquean la reversión completa. Al quitar solo las modificaciones temporales se revierte y se vuelve a ejecutar la reversión sin duplicados.

La auditoría conserva una membresía por cuenta, 38 mensajes y tres citas de APX-W01, y el workflow permanente sin publicar. Los recorridos de gestión verifican además el agente apagado y los casos anteriores. El lote permanente tiene un aviso interno de importación para el gestor. Las huellas de cuentas/contraseñas y registros operativos comparadas alrededor de los casos temporales coinciden. No se ejecutó una integración real ni una generación externa de IA. Chrome emulado no acredita teléfonos físicos, aceptación del PO o producción. Continúa el aviso de Vite sobre el bundle superior a 500 kB.

Evidencia exclusivamente local:

- [Auditoría final](../output/evidence/apx-g02-auditoria-local-2026-12-29.json).
- [API, conciliación y reversión temporal](../output/evidence/apx-g02-api-local-2026-12-29.json).
- [Vista previa de escritorio](../output/evidence/apx-g02-admin-es-1440-preview-local-2026-12-29.png).
- [Importación y conciliación móvil](../output/evidence/apx-g02-admin-es-390-importado-local-2026-12-29.png).
- [Rechazos antes de escribir](../output/evidence/apx-g02-rechazos-previos-local-2026-12-29.png).
- [Error recuperable](../output/evidence/apx-g02-error-recuperable-local-2026-12-29.png).
- [Consulta del gestor](../output/evidence/apx-g02-gestor-consulta-local-2026-12-29.png).
- [Contacto visible para el asesor](../output/evidence/apx-g02-contacto-advisor-local-2026-12-29.png).

**APX-G02 completada en su alcance QA local.** Sin staging, commits o pushes de esta tarea.

La primera prueba de reversión detectó ciclos generados por los disparadores normales al insertar historial. Se corrigió la importación transaccional y la reconstrucción de esperas. Los eventos del intento temporal se auditaron por IDs exactos: cinco eventos del lote y uno de su dependencia temporal, **cero ejecuciones de workflows**. Se retiraron solo esos eventos temporales. La repetición verifica cero eventos, cero ciclos nuevos y recordatorio nulo para el lote importado.

La revisión visual detectó que un mapa largo ensanchaba la retícula dentro de la ficha móvil. Se limita la columna al ancho disponible y se comprueba el ancho interno del panel, además del ancho de página. También se separa la etiqueta del selector de sus opciones para que su nombre accesible sea estable con varios respaldos.

## Archivos de backend

Raíz: `C:/dev/1987-bdc-os-backend`. **Once archivos** de esta tarea, incluida la separación posterior de las rutas solicitada por el usuario:

| Archivo | Cambio |
| --- | --- |
| `src/features/ghl-backups/import-contract.ts` | Nuevo: entidades admitidas, validación previa y rechazos. |
| `src/features/ghl-backups/import-contract.test.ts` | Nuevo: tres pruebas de contrato. |
| `src/features/ghl-backups/import.migration.ts` | Nuevo: lotes, mapa/procedencia, RLS y comprobación de vínculos para reversión. |
| `src/features/ghl-backups/import.repository.ts` | Nuevo: vista previa, transacción, repetición, conciliación, reversión y avisos. |
| `src/features/ghl-backups/qa-import-bundle.ts` | Nuevo: caso sintético APX-G02 con fechas y responsables explícitos. |
| `src/features/ghl-backups/backup.migration.ts` | Inicialización de las tablas de importación. |
| `src/features/ghl-backups/backup.routes.ts` | Registro de las rutas y referencias a sus funciones. |
| `src/features/ghl-backups/backup.controller.ts` | Nuevo: recepción/validación de peticiones, respuestas HTTP y manejo de errores; delega las operaciones a los repositorios. |
| `src/features/ghl-backups/backup-access.middleware.ts` | Nuevo: sesión, rol, dealer activo, permisos de consulta/operación y contexto de la petición. |
| `src/features/contacts/infrastructure/persistence/postgres/conversation-response-cycles.migration.ts` | Excluye historial importado de nuevas esperas y de la reconstrucción al reiniciar. |
| `src/modules/automations/infrastructure/persistence/postgres/automation-event-outbox.migration.ts` | Suspende eventos exclusivamente en la transacción de historial. |

## Archivos de frontend

Raíz: `C:/dev/1987-bdc-os-frontend`. **Once archivos** de app, preparación y pruebas:

| Archivo | Cambio |
| --- | --- |
| `src/domain/dealer/ghl-import.ts` | Nuevo: tipos de vista previa, lote y conciliación. |
| `src/core/container.ts` | Cliente de importaciones. |
| `src/presentation/features/dealer-settings/GhlImportPanel.tsx` | Nuevo: vista ES/EN, consulta por rol, rechazos, confirmación y recuperación. |
| `src/presentation/features/dealer-settings/GhlImportPanel.test.tsx` | Nuevo: cuatro pruebas de permisos, confirmación, respuestas anteriores y error de reversión. |
| `src/presentation/features/dealer-settings/GhlBackupsPanel.tsx` | Integración y etiqueta accesible del selector. |
| `src/presentation/features/dealer-settings/GhlBackupsPanel.test.tsx` | Dependencia de consulta de lotes controlada en pruebas unitarias. |
| `src/presentation/features/dealer-settings/ghl-backups.css` | Presentación y límites internos responsive. |
| `scripts/seed-apx-g02-qa.cjs` | Nuevo: conserva el archivo permanente sin recrear identidades. |
| `e2e/apx-g02-local.spec.ts` | Nuevo: transacciones, API/PostgreSQL, concurrencia, reversión y Chrome con las cuentas originales. |
| `e2e/apx-g01-local.spec.ts` | Reutiliza explícitamente el archivo APX-G01 y admite avisos de varios respaldos conservados. |
| `e2e/apx-w01-permanent-demo-local.spec.ts` | Selecciona la fecha conservada de las citas al validar en otro día; no mueve ni reinicia los datos. |

Cuatro documentos frontend: este informe, `docs/bitacora-hgs-crm-2026-12-29.md`, `docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md` y `docs/qa-cuentas-permanentes.md`.

Capturas, JSON de evidencia, descargas, `.env*` y `tmp/` quedan exclusivamente en local. Los cambios ajenos anteriores y los PDF eliminados preexistentes no forman parte de APX-G02. La importación real depende de elegir el dealer y completar el inventario/exportación real de APX-G01; producción y aceptación del PO siguen pendientes.

## Separación de rutas y controlador solicitada por el usuario

El usuario pidió que `backup.routes.ts` solo registre rutas y referencias a funciones externas. Se separan `GhlBackupController` y `ghlBackupAccess`. El controlador recibe/valida las peticiones y coordina las operaciones de negocio de respaldo/importación mediante los repositorios de datos; el middleware comprueba sesión, rol y dealer. La regla permanente del usuario es que las rutas solo definan las URLs y enlacen las funciones, y que la lógica de negocio corresponda a los controladores. No se cambian las nueve rutas, contratos, códigos/respuestas HTTP, cabeceras ni permisos de la versión anterior.

Este ajuste modifica tres archivos backend (ruta y dos archivos nuevos). No modifica código del frontend; actualiza este informe y la bitácora del 29. Se conserva al administrador global existente y las cuentas **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**, sus credenciales, sesiones, dealer único y demostraciones.

Validación de la separación: **20/20 pruebas backend, 189/189 frontend y 7/7 escenarios E2E locales aprobados**, con revisión visual en Google Chrome de administrador y gestor. Backend reconstruido; backend/frontend recreados y seis servicios saludables. La auditoría confirma las mismas cuentas QA con una membresía cada una, cinco registros importados coincidentes, dos mensajes literales, cero diferencias, cero eventos/ciclos del lote y cero respaldos/contactos temporales. Se conservan los 38 mensajes y tres citas de APX-W01 y el workflow permanente sin publicar. Trabajo local, sin staging, commit, push ni despliegue.

## Autorización posterior de publicación

Después del cierre local, el usuario autorizó commit y push de backend y frontend con Conventional Commits. Se publica el inventario de once archivos backend y quince frontend descrito arriba, incluidos cuatro documentos Markdown. Las credenciales, capturas, JSON de evidencia, temporales, PDF y cambios ajenos anteriores se conservan fuera de esta publicación. Los enlaces de evidencia de este informe corresponden exclusivamente a la copia local.

Los commits se preparan con `feat(migration): add idempotent QA imports and protected rollback` y `feat(apex): add APX-G02 import and reconciliation workspace`. El [registro de autorización y alcance](bitacora-hgs-crm-2026-12-29.md) conserva la distinción entre código publicado y validación QA local. La confirmación de los SHA remotos se entrega al completar los pushes. Se mantienen las mismas cuentas **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**, sus datos y los contenedores validados; producción y migración real siguen pendientes.
