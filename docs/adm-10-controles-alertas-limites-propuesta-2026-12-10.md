# ADM-10 — Catálogo inicial de controles, alertas y límites

**Fecha:** 10 de diciembre de 2026
**Estado:** umbrales, responsables y escalamiento aprobados; MVP implementado y verificado en local el 10 de diciembre de 2026.
**Entorno:** solo local.

## Inventario verificado

| Señal o límite actual | Fuente | Alcance y limitación |
| --- | --- | --- |
| API, PostgreSQL y Redis disponibles/no disponibles | `GET /auth/admin/system/health` | Consulta manual autenticada de Admin. No registra latencia, duración de fallas ni historial. |
| Webhooks entrantes pendientes y en dead-letter | `/internal/admin/diagnostics/redis-health` | Cuenta dos colas Redis; ruta interna con credencial por tenant y rate limit. No está diseñada para el panel Admin. |
| Intentos de webhook y backoff | `RedisWebhookQueue` | 5 intentos por defecto; backoff 1–60 s configurable por entorno. No expone edad de la cola ni contadores de reintentos al Admin. |
| Entregas salientes de automatizaciones | `claim_automation_message_deliveries` | Máximo 20 mensajes por dealer en una ventana móvil de un minuto; reclamos por lote limitados a 10. Cuenta `sent`, `processing` e `uncertain` para el presupuesto. |
| Ejecuciones de automatización fallidas | `automation_runs` y `automation-engine.worker` | Los estados incluyen `failed` y `dead_letter`; la operación de dead-letter ocurre al quinto intento. No hay agregados globales Admin. |
| Generación de borradores IA | control en memoria del controlador | Máximo 5 solicitudes por dealer y usuario por minuto. No es un contador persistente ni distribuido entre réplicas. |
| Diagnósticos internos | `internal-diagnostic-guard` | Máximo 30 solicitudes por tenant y actor por minuto por proceso; errores 429 no se guardan como métrica de plataforma. |
| Tamaño del cuerpo JSON en rutas `/auth` | `create-http-app` | Límite fijo de 16 KiB; no hay contador agregado de solicitudes rechazadas por 413. |

La plataforma no tiene actualmente una serie temporal central, contadores de latencia/errores HTTP, alerta programada, canal de notificación externo ni catálogo persistido de reglas. La señal de salud existente no permite inferir saturación ni usarla como sustituto de un sistema de alertas.

## Umbrales iniciales propuestos

Estas cifras fueron aprobadas para la fase local. Las alertas se presentan dentro del panel y las reglas editables no cambian los límites de ejecución.

| Indicador | Advertencia | Crítico | Dueño propuesto | Acción/canal local |
| --- | --- | --- | --- | --- |
| PostgreSQL o Redis no disponible | 1 comprobación fallida | 3 fallas consecutivas en 90 s | Plataforma | Mostrar alerta persistente en Controles; instrucción para revisar contenedor y volver a comprobar. |
| Webhook pendiente más antiguo | 60 s | 5 min | Plataforma / Integraciones | Mostrar atraso agregado; nunca mostrar payload, firma o tenant. |
| Webhook en dead-letter | — | 1 o más | Integraciones | Alerta crítica y cantidad total; investigar y reprocesar fuera de este MVP. |
| Automatizaciones en dead-letter | — | 1 o más | Plataforma / CRM | Alerta de atención inmediata con conteo agregado. |
| Automatizaciones pendientes más antiguas | 2 min | 5 min | Plataforma / CRM | Mostrar edad agregada más alta, sin datos del dealer. |
| Presupuesto de entrega saliente (límite duro 20/min/dealer) | 16/min en un dealer (80%) | Límite alcanzado o respuesta 429 | Plataforma / Integraciones | Mostrar solo utilización máxima agregada; no frenar ni modificar entregas desde el panel. |

## Operación y escalamiento propuestos

- En local, los avisos se muestran únicamente en una vista Admin; no se envían correos, mensajes, webhooks ni llamadas externas.
- Una alerta crítica aparece al administrador de plataforma de inmediato. Una advertencia se revisa durante el mismo día hábil; los incidentes que afecten entregas pasan al dueño de Integraciones/CRM.
- Deduplicar por indicador mientras el estado siga abierto; registrar inicio, cambio de severidad y resolución para evitar crear eventos repetidos en cada lectura.
- Los agregados globales deben ocultar tenant IDs, datos de contacto, cuerpos de mensajes, errores de proveedores y credenciales.
- Las reglas editables futuras deben validar rango, frecuencia y combinación; presentar vista previa del impacto, requerir Admin, guardar cambios y evento de auditoría en una transacción, y permitir restaurar la versión previa.

## Implementación y límites del MVP local

1. El usuario aprobó los umbrales propuestos; el panel agrega conteos y antigüedad global con aislamiento por dealer y no devuelve identificadores, contenido ni errores de proveedor.
2. La página `Controles` presenta señales y alertas bajo demanda. Mantiene la consulta manual de disponibilidad en `Salud` separada.
3. Las reglas tienen versión, rangos validados, preview, autorización Admin y auditoría transaccional; la reversión crea otra versión auditada.
4. Los eventos activos se deduplican por indicador y se cierra el anterior cuando cambia severidad o la condición se resuelve.
5. Limitaciones aceptadas de esta entrega: no hay scheduler, latencia/series temporales ni contadores 413/429 centralizados; las métricas se actualizan al abrir/refrescar la vista. PostgreSQL requiere autenticación de sesión, por lo que la caída total de la base no permite registrar una alerta autenticada en esta misma pantalla; su consulta manual sigue en `Salud`.
6. Canal externo, cambios a límites de runtime y producción permanecen fuera del MVP local.
