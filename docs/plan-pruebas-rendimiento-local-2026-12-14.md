# HGS CRM: análisis y plan de pruebas de rendimiento local

> **Actualización del 18 de diciembre:** este protocolo local queda como diagnóstico reproducible, sin puerta de aceptación de capacidad. La decisión vigente y el procedimiento para medir OCI están en el [plan de cierre local y validación productiva](plan-cierre-local-y-validacion-produccion-hgs-crm-2026-12-18.md).

**Fecha:** 2026-12-14
**Estado al 14 de diciembre:** ensayos locales en curso. El protocolo y los resultados parciales están en [resultados-pruebas-rendimiento-local-2026-12-14.md](resultados-pruebas-rendimiento-local-2026-12-14.md). **Actualización del 15 de diciembre:** [cierre local](cierre-rendimiento-local-2026-12-15.md) con dos repeticiones aprobadas a 35 solicitudes/s y 100 dealers sintéticos, reservando el host para la pila de rendimiento.

## Objetivo y criterio de cierre

Determinar cuántas solicitudes simultáneas y cuántas solicitudes por segundo sostiene HGS CRM con muchos dealers y usuarios, en una configuración y un conjunto de datos definidos. Mediremos latencia, errores, integridad, colas y recuperación. Encontrar el punto de ruptura es parte del diagnóstico; **la carga aprobada será la mayor que cumpla todos los criterios**, repetida después de cada corrección. No se marcará la prueba como 100 % hasta que también pasen todas las suites del proyecto tras la última modificación.

El resultado local no será una promesa de capacidad en producción: CPU, memoria, red, almacenamiento y configuración de OCI pueden ser distintos. La fase de producción tendrá su propia validación controlada.

## Lo que muestra el código actual

| Área | Evidencia en el repositorio | Riesgo que se medirá |
| --- | --- | --- |
| Entrada HTTP | `compose.yaml` publica Nginx en `127.0.0.1:4173` y el backend en `127.0.0.1:3000`; `nginx.conf.template` envía `/auth` y `/backend` al backend. | Distinguir costo del proxy, archivos estáticos y API. |
| Proceso y base de datos | El backend arranca un servidor Node/Express en `src/main.ts`; `src/infrastructure/database/postgres-pool.ts` fija `max: 10`, espera de conexión de 10 s e inactividad de 30 s. Las transacciones tenant-scoped toman una conexión y ejecutan `BEGIN`/`COMMIT`. | Cola en el pool, tiempos de espera, transacciones largas y saturación de PostgreSQL. |
| Trabajo en segundo plano | `src/infrastructure/startup/create-backend-runtime.ts` inicia automatizaciones, entrega de mensajes/webhooks y recordatorios en el mismo proceso. En `compose.yaml` la automatización sondea cada segundo y los recordatorios están habilitados. | Competencia por CPU y conexiones; crecimiento y drenaje de colas bajo ráfagas. |
| Directorio global | `src/features/identity/presentation/http/routes/route-helpers.ts` consulta dealers y luego obtiene datos por dealer en un recorrido secuencial. | Latencia creciente con 10, 100 y muchos dealers. |
| Contactos y bandeja | Los listados hacen conteo y consulta paginada, con búsqueda `ILIKE`, agregaciones/joins y `OFFSET`; el límite de página es 100. | Búsqueda y páginas profundas cuando aumentan contactos y conversaciones. |
| Reportes | `src/features/reports/presentation/http/contact-reports.controller.ts` ejecuta varias agregaciones y admite ventanas de hasta 366 días. | Consultas costosas simultáneas y contención con operaciones normales. |
| Tokens API | `src/features/identity/presentation/http/routes/controllers/api-access-tokens.controller.ts` limita a 120 usos/minuto por token y actualiza su uso en base de datos en cada petición. | `429` esperado al exceder la cuota; posible contención de una fila con un token compartido. La capacidad global requiere varios tokens de prueba. |
| Salud | `/health` responde sin comprobar la capacidad de PostgreSQL ni Redis. | Un `200` de salud no demuestra que los flujos del CRM funcionen bajo carga. |

Antes de optimizar una consulta se obtendrá su plan con `EXPLAIN (ANALYZE, BUFFERS)` en la base aislada y con datos representativos. Se comprobarán los índices existentes; el análisis no presupone que falten.

## Entorno y datos seguros

1. Crear una **pila de rendimiento separada** con puertos, nombres de contenedor, red y volumen PostgreSQL propios. El `compose.yaml` ordinario usa nombres fijos y un volumen externo; cambiar solo `-p` no lo aísla. Nunca ejecutar la carga contra la base local de trabajo ni contra producción.
2. Fijar SHA de frontend y backend, imágenes, versiones de Node/PostgreSQL/Redis, límites de CPU y RAM, hardware, fecha, tamaño de datos y variables de workers. Mantener los mismos recursos entre corridas comparables. Deshabilitar proveedores externos y usar receptores locales; no enviar mensajes reales.
3. Generar fixtures deterministas de varios dealers, usuarios, sesiones, tokens **nuevos de carga**, contactos, conversaciones, mensajes, oportunidades, citas, automatizaciones y eventos. Conservar tamaños pequeño, medio y grande, incluyendo distribución desigual entre dealers. El token local «QA Chrome local 2026-12-14» permanece intacto y activo según la decisión del usuario.
4. Separar el generador de carga del backend cuando sea posible; si comparte host, medir también su CPU para no atribuirle su saturación al CRM. Documentar cómo reproducir y retirar la pila y sus fixtures aislados.

## Escenarios

| Escenario | Qué medir |
| --- | --- |
| Referencia | Nginx estático, `/health`, una lectura API sin carga y una navegación completa. Sirve para separar capas; no define la capacidad del CRM. |
| Lecturas de operación | Inicio/dashboard, contactos, bandeja, oportunidades y calendario. Simular sesiones de varios dealers y una mezcla de navegación real, no solo una URL. |
| Búsqueda y reportes | Búsquedas comunes y sin coincidencias, primeras y últimas páginas, reportes de 30 y 366 días, filtros combinados. |
| Escrituras independientes | Alta/edición de contactos, oportunidades, tareas y citas con recursos distintos. Reconciliar conteos y auditoría. |
| Colisiones y límites | Edición simultánea del mismo recurso, solicitudes con un mismo token, y con muchos tokens. Separar conflictos y `429` esperados de fallas del servidor. |
| Administración | Directorio y usuarios globales con distintos números de dealers; comparar crecimiento de latencia por tamaño. |
| Eventos y workers | Ráfagas de webhooks locales, reglas, mensajes, entregas y recordatorios mientras hay tráfico interactivo; medir retraso, duplicados y drenaje. |
| Recuperación | Reducir la carga tras alcanzar un límite; comprobar que latencia, pool y colas vuelvan al nivel normal sin reinicios ni pérdida de datos. |

Para medir simultaneidad, ejecutar series de usuarios virtuales concurrentes (por ejemplo 1, 5, 10, 20, 50, 100 y 200, ajustadas al primer resultado) y, por separado, tasas de llegada crecientes en solicitudes/s. Una tasa de llegada abierta evita que el generador disminuya involuntariamente el tráfico cuando el servidor se vuelve lento. Cada nivel tendrá calentamiento, ventana estable y enfriamiento; repetir al menos tres veces los niveles cercanos a la capacidad elegida. Detener la escalada si aparecen errores graves, pérdida de integridad, saturación sostenida o riesgo de agotar el equipo. **Ninguno de esos números de ejemplo es una capacidad ya demostrada.**

Herramienta propuesta: k6 con escenarios [`constant-arrival-rate`](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/constant-arrival-rate/) y [`ramping-arrival-rate`](https://grafana.com/docs/k6/latest/using-k6/scenarios/executors/ramping-arrival-rate/), más usuarios virtuales de concurrencia fija. Registrar sus [umbrales](https://grafana.com/docs/k6/latest/using-k6/thresholds/) y [`dropped_iterations`](https://grafana.com/docs/k6/latest/using-k6/scenarios/concepts/dropped-iterations/). Si hay iteraciones descartadas, comprobar primero si faltan usuarios virtuales o capacidad en el generador.

## Observabilidad y aceptación

Guardar por ruta y por dealer: tasa ofrecida/completada, concurrencia, p50/p95/p99, errores por código, timeouts y peticiones descartadas. En paralelo capturar [`docker stats`](https://docs.docker.com/reference/cli/docker/container/stats/), reinicios, memoria/CPU del proceso, uso y espera del pool, sesiones/consultas lentas de PostgreSQL, Redis, profundidad y edad de colas, y retraso del event loop. `pg_stat_statements` se puede habilitar **solo en la pila aislada** para atribuir tiempo a consultas. Las métricas de Node/pool que hoy no se exponen requieren instrumentación antes de declarar un diagnóstico concluyente.

Los umbrales numéricos finales se fijarán **antes de ejecutar el ensayo de aceptación**, con el equipo y el caso de uso previstos. Como propuesta inicial para calibrar: p95 de lecturas interactivas ≤ 500 ms, p95 de escrituras ≤ 1 s y p95 de reportes ≤ 2 s en la carga elegida; cero errores 5xx inesperados, cero pérdidas o filtraciones entre tenants, cero duplicados no permitidos, cero iteraciones descartadas, sin reinicios ni crecimiento indefinido de memoria/colas, y drenaje de trabajos dentro de una ventana acordada. Ajustar estos objetivos con la línea base y dejar el cambio por escrito **antes** de volver a medir; no mover el umbral a posteriori para dar la prueba por aprobada. Un `429` de cuota y un conflicto previsto se evalúan en su escenario específico, no como 5xx.

La capacidad se reportará como **N usuarios simultáneos y R solicitudes/s sostenidas para una mezcla y un volumen de datos concretos**, con intervalos de latencia, recursos usados y punto de ruptura. Un único número de RPS sin esa información no es aceptable.

## Ciclo de diagnóstico, corrección y regresión

1. Medir línea base, escalones y punto de degradación; guardar resultados crudos y un resumen. Identificar si el límite es el generador, Nginx, Node, pool, SQL, Redis o workers.
2. Corregir la causa demostrada: por ejemplo, reducir el trabajo secuencial por dealer, optimizar consultas e índices, limitar o cachear reportes, separar workers, ajustar pool y capacidad de PostgreSQL de forma coordinada, o aplicar colas/backpressure. No aumentar ciegamente `max: 10`: más conexiones pueden empeorar PostgreSQL. Conservar RLS, aislamiento, idempotencia, auditoría y cuotas.
3. Reconstruir y recrear el contenedor afectado, repetir exactamente el escenario que falló y la mezcla completa con igual hardware/dataset; comparar p95/p99, errores, uso de recursos y punto de ruptura. Reconciliar datos y limpiar fixtures.
4. **Después de la última alteración**, ejecutar todas las verificaciones del proyecto: frontend `npm run lint`, `npm test`, `npm run build` y `npm run test:e2e`; backend `npm run typecheck`, `npm run build` y el inventario completo de pruebas unitarias, integración y E2E locales (incluidos scripts `test:*` aplicables). Ejecutar las suites que comparten fixtures/DB en secuencia o en pilas aisladas; habilitar sus banderas locales y verificar que ninguna acceda a proveedores reales. Finalmente probar los recorridos principales por Nginx/Chrome y revisar logs y salud de todos los contenedores. Registrar cualquier prueba omitida con motivo; una omisión impide declarar cobertura total.
5. Si alguna suite o criterio falla, reparar, repetir su ensayo y **volver a correr todas las suites** tras la corrección final. Solo entonces marcar rendimiento local como aprobado. La prueba local de ciberseguridad tendrá un cierre independiente antes de pasar a producción.

## Evidencia de cierre

Archivar commit/imagen, configuración, semillas y conteos de fixtures, scripts, resultados k6, métricas de sistema/SQL/colas, hallazgos, cambios hechos y comparación antes/después. Añadir una tabla por escenario con **aprobado, fallido o pendiente**, latencias, RPS/concurrencia sostenida y motivo. El informe final debe decir explícitamente qué límites no se alcanzaron y qué queda para la fase de producción.
