# Backlog derivado de REA para distribuir

**Corte original:** 21 de noviembre de 2026 (America/Bogota). Estados CRM/REA locales revisados al 30 de noviembre de 2026.
**Última actualización de estado local:** 9 de diciembre de 2026.
**Propósito:** convertir la revisión de REA, el estado del repositorio y los pendientes Admin/CAPI en paquetes de trabajo asignables.
**Repos:** frontend `main`; backend `master`.

**Recordatorio permanente:** después de cada cambio de código, reconstruir y recrear el contenedor local afectado antes de validar o continuar. Las ediciones únicamente documentales no requieren recargar contenedores.

## Cómo leer este backlog

- **Verificado en código:** el comportamiento o endpoint aparece en el código fuente actual.
- **Hallazgo estático REA:** candidato recuperado del artefacto compilado. No confirma ejecución, permisos ni disponibilidad productiva.
- **Tarea propuesta:** trabajo pendiente derivado del objetivo CRM parecido a GHL; no significa que REA haya comprobado que GHL lo implemente de esa misma forma.

REA no copió código. El artefacto frontend analizado fue `dist` (SHA-256 `718e66c5…5027380`): la extracción de rutas no encontró rutas candidatas y dejó el grafo parcial/desconocido por un límite de análisis del bundle. El artefacto backend fue solamente `dist/features/identity` (SHA-256 `253ab25a…e3a972`), no todo el backend; produjo candidatos estáticos para rutas Admin que se contrastaron con `identity.routes.ts`. Para CRM-05 se hizo después una revisión directa y de solo lectura en Chrome de la UI autenticada de GHL; se documentó el alcance y se distingue de una captura formal REA porque el cleanup de REA sigue incompleto. La comparación de n8n está respaldada por documentación oficial, no por una instancia n8n conectada.

Los candidatos Admin recuperados por REA y contrastados en el router fuente incluyen `/admin/dealers` (GET/POST), `/admin/dealers/:dealerId/configuration` (GET), `/admin/dealers/:dealerId/invitations` (POST), `/admin/dealers/:dealerId/meta/connect` (GET), `/admin/users` (GET), `/admin/audit` (GET), `/admin/system/health` (GET), y los flujos `/login`, `/logout`, `/session` e `/invitations/accept`. El router se monta bajo `/auth`. Esta lista documenta superficie ya presente; no es un backlog de endpoints nuevos.

## Índice para asignación

| ID | Prioridad | Equipo sugerido | Paquete | Estado/dependencia |
|---|---|---|---|---|
| CAPI-01 | P0 | Backend + Plataforma + QA | Conciliar tokens antiguos Render por tenant y fuente segura de credenciales | En preparación: mapeo histórico de 10/11 tenants documentado (2026-11-24) y auditoría local de 35 rutas (2026-12-03); falta repetir lectura de solo lectura en producción, explicar el resultado cero de la función, validar datasets/credenciales actuales y probar en staging. Worker productivo apagado; ver `docs/capi-01-auditoria-local-2026-12-03.md` |
| ADM-07 | P0 | Plataforma + Frontend + QA | Publicar frontend y validar el panel Admin contra el backend productivo | Pendiente; backend ya está en producción |
| REA-01 | P0 | REA + QA | Capturar BDC OS local por roles Admin/dealer, estados y llamadas de red | **Completada en local (2026-12-07):** cinco escenarios pasan en Chrome/Playwright con red externa bloqueada; incluye sesión vencida, fallos 503 recuperables, `401` durante la sesión y límites de navegación dealer. Evidencia en `docs/rea-01-auditoria-local-2026-12-03.md`. Validación productiva sigue pendiente. |
| ADM-08 | P1 | Backend + Plataforma + QA | Completar y verificar invitaciones con SMTP/`BDC_APP_URL` de producción | Pendiente de variables y prueba autorizada |
| ADM-09 | P1 | Frontend + Backend + Producto | Separar Salud del sistema de Configuración global y definir su alcance | Pendiente de decisión funcional |
| ADM-10 | P1 | Backend + Frontend + QA | Diseñar controles, alertas y límites de plataforma con auditoría | Pendiente de reglas y responsables |
| ADM-11 | P1 | Backend + Frontend + QA | Políticas versionadas y overrides aislados por dealer | Pendiente; extensión del plan ADM-05 |
| ADM-12 | P1 | Producto + Seguridad + Backend | Decidir cuentas de soporte, roles y permisos | Pendiente de decisión de negocio |
| REA-02 | P1 | REA + Backend + QA | Ampliar el mapa de backend más allá de `identity` | Mapa estático local de los 124 archivos de implementación completado; contraste con SHA desplegado diferido a la etapa final; ver `docs/rea-02-backend-local-2026-11-25.md` |
| REA-03 | P1 | REA + Producto | Comparar configuración real de GHL con BDC OS | Pendiente de acceso observacional autorizado a GHL |
| CRM-01 | P2 | Frontend + Backend | Contactos y ficha 360 con historial persistido por tenant | Cerrado localmente: CRUD/timeline, eventos de oportunidades vinculadas y E2E UI/API-RLS con dos dealers; producción pendiente |
| CRM-02 | P2 | Frontend + Backend + Integraciones | Bandeja omnicanal de conversaciones y asignación | Cerrado localmente: respuestas persistidas, remitente, idempotencia, fallos/reintentos; `conversation.routes.ts` separado en módulos de listado, flujo y mensajes; E2E local de dos dealers pasó tras la segmentación. Producción pendiente |
| CRM-03 | P2 | Frontend + Backend | Pipeline/Oportunidades persistidas y cambios auditables | Cerrado localmente: etapas renombrables y reordenables por dealer, próxima acción, archivado/restauración, auditoría e aislamiento E2E; producción pendiente |
| CRM-04 | P2 | Frontend + Backend | Calendario, disponibilidad, citas y zona horaria | Cerrado localmente con `America/New_York`, persistencia, conflictos, DST y aislamiento; recordatorios se guardan, falta despacho de notificaciones y validación de producción |
| CRM-05 | P3 | Frontend + Backend + QA | Canvas visual de automatizaciones, nodos CRM, ejecución y logs | CRM-05-C/D/E implementados localmente; CRM-05-F MVP, CRM-05-G, CRM-05-I/J cerradas para fase local. **CRM-05-K cerrado para fase local (2026-12-09):** proveedor real generó una propuesta IF + Switch sintética de 10 nodos/9 conexiones; validación DSL y revisión transitoria en UI correctas, sin persistencia/publicación/ejecución. **Nodo IF:** admite hasta 10 condiciones combinadas con Y (AND) u O (OR), compatible con definiciones antiguas de una sola condición; simulador Chrome local cubrió ramas verdaderas/falsas y E2E backend del worker con grafo AND→OR pasó 1/1 contra PostgreSQL local, limpiando fixtures. Unitarias focalizadas frontend 48/48 y backend 25/25; contenedores locales healthy. Producción pendiente. Generación IA opt-in apagada por defecto. CRM-05-H sigue parcial: sandbox outbound, webhook local y adaptador Meta comprobados con simuladores; OAuth operativo por dealer y envíos con credenciales reales quedan diferidos a producción por decisión del usuario (2026-12-07). No hubo llamadas Meta ni pruebas productivas. Producción pendiente para toda la épica. |
| CRM-06 | P3 | Backend + Frontend + Datos | Reportes de operación con métricas trazables | **Cerrado localmente (2026-12-07):** API tenant-scoped y UI conectadas a los agregados de PostgreSQL; fecha inclusiva en zona del dealer, comparación contra período previo, serie diaria completa, filtros por canal/responsable, fuentes, consentimiento, contactos recientes y aislamiento. E2E con alta sintética y limpieza; validación de producción pendiente. |
| REA-04 | P2 | REA + AI + Backend + Producto | REA de Conversation AI en GHL y contraste con memoria existente en BDC | Investigación funcional de solo lectura completada; captura formal de cuenta no retenida por `cleanup_incomplete`; sin llamadas a modelos ni herramientas API/MCP; ver nota enlazada |
| CRM-07 | P3 | AI + Backend + Frontend + QA | Implementar varios agentes de texto sencillos tipo Conversation AI con memoria inyectada | Primera versión local implementada: agentes por dealer, memoria inyectada, KB de texto opcional y switch por agente; solo borradores con confirmación antes de OpenAI, sin autoenvío/API/MCP. Producción pendiente; ver `crm-07-asistente-conversacional-bdc.md` |

P0/P1 son tareas de continuidad de Admin, seguridad y obtención de evidencia. P2/P3 expanden el CRM; pueden dividirse en historias de diseño, API, UI y validación por cada equipo.

## Fichas de trabajo: Admin, CAPI y REA

### CAPI-01 — Reconciliación segura por tenant (P0)

**Hallazgo:** los siete tokens de Render respondieron `is_valid=true`, pero el backend no consume esos nombres de variables. `META_CAPI_DEALERS_JSON` no está configurado, el worker está desactivado y la función de dealers devolvió cero. La lectura de metadatos del dataset falló con `Missing Permission`; no se probó escritura CAPI.

**Entrega y aceptación:**

1. Matriz de dealer, UUID, dataset presente, credencial cifrada presente y banderas; jamás guardar valores de tokens.
2. Reconciliar cada variable legacy con el tenant correcto y detectar pares ambiguos/compartidos.
3. Identificar por qué `list_qualification_signal_dealers()` retorna cero, respetando RLS.
4. Si se migra una credencial, usar el mecanismo cifrado por tenant y lectura posterior solo por booleano de presencia.
5. Probar un dealer únicamente en staging con datos sintéticos. Mantener producción apagada hasta aprobación explícita y evidencia de permisos.

### ADM-07 — Publicación y smoke test Admin (P0)

**Hallazgo:** salud global (`f7583e3` frontend, `23368ed` backend), directorio de usuarios (`2057a5a`, `be094e0`) y actividad Admin ya existen en el código. El backend está publicado; el frontend todavía no.

**Entrega y aceptación:** publicar por el flujo acordado; probar login Admin, directorio de dealers/usuarios, auditoría, salud API/PostgreSQL/Redis, logout y acceso prohibido para rol dealer. Capturar errores y SHA desplegado. No activar cambios CAPI como parte del despliegue.

### ADM-08 — Invitaciones de dealer en producción (P1)

**Hallazgo:** hay flujo y endpoints de invitación; el plan anterior deja SMTP real y `BDC_APP_URL` como prerrequisitos productivos.

**Entrega y aceptación:** configurar/verificar variables en el servicio correcto; prueba controlada a destinatario autorizado; aceptar enlace de un solo uso y vencimiento esperado; comprobar que el usuario queda asociado al dealer previsto. No guardar tokens de invitación en logs o capturas.

### ADM-09 — Salud y configuración global (P1)

**Hallazgo:** la sección Admin `Configuración` actualmente renderiza `AdminSystemHealth`, aunque Salud es una consulta de solo lectura. El panel de dealer muestra banderas y presencia de integraciones sin revelar secretos.

**Entrega y aceptación:** definir qué ajustes son realmente globales, quién puede cambiarlos y cómo se auditan; dar a Salud una ruta/etiqueta inequívoca; mantener configuración de dealer separada de la global; no crear controles escribibles hasta tener validación, autorización y rollback.

### ADM-10 — Controles, alertas y límites (P1)

Definir primero cada métrica/umbral, dueño, severidad, canal de alerta y política de escalamiento. Después implementar lectura y configuración auditada con validación de límites, permisos Admin, vista previa y reversión. No reutilizar el endpoint de salud como editor.

### ADM-11 — Overrides de políticas por dealer (P1)

Implementar esquema versionado, defaults compartidos, overrides separados bajo RLS, comparación/preview antes de guardar, audit log, validación de reglas y rollback a `shared_dealer_v1`. Acordar con Producto el conjunto de campos antes de migrar datos.

### ADM-12 — Cuentas de soporte y permisos (P1)

Producto/Seguridad decide si el admin global único es suficiente. Si se requieren soporte u operadores, definir roles, alcance por dealer, acciones permitidas, protección de datos, sesiones y trazabilidad antes de tocar el modelo de autorización.

### REA-01/02/03 — Cerrar las brechas de evidencia (P0/P1)

- **REA-01:** **completada para alcance local** el 2026-12-07. Los cinco escenarios autenticados/no autenticados, navegación, errores y expiración pasan en Chrome con respuestas sintéticas y solicitudes no-loopback bloqueadas. Ver `docs/rea-01-auditoria-local-2026-12-03.md`. La comprobación productiva continúa pendiente.
- **REA-02:** mapa estático local completado para los 124 archivos de implementación, incluidas rutas, workers y persistencia. La comparación con artefacto/SHA desplegado queda para la etapa final definida por el usuario. No inferir ausencia desde el subárbol `identity`.
- **REA-03:** con una sesión GHL disponible, observar directamente Configuración y flujos relevantes para dealers. Registrar solo comportamiento y conceptos útiles para BDC OS, sin copiar código/datos. La página de ayuda ya abierta no sustituye esta captura.

**Formato de evidencia por historia REA:** ID, versión/SHA revisado, escenario, observación directa o estática, limitaciones, endpoint/archivo contrastado y captura sanitizada cuando aporte valor.

## Fichas de trabajo: CRM

Estado histórico local actualizado al 26 de noviembre de 2026: Inicio, Contactos, Bandeja y Oportunidades consumían APIs locales. CRM-01, CRM-02 y CRM-03 se cerraron localmente con la evidencia detallada abajo; las pruebas UI sintéticas complementan, pero no sustituyen, RLS. No se enviaron mensajes reales ni se validó producción. **Actualización 2026-12-07:** CRM-04 Calendario y CRM-06 Reportes se implementaron y validaron localmente; CRM-05 continúa con el alcance parcial descrito en su ficha. No se probó producción. La validación integral queda en [`plan-validacion-integral-produccion-hgs-crm.md`](plan-validacion-integral-produccion-hgs-crm.md).

### CRM-01 — Contactos y ficha 360 (P2)

Estado 2026-11-26 — cerrado localmente: la entrega incluye CRUD de contactos, timeline persistido para alta/cambios y actividad de las oportunidades vinculadas. La prueba API/RLS de dos dealers pasó en `bdc_os_local`: listado/detalle, conversación con mensaje, rechazo cross-tenant, alta, duplicado, edición y auditoría. La suite backend `npm run test:local:opportunities` ahora mantiene la cobertura del vínculo: oportunidad asociada al contacto del mismo dealer, vínculo devuelto por el listado y rechazo al intentar asociar el contacto del otro dealer (HTTP 400); pasó 1/1 y limpió los fixtures. El E2E UI de Contactos pasó 1/1 con actividad de oportunidad visible; sus respuestas HTTP son sintéticas y no prueban RLS. No se usaron contactos reales ni Meta; despliegue queda para la etapa final.

### CRM-02 — Bandeja omnicanal (P2)

Modelo de conversación/mensaje, integración de canales ya soportados, estado leído/no leído, asignación, equipo/cola, búsqueda, respuesta con identidad correcta y fallos/reintentos visibles. Aceptación: Messenger/Instagram/WhatsApp conservan canal y dealer, webhooks idempotentes, permisos por tenant y lectura/escritura demostrada en entorno de prueba.

Estado 2026-11-26: CRM-02 cerrado localmente. El backend expone POST tenant-scoped para respuestas, guarda remitente y estado, usa clave idempotente por conversación y envía por el proveedor Meta del dealer. Los rechazos definitivos permiten reintentar con la misma clave; las entregas inciertas quedan bloqueadas para evitar duplicados. La prueba backend en PostgreSQL local cubre dos dealers, remitente, persistencia, clave repetida/conflicto, rechazo/reintento y resultado incierto; el E2E UI verifica estados y persistencia al recargar. No se enviaron mensajes reales durante las pruebas. Falta validación de producción.

### CRM-03 — Pipeline y oportunidades (P2)

Etapas configurables con historial de transición, responsable, valor, próxima acción y vínculo con contacto/conversación; acciones de mover/crear/archivar con permisos. Aceptación: persistencia backend, aislamiento tenant, auditoría y regresión del flujo de calificación existente.

Estado 2026-11-26: CRM-03 cerrado localmente. Además del alcance FE-04, cada dealer puede renombrar y reordenar las cinco etapas existentes; la API persiste próxima acción y fecha, archivado/restauración con soft-delete, y auditoría. Los tableros y las métricas de Inicio excluyen archivadas por defecto. `npm run test:local:opportunities` pasó 1/1 con persistencia y aislamiento de dos dealers, y `npx vitest run src/presentation/features/opportunities/OpportunitiesView.test.tsx` pasó 3/3. La configuración cubre nombres/orden de las cinco etapas existentes; agregar o eliminar claves de etapa no forma parte de este cierre. Producción queda pendiente.

### CRM-04 — Calendario y citas (P2)

Citas ligadas a contacto/oportunidad, disponibilidad, zona horaria del dealer, confirmación/cancelación, recordatorios y estado de atención. Aceptación: reglas de horario explícitas, evitar doble reserva y validar desplazamientos de zona horaria; proveedor externo solo si se define.

Estado 2026-11-26: CRM-04 cerrado localmente. El calendario semanal usa `America/New_York` para el mercado del este de Estados Unidos y permite configurar disponibilidad, crear citas enlazadas a contactos/oportunidades, asignar responsable, guardar detalles y gestionar estados. La API valida horas de atención, DST, solapamientos, pertenencia al dealer y permisos; registra auditoría. Los recordatorios quedan guardados con su hora calculada, pero todavía no se despachan por email/push. Se aplicó la zona a la operación del calendario y a nuevos dealers, sin migrar masivamente las zonas existentes. `APPOINTMENTS_E2E=1 npm run test:local:appointments` pasó 1/1 con dos dealers; `npx vitest run src/presentation/features/calendar/CalendarView.test.tsx` pasó 2/2 y el build frontend pasó. El contenedor frontend local se reconstruyó y recreó. Producción sigue pendiente.

### CRM-05 — Automatizaciones (P3)

Diseñar primero catálogo de disparadores/condiciones/acciones; editor con activación/versionado, ejecución idempotente, scheduler/reintentos, logs y pausa/rollback. Reglas de consentimiento, límites de envío y aislamiento por dealer son requisitos iniciales, no remiendos posteriores.

Estado 2026-11-26: REA CRM-05-A/B terminada para el alcance funcional documentado; la captura autenticada de GHL siguió en solo lectura, sin probar, guardar ni publicar workflows. CRM-05-C implementada localmente con contrato v1 y outbox durable/RLS. CRM-05-D implementada localmente: DSL v1 y validador backend/frontend, API de borradores con revisiones optimistas y aislamiento por dealer, lista y canvas libre con trigger/IF/finales, puertos conectables, movimiento, zoom, minimapa, configuración y validación visible. Se cambió el icono de Automatizaciones a dos nodos conectados. CRM-05-E completada localmente: worker por tenant con UUID-only discovery, claims con lease y scope activo, snapshots, ejecución trigger/IF/final, deduplicación, steps, retry/backoff, dead-letter y RLS. Se probó en Docker con E2E tenant A/B; 11/11 pruebas focalizadas pasaron y el backend quedó healthy. Se completó Wait con reanudación persistida, API autenticada de cancelación/retry/replay e E2E de recuperación y concurrencia. Backend focalizado 13/13 y frontend workflow/canvas 5/5; ambos contenedores están saludables. Publicación continúa deshabilitada y no hay nodos de efecto; esos executors son CRM-05-F. Ambos contenedores locales quedaron healthy en el cierre de CRM-05-D; el backend se recreó de nuevo durante E1. Pasaron previamente 8 unitarias backend, 3 de dominio frontend, 1 de interacción de canvas y 4 E2E backend (workflow, oportunidades, citas y respuestas; 12/12). La suite general de frontend mantiene 12 fallos en `App.test.tsx` por expectativas de textos de inicio y respuestas mock incompletas; el DSL/canvas focalizado pasa. La discrepancia potencial WhatsApp/SMS sigue pendiente de confirmación porque el flujo visto estaba Draft con cero inscripciones. La captura REA de GHL continúa marcada `cleanup_incomplete`; los hallazgos manuales no se presentan como evidencia formal. Siguiente: CRM-05-F, implementar nodos de acción CRM MVP; ver `docs/crm-05-inventario-automatizaciones-rea-2026-11-26.md`.

Estado actualizado 2026-11-27: CRM-05-F está en progreso. Se habilitaron localmente las acciones de cambiar etapa de oportunidad, asignar/quitar asesor en oportunidad y conversación, añadir/quitar tags, actualizar campos allowlist (`displayName`, `preferredLanguage`) y cambiar el estado de una cita. Los executors son tenant-scoped, auditados e idempotentes; las asignaciones aceptan usuarios activos del dealer y los eventos derivados no duplican el efecto. E2E backend valida asignación de conversación/oportunidad, rechazo de asesores de otro dealer, cambio de estado de cita, idempotencia y auditoría. Una falla transitoria inyectada se recupera por retry en cada uno de los seis nodos de acción, con efecto y auditoría únicos. Casos cross-dealer ahora comprueban que citas, contactos, oportunidades y conversaciones ajenos se rechacen sin modificar su registro ni generar auditoría de cambio. En los cinco casos se ejecuta también el endpoint de retry y se confirma que la segunda ejecución mantiene la entidad ajena intacta y no registra auditoría. Los E2E también comprueban idempotencia de cambio de etapa y etiqueta ante eventos repetidos, y recuperación por retry tras una falla transitoria del cambio de etapa. El frontend explica los 16 eventos al seleccionarlos y permite buscar nodos por nombre o descripción. La barra del editor alinea los controles por centro vertical. Build frontend/backend, pruebas backend focalizadas (16/16), frontend (20/20) y E2E Chrome (1/1) pasan; los cinco contenedores locales están healthy. Capturas: `output/evidence/crm-05-f-eventos-y-busqueda-nodos.png`, `output/evidence/crm-05-f-asignar-conversacion.png`, `output/evidence/crm-05-f-asignar-oportunidad.png`. El workflow local `CRM-05-F · Etiquetar contactos nuevos` sigue publicado con `contact.created → añadir “seguimiento crm-05f” → fin`. CRM-05-F aún requiere completar los nodos pendientes (incluido Switch y tareas cuando exista dominio); CRM-05-G/H/I/J también siguen pendientes. Mantener GHL en solo lectura.

Estado actualizado 2026-11-30: se agregó localmente la acción CRM-05-F `conversation.update_read_status` para marcar la conversación del evento como leída/no leída (`read_at`). La UI permite elegir ambos estados y valida que el trigger sea de conversación; el backend la limita al dealer y entidad del evento, registra auditoría solo si cambia el estado y evita generar evento recursivo. E2E local con PostgreSQL sintético verificó aislamiento cross-dealer, retry tras error transitorio, un solo cambio/auditoría y repetición idempotente. Unitarias de dominio backend 17/17, E2E local 1/1, frontend focalizado 14/14 y build frontend/backend pasaron. Chrome local confirmó el nodo y su configuración; la inspección se descartó sin guardar, así que el workflow preexistente no cambió. Los contenedores frontend/backend se recrearon y están healthy; las imágenes locales se derivaron de capas previas guardadas y los `dist` nuevos, pues la caché offline no contenía dependencias para un build completo. Sin cambios productivos, publicaciones ni conexiones externas. Revisión del código actual confirma que Switch ya está soportado por DSL, editor y motor, con pruebas de dominio y E2E; la mención anterior como pendiente estaba desactualizada. Siguiente sub tarea CRM-05-F propuesta: añadir tareas de seguimiento, comenzando por diseñar e implementar la entidad/API tenant-scoped que hoy no existe y luego su nodo visual/executor. CRM-05-F permanece parcial.

**CRM-05-K — Generación asistida por IA para workflows complejos:** implementación y fase local cerradas (2026-12-09). Además del grafo lineal sintético guardado/reabierto como v1 (2026-12-03), el proveedor real produjo una propuesta IF/Switch sintética de 10 nodos/9 conexiones; backend y UI la validaron como borrador transitorio. No se persistió ni publicó la propuesta compleja y no se ejecutó ningún workflow. El flag local quedó apagado y la clave se retiró del contenedor. Validación de producción pendiente. Ver `docs/crm-05-k-workflow-ai-research-2026-12-02.md` y `docs/crm-05-k-prueba-proveedor-real-local-2026-12-03.md`. No cambia el estado parcial de CRM-05-H.

**Prueba adicional IF-OR (2026-12-09):** se amplió el contrato del generador backend para describir `conditions` + `combinator` (`and`/`or`) y exigir puertos `true`/`false`. En Chrome local, el proveedor real generó y el backend validó una propuesta sintética de 5 nodos/4 conexiones con IF-OR; el simulador tomó Verdadero con 1/2 coincidencias y Falso con 0/2. Adaptador 2/2, motor/DSL 25/25 y E2E integrada del worker en Docker local 1/1 pasaron. La propuesta quedó abierta como v0, sin guardar/publicar. Tras la prueba, el backend local quedó healthy con el flag apagado y sin la clave en el contenedor; producción no se tocó.

### CRM-06 — Reportes (P3)

**Cerrado localmente el 2026-12-07.** El backend expone `GET /auth/reports/contacts`, valida membresía y consulta contactos/conversaciones del dealer bajo contexto tenant. Usa días inclusivos en la zona horaria guardada del dealer, comparación con un período previo de igual longitud y serie diaria con días de cero actividad. Filtros: dealer permitido, fechas, canal y responsable. Incluye contactos nuevos, comparación, con conversación, localizables por teléfono/correo, estados de consentimiento, origen manual/Meta, contactos distintos por canal y hasta ocho contactos recientes. El desglose por canal puede superponerse si un contacto conversó en varios canales.

La vista consume exclusivamente este endpoint; no incluye conteos o filas de ejemplo. En Docker local, el E2E creó una conversación fixture y después un contacto sintético mediante `POST /auth/contacts`; reconcilió el cambio del agregado, serie diaria, fuente, consentimiento, canales, filtro por responsable/canal y rechazo cross-dealer (`403`). Fixtures/usuarios/dealers se limpiaron en `finally`. Backend E2E 1/1; build backend correcto; frontend 100/100 (y prueba focalizada final 17/17); build frontend correcto; Chrome sobre la app Docker local mostró datos reales del dealer local y confirmó filtros y geometría uniforme. No se escribió ni probó producción. Para el recorrido centrado en producción, consultar el plan integral enlazado arriba.

### REA-04 — Auditoría de agentes de IA (P2)

**Estado 2026-11-26:** la REA GHL diferencia `Managed Agents 0` en Agent Studio de los agentes configurados en la superficie clásica de Conversation AI. La página Conversation AI permite crear y administrar varios agentes. La captura del usuario y revisión de lectura muestran un agente Messenger con modelo GPT-4.1 seleccionado y una acción API `DealerAdmin - Contexto de conversación Messenger`; su Knowledge Base y MCP no tenían conexiones configuradas. El agente también expone Auto-Pilot, temporización, límites de mensajes, pausa por actividad de asesor, disclaimer y resumen. No se abrió el detalle de la API Call, ni se probó, modificó o publicó ningún agente. La cuenta muestra 2 de 15 espacios de Knowledge Base ocupados; su contenido no se abrió. La galería incluye ejemplos de atención por texto, calificación, reserva y concierge multicanal. El usuario definió una experiencia simple con varios agentes independientes, memoria inyectada desde conversaciones BDC y base de conocimiento opcional. La REA está contrastada estáticamente con el backend; no se hicieron llamadas a modelos ni se conectaron API Calls/MCP como herramientas.

La memoria existente consulta el transcript reciente (8–12 mensajes), hechos activos y objetivos bajo filtros/aislamiento de tenant, dentro del flujo de calificación existente. El adapter OpenAI actual es para extracción estructurada y no es todavía un agente de respuesta libre. No se encontró un módulo de base de conocimiento en el backend inspeccionado. La prueba de modelos OpenAI queda fuera de la auditoría y no se hizo ninguna llamada. La memoria contextual puede reducir respuestas sin sustento, pero no garantizar que el modelo nunca alucine.

### CRM-07 — Asistente Conversacional BDC (P3)

**Estado 2026-12-03:** CRM-07 quedó terminado y validado localmente. El dealer configura nombre, instrucciones, modelo permitido, KB de texto opcional y el único switch del agente. En Bandeja, el agente prepara solo un borrador con memoria de la conversación; cada generación exige confirmar el envío a OpenAI y nunca envía el mensaje. No hay acciones API ni MCP. Pasaron 5/5 pruebas del backend CRM-07, 100/100 pruebas unitarias frontend y 1/1 E2E CRM-07. La app local se probó con OpenAI real y datos sintéticos; el borrador no se guardó ni envió, y se limpió la conversación temporal. Se conserva activo el agente local de prueba y el flag local habilitado; el backend impide habilitarlo en `production`. Producción queda pendiente. Ver `crm-07-asistente-conversacional-bdc.md`. CRM-07 permanece separado de CRM-05.

## Orden sugerido y criterios de cierre

1. REA-01 quedó cerrada para la fase local el 2026-12-07. CAPI-01 sigue en preparación y sus comprobaciones de producción/staging esperan la etapa autorizada; mantener apagado el worker.
2. ADM-07 y ADM-08 llevan el panel actual a un flujo productivo verificable.
3. ADM-09 a ADM-12 cierran decisiones de plataforma/configuración antes de abrir controles sensibles.
4. REA-02, REA-04 y CRM-01/CRM-02/CRM-03/CRM-04 quedaron cerrados localmente; CRM-05-A/B completan la investigación y CRM-05-C/D/E están implementados localmente, con CRM-05-F todavía parcial. CRM-05-K también tiene implementación y validación local documentadas; CRM-05-H sigue parcial. CRM-07 quedó cerrado localmente con sus pruebas unitarias, E2E y validación manual de OpenAI; producción queda pendiente.
5. Cada paquete se cierra con PR/commit sobre las ramas de trabajo existentes, checks acordados, evidencia de aislamiento por dealer y nota de despliegue cuando aplique. No se ha iniciado ninguno de estos paquetes en esta actualización documental.

## Referencias retenidas

Estado 2026-11-30 (continuación CRM-05-F): se implementaron localmente `task.create`, la entidad `crm_tasks` con aislamiento RLS, API autenticada de listado/cambio de estado y la vista Tareas. El nodo configura título, detalle, responsable activo del dealer y vencimiento; el worker enlaza la tarea a la entidad/contacto del evento, usa clave idempotente por run/nodo y audita la creación. Build frontend/backend pasó y la prueba focalizada del editor pasó 15/15. El E2E local pasó 1/1 contra PostgreSQL: publicó y ejecutó el workflow sintético, verificó tarea/dealer/contacto/responsable/vencimiento, listado, cambio a completada y auditoría. No se reiniciaron contenedores. La repetición de esos pasos en la interfaz queda pendiente: CUA no pudo inicializarse y REA/CDP no pudo iniciar, por lo que no se inspeccionó Chrome. CRM-05-F permanece parcial hasta completar la verificación visual.

- REA frontend: `ev_d05cf67a714f8bb694e63b8ae6c62f7af0cdd174e8f79d6ea60ef423ab53bb9f`.
- REA backend `identity`: `ev_7860ac46de26a0756da934ef7cf07e56f96dd93b54b4c29ab410b591a2dd922`.
- REA navegación a ayuda GHL sin inspección de app: `ev_a94501f06763e945d2abaa7057f994fff3429976f8f263287db3352f0ffe29bc`.
- Fuentes confirmadas en repo: frontend `src/presentation/app/App.tsx`, `src/presentation/app/navigation.ts`, `src/presentation/features/admin/`; backend `src/features/identity/presentation/http/identity.routes.ts` y módulos relacionados.

Estado 2026-11-30 (CRM-05-G, reglas + IA verificadas localmente): se agregó `conversation.evaluate_messages` (búsqueda literal parametrizada, dealer/conversación del evento, 1–20 mensajes, ramas true/false; solo conteos y resultado persistidos) y `conversation.classify_intent` con pregunta obligatoria, 1–5 mensajes recientes (hasta 4.000 caracteres), máximo un clasificador por workflow, llamadas al modelo fuera de la transacción de persistencia y salida limitada a `matched`, confianza, conteo y rama. Prompts y logs no guardan ni imprimen el texto. El adaptador OpenAI-compatible respondió HTTP 200 con entrada sintética. E2E backend 20/20 pasó, incluido el clasificador simulado, ramas, límite de mensajes, aislamiento cross-dealer antes de llamar al modelo, publicación bloqueada con IA desactivada y redacción. Frontend dominio/editor 30/30 y build pasaron. En Chrome, ya con IA habilitada solo en el contenedor local temporal, se asignaron dos conversaciones demo sintéticas: la pregunta de financiación tomó la rama true y la comparación de modelos híbridos la rama false; ambas registraron confianza 0.99 y finalizaron sin enviar respuestas. Después se dejó el workflow QA en borrador, se restauraron ambas conversaciones a “Sin asignar”, se recreó backend/frontend y se verificó que ambos están healthy, el switch IA está apagado y la API key no se pasa al contenedor. La activación queda opt-in por entorno; no se habilitó producción.

Estado 2026-11-30 (Automatizaciones: carpetas y búsqueda): REA de solo lectura en GHL confirmó búsqueda superior, creación de carpetas y acción por workflow “Move to folder”. En BDC OS local se implementaron carpetas por dealer, conteos, filtro por nombre sin distinguir mayúsculas, creación de carpeta y reasignación/restauración de workflows. Backend E2E 1/1, pruebas focalizadas frontend 33/33 y builds frontend/backend pasan. Después del E2E se reconstruyeron y recrearon ambos contenedores; Chrome en `localhost:4173` confirmó búsqueda, crear carpeta (conteo 0), mover QA sintético (conteo 1), verlo dentro de la carpeta y devolverlo a “Sin carpeta” (conteo 0). Servicios healthy. La carpeta local `QA carpetas local 2026-11-30 1440` queda vacía como artefacto de la prueba; no se modificó ningún workflow de GHL.

Ajuste visual 2026-11-30: se quitó el filtro lateral “Sin carpeta”, porque la ubicación se muestra en cada fila; el control de carpeta ahora presenta su nombre actual o “Sin carpeta”. Se eliminaron las confirmaciones pasajeras al crear/mover, se compactó la barra de búsqueda y se ordenaron las columnas. Revalidado: frontend 33/33, build correcto, backend E2E 1/1 antes de la comprobación en Chrome; Chrome local probó búsqueda, filtro de carpeta, movimiento y restauración sin aviso, dejando el workflow en “Sin carpeta”.
