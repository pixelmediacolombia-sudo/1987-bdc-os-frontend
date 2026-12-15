# HGS CRM: resultados de rendimiento local

**Fecha:** 2026-12-14
**Estado al 14 de diciembre:** en curso; rendimiento local **no aprobado**. **Actualización del 15 de diciembre:** [cierre local para 35 solicitudes/s y 100 dealers sintéticos](cierre-rendimiento-local-2026-12-15.md), con dos repeticiones aprobadas al reservar el host para la pila de rendimiento. Una nueva corrida posterior a la redacción defensiva de logs volvió a aprobar en host reservado; las corridas con ambas pilas activas fallaron. La prueba de ciberseguridad local sigue pendiente y la aceptación en producción no se ha iniciado.

## Entorno y alcance

La pila aislada `perf/compose.yaml` usa sus propios puertos (backend 4300, frontend 4473, PostgreSQL 45432, Redis 46379), red y volumen. El equipo Docker dispone de **2 CPU y 4 GiB de RAM**, compartidos con la pila ordinaria. k6 corre en otro contenedor del mismo host. Los proveedores externos están deshabilitados; Meta es una simulación local y las entregas salen únicamente al receptor local. El token local de QA del usuario no se modifica.

La semilla contiene 100 dealers, 100 sesiones y tokens sintéticos, 20.000 contactos y 4.000 conversaciones/mensajes iniciales. `perf/seed-secondary.sql` añade 2.000 oportunidades, 1.000 citas y 2.000 tareas para los ensayos posteriores. Los contactos creados durante la carga aumentan el volumen. La mezcla completa distribuye cada petición al azar entre dealers e incluye panel, contactos, bandeja, oportunidades, reportes, directorio global, lectura con token, alta de contacto, webhook entrante y webhook Meta. Los eventos de creación activan flujos publicados de etiquetado y entrega de webhook saliente. Se comprueban códigos, pertenencia al dealer, estados de cola y drenaje posterior.

## Resultados parciales

| Escenario | Datos y duración | Resultado observado | Estado |
| --- | --- | --- | --- |
| Directorio global | 100 dealers, 5 solicitudes/s | p95 pasó de ~1.044 ms a ~27 ms al sustituir cuatro viajes SQL por dealer por una función con RLS. | Corrección verificada localmente |
| Búsqueda de contactos | 20.000 contactos | Plan SQL pasó de 47,3 ms y 13.000 buffers a 2,1 ms y 450 buffers tras el índice de conversaciones. | Corrección verificada localmente |
| Webhook entrante | 20 solicitudes/s, 30 s | 601 altas, p95 89 ms, sin errores ni descartes; flujos y entregas conciliados. | Aprobado para ese nivel |
| Webhook Meta | 20 solicitudes/s, 30 s | 601 ACK, p95 13 ms, sin errores ni descartes; entradas procesadas. | Aprobado para ese nivel |
| Idempotencia | 20 envíos concurrentes del mismo evento | Una creación y 19 duplicados; contenido conflictivo rechazado con 409. | Aprobado |
| Recuperación del receptor | Receptor local detenido y reiniciado | Se aceptaron 26 eventos; las entregas pendientes se reintentaron hasta quedar enviadas, sin fallas permanentes. | Aprobado |
| Mezcla completa | 10 dealers, 10 solicitudes/s, 3 min | 1.801 iteraciones, p95 204 ms, cero errores/descartes, colas drenadas. | Aprobado para ese nivel |
| Mezcla completa | 10 dealers, 20 solicitudes/s, 3 min | 3.601 iteraciones, p95 global 654 ms, cero errores/descartes, colas drenadas. El p95 global supera 500 ms; sin desglose por ruta de esa corrida, no acredita el objetivo interactivo. | Pendiente |
| Mezcla completa | 100 dealers, 10 solicitudes/s, 1 min | 601 iteraciones, p95 global 99 ms, cero errores/descartes. | Aprobado para ese nivel |
| Mezcla completa | 100 dealers, 20 solicitudes/s, 3 min | 3.601 iteraciones, p95 global 230 ms, cero errores/descartes. p95 por ruta: directorio 146, token 321, búsqueda 260, alta 298, bandeja 263, panel 246, webhook entrante 208, Meta 34, oportunidades 279, reportes 403 ms. | Aprobado para ese nivel |
| Rutas adicionales | 100 dealers, 10 solicitudes/s, 20 s por ruta | p95: tareas 23, citas 18, usuarios 40, auditoría 53, reporte anual 38 y búsqueda profunda 29 ms. Cero errores/descartes. | Aprobado para esos niveles |
| Alta de oportunidades | 100 dealers, 10 solicitudes/s, 30 s | 301 altas, p95 ~35 ms, cero errores/descartes. | Aprobado para ese nivel |
| Alta de citas, generador inicial | 100 dealers, 10 solicitudes/s, 30 s | 6 conflictos entre 301 intentos por reutilizar franjas de horario. | Fallo del escenario; corregido |
| Alta de citas, franjas únicas | 100 dealers, 10 solicitudes/s, 30 s | 301 altas, p95 de ruta 144 ms, cero errores/descartes. | Aprobado para ese nivel |
| Mezcla ampliada | 100 dealers, 30 solicitudes/s, 3 min; incluye tareas y citas | 5.400 iteraciones, p95 global 354 ms, cero errores/descartes. p95 por ruta más alto: reporte 497 ms, usuarios 473 ms, token 460 ms y búsqueda 442 ms. Colas vacías al terminar. | Aprobado para ese nivel, pendiente de repetir |
| Mezcla ampliada, antes del ajuste del worker | 100 dealers, 40 solicitudes/s, 90 s | p95 global 5.949 ms, 54 iteraciones descartadas, 834 ejecuciones en cola al detener la carga. El atraso se drenó después. | Fallido |
| Mezcla ampliada, worker optimizado | 100 dealers, 40 solicitudes/s, 90 s | 3.601 iteraciones, p95 global 241 ms, cero errores/descartes; colas vacías al terminar. | Aprobado para ese nivel, pendiente de sostener |
| Mezcla ampliada, worker optimizado | 100 dealers, 40 solicitudes/s, 3 min | 7.200 iteraciones, p95 global 346 ms, cero errores/descartes y colas vacías. p95 de lectura interactiva más alto: bandeja 414 ms; reportes 493 ms. | Aprobado para ese nivel, pendiente de repetir |
| Repetición con umbrales por ruta | 100 dealers, 40 solicitudes/s, 3 min | 7.201 iteraciones, p95 global 362 ms, cero errores/descartes; citas p95 530 ms e Inicio p95 502 ms superan 500 ms. | Fallido; 40 no es capacidad aprobada |
| Mezcla ampliada, worker optimizado | 100 dealers, 50 solicitudes/s, 90 s | 4.501 iteraciones, p95 global 412 ms, cero errores/descartes; cola temporal y posterior drenaje. Usuarios globales p95 510 ms, sobre el objetivo interactivo de 500 ms. | Fallido por latencia de ruta |
| Mezcla ampliada, worker optimizado | 100 dealers, 45 solicitudes/s, 3 min | 8.101 iteraciones, p95 global 435 ms, cero errores/descartes. Token p95 499,7 ms y búsqueda 489 ms; colas transitorias de ~300 ejecuciones se drenaron tras parar. | Marginal; requiere repetición |
| Repetición con umbrales por ruta | 100 dealers, 45 solicitudes/s, 3 min | 8.101 iteraciones, p95 global 372 ms, cero errores/descartes, pero usuarios globales p95 516 ms y falla el umbral automático de 500 ms. | Fallido |
| Mezcla ampliada con umbrales por ruta | 100 dealers, 35 solicitudes/s, 3 min | 6.300 iteraciones, p95 global 286 ms, cero errores/descartes; todos los umbrales k6 pasaron y las colas quedaron vacías. | Aprobado en una corrida; falta repetición para fijar capacidad |
| Concurrencia fija | 100 dealers, 50 usuarios virtuales, 1 min y pausa de 1 s por usuario | 3.375 iteraciones (~56/s), p95 global 227 ms, cero errores/descartes. Es una muestra corta, sin umbrales por ruta. | Diagnóstico favorable; no fija capacidad |
| Paso por Nginx | 100 dealers, mezcla de lectura a través del frontend, 35 solicitudes/s, 1 min | 2.101 iteraciones, p95 global 51 ms, cero errores/descartes. | Aprobado para ese nivel |
| Cuota de un token sintético | 121 lecturas concurrentes | 120 respuestas 200 y una 429; el token temporal de este ensayo se eliminó. | Aprobado |
| Colisión de cita deliberada | Dos altas simultáneas, mismo dealer y horario | Una respuesta 201 y una 409. | Aprobado |

Los números de 10 y 100 dealers **no son directamente comparables**: cambian distribución, contención por tenant y volumen de eventos acumulados. Ensayos iniciales que seleccionaban el dealer por usuario virtual, y no por solicitud, concentraron la carga artificialmente; se conservaron como diagnóstico, pero no justifican capacidad de 100 dealers. Los umbrales de aceptación usan el percentil interpolado de k6; `perf/analyze.mjs` usa el mismo cálculo desde los puntos crudos. Los resultados crudos y registros k6 quedan en `perf/results/` (ignorados por Git); los scripts reproducibles están en `perf/`.

## Hallazgos y cambios

- El directorio global hacía consultas secuenciales por dealer. La nueva `list_admin_dealer_directory()` mantiene `SECURITY INVOKER` y contexto tenant por fila para respetar RLS. Su E2E de aislamiento pasó.
- La búsqueda de contactos sufría exploraciones amplias de conversaciones. Se añadió el índice `(tenant_id, contact_id)` y se verificó el plan SQL con `EXPLAIN (ANALYZE, BUFFERS)`.
- El sondeo de automatizaciones recorría tablas históricas de eventos, ejecuciones y entregas. Los índices parciales de estados pendientes redujeron la consulta de descubrimiento de ~18,1 ms/2.557 buffers a ~0,052 ms/3 buffers en el conjunto medido. Eso reduce trabajo SQL; no elimina todos los picos de latencia de la máquina compartida.
- A 40 solicitudes/s, el worker de mensajes consultaba dealers con eventos o ejecuciones aunque no hubiera mensajes pendientes, y el motor recorría los dealers en serie. Se separó el descubrimiento de mensajes y se acotó el motor a tres dealers paralelos. El mismo escalón de 90 s pasó de p95 5.949 ms y 54 descartes a p95 241 ms y cero descartes. Debe sostenerse y superar la regresión completa antes de aceptar el cambio.
- Una aserción E2E de webhook consultaba el estado antes de que el worker confirmara la entrega. Se cambió a una espera del estado duradero y pasó en local.

Al cerrar la carga, la base aislada mostró 64.676 eventos de automatización completados, 27.040 ejecuciones exitosas, 27.040 entregas salientes enviadas y 37.636 suprimidas por política; las 9.577 entradas Meta quedaron procesadas. No había estados pendientes o fallidos en esas colas. Los 13.939 contactos creados por webhook recibieron la etiqueta; también los 3.523 contactos manuales creados después de publicar el flujo. Los 151 contactos manuales sin etiqueta preceden a la publicación del flujo, por lo que no son una pérdida de eventos de las corridas finales.

## Regresión posterior a los cambios

- Backend: `typecheck` y `build` correctos; suite general, 337 aprobadas, 0 fallidas y 21 omitidas por sus interruptores locales. Se activaron después 20 E2E/integraciones locales adicionales y todas aprobaron: cinco de RLS, motor, flujos y webhook entrante; ocho de citas, respuestas, política, tokens, Meta, OAuth, oportunidades y CAPI; siete de WhatsApp simulado, recuperación de entrega y Redis real. La matriz RLS opcional de `security-validation.test.ts` queda para la prueba de ciberseguridad local.
- Frontend: lint, build y 125 pruebas unitarias de 28 archivos aprobaron. La primera ejecución Playwright dentro del sandbox no encontró Chromium ni acceso a Docker y no constituye una falla de la aplicación. Repetida con el entorno local correcto, aprobaron las **50 E2E de 50**.
- El backend candidato de la pila `hgs-crm-perf` volvió a estado `healthy`; frontend, PostgreSQL, Redis, Mailpit y receptor local también quedaron sanos. La pila ordinaria en 4173/3000 seguía sana.

## Pendientes registrados el 14 de diciembre

1. Repetir la mezcla completa de 35 solicitudes/s con umbrales automáticos. Una sola corrida aprobada y la muestra corta de 50 usuarios virtuales no fijan una capacidad sostenida. La colisión inicial de citas provino del generador y se corrigió asignando ranuras únicas; luego se validó aparte el 409 esperado.
2. Medir recuperación, profundidad y edad de las colas, p95/p99 por ruta, CPU/memoria y errores en las repeticiones. Los fallos de umbral a 40, 45 y 50 solicitudes/s establecen un límite observado en este host compartido.
3. Ejecutar la matriz RLS opcional durante la fase de ciberseguridad local; luego planificar el ensayo equivalente de capacidad en la infraestructura prevista para producción.
4. Mantener la prueba como **pendiente** si falla un umbral, hay una pérdida/filtración o queda una suite aplicable sin ejecutar. La capacidad de OCI/producción no se infiere de este host.
