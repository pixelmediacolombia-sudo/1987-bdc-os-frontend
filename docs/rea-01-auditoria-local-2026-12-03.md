# REA-01: ampliación de auditoría local

**Fecha:** 3 de diciembre de 2026  
**Alcance:** entorno local; no se accedió a producción ni se usaron datos reales.

## Método

Se ejecutó `e2e/rea-01-audit.spec.ts` en Chromium contra el contenedor frontend local en `127.0.0.1:4173`. Las respuestas de autenticación y API fueron sintéticas y no se enviaron solicitudes fuera de loopback: el fixture `e2e/fixtures.ts` bloquea otros orígenes HTTP(S). Se reconstruyó y recreó solo el servicio frontend local, que quedó saludable. Esto es evidencia de Playwright local; no es evidencia de la herramienta REA ni sustituye una validación en producción.

## Resultado

| Escenario | Resultado observado |
| --- | --- |
| La sesión ya está vencida al iniciar la aplicación (`401`) | La aplicación muestra el login y no monta el shell autenticado. |
| El servicio de sesión falla temporalmente (`503`) | El login muestra un mensaje de conexión recuperable. |
| El directorio Admin falla (`503`) y luego responde (`200`) | Se muestra el error con “Reintentar”; al reintentar, carga el estado vacío correctamente. |
| Una llamada de contactos devuelve `401` con el shell ya abierto | Corregido localmente: se invalida el estado autenticado, se intenta cerrar la sesión en backend, desaparece el shell y se muestra el login con el mensaje “Tu sesión expiró. Inicia sesión nuevamente.” |
| El dealer tiene guardada la sección Admin en `sessionStorage` | Se normaliza a Inicio y la navegación de Admin no aparece para el dealer. |

**Ejecución:** 5 escenarios aprobados con Playwright/Chromium, incluida la regresión del `401` durante la sesión.

**Revalidación local:** el 7 de diciembre de 2026 se repitieron los cinco escenarios con Playwright y Chrome contra `http://127.0.0.1:4173/`; pasaron 5/5. El fixture abortó solicitudes HTTP(S) fuera de `localhost`, `127.0.0.1` y `::1`. La sesión/API de cada caso permaneció simulada; no se consultó backend productivo ni se usaron datos reales. La evidencia nueva está fechada `2026-12-07`.

## Evidencia local

- `output/evidence/rea-01-sesion-expirada-local-2026-12-07.png`
- `output/evidence/rea-01-error-servicio-sesion-local-2026-12-07.png`
- `output/evidence/rea-01-error-admin-local-2026-12-07.png`
- `output/evidence/rea-01-401-durante-sesion-dealer-local-2026-12-07.png`
- `output/evidence/rea-01-navegacion-dealer-local-2026-12-07.png`

## Estado

REA-01 queda completada para el alcance local de expiración, errores recuperables, navegación por rol y manejo de `401` durante la sesión. La validación de sesiones y permisos en producción permanece pendiente y fuera de esta etapa.

## Trazabilidad de observaciones

| Observación | Endpoint/capa local | Código contrastado |
| --- | --- | --- |
| Sesión vencida al iniciar y error temporal de sesión | `GET /backend/auth/session` | `src/presentation/app/App.tsx` (bootstrap y estado de autenticación); `src/infrastructure/auth/http-auth-repository.ts` (401 frente a errores de conexión). |
| Directorio Admin devuelve 503 y luego se recupera | `GET /backend/auth/admin/dealers` | `src/presentation/app/App.tsx` (carga, error y reintento del directorio). |
| Contactos devuelve 401 dentro de la sesión; se invalida el shell y se solicita logout | `GET /backend/auth/contacts`, seguido de `POST /backend/auth/logout` | `src/infrastructure/http/http-client.ts` (handler global de 401); `src/presentation/app/App.tsx` (limpieza de estado y retorno a login). |
| Un dealer no conserva la sección Admin en almacenamiento de sesión | Sin llamada adicional para la sección; sesión simulada por `GET /backend/auth/session` | `src/presentation/app/App.tsx` (`activeSectionFor`, `navigationFor` y validación de rol); `e2e/rea-01-audit.spec.ts`. |

La revalidación usa este test focalizado; cubre respuestas simuladas y no sustituye la autorización del backend real: `e2e/rea-01-audit.spec.ts`.

## Pendiente para producción

No se validaron sesiones reales, permisos del backend desplegado ni respuestas de proveedores en producción. Mantener REA-01 de producción pendiente y, cuando corresponda, confirmar el cierre de sesión ante `401` y los límites de rol desde el backend.
