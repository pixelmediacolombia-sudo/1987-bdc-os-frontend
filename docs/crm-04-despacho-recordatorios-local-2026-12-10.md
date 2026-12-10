# Cierre local CRM-04: despacho de recordatorios

Fecha: 2026-12-10
Alcance: ejecución local con Docker. No hubo despliegue ni actividad en producción.

## Resultado

Se implementó el despacho de recordatorios como notificaciones internas del CRM. El worker corre en el backend, consulta citas vencidas por tenant y genera una notificación por cita/hora. La referencia de automatización es única y la inserción tolera concurrencia y reintentos sin duplicar notificaciones.

El destinatario es el responsable activo de la cita; si no está disponible, se usa el creador activo. Solo se incluyen citas `scheduled` o `confirmed` cuyo recordatorio ya venció y cuyo inicio no pasó la ventana de 30 segundos. Se excluyen citas canceladas, expiradas, futuras o sin recordatorio. El texto muestra la hora en la zona del dealer.

El worker está apagado por defecto y solo se puede habilitar con `NODE_ENV=development`; el compose de Docker local lo activa con sondeo cada 15 segundos. No se envía correo, push ni mensajes de proveedor.

## Verificación local

- `npm run build` en backend: pasó.
- Pruebas unitarias del servicio de citas: 3/3.
- `APPOINTMENTS_E2E=1 npm run test:local:appointments`: 1/1; cubrió dos tenants, destinatario/fallback, recordatorio al inicio, exclusiones, concurrencia, idempotencia y aislamiento. Limpieza de fixtures verificada: 0 citas y 0 notificaciones de CRM-04.
- E2E local CRM-05-H con simuladores: 2/2; cubrió el webhook de loopback y el simulador Meta local, sin proveedor real.
- Vitest focalizado frontend (calendario y centro de notificaciones): 4/4.
- `npm run build` en frontend: pasó. Vite avisó que el bundle JS principal supera 500 kB (522.64 kB minificado).
- Servicios Docker locales: backend, frontend, PostgreSQL, Redis, Mailpit y receptor de webhooks healthy.

Verificación visual en Chrome local: se creó la cita sintética `QA CRM-04 recordatorio local 2026-12-10 09:47`, vinculada al contacto demo Diego Valencia, asignada a Asesor Local y con recordatorio “Al iniciar”. Al llegar la hora, el centro mostró “Recordatorio de cita” con el título y hora correctos; el aviso fue marcado como leído. La cita se dejó en estado Cancelada después de la comprobación para que no permanezca activa. La interfaz no ofreció borrado en esa vista, por lo que el registro cancelado y su notificación leída quedan en el historial local.

## Estado y siguiente paso

CRM-04 queda cerrado para la fase local con notificaciones internas. Email/push, OAuth de Meta con credenciales reales, envíos externos y producción no están cubiertos ni habilitados. La revisión local de CRM-05-H también quedó completa con simuladores (webhook, Meta outbound y OAuth local); su integración con credenciales reales sigue diferida. La regresión consolidada del 2026-12-10 pasó: Vitest frontend 103/103, build frontend, build backend, E2E de citas 1/1, OAuth local 1/1 y workflows/triggers 2/2. El build frontend conserva una advertencia de chunk principal de 536.05 kB minificado (límite de aviso: 500 kB). No se hicieron solicitudes externas ni se tocó producción. No se identifican otros criterios locales abiertos para CRM-04 o los simuladores CRM-05-H en este corte.
