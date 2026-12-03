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

## Evidencia local

- `output/evidence/rea-01-sesion-expirada-local-2026-12-03.png`
- `output/evidence/rea-01-error-servicio-sesion-local-2026-12-03.png`
- `output/evidence/rea-01-error-admin-local-2026-12-03.png`
- `output/evidence/rea-01-401-durante-sesion-dealer-local-2026-12-03.png`
- `output/evidence/rea-01-navegacion-dealer-local-2026-12-03.png`

## Pendiente para producción

No se validaron sesiones reales, permisos del backend desplegado ni respuestas de proveedores en producción. Mantener REA-01 de producción pendiente y, cuando corresponda, confirmar el cierre de sesión ante `401` y los límites de rol desde el backend.
