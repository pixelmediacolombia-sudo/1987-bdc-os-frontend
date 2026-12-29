# APX-G03 · Canales directos · avance local del 29 de diciembre de 2026

Actualización: [se completaron envío de adjuntos y conservación permanente en local](cierre-apx-g03-adjuntos-y-archivos-local-2026-12-29.md). Este documento conserva la evidencia del avance inicial.

Estado del avance inicial: implementación local y QA. Sin commit ni push. No acredita conexiones o entregas reales de Meta, migración real de GHL ni corte de proveedor.

## Comportamiento implementado

- Webhook firmado con la captura del cuerpo original. Las rutas registran URLs y middleware; los controladores coordinan la lógica y los repositorios persisten datos.
- WhatsApp Cloud usa `to`, `recipient_type: individual` y Bearer en el encabezado. Messenger e Instagram conservan su contrato de texto. Se resuelven activo, token y permiso por dealer; las conexiones ausentes, degradadas o revocadas bloquean envíos.
- Recibos durables por dealer, canal, activo, destinatario e identificador o watermark. WhatsApp conserva sent/delivered/read/failed y código de error; Messenger aplica entrega/lectura por ID o watermark; Instagram aplica lectura por ID.
- Los recibos repetidos no se duplican y los atrasados no degradan un estado más avanzado. Se concilian los recibos que llegaron antes de guardar el ACK de Graph. Messenger exige una entrega identificada y su watermark para proyectar una lectura por watermark; no la infiere solo del reloj de reserva local. `messages.status` conserva la idempotencia del envío; los estados del proveedor tienen columnas independientes.
- Identidades de webhook separadas por canal y activo. El hilo identifica canal, activo y cliente; los ecos se asocian al destinatario cliente y no a la página. Un eco ya registrado no añade otra copia del mensaje.
- Se conserva el texto recibido, incluidos espacios y saltos de línea, y la hora del proveedor. La IA puede seguir usando su enriquecimiento de audio sin reemplazar el texto original persistido.
- Se guardan referencias de imagen y audio. WhatsApp consulta el media ID y restringe la consulta al número propietario. La descarga pasa por una URL autenticada de HGS y comprueba dealer y asignación del asesor. La API del historial oculta URLs de Meta, media IDs y tokens.
- Descargas con máximo local de 10 MiB, HTTPS, hosts permitidos, DNS público y conexión fijada a esa dirección. Un token de descarga no sigue un redirect a otro origen. Las respuestas son privadas, no se almacenan en caché y se sirven como descarga con `nosniff`.
- La bandeja distingue aceptación de Meta, entrega, lectura y fallo. Actualizar mensajes/entrega mantiene el borrador. Un adjunto caducado o sin conexión muestra un error recuperable.
- El administrador ve activos, presencia de credenciales y permisos por canal. Configuración completa se presenta como pendiente de validación, sin afirmar una migración confirmada.
- La conciliación y el rollback APX-G02 reconocen snapshots anteriores a las nuevas columnas. Solo se toleran campos añadidos que siguen vacíos; contenido, adjuntos o recibos nuevos siguen protegiendo el registro contra eliminación.

## QA permanente y acceso a la vista

Se conservaron `qa.meta.gestor@hgs.test`, `qa.meta.asesor@hgs.test`, el administrador existente y una sola membresía por usuario. No se restablecieron contraseñas ni sesiones previas. La huella de las 70 filas que existían antes de APX-G03 permaneció idéntica.

En [HGS CRM local](http://localhost:4173), abrir **Bandeja** y buscar `APX-G03 QA`. Hay tres contactos: **APX-G03 QA · Messenger**, **APX-G03 QA · Instagram** y **APX-G03 QA · WhatsApp**, asignados al asesor QA existente. Cada hilo tiene seis mensajes y evidencia de estados rotulada **QA local · sin envío externo**. Las referencias de adjuntos son demostrativas; no contienen un archivo de Meta válido y muestran el estado recuperable de descarga.

El administrador puede abrir **Dealers → HGS Apex · DEMO QA permanente → Ver → Ficha → Meta · Mensajería → Configuración por canal**. No se conectaron activos sintéticos como conexiones reales del dealer.

## Validación

- Frontend: build correcto y 193 pruebas aprobadas (45 archivos). Lint sin errores; mantiene avisos existentes. El build conserva el aviso de bundle mayor a 500 kB.
- Backend: 36 pruebas aprobadas de contrato, firma, recibos, descarga segura, enriquecimiento multimedia, compatibilidad de snapshots e integración HTTP/PostgreSQL, ejecutadas en el contenedor final.
- Integración de descarga: sesión anónima 401, dealer ajeno 403, asesor sin asignación 404; gestor y asesor asignado reciben bytes con encabezados privados. El lector doble existe solo en la prueba.
- Chrome: 13 pruebas aprobadas de APX-G01/G02 y APX-G03; administrador, gestor y asesor; ES/EN y escritorio/móvil. Comprobación de texto literal, conservación del borrador, estados accesibles por scroll, errores de adjuntos y ancho sin desbordamiento horizontal. Se inspeccionaron visualmente las capturas de la bandeja móvil y del panel de canales.
- Contenedores reconstruidos y recreados después de las modificaciones. PostgreSQL y su volumen se conservaron.
- Casos APX-G01/G02 y anteriores preservados. La conciliación permanente APX-G02 confirmó 5 registros coincidentes y 0 diferencias.

La evidencia PNG/JSON y los archivos temporales permanecen locales, fuera del listado de código entregable. Los dobles y el servidor Graph de pruebas no acreditan un envío real. No se realizaron envíos externos.

## Pendientes para aceptación real

Seleccionar dealer piloto y activos reales, completar OAuth/permisos y suscripciones con sus credenciales, configurar hosts de medios de los activos correspondientes y probar entrada, salida, adjuntos vigentes y recibos con destinatarios controlados. No se desconecta GHL antes de validar cada canal/número.

El avance inicial admitía referencias de imagen/audio y respuestas de texto. La ampliación del mismo día implementó envío de imagen/audio y conservación del binario en PostgreSQL. Consulta el cierre enlazado al inicio para el estado y listado de archivos actualizados. Documentos/vídeo y plantillas permanecen fuera del contrato local de esta tarea.

## Contratos consultados

- [WhatsApp: API de mensajes](https://developers.facebook.com/documentation/business-messaging/whatsapp/reference/whatsapp-business-phone-number/message-api).
- [WhatsApp: notificaciones de mensajes](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/reference/messages).
- [WhatsApp: medios, autenticación y número propietario](https://developers.facebook.com/documentation/business-messaging/whatsapp/business-phone-numbers/media).
- [Instagram: ejemplos de mensajes y recibos de lectura](https://developers.facebook.com/documentation/instagram-platform/webhooks/examples).

## Archivos de backend

- [src/features/contacts/application/conversation-attachment-reader.port.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/application/conversation-attachment-reader.port.ts)
- [src/features/contacts/application/conversation-reply-sender.port.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/application/conversation-reply-sender.port.ts)
- [src/features/contacts/presentation/http/contact-detail.routes.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/contact-detail.routes.ts)
- [src/features/contacts/presentation/http/contacts.routes.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/contacts.routes.ts)
- [src/features/contacts/presentation/http/controllers/contact-detail.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/contact-detail.controller.ts)
- [src/features/contacts/presentation/http/controllers/conversation-attachment.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/conversation-attachment.controller.ts)
- [src/features/contacts/presentation/http/controllers/conversation-messages.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/conversation-messages.controller.ts)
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
- [src/modules/media/infrastructure/secure-media-download.ts](C:/dev/1987-bdc-os-backend/src/modules/media/infrastructure/secure-media-download.ts)
- [src/modules/webhooks/domain/inbound-webhook-event.ts](C:/dev/1987-bdc-os-backend/src/modules/webhooks/domain/inbound-webhook-event.ts)
- [src/modules/webhooks/infrastructure/persistence/postgres/postgres-webhook.repository.ts](C:/dev/1987-bdc-os-backend/src/modules/webhooks/infrastructure/persistence/postgres/postgres-webhook.repository.ts)

## Archivos de frontend y pruebas

- [src/domain/contact/contact.ts](C:/dev/1987-bdc-os-frontend/src/domain/contact/contact.ts)
- [src/domain/dealer/dealer-configuration.ts](C:/dev/1987-bdc-os-frontend/src/domain/dealer/dealer-configuration.ts)
- [src/presentation/features/admin/DealerConfigurationPanel.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/DealerConfigurationPanel.tsx)
- [src/presentation/features/admin/MetaChannelReadiness.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/MetaChannelReadiness.tsx)
- [src/presentation/features/admin/meta-channel-readiness.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/admin/meta-channel-readiness.css)
- [src/presentation/features/inbox/InboxView.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/InboxView.tsx)
- [src/presentation/features/inbox/MessageAttachments.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageAttachments.tsx)
- [src/presentation/features/inbox/MessageAttachments.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageAttachments.test.tsx)
- [src/presentation/features/inbox/MessageDelivery.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageDelivery.tsx)
- [src/presentation/features/inbox/MessageDelivery.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageDelivery.test.tsx)
- [src/presentation/features/inbox/message-delivery.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/message-delivery.css)
- [scripts/seed-apx-g03-qa.cjs](C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g03-qa.cjs)
- [e2e/apx-g03-channels.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/apx-g03-channels.spec.ts)
- [e2e/apx-g03-attachments.local.cjs](C:/dev/1987-bdc-os-frontend/e2e/apx-g03-attachments.local.cjs)

## Documentación actualizada

- [docs/avance-apx-g03-canales-local-2026-12-29.md](C:/dev/1987-bdc-os-frontend/docs/avance-apx-g03-canales-local-2026-12-29.md)
- [docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md](C:/dev/1987-bdc-os-frontend/docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md)
- [docs/bitacora-hgs-crm-2026-12-29.md](C:/dev/1987-bdc-os-frontend/docs/bitacora-hgs-crm-2026-12-29.md)
- [docs/qa-cuentas-permanentes.md](C:/dev/1987-bdc-os-frontend/docs/qa-cuentas-permanentes.md)
