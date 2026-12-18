# Plan integral de validación de HGS CRM en producción

> **Actualización del 18 de diciembre:** la matriz vigente, las fases y los criterios operativos de la próxima ventana están en el [plan de cierre local y validación productiva](plan-cierre-local-y-validacion-produccion-hgs-crm-2026-12-18.md). Este texto se conserva como contexto histórico; sus estados de diciembre 7 no representan el cierre local del 18.

**Estado:** plan de trabajo; ninguna prueba de producción ejecutada ni autorizada por este documento.  
**Corte:** 2026-12-07.  
**Entornos:** primero local con foco productivo; después producción por etapas y con autorización puntual.

## Objetivo

Cerrar las brechas entre las pruebas locales y el comportamiento productivo de HGS CRM. Cada prueba debe enlazar el resultado visible con su registro persistido, tenant, permisos y logs. La aceptación de una fase no implica habilitar la siguiente.

## Reglas de entrada y seguridad

1. Mantener fuera de producción todas las automatizaciones, asistentes, workers de CAPI y envíos de Meta hasta que la fase correspondiente esté aprobada.
2. Antes de cada ventana: identificar commit e imagen desplegados, revisar salud, respaldos y rollback, confirmar dealer de prueba, usuario y responsable operativo. No imprimir tokens ni datos personales en evidencia.
3. Las verificaciones de lectura y métricas se ejecutan primero. Toda escritura productiva requiere un dealer de prueba aprobado, marcador sintético inequívoco, limpieza reversible y aprobación de la acción concreta.
4. Mensajes externos, publicación de workflows, OAuth de Meta, cambios de credenciales, llamadas con cargo y eventos CAPI requieren aprobación separada inmediatamente antes de esa acción. Este plan no concede esos permisos.
5. Detener la fase si hay fuga entre tenants, discrepancia no explicada, duplicado, envío inesperado, error de autorización o ausencia de rollback.

## Estado de evidencia

| Área | Base local confirmada | Revisión local con foco productivo por completar | Producción |
| --- | --- | --- | --- |
| CRM-01 Contactos | CRUD, timeline y aislamiento local; contactos sintéticos | Repetir reconciliación con volúmenes, duplicados, límites y exportaciones esperadas | No probada |
| CRM-02 Bandeja | Listado, lectura, asignación y persistencia local | Revisar latencia, concurrencia, estados y retención; mensajes en modo lectura | No probada; envíos externos excluidos |
| CRM-03 Oportunidades | Pipeline, asignación, auditoría, archivo/restauración | Reconciliar etapas, importes, historial y permisos con casos representativos | No probada |
| CRM-04 Calendario | API, disponibilidad, conflictos, DST y aislamiento | Revisar zonas horarias y conflictos en ventanas cercanas a cambios DST | No probada; recordatorios externos separados |
| CRM-05 Automatizaciones | Motor y subflujos locales; CRM-05-H parcial y OAuth diferido | Completar matriz completa con nodos disponibles, reintentos, idempotencia, carga y cancelación; todos los efectos externos simulados | No probada; publicar/ejecutar requiere aprobación |
| CRM-06 Reportes | Agregados del backend, filtros, tenant, series de fechas y alta sintética | Comparar rangos largos, dealer timezone, paginación/volumen, múltiples canales y responsables contra consultas base de referencia | No probada; solo lectura al inicio |
| CRM-07 Asistente | Conversación y borrador de respuesta verificados localmente | Medir permisos, privacidad, consentimiento, límites y degradación con datos sintéticos; respuesta no enviada | No probada; proveedor/cargos/envíos excluidos hasta autorización |
| REA-01/02 | Fases locales documentadas | Alinear entorno local con commit/configuración que se pretende desplegar | Comparación con SHA/configuración real, solo lectura primero |
| Meta, OAuth, webhooks y CAPI | Simuladores y pruebas locales en alcance documentado | Reconciliar contratos, firmas, deduplicación, cifrado, alertas y rotación sin usar credenciales reales | No probada; conexión, escritura o envío requieren fase y autorización separadas |
| Admin y operación | Implementaciones parciales por backlog | Matriz rol/permisos, invitaciones, configuración, salud, auditoría y rollback | No probada; revisar primero sin modificar settings |

## Fase 0 — Cierre de la base local con foco productivo

Antes de abrir producción, ejecutar contra Docker una pasada reproducible del commit candidato:

- Builds de backend y frontend y suite de tests acordada, guardando versiones e informes.
- Matriz API/RLS con dos dealers: usuario autorizado, usuario de otro dealer, sesión expirada, rol admin y casos de borde.
- CRM-06: cotejar totales y días elegidos contra contactos/conversaciones persistidos; cubrir límites de fechas, zona horaria del dealer, canal, responsable, días vacíos y períodos sin filas.
- CRM-01/02/03/04: alta/edición/duplicado, conversaciones de solo lectura, etapas y asignaciones, fechas/zonas horarias y conflictos; todos los registros de prueba con etiqueta sintética y limpieza comprobada.
- CRM-05/07: IA y flujos acotados a fixtures, sin publicar ni enviar; fallos, reintentos, idempotencia, timeout y permisos tenant.
- Ensayar restauración, rollback de imagen y consulta de logs en una copia local con la misma configuración no secreta.

**Salida:** lista de checks verdes, fallos conocidos aceptados, comparación SQL/API reproducible, artefactos sanitizados y plan de rollback validado.

## Fase 1 — Preflight de producción (solo lectura)

- Confirmar SHA/imagen y compatibilidad de migraciones; verificar backup reciente y restauración disponible.
- Consultar salud, colas, latencia, errores recientes, configuración de flags y versión de esquema sin revelar valores secretos.
- Verificar mapping dealer/tenant y roles con IDs internos truncados o pseudonimizados en el reporte.
- Revisar configuración actual por dealer de Meta, OAuth, webhooks, IA y CAPI solo mediante presencia/estado; nunca copiar tokens a logs o evidencia.
- Definir ventana, responsables de guardia, condiciones de parada y canal de comunicación.

**Salida:** inventario firmado por responsable, diferencias contra el candidato local y autorización de la fase de lectura. Si el mapping, backup o rollback no se puede demostrar, no continuar.

## Fase 2 — Lectura funcional y reconciliación

- Iniciar con una cuenta dealer aprobada y confirmar que solo ve su propia información; repetir con otra cuenta para demostrar aislamiento negativo.
- Verificar Contactos, Bandeja, Oportunidades, Calendario y CRM-06 sin crear o modificar registros.
- Para CRM-06, escoger rangos acordados y comparar cada indicador agregado con una consulta de referencia tenant-scoped. Registrar zona horaria, inclusividad de fechas, filtros aplicados y conteos sin exportar PII.
- Revisar dashboards, salud y auditoría de Admin con rol correcto; cualquier vista global se contrasta con permisos y alcance documentados.
- Observar errores, p95, tiempos de respuesta, logs y duplicados durante un período acordado.

**Salida:** cero fugas; todos los totales explicados; ausencia de cambios persistentes; informe de rendimiento y errores.

## Fase 3 — Escrituras sintéticas controladas

Solo después de autorizar el dealer y las operaciones concretas:

- Crear un contacto de QA con datos sintéticos, seguirlo por ficha, asignación, oportunidad y reporte, comprobar idempotencia y limpiar por API soportada.
- Probar edición permitida, rechazo de duplicado, cambio de etapa/asignación, tarea y cita en registros de QA; conservar evidencia de auditoría y eliminación reversible.
- Confirmar que CRM-06 refleja las altas y cambios dentro del período/zona horaria esperados y que otra cuenta dealer no los ve.
- Validar invitaciones/configuración Admin solo con cuentas y destino de QA previamente acordados.

**Salida:** cada mutación reconciliada con su evento de auditoría, sin efectos en cuentas reales, y limpieza confirmada.

## Fase 4 — Integraciones y efectos externos

Mantener esta fase separada. Primero completar sandbox/local en cada contrato. En producción no habilitar OAuth, workflows, IA con cargo, mensajes Messenger/Instagram/WhatsApp ni CAPI hasta que exista autorización puntual, credenciales/dealer destino aprobados, controles de rate limit, deduplicación, consentimiento, ventana, límites monetarios si aplican y mecanismo de detener el worker.

Para cada integración, revisar por separado: autenticación y renovación, firma/verificación de webhook, replay/idempotencia, fallos y reintentos, cifrado/redacción, observabilidad, aislamiento por dealer y rollback. El primer envío real —si se aprueba— debe ser único, sintético y confirmado antes de ejecutarlo; no inferir aprobación de este plan.

**CRM-07 — respuesta automática:** el copiloto de borradores está validado localmente, pero el ciclo entrante → Sofía → respuesta por Meta no está implementado en ese módulo. Al preparar esta fase, definir y construir el alcance de autoenvío, probar primero el flujo completo con webhook y proveedor simulados en local (incluidos apagado del agente, consentimiento, idempotencia y fallos), y solo después evaluar un dealer y canal de prueba reales con autorización puntual. No contar la prueba de borradores como aceptación del autoenvío.

## Orden, responsables y entregables

1. Producto/QA fija escenarios, dealers de QA y definiciones de conteo.
2. Plataforma verifica snapshots, imágenes, logs, métricas y rollback.
3. Backend/Frontend corrigen discrepancias con contratos versionados y pruebas locales.
4. Seguridad revisa roles, RLS, secretos, privacidad y límites de integraciones.
5. Responsable del negocio autoriza por separado el comienzo de cada fase productiva y cada efecto externo.

Entregables por fase: SHA probado, ventana y responsables, comandos/checks, casos y resultados, conteos de referencia, evidencia sanitizada, incidentes/desviaciones, limpieza, decisión continuar/detener y estado de rollback.

## Condición de cierre

La fase de lectura se cierra únicamente con permisos correctos, cero fugas, reconciliación exacta de indicadores y logs sin errores críticos. Las fases con escrituras o integraciones requieren limpieza/rollback confirmados y aprobación explícita. Cualquier resultado no observado se conserva como pendiente; no marcar como validado por inferencia.
