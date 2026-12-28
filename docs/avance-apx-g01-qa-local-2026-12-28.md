# APX-G01 · inventario y respaldo en QA local

Fecha: 28 de diciembre de 2026. **Alcance autorizado: solo QA local; el dealer real de GHL se elegirá después.** El usuario autorizó posteriormente crear Conventional Commits locales de backend y frontend, sin push. La evidencia y carpetas temporales quedan excluidas. Bases de implementación: backend `e9c4f4adbe346767ab6c7a0e6e2b9b95ed928adf`, frontend `4e5402bd7f6ac9617423bdfdf0a8fc450ad6b051`.

## Autoridad y consulta

Decisión explícita del usuario: **el administrador global tiene la potestad y ejecuta las operaciones de migración**. El gestor solamente consulta el estado de su único dealer y recibe avisos persistentes. El asesor no accede al módulo. Esta regla también debe aplicarse a la importación posterior de APX-G02.

| Perfil | Acceso local |
| --- | --- |
| Administrador global existente | Dealers → ficha del dealer → Respaldo GHL. Puede guardar el archivo QA, descargarlo, consultar su mapa de IDs y confirmar el ensayo de restauración aislada. |
| `qa.meta.gestor@hgs.test` | Configuración → Respaldo GHL, en consulta. Ve inventario, cobertura y ensayo registrado; recibe avisos en Notificaciones. No puede cargar, descargar ni restaurar archivos, tampoco por API. |
| `qa.meta.asesor@hgs.test` | Conserva sus casos operativos. El menú de configuración y todas las APIs de este módulo permanecen bloqueados. |

Se reutiliza el administrador global existente; las sesiones creadas para las pruebas son temporales y se eliminan por su identificador exacto. No se crea una cuenta QA alternativa ni se cambian contraseñas, roles, membresías o sesiones anteriores. Se mantienen las [reglas QA permanentes](qa-cuentas-permanentes.md). Las credenciales se leen de `.env.qa.local` y no se incluyen en el informe, capturas o archivos publicables.

## Qué queda implementado

- Un archivo QA permanente con doce orígenes: contactos, conversaciones, mensajes, consentimientos, citas, procedencia, workflows, números, formularios, páginas, responsables y calendarios. Contiene **13 registros sintéticos**, incluidos dos mensajes cuyo texto se conserva literalmente. Los workflows, páginas y números de este archivo son datos inertes de prueba.
- Un formato de archivo APX-G01 QA, separado del contrato de importación al CRM. Se conservan los IDs del origen, datos, responsable, ventana UTC, estado de cobertura y conteo declarado de cada colección.
- Validación del dealer, subcuenta única de origen, IDs duplicados, conteos, fechas, referencias conocidas y credenciales de conexión. Un archivo parcial o con referencias sin resolver se muestra como parcial; no se presenta como una extracción real completa.
- Identificación de contenido mediante SHA-256 de JSON canónico. Repetir el mismo archivo reutiliza el respaldo; no agrega una segunda copia. El formato de sangría y orden de las propiedades JSON puede normalizarse, pero no se traducen ni reescriben mensajes o valores de los registros.
- Ensayo de restauración en un **archivo aislado**, persistido por separado, con comprobación del contenido, conteos y mapa de IDs después de leerlo de PostgreSQL. No importa contactos, mensajes, oportunidades, tareas, citas ni workflows al CRM operativo. Esa importación corresponde a APX-G02.
- Avisos internos persistentes para los gestores activos del mismo dealer al preparar un respaldo QA o verificar su ensayo. Se reutiliza la campana de Notificaciones. La referencia única evita duplicar avisos al repetir el mismo archivo o ensayo. Un aviso registrado no significa que el gestor lo haya leído.
- Separación por dealer con autorización de sesión y RLS. Los archivos y copias aisladas son inmutables desde las APIs de esta fase. El gestor recibe solamente el resumen del inventario; la descarga del contenido es exclusiva del administrador global.

La columna de responsable identifica al dueño del dato en el origen QA; no delega la potestad de migración. Esa potestad pertenece al administrador global.

## Caso conservado para revisión

Acceso local: <http://localhost:4173>. Se conserva **APX-G01 QA · origen sintético permanente**, asociado a **HGS Apex · DEMO QA permanente**, con subcuenta de prueba `qa-permanent-apx-g01`. El respaldo y sus avisos quedan visibles al terminar las pruebas. `scripts/seed-apx-g01-qa.cjs` usa las identidades originales, conserva el mismo archivo cuando ya existe y respeta los registros anteriores.

El administrador puede abrir el archivo y confirmar el ensayo desde la ficha del dealer. El gestor puede revisar su estado en Configuración → Respaldo GHL y los dos avisos en la campana. Los avisos especifican **QA** y **ensayo aislado**; no afirman que se realizó una migración real.

Se conservan además las demostraciones de APX-07/APX-08, las dos tareas abiertas, el agente apagado, el workflow v1 sin publicar, **APX-W01 QA-018 · caso móvil** y **APX-Q01 QA · idiomas**. Las pruebas comparan una huella privada de cuentas/contraseñas, membresías y registros operativos antes/después; no se publican contraseñas ni sus hashes.

## Límites y dependencias

- Esta fase acepta archivos de tipo QA. El selector de dealer real sigue pendiente por decisión del usuario. No se ejecutaron exportaciones de contactos, mensajes, citas o workflows reales de GHL.
- Al inicio se consultaron únicamente metadatos de la conexión y del catálogo HighLevel para aclarar el contexto. No se ejecutó la operación de exportación. Elegir un dealer real y verificar permisos, cobertura y paginación queda pendiente.
- El contrato de exportación de mensajes consultado tiene cursores que vencen a los dos minutos, separa email y no cubre Group Chat/SMS Review Request. Esos límites deberán registrarse en el inventario real; no se asumirán colecciones completas a partir de esta demostración.
- El ensayo comprueba recuperación del archivo QA, no una restauración nativa de GHL ni una importación operativa a HGS. No valida adjuntos reales, workflows activos ni integraciones de proveedores.
- Límites de esta versión: 2 MB por archivo, 2000 registros por colección, 8000 en total y los 50 respaldos más recientes en la lista del dealer. Los respaldos anteriores no se eliminan mediante esta interfaz.
- Los avisos son internos del CRM; la campana se actualiza al abrirla y periódicamente. No se envía correo, WhatsApp ni SMS.
- Capturas, descargas, JSON de evidencia y temporales se conservan exclusivamente en local. Solo archivos de la app y actualizaciones `.md` podrán publicarse cuando el usuario lo autorice.

## Validación

| Comprobación final | Resultado |
| --- | --- |
| Suite frontend, 42 archivos, con dos workers | **185/185** |
| Contrato de respaldo backend | **4/4** |
| Chrome real, permisos/API, administrador ES/EN en 1440/390 px, gestor en consulta, avisos y estados recuperables | **3/3** |
| Regresiones Chrome de demostración APX-W01 y Reportes/Meta por rol | **2/2** |
| Lint | Código 0; 81 advertencias existentes |
| Construcción y recreación de backend/frontend tras los cambios de código | Correctas; seis servicios saludables |
| Auditoría permanente y RLS | Un respaldo de 13 registros, un ensayo aislado, dos avisos del gestor, cero del asesor; cero filas visibles al runtime sin contexto de dealer |

El recorrido de API verifica sesión anónima, permisos independientes de la interfaz, aislamiento entre dealers, preservación literal de mensajes, repetición sin duplicados, archivo parcial, IDs/conteos inválidos y credenciales rechazadas. Una alteración deliberada de un archivo temporal produce conflicto de integridad; se elimina únicamente ese archivo temporal y sus avisos. El archivo permanente y sus dos avisos quedan visibles.

Los recorridos comprueban confirmación explícita, cancelación con Escape, descarga/carga repetida, persistencia después de recargar, ausencia de controles de operación para el gestor y estados de carga, vacío, error y reintento. Las huellas antes/después de cuentas, membresías y registros operativos coinciden. La auditoría conserva las dos tareas abiertas, el agente apagado y el workflow v1 sin publicar; APX-W01 mantiene 38 mensajes, dos oportunidades y tres citas, respetando sus estados actuales.

La primera ejecución paralela de la suite frontend tuvo un timeout en una prueba anterior del editor de automatizaciones. La ejecución final completa con dos workers pasó **185/185**, sin modificar esa prueba. Las comprobaciones de Chrome usan navegador Chrome con tamaños emulados; no acreditan un dispositivo físico ni producción.

Evidencia exclusivamente local: [auditoría final](../output/evidence/apx-g01-auditoria-local-2026-12-28.json) y [resultado del ensayo con mapa de IDs](../output/evidence/apx-g01-restauracion-aislada-local-2026-12-28.json). No contienen contraseñas ni tokens de sesión. Las pruebas y artefactos no acreditan que el gestor haya leído los avisos.

## Capturas de Chrome

Se conservan **53 PNG locales**: 23 del recorrido inicial APX-G01, 14 de las dos regresiones y 16 de la corrección posterior de ancho uniforme. Los nombres `apx-g01-regresion-*` identifican las regresiones y `apx-g01-ancho-*` la revisión de ancho. No se publican capturas, JSON, descargas o temporales.

| Vista del administrador | Resumen | Inventario | Confirmación | Restauración |
| --- | --- | --- | --- | --- |
| ES, escritorio 1440 px | [Abrir](../output/evidence/apx-g01-admin-es-1440-resumen-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-es-1440-inventario-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-es-1440-confirmacion-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-es-1440-restauracion-local-2026-12-28.png) |
| EN, escritorio 1440 px | [Abrir](../output/evidence/apx-g01-admin-en-1440-resumen-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-en-1440-inventario-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-en-1440-confirmacion-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-en-1440-restauracion-local-2026-12-28.png) |
| ES, móvil 390 px | [Abrir](../output/evidence/apx-g01-admin-es-390-resumen-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-es-390-inventario-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-es-390-confirmacion-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-es-390-restauracion-local-2026-12-28.png) |
| EN, móvil 390 px | [Abrir](../output/evidence/apx-g01-admin-en-390-resumen-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-en-390-inventario-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-en-390-confirmacion-local-2026-12-28.png) | [Abrir](../output/evidence/apx-g01-admin-en-390-restauracion-local-2026-12-28.png) |

| Gestor y estados móviles | Captura |
| --- | --- |
| Consulta ES / EN | [ES](../output/evidence/apx-g01-gestor-consulta-es-movil-local-2026-12-28.png) · [EN](../output/evidence/apx-g01-gestor-consulta-en-movil-local-2026-12-28.png) |
| Avisos persistentes ES / EN | [ES](../output/evidence/apx-g01-gestor-avisos-es-movil-local-2026-12-28.png) · [EN](../output/evidence/apx-g01-gestor-avisos-en-movil-local-2026-12-28.png) |
| Sin respaldos / error recuperable / carga | [Vacío](../output/evidence/apx-g01-empty-movil-local-2026-12-28.png) · [Error](../output/evidence/apx-g01-error-movil-local-2026-12-28.png) · [Carga](../output/evidence/apx-g01-loading-movil-local-2026-12-28.png) |

## Archivos modificados

**Backend: diez archivos, cuatro modificados y seis nuevos.**

| Archivo | Cambio |
| --- | --- |
| [src/features/ghl-backups/backup-contract.ts](../../1987-bdc-os-backend/src/features/ghl-backups/backup-contract.ts) | Nuevo: formato QA, validación, inventario e integridad. |
| [src/features/ghl-backups/backup-contract.test.ts](../../1987-bdc-os-backend/src/features/ghl-backups/backup-contract.test.ts) | Nuevo: cuatro pruebas del contrato. |
| [src/features/ghl-backups/backup.migration.ts](../../1987-bdc-os-backend/src/features/ghl-backups/backup.migration.ts) | Nuevo: tres tablas, separación por dealer y RLS. |
| [src/features/ghl-backups/backup.repository.ts](../../1987-bdc-os-backend/src/features/ghl-backups/backup.repository.ts) | Nuevo: respaldo, ensayo aislado y avisos persistentes para el gestor. |
| [src/features/ghl-backups/backup.routes.ts](../../1987-bdc-os-backend/src/features/ghl-backups/backup.routes.ts) | Nuevo: APIs con operación exclusiva del administrador global y consulta del gestor. |
| [src/features/ghl-backups/qa-bundle.ts](../../1987-bdc-os-backend/src/features/ghl-backups/qa-bundle.ts) | Nuevo: archivo sintético de 13 registros. |
| [src/features/identity/presentation/http/identity.routes.ts](../../1987-bdc-os-backend/src/features/identity/presentation/http/identity.routes.ts) | Montaje de rutas autenticadas. |
| [src/infrastructure/database/migrate.ts](../../1987-bdc-os-backend/src/infrastructure/database/migrate.ts) | Registro de la migración de tablas. |
| [src/infrastructure/startup/database-initializer.ts](../../1987-bdc-os-backend/src/infrastructure/startup/database-initializer.ts) | Inicialización de las tablas. |
| [src/presentation/http/create-http-app.ts](../../1987-bdc-os-backend/src/presentation/http/create-http-app.ts) | Límite de cuerpo específico del archivo, antes del límite general. |

**Frontend: quince archivos de app/configuración/pruebas/preparación QA, ocho modificados y siete nuevos.**

| Archivo | Cambio |
| --- | --- |
| [nginx.conf.template](../nginx.conf.template) | Límite del proxy para permitir el archivo QA. |
| [src/core/container.ts](../src/core/container.ts) | Cliente de las APIs de respaldo. |
| [src/presentation/app/App.tsx](../src/presentation/app/App.tsx) | Sección de consulta del gestor. |
| [src/presentation/app/navigation.ts](../src/presentation/app/navigation.ts) | Identificador de la nueva sección. |
| [src/presentation/layouts/AppShell.tsx](../src/presentation/layouts/AppShell.tsx) | Acceso Respaldo GHL en Configuración. |
| [src/presentation/features/dealer-settings/DealerSettingsView.tsx](../src/presentation/features/dealer-settings/DealerSettingsView.tsx) | Panel de solo consulta del gestor. |
| [src/presentation/features/admin/DealerDetails.tsx](../src/presentation/features/admin/DealerDetails.tsx) | Pestaña de operaciones en la ficha global de cada dealer; ancho uniforme de Ficha, Resultados, Meta y Respaldo GHL. |
| [src/presentation/i18n/regression-english.ts](../src/presentation/i18n/regression-english.ts) | Etiqueta EN de la pestaña. |
| [src/domain/dealer/ghl-backup.ts](../src/domain/dealer/ghl-backup.ts) | Nuevo: tipos del inventario y ensayo. |
| [src/presentation/features/dealer-settings/GhlBackupsPanel.tsx](../src/presentation/features/dealer-settings/GhlBackupsPanel.tsx) | Nuevo: inventario, archivo, confirmación y consulta ES/EN. |
| [src/presentation/features/dealer-settings/ghl-backups.css](../src/presentation/features/dealer-settings/ghl-backups.css) | Nuevo: estilos Raster/Apex y adaptación móvil. |
| [src/presentation/features/dealer-settings/GhlBackupsPanel.test.tsx](../src/presentation/features/dealer-settings/GhlBackupsPanel.test.tsx) | Nuevo: tres pruebas de permisos, confirmación y recuperación. |
| [scripts/seed-apx-g01-qa.cjs](../scripts/seed-apx-g01-qa.cjs) | Nuevo: preparación permanente con las cuentas originales y administrador existente. |
| [e2e/apx-g01.helpers.ts](../e2e/apx-g01.helpers.ts) | Nuevo: navegación y verificación de conservación. |
| [e2e/apx-g01-local.spec.ts](../e2e/apx-g01-local.spec.ts) | Nuevo: Chrome/API de administrador, gestor, asesor y recuperación. |

**Documentación en el repositorio frontend: cuatro archivos.**

- [Este informe](avance-apx-g01-qa-local-2026-12-28.md), nuevo.
- [Bitácora](bitacora-hgs-crm-2026-12-28.md), cierre local, autoridad y avisos.
- [Backlog](backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md), QA completado y trabajo real pendiente.
- [Cuentas QA permanentes](qa-cuentas-permanentes.md), mismas identidades y regla administrador/gestor.

Los cambios ajenos anteriores, las imágenes modificadas de otras tareas, temporales y PDF eliminados preexistentes quedan fuera de APX-G01. Los `.md` de bitácora y cuentas QA conservan además las correcciones previas del usuario sobre la publicación de APX-Q01 y exclusión de evidencia. Las hojas de estilo de Calendario/Oportunidades no tienen cambios semánticos de esta tarea.

**Cierre local inicial:** APX-G01 queda completada en el alcance autorizado de QA local. El inventario/exportación de una subcuenta real, la importación operativa APX-G02, aceptación visual y validación productiva siguen pendientes. Antes de la autorización posterior de commit no había archivos preparados, commit ni push de APX-G01.

## Conventional Commits locales autorizados

El usuario pidió crear commits con Conventional Commits. Se revisa y prepara exclusivamente el inventario de diez archivos backend y diecinueve frontend descrito arriba, incluidos sus cuatro documentos. Las capturas, JSON de evidencia, descargas, `.env*`, carpetas temporales, cambios ajenos y eliminaciones preexistentes quedan fuera.

Backend: `9a8589635dc0261733ff4945a194f52e270f1c9a` — `feat(migration): add admin-controlled QA backups and manager notices`. Frontend se prepara con `feat(apex): add APX-G01 QA backup workspace`; su SHA se confirma después de crear el commit. Se mantienen las mismas cuentas **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test** y el administrador global existente, con sus casos visibles. Se incluye la corrección visual posterior descrita a continuación. **No se ejecuta push ni despliegue.**

## Corrección posterior: ancho uniforme de las pestañas

Durante la preparación del commit el usuario señaló que Ficha ocupaba un panel estrecho y las otras pestañas uno amplio. Se aplica el mismo contenedor a las cuatro vistas en `DealerDetails.tsx`, conservando posición y ancho al cambiar entre Ficha, Resultados, Meta y Respaldo GHL. El negro continúa indicando la pestaña seleccionada.

Frontend reconstruido y recreado antes de validar. Pruebas dirigidas de Ficha y respaldos: **4/4**. Chrome real: **1/1**, con 16 mediciones ES/EN, cuatro pestañas y escritorio/móvil; las cuatro vistas miden 1180 px en la ventana de 1440 px y 354 px en la de 390 px, con la misma posición y sin desbordamiento de página. La huella operativa QA antes/después coincide. El recorrido visual temporal y su evidencia permanecen solo en local; no se añade un test permanente para este cambio de presentación.

Capturas ES de escritorio: [Ficha](../output/evidence/apx-g01-ancho-profile-es-1440-local-2026-12-28.png), [Resultados](../output/evidence/apx-g01-ancho-results-es-1440-local-2026-12-28.png), [Meta](../output/evidence/apx-g01-ancho-meta-es-1440-local-2026-12-28.png) y [Respaldo GHL](../output/evidence/apx-g01-ancho-ghl-backups-es-1440-local-2026-12-28.png). [Ficha móvil](../output/evidence/apx-g01-ancho-profile-es-390-local-2026-12-28.png) y [mediciones locales](../output/evidence/apx-g01-ancho-panel-local-2026-12-28.json). El inventario de archivos del commit no aumenta: se modifica el mismo `DealerDetails.tsx` ya incluido en APX-G01.
