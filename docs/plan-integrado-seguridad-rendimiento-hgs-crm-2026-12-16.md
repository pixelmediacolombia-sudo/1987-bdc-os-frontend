# HGS CRM: plan integrado de seguridad y rendimiento

> **Actualización del 18 de diciembre:** la puerta de capacidad local de este documento es histórica y fue sustituida por el [plan de cierre local y validación productiva](plan-cierre-local-y-validacion-produccion-hgs-crm-2026-12-18.md). Se conservan los resultados como evidencia diagnóstica; la capacidad y la configuración reales se aceptarán en producción.

**Fecha:** 16 de diciembre de 2026. **Decisión de QA:** la entrega se acepta solo cuando **ambas áreas pasan sobre el mismo commit, los mismos digest de imágenes y la misma configuración**. Un resultado parcial no aprueba la entrega. Se mantiene el alcance local sintético; producción requiere su propia validación.

## Qué muestran los datos actuales

La corrida aprobada del 15 de diciembre, con el host reservado, entregó 6.401 respuestas, cero fallos y descartes y p95 global de 336 ms. La corrida del 16 con backend protegido y PostgreSQL parcheado entregó 6.388 respuestas, cero fallos de HTTP y 13 iteraciones descartadas; p95 global de 953 ms y varias rutas fuera de umbral. La comparación no es causal: además de las imágenes cambió el volumen de datos sintéticos y no se capturó una serie continua de recursos en ambas corridas. El deterioro afectó casi todas las rutas (p95 entre 1,6 y 3,7 veces el anterior), incluso rutas que no usan el adaptador de medios.

Tres corridas diagnósticas A–B–A de 30 segundos, a 35 iteraciones/s y con el mismo PostgreSQL parcheado, dieron:

| Backend | Respuestas | p95 global | Errores HTTP | Descartes |
| --- | ---: | ---: | ---: | ---: |
| Nuevo, primera corrida | 1.151 | 154 ms | 0 | 0 |
| Anterior | 1.150 | 282 ms | 0 | 0 |
| Nuevo, segunda corrida | 1.151 | 159 ms | 0 | 0 |

El ensayo corto **no mostró que el cambio de seguridad ralentizara por sí mismo las rutas**, pero no acreditaba sostenibilidad de tres minutos. La descarga de medios está deshabilitada en la pila de rendimiento, así que su nueva validación no se ejecuta en esas solicitudes. Una segunda corrida de tres minutos sobre la imagen final volvió a fallar: 6.401 respuestas, cero errores HTTP y descartes, pero p95 global de 747 ms y nueve rutas interactivas fuera de 500 ms. El p95 por ventanas sucesivas de 30 s fue 383, 285, 576, 1.049, 519 y 1.079 ms: hay ráfagas tardías, no una latencia alta constante desde el inicio. Las estadísticas acumuladas de PostgreSQL muestran consultas de contactos y directorio con medias de 51 y 88 ms, y sondeos frecuentes de workers; no permiten atribuir aún las ráfagas a una consulta concreta. La evidencia completa está en el [informe del día](resultados-ciberseguridad-local-hgs-crm-2026-12-16.md).

La prueba decisiva adicional fue de **tres minutos con el backend anterior y la misma PostgreSQL parcheada**: 6.401 respuestas, cero errores y descartes, p95 global de **225 ms** y todos los umbrales de ruta aprobados. Eso cambia la prioridad: el backend/imagen nuevos son la primera variable a aislar; el parche PostgreSQL por sí solo no explica el fallo. Las imágenes comparten el binario Node v24.24.0 y las versiones comprobadas de libc, OpenSSL, FFmpeg y Mbed Crypto. Como la base no se restauró entre corridas y el host puede variar, aún no se puede asignar una causa exacta al código de medios, Dockerfile u otro proceso.

## Prioridad y método

1. **P0: conservar controles y congelar una base comparable.** No revertir la barrera SSRF para conseguir mejores tiempos ni promover Bookworm/Trixie/PostgreSQL al entorno ordinario mientras haya alertas altas/críticas aplicables. Tomar una instantánea de la base sintética y restaurar la misma instantánea antes de comparar variantes; fijar 100 dealers, credenciales, mezcla k6, tasa y configuración. Identificar commit, digest y tamaño de tablas en cada corrida. Detener la otra pila HGS y no ejecutar builds, escáneres o E2E simultáneos.
2. **P0: aislar la regresión del backend nuevo.** Con una instantánea fija y el mismo host, alternar backend anterior/nuevo durante tres minutos completos. Comparar `dist`, dependencias, variables de entorno, procesos iniciados e imagen final; Node y los paquetes principales comprobados ya coinciden. Instrumentar CPU, event loop, pool, `pg_stat_statements` y colas durante las ráfagas. La prueba corta no sirve como puerta de aceptación.
3. **P1: comprobar factores secundarios.** Solo si la repetición fija no atribuye el problema, comparar PostgreSQL anterior/parcheado y el efecto de volumen de datos/workers por separado, siempre con la misma instantánea y dos corridas concordantes. Si ambos backend se degradan, investigar base/host; si solo el nuevo se degrada, perfilar el proceso nuevo antes de tocar SQL. Guardar reportes sin inferir causalidad de una sola corrida.
4. **P1: corregir el componente medido y repetir seguridad.** Optimizar consulta, índice, pool, límites de worker o asignación de recursos solo después de identificar el cuello. Verificar que el cambio no altere permisos, resultados SQL ni orden. Repetir RLS, matriz HTTP, aislamiento entre dealers, webhooks, sesiones y pruebas de medios sobre la imagen reconstruida.
5. **P1: cerrar cobertura de seguridad y de interfaz.** Completar permisos por módulo/método/rol, logs y auditoría, recuperación prolongada de colas y triage de alertas de imágenes. Hacer configurable el destino de los E2E que hoy fijan `127.0.0.1:4173` para ejecutarlos sobre la candidata sintética; la corrida 50/50 en la pila ordinaria no sustituye esa comprobación. Cualquier prueba aplicable omitida o bloqueada mantiene el estado pendiente.
6. **P2: simplificar el despliegue cuando haya mediciones.** Si FFmpeg, Whisper y OCR aumentan riesgo o consumo del servidor interactivo, evaluar un worker de medios separado con red y recursos limitados. Mantener las credenciales y el contrato real por dealer en los flujos definitivos. Medir seguridad y capacidad del diseño antes de adoptarlo.

## Puerta de aceptación: 100% de los criterios aplicables

- **Seguridad:** cero cruces entre dealers, cero bypass de rol/scope, cero secretos expuestos, pruebas de RLS/HTTP/sesión/webhook/medios y recuperación aplicables aprobadas, suites completas sin fallas y ninguna omisión aplicable. Cada alerta crítica/alta debe corregirse o cerrarse con evidencia de no aplicabilidad para el binario y ruta reales. Un escaneo sin alerta no basta por sí solo.
- **Rendimiento:** sobre el **mismo digest aprobado por seguridad**, dos corridas completas de 35 solicitudes/s durante tres minutos, con el host reservado y la instantánea fijada, deben lograr 100% de checks, cero respuestas inesperadas y cero iteraciones descartadas; cada p95 por ruta debe cumplir el umbral existente (<500 ms interactivo, <1.000 ms escrituras/webhooks, <2.000 ms reportes). Las colas deben drenar y no debe haber mezcla de dealers. No se reducen umbrales para declarar éxito.
- **Integración:** repetir compilación y suites backend/frontend, E2E contra la candidata local, matrices de seguridad y carga tras **el último cambio**. Registrar la configuración exacta y restaurar la pila ordinaria. Hasta que todas estas condiciones se cumplan, la decisión es **no aprobar seguridad local ni promover imágenes nuevas**.

El alcance de producción, incluyendo TLS, cookies efectivas, secretos y capacidad OCI, se valida aparte antes de desplegar.

Los casos y acciones por frente están en el [backlog de ciberseguridad](backlog-ciberseguridad-local-hgs-crm-2026-12-16.md) y el [backlog de rendimiento](backlog-rendimiento-local-hgs-crm-2026-12-16.md). El [informe del 16](resultados-ciberseguridad-local-hgs-crm-2026-12-16.md) contiene los resultados y límites de cada medición.
