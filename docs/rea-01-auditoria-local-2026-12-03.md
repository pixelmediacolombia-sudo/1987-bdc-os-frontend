# REA-01: ampliación de auditoría local

**Fecha:** 3 de diciembre de 2026  
**Alcance:** entorno local; no se accedió a producción ni se usaron datos reales.

## Método

Se ejecutó `e2e/rea-01-audit.spec.ts` en Chromium contra la aplicación local. Las respuestas de autenticación y API fueron sintéticas y no se enviaron solicitudes fuera de loopback: el fixture `e2e/fixtures.ts` bloquea otros orígenes HTTP(S). Esto es evidencia de Playwright local; no es evidencia de la herramienta REA ni sustituye una validación en producción.

## Resultado

| Escenario | Resultado observado |
| --- | --- |
| La sesión ya está vencida al iniciar la aplicación (`401`) | La aplicación muestra el login y no monta el shell autenticado. |
| El servicio de sesión falla temporalmente (`503`) | El login muestra un mensaje de conexión recuperable. |
| El directorio Admin falla (`503`) y luego responde (`200`) | Se muestra el error con “Reintentar”; al reintentar, carga el estado vacío correctamente. |
| Una llamada de contactos devuelve `401` con el shell ya abierto | El shell permanece visible y Contactos muestra un error con “Reintentar”. El reintento `200` recupera la vista, pero la aplicación no cierra la sesión ni vuelve al login. Este es el hallazgo para revisar: una sesión vencida durante el uso no fuerza una nueva autenticación. |
| El dealer tiene guardada la sección Admin en `sessionStorage` | Se normaliza a Inicio y la navegación de Admin no aparece para el dealer. |

**Ejecución:** 5 escenarios aprobados con Playwright/Chromium.

## Evidencia local

- `output/evidence/rea-01-sesion-expirada-local-2026-12-03.png`
- `output/evidence/rea-01-error-servicio-sesion-local-2026-12-03.png`
- `output/evidence/rea-01-error-admin-local-2026-12-03.png`
- `output/evidence/rea-01-401-durante-sesion-dealer-local-2026-12-03.png`
- `output/evidence/rea-01-navegacion-dealer-local-2026-12-03.png`

## Pendiente para producción

No se validaron sesiones reales, permisos del backend desplegado ni respuestas de proveedores en producción. Mantener REA-01 de producción pendiente y, cuando corresponda, confirmar que un `401` durante una sesión invalida el estado autenticado y devuelve al usuario al login, además de comprobar los límites de rol desde el backend.
