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

## Avance de conciliación al 7 de diciembre de 2026

La evidencia histórica de solo lectura del 24 de noviembre quedó documentada en [`meta-capi-reconciliacion-tenants-2026-11-24.md`](meta-capi-reconciliacion-tenants-2026-11-24.md): cruza diez ubicaciones con diez tenants y deja una ruta legacy sin dealer confirmado. El cruce usa IDs de ubicación corregidos; no equivale a una verificación actual ni confirma que las credenciales antiguas estén habilitadas para enviar.

La auditoría local del 3 de diciembre observó 35 rutas visibles bajo el rol runtime `bdc`, frente a las cero rutas informadas en producción en la auditoría histórica. Esto reduce el problema local a una diferencia de estado/entorno o contexto de permisos; la causa productiva aún no está identificada. No es seguro deducirla desde la consulta local ni desde un conteo directo sujeto a RLS.

**Siguiente tramo de CAPI-01:**

1. Repetir en producción, en modo de solo lectura y con contexto administrativo correcto, el listado de rutas, tenants y banderas. Registrar conteos y resultados booleanos, nunca valores de tokens.
2. Reconciliar los siete alias históricos con tenant y dataset usando una fuente autorizada actual; marcar credenciales o datasets compartidos y cualquier ambigüedad sin inferir desde nombres comerciales.
3. Resolver la diferencia de `list_qualification_signal_dealers()` en producción. No cambiar su función/RLS hasta documentar el contexto que devuelve cero.
4. Preparar una propuesta de migración cifrada por tenant y validación en staging con un dataset de prueba. Mantener desactivados worker y flags productivos; no enviar eventos hasta completar permisos, staging y autorización explícita.

Este avance es documental y de análisis local. En esta sesión no había conexión a Render ni a la base productiva, por lo que no se reconsultó producción ni se modificó configuración externa.
