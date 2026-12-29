# APX-G03 · Envío de adjuntos y conservación permanente en local

Fecha: 29 de diciembre de 2026. Sin commit ni push. Este cierre completa los dos faltantes locales del avance inicial de APX-G03. La aceptación con activos reales y el corte de GHL continúan separados.

## Resultado

La bandeja permite seleccionar y enviar una imagen o un audio. Primero conserva sus bytes en HGS y luego usa las credenciales del dealer para cargar el archivo a Meta y enviar el identificador devuelto. Se envía como un mensaje separado; conserva el borrador de texto. Las rutas registran URLs y middleware; controladores, servicios y repositorios resuelven autorización, negocio, proveedor y persistencia.

Se admiten PNG/JPEG de hasta 5 MiB y audio OGG/Opus, MP3, MP4 de audio, AAC y AMR de hasta 10 MiB. Se comprueban tipo, firma de bytes y límites tanto en cliente como en servidor. SVG, HTML y otros formatos quedan fuera de este contrato. No se publica una URL de archivo accesible sin sesión.

- WhatsApp: upload multipart a `/PHONE_ID/media`, luego mensaje `image`/`audio` con el media ID.
- Messenger: upload multipart a `/PAGE_ID/message_attachments`, luego envío del attachment ID.
- Instagram con Facebook Login: upload a la página vinculada con `platform=instagram`, luego envío desde el activo configurado para ese canal.
- Tokens en encabezado Bearer, resolución por dealer y control de estado/permisos. Los dobles y el servidor Graph local se usan exclusivamente en pruebas; la aplicación sigue utilizando el proveedor real.

## Conservación y reintentos

Los binarios se guardan en `conversation_media_files`, dentro de PostgreSQL, junto con tamaño, tipo, nombre, origen, mensaje/índice y SHA-256. Usan el volumen persistente existente. No tienen una caducidad automática ni dependen del sistema de archivos del contenedor de backend. Su conservación está asociada a la base de datos y a la vida del historial al que pertenecen; una eliminación deliberada de ese historial o del volumen no equivale a un reinicio.

Los adjuntos entrantes generan trabajos durables en `conversation_media_archive_jobs`. El trabajador obtiene los bytes con el lector seguro, valida el formato y los conserva. Usa lease y bloqueo para coordinar concurrencia; ante fallos registra `source_unavailable` y reintenta con espera creciente de hasta una hora. Recupera trabajos después de un reinicio. Un origen que ya no dispone del archivo se muestra como archivado pendiente; no se inventan datos ni se afirma que está conservado.

La descarga autentica la sesión y comprueba dealer y asignación del asesor. Busca primero los bytes de PostgreSQL. Por ello, un archivo ya conservado sigue disponible cuando la URL externa caduca o la conexión Meta deja de estar disponible. Las respuestas usan descarga privada, `no-store` y `nosniff`. La ficha del mensaje muestra `Conservado en HGS`, `Archivando…` o el problema del origen; no expone credenciales ni referencias remotas.

El identificador de carga es idempotente y comprueba contenido y contexto. La reserva de envío vincula el archivo al usuario, conversación y mensaje. Repetir el mismo envío confirmado no produce otro mensaje. Un rechazo durante la carga a Meta se puede reintentar; una respuesta incierta durante el envío bloquea el reenvío automático. El archivo local se conserva en ambos casos. Archivos nuevos en conversaciones importadas también bloquean el rollback APX-G02.

## QA permanente

Se conservan gestor, asesor y administrador existentes, una membresía por usuario, contraseñas, sesiones anteriores y los casos previos. La huella de referencia de esta ampliación cubre 94 filas existentes; el cierre confirmó que siguen iguales. Las pruebas crean únicamente sus propios contactos, conversaciones, archivos y sesiones temporales. Conservan la auditoría append-only de sus operaciones, sin deshabilitar controles de auditoría.

En [CRM local](http://localhost:4173), abrir **Bandeja** y buscar **APX-G03 QA · archivos conservados**. Este caso adicional usa el asesor QA existente y contiene una imagen PNG y un audio Opus silencioso generados localmente. Ambos son descargables desde HGS sin una conexión real de Meta. Los otros tres casos APX-G03 permanecen intactos y conservan sus estados de QA y referencias no disponibles.

El seed es aditivo: no reescribe mensajes ni archivos existentes. No se configuró una conexión sintética como conexión real y no se realizaron envíos externos.

## Validación de cierre

Frontend: 198 pruebas aprobadas (46 archivos), build correcto y lint sin errores. Backend: 44 pruebas aprobadas. Integración adicional de API: seis adjuntos enviados a Graph local, contratos multipart, idempotencia, rechazo/reintento de carga, resultado incierto sin segundo envío, archivado automático con recuperación de origen, descarga desde repositorio nuevo, hashes, formatos/tamaños, RLS y asignación de asesor. Se conserva el aviso de bundle mayor a 500 kB y los avisos de lint existentes.

Chrome: 18 pruebas aprobadas de APX-G01/G02/G03 con administrador, gestor y asesor, ES/EN y escritorio/móvil. Incluyen descarga real en navegador y comprobación del SHA-256, conservación del borrador, selección/quita de adjunto, formato rechazado y carga de 4 MiB a través de Nginx. Se inspeccionaron visualmente la bandeja móvil y de escritorio.

Después se recrearon backend y frontend con sus imágenes actualizadas: los dos archivos permanentes conservaron exactamente sus IDs, tamaños y SHA-256. Las cinco pruebas de archivos volvieron a pasar en Chrome después de esa recreación. Ambos contenedores quedaron saludables, sin recrear ni borrar PostgreSQL ni su volumen. Se confirmó ausencia de contactos/archivos temporales y de la carga de proxy utilizada en la prueba. APX-G02 mantiene 5 coincidencias y 0 diferencias.

No se creó ningún commit ni se hizo push. La evidencia PNG/JSON y los archivos temporales permanecen locales.

## Pendiente externo

Para la aceptación real siguen pendientes el dealer piloto y sus activos, OAuth/permisos y suscripciones, mensajes y adjuntos controlados con Meta y la conciliación antes de desconectar cada canal/número de GHL. Esta entrega no acredita producción ni un envío real. Documentos/vídeo y plantillas quedan fuera del contrato local de imagen/audio de esta tarea.

## Contratos de proveedor

- [Meta: upload de adjuntos para una página](https://developers.facebook.com/docs/graph-api/reference/page/message_attachments).
- [Meta: envío de medios](https://developers.facebook.com/docs/messenger-platform/send-messages/#sending_attachments).
- [WhatsApp: medios](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media).
- [Instagram: soporte de upload y envío de medios](https://developers.facebook.com/documentation/business-messaging/instagram-messaging/changelog/).

## Archivos modificados en esta ampliación

### Backend

- [src/features/contacts/application/conversation-attachment-reader.port.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/application/conversation-attachment-reader.port.ts)
- [src/features/contacts/application/conversation-reply-sender.port.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/application/conversation-reply-sender.port.ts)
- [src/features/contacts/presentation/http/controllers/contact-detail.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/contact-detail.controller.ts)
- [src/features/contacts/presentation/http/controllers/conversation-attachment.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/conversation-attachment.controller.ts)
- [src/features/contacts/presentation/http/controllers/conversation-media-upload.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/conversation-media-upload.controller.ts)
- [src/features/contacts/presentation/http/controllers/conversation-messages.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/conversation-messages.controller.ts)
- [src/features/contacts/presentation/http/conversation-messages.routes.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/conversation-messages.routes.ts)
- [src/features/ghl-backups/import.repository.ts](C:/dev/1987-bdc-os-backend/src/features/ghl-backups/import.repository.ts)
- [src/features/meta/infrastructure/meta-graph-api.client.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-graph-api.client.ts)
- [src/features/meta/infrastructure/meta-media.test.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-media.test.ts)
- [src/features/meta/infrastructure/meta-outbound-message.provider.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-outbound-message.provider.ts)
- [src/features/meta/infrastructure/persistence/postgres/meta-messaging.migration.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/persistence/postgres/meta-messaging.migration.ts)
- [src/infrastructure/startup/create-backend-runtime.ts](C:/dev/1987-bdc-os-backend/src/infrastructure/startup/create-backend-runtime.ts)
- [src/modules/control/application/ports/outbound-message-sender.port.ts](C:/dev/1987-bdc-os-backend/src/modules/control/application/ports/outbound-message-sender.port.ts)
- [src/modules/media/application/conversation-media-archive.service.ts](C:/dev/1987-bdc-os-backend/src/modules/media/application/conversation-media-archive.service.ts)
- [src/modules/media/conversation-media.test.ts](C:/dev/1987-bdc-os-backend/src/modules/media/conversation-media.test.ts)
- [src/modules/media/domain/conversation-media.ts](C:/dev/1987-bdc-os-backend/src/modules/media/domain/conversation-media.ts)
- [src/modules/media/infrastructure/persistence/conversation-media.migration.ts](C:/dev/1987-bdc-os-backend/src/modules/media/infrastructure/persistence/conversation-media.migration.ts)
- [src/modules/media/infrastructure/persistence/conversation-media.repository.ts](C:/dev/1987-bdc-os-backend/src/modules/media/infrastructure/persistence/conversation-media.repository.ts)

### Frontend, infraestructura y pruebas

- [src/core/container.ts](C:/dev/1987-bdc-os-frontend/src/core/container.ts)
- [src/domain/contact/contact.ts](C:/dev/1987-bdc-os-frontend/src/domain/contact/contact.ts)
- [src/infrastructure/contacts/http-contact-repository.ts](C:/dev/1987-bdc-os-frontend/src/infrastructure/contacts/http-contact-repository.ts)
- [src/infrastructure/http/http-client.ts](C:/dev/1987-bdc-os-frontend/src/infrastructure/http/http-client.ts)
- [src/presentation/features/inbox/InboxView.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/InboxView.tsx)
- [src/presentation/features/inbox/MessageAttachments.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageAttachments.tsx)
- [src/presentation/features/inbox/AttachmentComposer.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/AttachmentComposer.tsx)
- [src/presentation/features/inbox/AttachmentComposer.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/AttachmentComposer.test.tsx)
- [src/presentation/features/inbox/message-delivery.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/message-delivery.css)
- [nginx.conf.template](C:/dev/1987-bdc-os-frontend/nginx.conf.template)
- [scripts/seed-apx-g03-files-qa.cjs](C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g03-files-qa.cjs)
- [e2e/apx-g03-media.local.cjs](C:/dev/1987-bdc-os-frontend/e2e/apx-g03-media.local.cjs)
- [e2e/apx-g03-files.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/apx-g03-files.spec.ts)

### Documentación

- [docs/cierre-apx-g03-adjuntos-y-archivos-local-2026-12-29.md](C:/dev/1987-bdc-os-frontend/docs/cierre-apx-g03-adjuntos-y-archivos-local-2026-12-29.md)
- [docs/avance-apx-g03-canales-local-2026-12-29.md](C:/dev/1987-bdc-os-frontend/docs/avance-apx-g03-canales-local-2026-12-29.md)
- [docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md](C:/dev/1987-bdc-os-frontend/docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md)
- [docs/bitacora-hgs-crm-2026-12-29.md](C:/dev/1987-bdc-os-frontend/docs/bitacora-hgs-crm-2026-12-29.md)
- [docs/qa-cuentas-permanentes.md](C:/dev/1987-bdc-os-frontend/docs/qa-cuentas-permanentes.md)

## Listado acumulado de APX-G03

Incluye el avance inicial y esta ampliación; excluye evidencias y archivos temporales.

### Backend completo

- [src/features/contacts/application/conversation-attachment-reader.port.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/application/conversation-attachment-reader.port.ts)
- [src/features/contacts/application/conversation-reply-sender.port.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/application/conversation-reply-sender.port.ts)
- [src/features/contacts/presentation/http/contact-detail.routes.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/contact-detail.routes.ts)
- [src/features/contacts/presentation/http/contacts.routes.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/contacts.routes.ts)
- [src/features/contacts/presentation/http/controllers/contact-detail.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/contact-detail.controller.ts)
- [src/features/contacts/presentation/http/controllers/conversation-attachment.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/conversation-attachment.controller.ts)
- [src/features/contacts/presentation/http/controllers/conversation-media-upload.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/conversation-media-upload.controller.ts)
- [src/features/contacts/presentation/http/controllers/conversation-messages.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/conversation-messages.controller.ts)
- [src/features/contacts/presentation/http/conversation-messages.routes.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/conversation-messages.routes.ts)
- [src/features/ghl-backups/import-snapshot.test.ts](C:/dev/1987-bdc-os-backend/src/features/ghl-backups/import-snapshot.test.ts)
- [src/features/ghl-backups/import-snapshot.ts](C:/dev/1987-bdc-os-backend/src/features/ghl-backups/import-snapshot.ts)
- [src/features/ghl-backups/import.repository.ts](C:/dev/1987-bdc-os-backend/src/features/ghl-backups/import.repository.ts)
- [src/features/identity/presentation/http/identity.routes.ts](C:/dev/1987-bdc-os-backend/src/features/identity/presentation/http/identity.routes.ts)
- [src/features/identity/presentation/http/routes/controllers/admin-dealer.controller.ts](C:/dev/1987-bdc-os-backend/src/features/identity/presentation/http/routes/controllers/admin-dealer.controller.ts)
- [src/features/identity/presentation/http/routes/route-helpers.ts](C:/dev/1987-bdc-os-backend/src/features/identity/presentation/http/routes/route-helpers.ts)
- [src/features/meta/domain/meta-delivery-receipt.test.ts](C:/dev/1987-bdc-os-backend/src/features/meta/domain/meta-delivery-receipt.test.ts)
- [src/features/meta/domain/meta-delivery-receipt.ts](C:/dev/1987-bdc-os-backend/src/features/meta/domain/meta-delivery-receipt.ts)
- [src/features/meta/domain/meta-webhook.parser.ts](C:/dev/1987-bdc-os-backend/src/features/meta/domain/meta-webhook.parser.ts)
- [src/features/meta/infrastructure/meta-attachment.reader.test.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-attachment.reader.test.ts)
- [src/features/meta/infrastructure/meta-attachment.reader.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-attachment.reader.ts)
- [src/features/meta/infrastructure/meta-graph-api.client.test.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-graph-api.client.test.ts)
- [src/features/meta/infrastructure/meta-graph-api.client.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-graph-api.client.ts)
- [src/features/meta/infrastructure/meta-media.test.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-media.test.ts)
- [src/features/meta/infrastructure/meta-outbound-message.provider.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-outbound-message.provider.ts)
- [src/features/meta/infrastructure/persistence/postgres/meta-delivery.local.e2e.test.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/persistence/postgres/meta-delivery.local.e2e.test.ts)
- [src/features/meta/infrastructure/persistence/postgres/meta-delivery.migration.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/persistence/postgres/meta-delivery.migration.ts)
- [src/features/meta/infrastructure/persistence/postgres/meta-messaging.local.e2e.test.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/persistence/postgres/meta-messaging.local.e2e.test.ts)
- [src/features/meta/infrastructure/persistence/postgres/meta-messaging.migration.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/persistence/postgres/meta-messaging.migration.ts)
- [src/features/meta/infrastructure/persistence/postgres/postgres-meta-delivery.repository.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/persistence/postgres/postgres-meta-delivery.repository.ts)
- [src/features/meta/presentation/http/meta-webhook.controller.ts](C:/dev/1987-bdc-os-backend/src/features/meta/presentation/http/meta-webhook.controller.ts)
- [src/features/meta/presentation/http/meta-webhook.middleware.ts](C:/dev/1987-bdc-os-backend/src/features/meta/presentation/http/meta-webhook.middleware.ts)
- [src/features/meta/presentation/http/meta-webhook.routes.ts](C:/dev/1987-bdc-os-backend/src/features/meta/presentation/http/meta-webhook.routes.ts)
- [src/infrastructure/startup/create-backend-runtime.ts](C:/dev/1987-bdc-os-backend/src/infrastructure/startup/create-backend-runtime.ts)
- [src/modules/control/application/ports/outbound-message-sender.port.ts](C:/dev/1987-bdc-os-backend/src/modules/control/application/ports/outbound-message-sender.port.ts)
- [src/modules/media/application/conversation-media-archive.service.ts](C:/dev/1987-bdc-os-backend/src/modules/media/application/conversation-media-archive.service.ts)
- [src/modules/media/conversation-media.test.ts](C:/dev/1987-bdc-os-backend/src/modules/media/conversation-media.test.ts)
- [src/modules/media/domain/conversation-media.ts](C:/dev/1987-bdc-os-backend/src/modules/media/domain/conversation-media.ts)
- [src/modules/media/infrastructure/persistence/conversation-media.migration.ts](C:/dev/1987-bdc-os-backend/src/modules/media/infrastructure/persistence/conversation-media.migration.ts)
- [src/modules/media/infrastructure/persistence/conversation-media.repository.ts](C:/dev/1987-bdc-os-backend/src/modules/media/infrastructure/persistence/conversation-media.repository.ts)
- [src/modules/media/infrastructure/secure-media-download.ts](C:/dev/1987-bdc-os-backend/src/modules/media/infrastructure/secure-media-download.ts)
- [src/modules/webhooks/domain/inbound-webhook-event.ts](C:/dev/1987-bdc-os-backend/src/modules/webhooks/domain/inbound-webhook-event.ts)
- [src/modules/webhooks/infrastructure/persistence/postgres/postgres-webhook.repository.ts](C:/dev/1987-bdc-os-backend/src/modules/webhooks/infrastructure/persistence/postgres/postgres-webhook.repository.ts)

### Frontend y pruebas completos

- [e2e/apx-g03-attachments.local.cjs](C:/dev/1987-bdc-os-frontend/e2e/apx-g03-attachments.local.cjs)
- [e2e/apx-g03-channels.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/apx-g03-channels.spec.ts)
- [e2e/apx-g03-files.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/apx-g03-files.spec.ts)
- [e2e/apx-g03-media.local.cjs](C:/dev/1987-bdc-os-frontend/e2e/apx-g03-media.local.cjs)
- [nginx.conf.template](C:/dev/1987-bdc-os-frontend/nginx.conf.template)
- [scripts/seed-apx-g03-files-qa.cjs](C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g03-files-qa.cjs)
- [scripts/seed-apx-g03-qa.cjs](C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g03-qa.cjs)
- [src/core/container.ts](C:/dev/1987-bdc-os-frontend/src/core/container.ts)
- [src/domain/contact/contact.ts](C:/dev/1987-bdc-os-frontend/src/domain/contact/contact.ts)
- [src/domain/dealer/dealer-configuration.ts](C:/dev/1987-bdc-os-frontend/src/domain/dealer/dealer-configuration.ts)
- [src/infrastructure/contacts/http-contact-repository.ts](C:/dev/1987-bdc-os-frontend/src/infrastructure/contacts/http-contact-repository.ts)
- [src/infrastructure/http/http-client.ts](C:/dev/1987-bdc-os-frontend/src/infrastructure/http/http-client.ts)
- [src/presentation/features/admin/DealerConfigurationPanel.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/DealerConfigurationPanel.tsx)
- [src/presentation/features/admin/MetaChannelReadiness.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/MetaChannelReadiness.tsx)
- [src/presentation/features/admin/meta-channel-readiness.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/meta-channel-readiness.css)
- [src/presentation/features/inbox/AttachmentComposer.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/AttachmentComposer.test.tsx)
- [src/presentation/features/inbox/AttachmentComposer.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/AttachmentComposer.tsx)
- [src/presentation/features/inbox/InboxView.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/InboxView.tsx)
- [src/presentation/features/inbox/MessageAttachments.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageAttachments.test.tsx)
- [src/presentation/features/inbox/MessageAttachments.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageAttachments.tsx)
- [src/presentation/features/inbox/MessageDelivery.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageDelivery.test.tsx)
- [src/presentation/features/inbox/MessageDelivery.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageDelivery.tsx)
- [src/presentation/features/inbox/message-delivery.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/message-delivery.css)
