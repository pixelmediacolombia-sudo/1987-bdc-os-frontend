# PO-B02: cola BDC local, 23 de diciembre de 2026

## Alcance implementado

- **Inicio** ordena las conversaciones que esperan respuesta humana con una razón visible y una siguiente acción sugerida. El backend prioriza antes de limitar la lista a ocho casos, y el panel recalcula la prioridad cada minuto mientras permanece abierto. El filtro **Prioridad** muestra bajas, plazos vencidos, casos sin responsable y ausencias en citas; no depende de que un caso sea simplemente el primero de la lista.
- El plazo sigue saliendo de `responseSlaMinutes` de la política activa del dealer. La espera sigue anclada al primer mensaje sin respuesta del ciclo PO-B01; nuevos entrantes, lectura y reasignación no reinician ese reloj.
- El dashboard devuelve el responsable y la última cita relevante del contacto (`scheduled`, `confirmed` o `no_show`). La vista muestra la cita o ausencia junto al tiempo de respuesta.
- Una baja registrada muestra **Envío bloqueado** y propone revisión humana sin mensaje. Los casos vencidos proponen escalar y responder manualmente; los no asignados proponen asignar un asesor. No se crean citas, tareas, escalaciones ni envíos automáticos.
- La consulta permanece limitada al dealer y, para un asesor, a sus conversaciones asignadas.

## Validación

- Reglas puras de prioridad: plazo vencido, reasignación, opt-out, ausencia y cita confirmada.
- Prueba PostgreSQL QA aislada: dashboard con cita `no_show`, responsable y espera original conservada tras reasignación; una baja reciente aparece delante de un caso vencido anterior.
- Chrome local: orden, filtro y siguiente acción en escritorio y móvil; regresión de Inicio y navegación de la cola.

## Pendiente de política D-05

Falta la decisión por dealer sobre horarios, umbral de abandono, escalación, opt-out y alcance de SofIA. Hasta publicarla, **cliente abandonado** se representa solo por el plazo de respuesta vencido; no se asigna un umbral nuevo ni se dispara una recuperación automática. La toma humana y la cancelación de entregas automáticas deben verificarse junto con esa política antes de cerrar PO-B02 en producción.
