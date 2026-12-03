# CAPI-01: auditoría local

**Fecha:** 3 de diciembre de 2026  
**Alcance:** Docker/PostgreSQL local y pruebas sin salida a Meta. No se consultó ni modificó producción.

## Resultado

La base local tiene 35 tenants y 35 rutas de procesamiento. Ninguno tiene CAPI habilitado, dataset configurado, token cifrado ni la señal de calificación activa. Bajo el rol runtime `bdc`, `list_qualification_signal_dealers()` devuelve las 35 rutas. La bandera efectiva `QUALIFICATION_SIGNAL_ENABLED` del backend Docker está en `false`.

El `.env` del backend apunta a una base productiva, por lo que no se cargó para las verificaciones. No contiene nombres locales `META_CAPI_*` ni `QUALIFICATION_SIGNAL_ENABLED`. No se imprimieron ni consultaron valores de credenciales.

## Validaciones

- Build backend (`npm run build`): correcto.
- Pruebas focalizadas CAPI, repositorio y migración: **5/5 aprobadas**. Cubren aislamiento de credenciales cifradas por tenant, detección de credenciales compartidas sin exponer valores, bloqueo cuando el tenant no tiene habilitada la señal, aislamiento RLS y permisos de la función de rutas.
- PostgreSQL local: 35 rutas visibles desde la función también bajo el rol runtime.
- Worker local: desactivado.

## Límite y continuidad

La configuración local está vacía, así que no permite reconciliar los pares históricos de Render con tenants y datasets. Esa conciliación, la lectura de configuración productiva y cualquier activación quedan pendientes para producción. No se copió ninguna credencial, no se habilitó el worker y no se enviaron eventos CAPI.
