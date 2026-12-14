# HGS CRM - cierre del 14 de diciembre de 2026

## Qué quedó hecho hoy

- Se creó una pila Docker de rendimiento aislada de la aplicación habitual, con 100 dealers, 20.000 contactos iniciales, 4.000 conversaciones y datos sintéticos de oportunidades, citas y tareas. La carga incluyó lectura y escritura del CRM, API tokens, webhooks entrantes y Meta simulada, automatizaciones y entregas salientes a un receptor local.
- Se corrigieron consultas del directorio global, búsqueda de contactos y descubrimiento de colas; el motor de automatizaciones procesa hasta tres dealers en paralelo. Se comprobaron idempotencia del webhook, cuota del token, colisión de citas y recuperación del receptor.
- La mezcla completa con umbrales por ruta pasó a **35 solicitudes/s durante 3 minutos**: 6.300 iteraciones, p95 global 286 ms, cero errores y descartes, y colas vacías. Una prueba corta de 50 usuarios virtuales completó 3.375 iteraciones en un minuto sin errores. A 40, 45 y 50 solicitudes/s se incumplió al menos un umbral de latencia; esos niveles no están aprobados.
- Regresión tras los cambios: backend `typecheck` y build correctos, 337 pruebas generales aprobadas y 20 integraciones/E2E locales activadas aprobadas; frontend lint y build correctos, 125 pruebas unitarias y 50 E2E de navegador aprobadas. Los contenedores de la pila de rendimiento y de la pila ordinaria quedaron sanos.
- Commits publicados: backend `2d82aca` (`perf: reduce tenant queue and directory latency`) y frontend `02594ba` (`test(perf): add isolated CRM load harness and results`). Los datos crudos de carga quedaron locales en `perf/results/` y no se subieron a GitHub.

## Estado al cierre

**Rendimiento local: pendiente de aprobación final.** Una sola corrida favorable a 35 solicitudes/s no basta para declarar capacidad sostenida. El host Docker tenía 2 CPU y 4 GiB compartidos con la pila ordinaria; las cifras no representan la capacidad de producción. La prueba de ciberseguridad local todavía no se ha ejecutado y tendrá cierre independiente. Las pruebas reales de Meta/proveedores y la validación en producción siguen reservadas para su fase.

## Prioridad para el martes 15 de diciembre: cerrar rendimiento local

1. Confirmar commit e imagen candidata, salud de los contenedores, espacio, CPU/memoria y conteos de la base sintética. No usar datos ni credenciales de clientes.
2. Repetir **dos veces** la mezcla completa de 100 dealers a 35 solicitudes/s por 3 minutos, con `PERF_ACCEPT=1`, semilla comparable y sin cambiar código ni hardware entre repeticiones. Registrar p95/p99 por ruta, errores, iteraciones descartadas, CPU/memoria, conexiones y edad/profundidad de colas. Comprobar que los webhooks Meta y genéricos, los flujos y entregas salientes terminen sin pérdida ni mezcla de dealers.
3. Si una repetición falla, reproducir el escenario, localizar el cuello de botella, corregirlo, reconstruir imagen y repetir los ensayos. Después de la última modificación volver a ejecutar las suites de ambos repositorios y las E2E locales aplicables. No marcar rendimiento al 100% por un resultado parcial.
4. Si ambas repeticiones pasan, publicar informe comparativo y criterio de capacidad **solo para este host**. La ciberseguridad viene después; no iniciar esa fase antes de resolver y cerrar rendimiento.

**Criterio de cierre:** cero errores inesperados, cero descartes, p95 interactivo menor de 500 ms, escritura/webhooks menor de 1.000 ms, reportes menor de 2.000 ms, colas drenadas y aislamiento intacto en las tres corridas comparables. Si falla cualquier criterio, la tarea permanece abierta.

## Referencias internas

- `docs/plan-pruebas-rendimiento-local-2026-12-14.md`
- `docs/resultados-pruebas-rendimiento-local-2026-12-14.md`
- `perf/README.md`
- `docs/plan-ciberseguridad-local-hgs-crm-2026-12-14.md`
