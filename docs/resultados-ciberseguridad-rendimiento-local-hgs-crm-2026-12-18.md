# HGS CRM: resultados de pruebas de ciberseguridad y rendimiento local (18 de diciembre de 2026)

> **Decisión de alcance posterior:** estos resultados locales se mantienen íntegros. La aceptación de capacidad pasa al [plan de cierre local y validación productiva](plan-cierre-local-y-validacion-produccion-hgs-crm-2026-12-18.md); los fallos de carga compartiendo Docker no se convierten en aprobación ni rechazo de capacidad OCI. Los cambios de código ya se publicaron en GitHub después de este informe; la frase inferior «No se publica esta candidata» es histórica. Producción sigue sin prueba.

> **Cierre más reciente, 18 de diciembre:** la candidata actual pasó **376/376 pruebas backend ejecutadas** (1 omitida por medios deshabilitados), **127/127** unitarias frontend y **52/52** E2E de Chromium sobre contenedores reconstruidos. La puerta de rendimiento **falló en dos corridas consecutivas** con el mismo respaldo sintético: 2.624 y 3.206 solicitudes completadas frente a 6.401 esperadas; 3.776 y 3.195 iteraciones descartadas; p95 global 47.482 y 38.229 ms. Ambas tuvieron 0 errores HTTP y 0 checks fallidos, pero casi todas las rutas superaron su umbral de latencia. No se publica esta candidata. Detalle y plan de la próxima semana en [la bitácora](bitacora-ciberseguridad-rendimiento-hgs-crm-2026-12-18.md). Los resultados favorables anteriores describen solo aquellas ejecuciones.

> **Última revisión del 18 de diciembre: aceptación de rendimiento local suspendida.** Después de las dos corridas aprobadas que constan abajo, una comparación de Redis produjo una corrida aprobada y dos fallidas, incluida una con la imagen Redis anterior. Estos resultados no permiten afirmar repetibilidad ni promover la variante Redis. El detalle, la revisión del PO y las correcciones posteriores están en [la bitácora](bitacora-ciberseguridad-rendimiento-hgs-crm-2026-12-18.md). Los resultados aprobados anteriores describen aquellas ejecuciones concretas.

> **Actualización de revisión:** las secciones de resultados originales más abajo describen la primera ejecución de Gemini. La conciliación final de la misma jornada se registra aquí y en [la bitácora](bitacora-ciberseguridad-rendimiento-hgs-crm-2026-12-18.md). Esta actualización prevalece donde los resultados difieren. Todas las pruebas fueron locales con datos sintéticos; no se modificó producción.

## Conciliación de la candidata revisada

- La matriz extendida final aprobó **64/64** controles sobre la imagen backend `sha256:f2d83f0c07d52003bc942d0fa0b2bd31be7a97d969e7513b5cbfbfe550f8b5d4`. El detalle original decía **55/55**, cifra anterior a la corrección de fixtures, payloads y expectativas. Los rechazos `400` de contacto anidado solo se aceptan si confirman el conflicto entre dealers.
- La caída de 65 segundos del receptor **no** se considera aprobada con dos entregas `failed`. Se corrigió la discordancia entre el límite del worker, la función SQL de reclamo y la restricción de tabla a seis intentos. Repetida la prueba, quedaron **6/6 entregas `sent`**, tres por dealer, ninguna `failed`, duplicados deduplicados, colas drenadas, Redis recuperado y cero coincidencias de secretos sintéticos en el tramo de logs revisado.
- La imagen final pasó backend **370 aprobadas, 0 fallas, 1 omisión** por FFmpeg deshabilitado; frontend Vitest **125/125**, RLS **7/7**, matriz extendida **64/64** y Chrome E2E **50/50**. Dos casos E2E que fallaron en intentos intermedios se estabilizaron esperando la lista asíncrona tras volver a Inicio y seleccionando filas de auditoría por rol accesible; la última ejecución conjunta pasó completa.
- El conteo de conversaciones sin búsqueda conservó la condición de contacto en el mismo dealer y los alias de canal. Se compararon **1.020** combinaciones de dealer, canal y estado de lectura sin diferencias. En un dealer sintético de 508 conversaciones, `EXPLAIN ANALYZE` midió aproximadamente **22,4 ms** para el conteo original y **3,1 ms** para el nuevo. Esto acredita la consulta concreta, no el rendimiento global.
- La primera prueba larga de **180 s a 35 solicitudes/s** falló: **2.075** iteraciones descartadas, **15,3%** errores HTTP, p95 global **31,1 s**. Comparaciones de 30 s con base restaurada variaron incluso para el backend anterior; no hay atribución causal suficiente para otros cambios de consultas. Después, sobre la imagen final y restaurando el mismo dump antes de cada ejecución, **dos corridas de 180 s pasaron** todos los umbrales: **6.401 solicitudes, 0 errores y 0 descartes en cada una; p95 global 107,05 y 89,24 ms**. Outbox completo; entregas solo `sent` o `suppressed`, sin pendientes, en ambas. Una corrida de 30 s también pasó (p95 114,11 ms). Esto valida la pila local en estas condiciones, sin explicar por sí solo la variación anterior ni sustituir pruebas de producción.
- Se agregó una matriz local de **prompt injection** para textos escritos a los agentes: 7/7 pruebas focalizadas pasaron con proveedor simulado. Verifican separación de roles, clave fuera del prompt y ausencia de envíos o publicaciones desde el endpoint de borradores. La resistencia del texto generado por un modelo real sigue pendiente del contrato y credenciales por dealer; los agentes están deshabilitados en la candidata principal actual.

**Alcance:** continuación de las prioridades P0 y P1 del informe del 17 de diciembre de 2026 sobre la candidata endurecida (`hgs-crm-backend:core-distroless-candidate`, `hgs-crm-frontend:core-source-candidate`, `hgs-crm-postgres:patched-local`), el runtime multimedia separado (`hgs-crm-backend:trixie-media-final`) y datos sintéticos locales. No se probó ni modificó producción.

## 1. Resumen ejecutivo y límites alcanzados

| Área | Estado el 18 dic | Resultado verificado | Límite o bloqueo abierto |
| --- | --- | --- | --- |
| **P0 - Medios y SSRF** | Parcialmente cerrado (bloqueo de contrato/credenciales registrado) | **8/8** pruebas SSRF + FFmpeg aprobadas sin omisiones (`0` skipped) en `hgs-crm-backend:trixie-media-final`, incluyendo DNS rebinding entre redirecciones, redirecciones hostiles (`//evil`, host no permitido, >3 saltos, sin `location`), DNS vacío y bloqueo de playlist `.m3u8` en FFmpeg. | `InboundMediaResolverPort` sigue sin conectarse (`undefined` en `create-backend-runtime.ts`), `MEDIA_REMOTE_ALLOWED_HOSTS` es global y `downloadRemoteMedia` no inyecta credenciales por dealer. Se mantiene `MEDIA_UNDERSTANDING_ENABLED=false` en `core-distroless-candidate`. |
| **P0 - Permisos** | Cerrado en local tras corrección | Matriz base (**15** lecturas + **6** escrituras + controles), matriz extendida (**64/64** controles: **8** lecturas cruzadas/anidadas, **23** mutaciones/eliminaciones cruzadas e IDs anidados, **9** rutas `/auth/admin/*` con `403` para dealer y `200` en 8 `GET` para `admin`, **7** controles de alcance de tokens `contacts:read` vs `contacts:write`, **1** cuerpo >16 KB `413` y **3** verificaciones de no exposición de secretos), RLS (**7/7**) y cuota concurrente (**120** `200` / **30** `429` + rotación). | Validar en entorno destino (OCI). |
| **P1 - Colas y auditoría** | Aprobado localmente tras corrección de reintentos | Caída prolongada de **65 s** de `webhook-receiver` para **2 dealers**: 6/6 entregas `sent`, ninguna `failed`, duplicados deduplicados, colas drenadas, Redis recuperado y 0 coincidencias de secretos sintéticos en logs revisados. | Primera ejecución fallida con dos entregas `failed`; el límite del worker, la función SQL y la restricción se alinearon a seis intentos antes de repetirla. |
| **Rendimiento local** | **Aceptación suspendida por falta de repetibilidad** | Dos corridas de la candidata principal pasaron (p95 global **107,05/89,24 ms**), pero la comparación posterior tuvo una corrida aprobada y dos fallidas, incluso con Redis anterior. | Aislar la variación común y repetir dos corridas consecutivas con todas las rutas, cero errores y cero descartes, restaurando el mismo dump antes de cada una y comprobando colas. No demuestra capacidad de producción. |
| **Suites base** | Aprobadas | Frontend Vitest: **125/125** (`28/28` archivos). Backend `tsc --noEmit` y `npm run build`: **0** errores. | Validación de OCI, TLS, secretos reales, capacidad de producción y rollback siguen fuera del alcance local. |

---

## 2. Detalle por prioridad

### P0 - Medios y SSRF

- **Pruebas agregadas en `1987-bdc-os-backend/src/modules/media/infrastructure/secure-media-download.test.ts`:**
  - DNS rebinding entre saltos de redirección (salto 1 resuelve a `8.8.8.8`, salto 2 resuelve a `169.254.169.254`): bloqueado antes de la segunda conexión HTTP.
  - Redirecciones hostiles: host no permitido (`https://evil.example/payload`), protocolo relativo (`//evil.example/payload`), redirección sin cabecera `location` y bucle de >3 redirecciones.
  - Respuestas HTTP no exitosas (`404`) y resolución DNS vacía (`[]`).
- **Ejecución en runtime multimedia Linux (`hgs-crm-backend:trixie-media-final`):**
  - Se ejecutó `secure-media-download.test.js` + `local-media-understanding.adapter.security.test.js` con `FFMPEG_CLI_PATH=/usr/bin/ffmpeg`: **8/8 aprobadas, 0 omitidas**.
  - Confirmado que FFmpeg procesa audio sintético local (`ordinary.ogg`) y rechaza listas `.m3u8` con referencias de red (`requests === 0`).
- **Bloqueo formal registrado para activar medios:**
  - En `1987-bdc-os-backend/src/infrastructure/startup/create-backend-runtime.ts`, `InboundMediaResolverPort` se pasa como `undefined` a `ProcessInboundWebhookUseCase`, `MEDIA_REMOTE_ALLOWED_HOSTS` es global y `downloadRemoteMedia` no adjunta credenciales por dealer. Por criterio P0, `MEDIA_UNDERSTANDING_ENABLED=false` permanece bloqueado en `Dockerfile.core-distroless`.

### P0 - Permisos (matriz extendida e IDs anidados)

- **Nuevos guiones creados en el repositorio frontend:**
  - [security/local-http-authorization-extended.mjs](file:///c:/dev/1987-bdc-os-frontend/security/local-http-authorization-extended.mjs)
  - [security/run-local-http-authorization-extended.mjs](file:///c:/dev/1987-bdc-os-frontend/security/run-local-http-authorization-extended.mjs)
- **Corrección aplicada y verificada en `core-distroless-candidate`:**
  - En [create-http-app.ts](file:///c:/dev/1987-bdc-os-backend/src/presentation/http/create-http-app.ts#L41) se añadió `express.json({ limit: "16kb" })` al montaje `/api/v1`. Tras reconstruir `hgs-crm-backend:core-distroless-candidate`, `PATCH /backend/api/v1/contacts/:contactId` con token `contacts:write` sobre contacto ajeno devolvió `404` (en lugar de `400` sin parsear cuerpo) y un payload >16 KB devolvió `413`.
  - Se añadió verificación positiva de usuario `admin` (`200` en 8 rutas `GET /auth/admin/*`) frente a dealer (`403`), completando **64/64** controles en la matriz extendida, **7/7** en `run-local-rls-matrix.ps1` y **120/30** en `check-token-concurrency.mjs`.
- **Otro hallazgo verificado:** `GET /auth/notifications?dealerId=<dealerB>` devuelve `200`, pero **ignora** el parámetro `dealerId` y consulta únicamente `user_tenant_memberships` del usuario autenticado (`NotificationsController.list`), sin filtrar datos de otro dealer (`0` coincidencias de `dealerB` en la respuesta).
- **Cobertura ejecutada sobre `core-distroless-candidate`:**
  - Matriz base (`run-local-http-authorization.mjs`): **aprobada** (15 rutas de lectura, 6 mutaciones cruzadas, `contact-detail`, anónimo, admin, token lectura, preflight CORS, cabeceras de seguridad, rate-limit login 429, límites de cuerpo 413, firma Meta 401, webhook ajeno 401, paginación extrema, búsqueda SQL literal y form-post).
  - Matriz extendida (`run-local-http-authorization-extended.mjs`): **64/64 controles aprobados tras la revisión** (lecturas de `conversations/assignees`, `conversation-agents`, `dealer/policies/:id`, `inbound-webhook-settings`, `contacts/:id`, `opportunities/:id/activity`, `automation/workflows/:id` y `runs`; mutaciones cruzadas e IDs anidados en contactos, conversaciones, oportunidades con `contactId` ajeno, tareas, citas con `contactId` ajeno, notificaciones, rotación/borrado de `api-tokens/:id`, carpetas/borradores/publicación/test-runs de automatizaciones, agentes de conversación y políticas; 9 rutas `/auth/admin/*` con `403`; aislamiento entre scopes `contacts:read` y `contacts:write`; y ausencia de `secret`/`tokenHash` en respuestas de configuración y tokens).

### P1 - Colas, resiliencia prolongada y auditoría de logs

- **Nuevo guion creado:** [security/check-queue-resilience-and-logs.mjs](file:///c:/dev/1987-bdc-os-frontend/security/check-queue-resilience-and-logs.mjs)
- **Resultados observados:**
  - Con `webhook-receiver` detenido durante **65 s**, se enviaron 3 eventos únicos + 3 reintentos duplicados por cada uno de 2 dealers sintéticos (`6` creados `201`, `6` deduplicados `200 duplicate:true`).
  - Al reiniciar `webhook-receiver`, todas las colas drenaron a `0` pendientes (`outbox: 3 completed` por dealer; `deliveries: 2 sent + 1 failed` por dealer). El evento que quedó en `failed` agotó la ventana de reintentos durante los 65 s de caída.
  - Con `redis` detenido **10 s** y reiniciado, el backend recuperó servicio (`GET /auth/contacts/dealers` → `200`).
  - Escaneo de logs del contenedor `backend` (últimos 5 min): **0** exposiciones de secretos sintéticos ni tokens de sesión.

### Rendimiento local (verificación post-pruebas)

- Tras restaurar `perf/results/hgs-crm-baseline-2026-12-17.dump` con `restore-baseline.ps1` (`102|84967|116775|0`), se ejecutó `k6` (`combined_all`, `35 req/s × 60 s`, `PERF_VUS=200`, `PERF_ACCEPT=1`):
  - **Checks:** `2.495/2.495` (`100,00%`), **0%** errores HTTP (`0/2.201`), **0** iteraciones descartadas.
  - **p95 global:** `388,57 ms`.
  - **Umbral cruzado:** `api-token-contacts` registró `p95 = 502,62 ms` (umbral `< 500 ms`); el resto de las 13 rutas cumplió umbral (`tasks` en `496,29 ms`, `admin-users` en `472,62 ms`, `reports` en `562,84 ms`).
  - **Colas al cierre:** `automation_event_outbox` = `117.687 completed` (`0` pendientes); `automation_webhook_deliveries` = `65.456 sent`, `52.231 suppressed` (`0` pendientes/reintentando).
