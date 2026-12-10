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

## Revalidación local del 9 de diciembre de 2026

Se comprobó el stack Docker local `hgs-crm`: frontend, backend, receptor webhook, Redis y Postgres aparecieron saludables. La consulta se dirigió explícitamente al contenedor `hgs-crm-postgres-local`, base `bdc_os_local`; no se inspeccionó la configuración de conexión del backend ni se leyeron valores de tokens.

| Comprobación agregada | Resultado local |
|---|---:|
| Tenants | 42 |
| Rutas de `list_qualification_signal_dealers()` | 42 bajo `bdc_local` y bajo el rol runtime `bdc` |
| `qualification_signal_enabled=true` | 0 |
| `meta_capi_enabled=true` | 0 |
| Dataset configurado | 0 |
| Token cifrado presente | 0 |
| Worker CAPI del backend local | Deshabilitado |

El conteo local cambió de 35 (auditoría del 3 de diciembre) a 42. La función devuelve el mismo total bajo los roles local administrativo y runtime, pero esta observación no identifica cuándo ni por qué cambió la base, y no explica el resultado cero histórico de producción.

La implementación versionada de `list_qualification_signal_dealers()` delega en `list_tenant_route_ids()`, que enumera el registro completo `tenant_processing_routes`; no filtra por `qualification_signal_enabled` ni por `meta_capi_enabled`. Por eso, cero banderas CAPI locales no reducen el conteo de rutas. El cero histórico de producción debe revisarse contra el contenido del registro y la versión/propietario/grants de las funciones desplegadas; el código local acota esas posibilidades, pero no prueba cuál ocurrió en producción.

En el backend se ejecutaron `npm run build` y la suite sintética `capi-tenant-reconciliation.test.ts`: build correcto y 2/2 pruebas aprobadas. Los tests sustituyen el proveedor de Meta, usan tenants, datasets y tokens ficticios, y verifican aislamiento por tenant, detección de credenciales compartidas y ausencia de secretos en logs; no hicieron llamadas de red.

Al momento de esa revalidación local no se modificaron credenciales, banderas ni datos, ni se accedió a staging o producción. La sesión de Render entonces disponible autenticó en `My Workspace`, que no muestra servicios; por eso esa revisión no pudo hacer consultas externas. La verificación productiva posterior del 9 de diciembre se registra a continuación.

## Verificación de solo lectura en producción del 9 de diciembre de 2026

Con la sesión correcta de Chrome se verificó el servicio PostgreSQL `bdc-os-prod` del proyecto `1987 BDC OS` en Render. Desde el shell del backend se confirmó únicamente el destino de conexión (base `bdc_os_prod`, host del servicio `dpg-da2c1r1t0dsc738tj4eg-a`) y se consultó con el rol runtime `bdc_runtime`; no se imprimió la URL ni valores de credenciales. La transacción se ejecutó en modo `READ ONLY` y terminó con `ROLLBACK`.

`list_qualification_signal_dealers()` devolvió 11 rutas bajo ese rol. Sus UUID coinciden con los diez tenants identificados en la matriz histórica y la ruta legacy que continúa sin dealer confirmado. Esto no reproduce el conteo cero de la revisión histórica; la diferencia de contexto/fecha queda acotada, pero su causa exacta sigue sin determinarse.

Se revisaron campos de configuración por tenant con contexto de tenant y sin leer valores de tokens:

| Comprobación agregada en producción | Resultado |
|---|---:|
| Rutas visibles | 11 |
| `qualification_signal_enabled=true` | 1 |
| `meta_capi_enabled=true` | 0 |
| Dataset configurado | 0 |
| Token cifrado presente | 0 |

La única ruta con `qualification_signal_enabled=true` corresponde al UUID `d5ea58ce-8bd2-4794-9407-a0778ad29493` (`Country Club` según la matriz histórica); CAPI sigue deshabilitado para esa ruta porque `meta_capi_enabled=false`, y no tiene dataset ni token cifrado. Esta consulta no modificó datos, permisos, flags ni worker, y no envió eventos. El estado operativo actual del worker no se comprobó en esta consulta.

Esta verificación posterior corrige el párrafo de la revalidación local que indicaba que no había acceso al workspace correcto y que la verificación externa seguía pendiente. Se mantiene pendiente explicar el resultado cero histórico.

### Estado adicional del servicio y la red

En el proceso desplegado de `1987-bdc-os`, `QUALIFICATION_SIGNAL_ENABLED=false`; no apareció una bandera separada `WORKER` o `META_CAPI_ENABLED` en el entorno del proceso. Sí aparecen nombres de variables antiguas `META_CAPI_TOKEN_*` y `META_CAPI_DATASET_*`, pero no se leyeron sus valores. Con la bandera global apagada y las flags/datasets/credenciales tenant en cero, no se activó ningún flujo ni se enviaron eventos; la ejecución interna del worker no se inspeccionó directamente.

La base `bdc-os-prod` figura `available`. Render muestra `0.0.0.0/0` con descripción `everywhere` como regla de entrada en la propia base, el entorno Production y el workspace. Solo se observó la configuración: no se cambió ninguna regla. Antes de restringirla hay que confirmar el camino de conexión y la necesidad de accesos administrativos externos.

## Propuesta para restringir acceso público a PostgreSQL

### Inventario observado

- El backend y `bdc-os-prod` están ambos en Virginia. El proceso usa `DATABASE_URL` y `DATABASE_MIGRATION_URL` con el host `dpg-da2c1r1t0dsc738tj4eg-a.virginia-postgres.render.com`; se comparó solo el host, sin mostrar credenciales. El dashboard identifica como host interno `dpg-da2c1r1t0dsc738tj4eg-a`. El host FQDN actual es la ruta externa, por lo que el backend hoy depende de que el acceso público esté permitido.
- `env.config.ts` exige `DATABASE_MIGRATION_URL` en producción y `src/main.ts` la usa para inicializar el esquema con un rol distinto. `render.yaml` declara `DATABASE_URL`, pero no `DATABASE_MIGRATION_URL`; ambas variables sí están presentes en el proceso desplegado y sus hosts coinciden. Hay que mover **las dos** a la Internal Database URL; cambiar solo `DATABASE_URL` dejaría las migraciones usando el endpoint externo.
- El backend declara `PGSSL=true`; el pool Node habilita SSL sin validar CA, compatible con el TLS opcional de la ruta interna de Render.
- El proyecto muestra frontend, backend y Redis; no aparece un worker separado. La bandera global CAPI está apagada. En la tabla de credenciales del dashboard se veían 0 conexiones abiertas en las dos credenciales por defecto al momento de la revisión. Eso no descarta uso externo esporádico desde una laptop, CI, BI o una herramienta como DBeaver/psql.
- Las reglas workspace, Production y PostgreSQL muestran `0.0.0.0/0`. Render aplica los niveles como una intersección: una IP debe estar permitida en todos los niveles aplicables. Las reglas de entrada pública no afectan comunicación privada entre servicios de Render.

### Cambio recomendado, en dos fases

1. En `1987-bdc-os` actualizar `DATABASE_URL` **y** `DATABASE_MIGRATION_URL` usando la Internal Database URL copiada de `bdc-os-prod`, conservando credenciales y base sin exponerlas. Reiniciar/redeploy y comprobar `/health`, lectura de base y acceso normal al CRM. La ruta interna es viable por región y evita depender de la allowlist pública; el reinicio podría causar una interrupción breve.
2. Una vez confirmada esa conexión, retirar el `0.0.0.0/0` **solo en la regla propia de `bdc-os-prod`** y dejar vacía su allowlist pública. Esto bloquea conexiones externas a esta base, pero mantiene la conexión privada del backend. Dejar las reglas amplias de workspace y Production como están evita afectar otros recursos y el tráfico público del CRM.

Si hay una herramienta externa legítima que deba conservar acceso, no vaciar la allowlist: reemplazar la regla de PostgreSQL por el `/32` estático de la VPN/oficina aprobada. Ese rango todavía no está identificado. No recomiendo trasladar un `/32` al workspace o al entorno, porque sus reglas tienen un alcance mayor que esta base.

**Estado:** propuesta preparada y aplazada por solicitud del usuario; no se cambiaron URLs, credenciales, reglas, servicios ni bases. El usuario confirmó que usa DBeaver y la captura muestra `bdc_os_prod` mediante el host público de Render. El usuario ejecutó `SELECT inet_client_addr()` y PostgreSQL devolvió una dirección del rango privado `10/8`; no se usó para la allowlist porque no identifica una IP pública de salida verificable. No hacer cambios de red hasta retomar este tema y definir una vía estable para conservar el acceso externo de DBeaver.
