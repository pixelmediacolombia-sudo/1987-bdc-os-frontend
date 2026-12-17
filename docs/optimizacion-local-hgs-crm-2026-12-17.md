# HGS CRM: optimización local de seguridad y rendimiento

**Fecha:** 17 de diciembre de 2026. **Alcance:** pila Docker `hgs-crm-perf`, 100 dealers y datos sintéticos, host de 2 CPU/4 GiB con la pila ordinaria detenida durante carga. **Decisión:** rendimiento local aprobado para la candidata principal descrita abajo; ciberseguridad integral pendiente. No se ensayó ni modificó producción y las imágenes nuevas no se promovieron al despliegue ordinario.

## Candidata ensayada

| Servicio | Imagen y digest local | Función y resultado de Scout |
| --- | --- | --- |
| Backend principal | `hgs-crm-backend:core-distroless-candidate` `sha256:4a8ff2bc92d14232bd1bf8d4706010b4748156c8b6c7d7965512f03ccd481b3e` | Node 24 distroless Debian 13 sin FFmpeg, Whisper ni OCR; 0 críticas, 0 altas, 8 bajas. |
| Frontend | `hgs-crm-frontend:core-source-candidate` `sha256:58623746045b75477b79d4a123d269b276d044adbb65259e4155ab5c6e963732` | Nginx Alpine 3.25; 0 alertas. |
| PostgreSQL | `hgs-crm-postgres:patched-local` `sha256:4e49b5535362c2d5bf11c2bab1377ce9e0879e3f8eb31d4c0e913f0efe990fd3` | Debian Trixie; Scout actual: 6 críticas, 37 altas. Clasificación local por componente abajo. |

Backend y frontend corren sin root, con raíz de solo lectura, todas las capacidades retiradas, `no-new-privileges`, límites de PID (256/64) y `/tmp` temporal. `docker inspect` confirmó estas restricciones y los tres servicios sanos. El backend principal rehúsa arrancar si `MEDIA_UNDERSTANDING_ENABLED` no es `false`: activar medios requiere un runtime separado y su propia validación. [Distroless documenta la imagen Node 24 Debian 13 y su ejecutable dedicado](https://github.com/GoogleContainerTools/distroless/blob/main/nodejs/README.md).

## Rendimiento

La instantánea local `perf/results/hgs-crm-baseline-2026-12-17.dump` tiene SHA-256 `131C4E1FB48E930D0FA7F7874AB9A4033B6036068982C85F2BEC004BC6D7793D`: 102 tenants, 84.967 contactos, 116.775 eventos outbox y cero entregas pendientes. Antes de cada corrida se restauró en el volumen Debian aislado, se ejecutó `VACUUM (ANALYZE)` y `CHECKPOINT`, se verificaron los conteos y se esperaron 45 segundos con backend/frontend sanos. [PostgreSQL recomienda `ANALYZE` después de restaurar un dump](https://www.postgresql.org/docs/18/backup-dump.html).

| Misma candidata, `combined_all`, 35/s × 180 s | Respuestas | Checks | p95 global | Mayor p95 por ruta | HTTP inesperados / descartes | Colas al final |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Corrida 1 | 6.401 | 7.636/7.636 | 154,0 ms | Reportes 303,5 ms | 0 / 0 | 0 / 0 |
| Corrida 2 | 6.400 | 7.677/7.677 | 182,1 ms | Reportes 269,0 ms | 0 / 0 | 0 / 0 |

Todos los p95 de rutas interactivas quedaron bajo 500 ms, escrituras/webhooks bajo 1.000 ms y reportes bajo 2.000 ms. En ambas corridas las 100 sesiones de `setup()` se sumaron a las iteraciones de carga. El muestreo de 5 s encontró máximos backend/PostgreSQL de 64,2%/73,9% en la primera y 55,3%/88,4% en la segunda; puede omitir picos cortos. Las seis ventanas de 30 s dieron p95 de 210/112/169/142/159/128 ms y 190/96/168/132/371/137 ms, respectivamente. Los resultados crudos, resúmenes k6 y telemetría están en `perf/results/` (ignorado por Git) bajo `core-distroless-debianpg-load1-2026-12-17` y `core-distroless-debianpg-load2-2026-12-17`.

La investigación conservó las fallas: con PostgreSQL Alpine y backend Alpine, la corrida completa tras `ANALYZE` tuvo p95 global 1,84 s y 12 rutas fuera de umbral. Con PostgreSQL Debian y backend Alpine, una corrida pasó (239,5 ms), pero la repetición tuvo p95 6,82 s y 60 iteraciones descartadas. Otra repetición tras `VACUUM`/`CHECKPOINT` falló con p95 cercano a 6,7 s y un reset HTTP. No se atribuye causalidad general a musl o glibc por estas comparaciones; sí se descarta esa combinación Alpine para el criterio local actual. La restauración inicial sin estadísticas se abortó al alcanzar 400 VU y motivó corregir el protocolo. Los fallos no se usaron como evidencia de aprobación.

La aprobación de rendimiento se limita a esta mezcla, estos 100 dealers, el host reservado y tres minutos. No predice capacidad en OCI ni ante picos más largos.

## Seguridad verificada sobre la misma candidata

- Backend: 367/368 pruebas aprobadas, cero fallas; la única omisión es el caso de FFmpeg, no aplicable al runtime principal sin medios. El lanzador detiene frontend/backend durante la suite para evitar que workers de la pila alteren fixtures, y los reinicia al terminar.
- Frontend: 125/125 unitarias; lint sin errores, con avisos React preexistentes. Chrome sobre la candidata: 50/50 E2E. El primer intento Chrome fue bloqueado por permisos del sandbox para Docker y loopback; la repetición autorizada pasó.
- RLS: 7/7 con dos tenants sintéticos. Matriz HTTP: 15 rutas de lectura y 6 mutaciones cruzadas con 403/404 según contrato; además, anónimo, Admin, token de lectura, firma Meta, límites, encabezados y entrada literal. Simulación: 10 mutaciones entre dealers bloqueadas y dos búsquedas SQL literales confinadas. Sesiones vencidas y revocadas: 401.
- Cuota concurrente: 150 solicitudes reales a `/backend/api/v1/contacts` con un token QA efímero dieron 120 respuestas 200 y 30 respuestas 429 en una ventana de PostgreSQL; contador final 120. Rotar el token invalidó inmediatamente el secreto anterior. El primer borrador del guion apuntó al fallback HTML de la SPA y se corrigió antes de aceptar el resultado.
- Búsqueda de seis patrones de credenciales sintéticas en logs del backend final: cero coincidencias. Esto es una comprobación acotada, no auditoría integral de logs.

### Clasificación de alertas de imágenes locales

El SARIF de PostgreSQL sobre el digest exacto contiene 4 críticas y 33 altas de Go stdlib en `gosu`, 2 críticas y 1 alta de Perl, y 3 altas de krb5. El SHA-256 de `/usr/local/bin/gosu` es `b1892636c281590f34bc63c1118f058cd9de66c4ea463772e3909672d8b302ac`; `govulncheck -mode=binary` actualizado encontró **0 vulnerabilidades en símbolos llamados** (3 en paquetes importados y 61 en módulos requeridos, sin llamadas detectadas). No equivale a ausencia absoluta de riesgo; debe repetirse si cambia el binario.

Las dos críticas de Perl afectan `Module::Load` al recibir nombres de módulos controlados; la imagen local no instala `plperl.so`, `pg_extension` solo contiene `plpgsql`, `pgcrypto` y `pg_stat_statements`, y no había proceso Perl. Las tres altas de krb5 requieren KDC o configuración Kerberos; no hay proceso KDC ni reglas `gss`/`sspi` en `pg_hba_file_rules` (solo `scram-sha-256` y `trust`). La clasificación de **no alcanzable en esta configuración local** deberá revisarse si se incorporan PL/Perl, GSS/Kerberos u otros ejecutables. [Debian: Module::Load 151128](https://security-tracker.debian.org/tracker/CVE-2026-151128), [151129](https://security-tracker.debian.org/tracker/CVE-2026-151129), [krb5 144713](https://security-tracker.debian.org/tracker/CVE-2026-144713) y [137717](https://security-tracker.debian.org/tracker/CVE-2026-137717).

Redis local conserva una alta de BusyBox en `wget` al reanudar una descarga FTP; este contenedor solo usa shell para crear la configuración y ejecuta `redis-server`/`redis-cli`, sin `wget` ni FTP. [CVE oficial](https://www.cve.org/CVERecord?id=CVE-2026-124747). Mailpit, receptor SMTP sintético no incluido en el runtime de entrega, tiene una alta de Scout para `gomarkdown` versión `0.0.0-20261210...`; [Go sitúa las versiones afectadas antes de `0.0.0-20230922105210...`](https://pkg.go.dev/vuln/GO-2023-2074), por lo que la coincidencia de rango `>=0` es falsa para esa versión. El receptor sintético de webhooks no tuvo alertas en su digest actual.

## Pendiente para seguridad integral

1. **Medios (P0):** validar con datos sintéticos el contrato, URL, autenticación y credenciales reales por dealer; repetir SSRF con DNS cambiante, redirecciones y archivos hostiles; construir y escanear un runtime multimedia separado antes de activar la bandera. La prueba FFmpeg no se puede omitir para esa entrega.
2. **Autorización completa (P0):** ampliar la matriz a todos los métodos, recursos, campos, roles e IDs anidados de cada módulo. Las 15 lecturas y 6 escrituras nuevas mejoran cobertura, pero no son el 100% del inventario.
3. **Resiliencia y auditoría (P1):** probar caídas prolongadas de las colas restantes con dos dealers, conciliar reintentos/deduplicación y revisar de extremo a extremo actor, dealer, correlación y ausencia de secretos. El receptor sintético saliente ya había recuperado una caída de 45 s en la sesión anterior; no acredita las demás colas.
4. **Producción:** revisar la clasificación de alertas con la configuración real y validar por separado TLS, secretos, cookies, capacidad OCI y rollback. Ninguno de esos entornos se probó aquí.

**Puerta de QA:** rendimiento local de la candidata principal sí cumple dos corridas del mismo digest; la aprobación conjunta de ciberseguridad y rendimiento sigue **pendiente** por los casos anteriores. No se redujeron umbrales ni se sustituyeron controles para lograr las mediciones.
