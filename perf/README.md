# Rendimiento local de HGS CRM

> **Puerta de repetibilidad:** antes de aceptar una variante a 35 req/s durante 180 s, restaurar el mismo dump y ejecutar dos corridas independientes. `./perf/check-repeatability.ps1 -Summaries @('perf/results/corrida-1.json','perf/results/corrida-2.json')` exige las 6.401 solicitudes esperadas, todas las rutas y umbrales, cero errores, checks fallidos e iteraciones descartadas. Revisar las colas después de cada corrida. La comparación del 18 de diciembre falló incluso con Redis anterior; la aceptación local permanece suspendida.

Los comandos se ejecutan desde `1987-bdc-os-frontend` en PowerShell. La pila `hgs-crm-perf` tiene red, volumen y puertos propios. `perf/results/` guarda datos crudos y está ignorado por Git. El protocolo y la aceptación están en `docs/plan-pruebas-rendimiento-local-2026-12-14.md`; los resultados están en `docs/resultados-pruebas-rendimiento-local-2026-12-14.md`.

## Candidata principal endurecida (17 de diciembre)

Esta variante local usa Node 24 distroless sobre glibc en el backend principal, sin herramientas multimedia porque `MEDIA_UNDERSTANDING_ENABLED=false`. Usa frontend Alpine, PostgreSQL Debian parcheado y restricciones de proceso. La comparación con PostgreSQL Alpine y con un backend Node Alpine incumplió los umbrales; los detalles están en `docs/optimizacion-local-hgs-crm-2026-12-17.md`. Construir las imágenes desde el código fuente; los Dockerfile ordinarios siguen siendo la opción predeterminada:

```powershell
docker build -f ../1987-bdc-os-backend/Dockerfile.core-distroless -t hgs-crm-backend:core-distroless-candidate ../1987-bdc-os-backend
docker build -f Dockerfile.core -t hgs-crm-frontend:core-source-candidate .
docker build -f docker/postgres/Dockerfile.patched -t hgs-crm-postgres:patched-local docker/postgres
$files = @('perf/compose.yaml','perf/compose.postgres-debian-compare.yaml','perf/compose.backend-core-distroless.yaml','perf/compose.frontend-alpine.yaml','perf/compose.hardened-core.yaml')
$composeArgs = @('compose'); foreach ($file in $files) { $composeArgs += @('-f', $file) }
docker @composeArgs up -d --no-build
```

Para repetir sobre los datos congelados del 17 de diciembre, se necesita la copia local ignorada por Git `perf/results/hgs-crm-baseline-2026-12-17.dump` con SHA-256 `131C4E1FB48E930D0FA7F7874AB9A4033B6036068982C85F2BEC004BC6D7793D`. Ejecutar `./perf/restore-baseline.ps1 -ComposeFiles $files` antes de **cada** corrida. El script detiene frontend y backend, restaura solo `bdc_os_perf` en el volumen aislado seleccionado, ejecuta `VACUUM (ANALYZE)` y `CHECKPOINT`, verifica los conteos, reinicia ambos servicios y deja 45 segundos para estabilizarlos. La restauración sin estadísticas del planificador produjo planes lentos y descartes en k6. No usar este script sobre datos que se quieran conservar.

El backend principal rechaza el arranque si se intenta activar medios. Su prueba de FFmpeg queda omitida en esa imagen y debe ejecutarse por separado sobre un runtime multimedia antes de habilitar la función.

La suite backend en esta imagen usa el ejecutable Node de su `ENTRYPOINT` y detiene temporalmente frontend/backend para que los workers no alteren los fixtures:

```powershell
.\security\run-full-backend-candidate.ps1 -ComposeFiles $files -UseImageTests -ImageNodeEntrypoint
.\security\run-local-rls-matrix.ps1 -ComposeFiles $files -ImageNodeEntrypoint
node security/run-local-http-authorization.mjs
node security/check-token-concurrency.mjs
```

## Preparar imágenes y datos

Se necesitan Docker, k6 como imagen `grafana/k6:latest`, Node y los repositorios frontend/backend como carpetas hermanas. La imagen backend base `1987-bdc-os-backend:local` se construye con el Dockerfile del backend si no existe. Para probar cambios de TypeScript sin reconstruir sus dependencias grandes:

Antes de iniciar cualquier Compose local, ejecutar `& .\security\setup-local-redis-auth.ps1` desde la raíz del frontend. Crea la credencial de Redis en `.env` y `perf/.env` si falta; ambos archivos están ignorados por Git. Redis rechaza clientes sin credenciales.

```powershell
npm --prefix ../1987-bdc-os-backend run build
New-Item -ItemType Directory -Force perf/build-context | Out-Null
Copy-Item ../1987-bdc-os-backend/dist perf/build-context/dist -Recurse -Force
docker build -f perf/Dockerfile.backend -t 1987-bdc-os-backend:perf-candidate perf/build-context
docker compose -f perf/compose.yaml up -d --build
docker compose -f perf/compose.yaml ps
```

En un directorio de trabajo reutilizado, sustituir el contenido de `perf/build-context/dist` antes de copiar para evitar JS compilado obsoleto. El `bootstrap.sql` solo crea las tablas base; el backend aplica sus migraciones al iniciar. Tras verlo `healthy`, sembrar los 100 dealers:

```powershell
Get-Content perf/seed.sql -Raw | docker compose -f perf/compose.yaml exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -v first=1 -v last=100 -v contacts=200
Get-Content perf/seed-secondary.sql -Raw | docker compose -f perf/compose.yaml exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1
Get-Content perf/seed-meta.sql -Raw | docker compose -f perf/compose.yaml exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1
$env:PERF_WEBHOOK_DEALERS='100'
node perf/setup-webhooks.mjs
```

Las semillas son idempotentes para sus filas deterministas. `seed-secondary.sql` fija disponibilidad 09:00–18:00 en los dealers sintéticos para medir citas. Los eventos de prueba crean datos adicionales; una repetición comparable requiere registrar los nuevos conteos o usar un volumen aislado recién creado.

## Ejecutar y comprobar

### E2E en Chrome sobre la candidata

Con la pila `perf/compose.yaml` sana, ejecutar desde la raíz:

```powershell
$env:BDC_E2E_TARGET='perf'
$env:BDC_PLAYWRIGHT_CHANNEL='chrome'
npm run test:e2e
```

El destino `perf` usa frontend `127.0.0.1:4473`, backend `127.0.0.1:4300`, base `bdc_os_perf` y Mailpit `127.0.0.1:48025`. Sin `BDC_E2E_TARGET`, la suite usa la pila ordinaria. `BDC_FRONTEND_URL`, `BDC_BACKEND_URL`, `BDC_MAILPIT_URL` y `BDC_INVITE_ORIGIN` permiten ajustar puertos locales; se rechazan destinos fuera de loopback. La expectativa del borrador de agentes sigue la bandera de cada pila y se puede ajustar con `BDC_E2E_AGENTS_ENABLED=0` o `1`.

Los E2E que escriben datos crean y eliminan registros QA en la base seleccionada. Ejecutarlos fuera de la ventana de carga para no alterar las mediciones.

Ejemplo de mezcla abierta de 35 solicitudes/s durante tres minutos, repartida al azar entre 100 dealers. `PERF_ACCEPT=1` activa los umbrales automáticos por ruta descritos en el plan; las corridas de 40, 45 y 50 solicitudes/s los incumplieron en este host:

```powershell
docker run --rm --network hgs-crm-perf_default -v "${PWD}/perf:/perf" -e PERF_MODE=combined_all -e PERF_BASE=http://backend:3000 -e PERF_DEALERS=100 -e PERF_RATE=35 -e PERF_DURATION=180s -e PERF_VUS=200 -e PERF_ACCEPT=1 grafana/k6:latest run --out json=/perf/results/mi-corrida.ndjson --summary-export=/perf/results/mi-corrida.json /perf/load.js
node perf/analyze.mjs perf/results/mi-corrida.ndjson
```

`PERF_MODE` también acepta `health`, `static`, `mixed`, `admin`, `admin-users`, `admin-audit`, `contacts`, `conversations`, `opportunities`, `tasks`, `appointments`, `search`, `search-deep`, `reports`, `report-year`, `writes`, `opportunities-write`, `appointments-write`, `tokens`, `webhooks`, `meta` y `combined_all`. `PERF_EXECUTOR=vus` selecciona usuarios concurrentes fijos (`PERF_VUS`, `PERF_THINK_SECONDS`). Las altas de citas usan `PERF_SLOT_OFFSET` para reservar franjas únicas; asignar un valor nuevo en corridas sucesivas evita conflictos entre corridas.

Inspeccionar estados duraderos después de cada carga, además del resumen k6:

```powershell
docker compose -f perf/compose.yaml exec -T postgres psql -U bdc_local -d bdc_os_perf -c "SELECT status,count(*) FROM public.automation_event_outbox GROUP BY status; SELECT status,count(*) FROM public.automation_runs GROUP BY status; SELECT status,count(*) FROM public.automation_webhook_deliveries GROUP BY status;"
docker stats --no-stream hgs-crm-perf-backend-1 hgs-crm-perf-postgres-1
```

La prueba de idempotencia se ejecuta con `node perf/check-webhook-idempotency.mjs`; la cuota de un token sintético, con `node perf/check-token-quota.mjs`; y el conflicto esperado de citas, con `node perf/check-appointment-conflict.mjs`. Para repetir la caída del receptor local, detener únicamente `webhook-receiver` dentro de esta pila, enviar eventos, reiniciarlo y conciliar que las entregas vuelvan a `sent`. La carga debe terminar con cero errores inesperados, cero iteraciones descartadas y sin colas acumuladas. Un p95 favorable de ACK no demuestra que el flujo asíncrono completó.

La prueba de recuperación del 17 de diciembre usó `docker compose -f perf/compose.yaml stop webhook-receiver`, luego `PERF_MODE=webhooks`, `PERF_DEALERS=2`, `PERF_RATE=2`, `PERF_DURATION=10s`, `PERF_VUS=10` en el comando k6 anterior, esperó 45 s y reactivó con `docker compose -f perf/compose.yaml start webhook-receiver`. Se consultó `automation_webhook_deliveries` por `created_at` y se verificaron `status`, `attempts`, dealers y eventos únicos; el receptor expone `/deliveries` solo con `x-bdc-config-secret` para comprobar claves de idempotencia. Reiniciar el receptor en `finally` si falla el comando intermedio. Su estado es volátil y solo permite conciliar los eventos recibidos desde el último arranque.
