# PO-B02: cola BDC local, 23 de diciembre de 2026

## Alcance implementado

- **Inicio** ordena las conversaciones que esperan respuesta humana con una razón visible y una siguiente acción sugerida. El backend prioriza antes de limitar la lista a ocho casos, y el panel recalcula la prioridad cada minuto mientras permanece abierto. El filtro **Prioridad** muestra bajas, plazos vencidos, casos sin responsable y ausencias en citas; no depende de que un caso sea simplemente el primero de la lista.
- El plazo sigue saliendo de `responseSlaMinutes` de la política activa del dealer. La espera sigue anclada al primer mensaje sin respuesta del ciclo PO-B01; nuevos entrantes, lectura y reasignación no reinician ese reloj.
- El dashboard devuelve el responsable y la última cita relevante del contacto (`scheduled`, `confirmed` o `no_show`). La vista muestra la cita o ausencia junto al tiempo de respuesta.
- Si la última cita está programada o confirmada y existe una ausencia anterior registrada para el mismo contacto y dealer, la cola muestra **Nueva cita tras ausencia**. Se propone confirmarla con el comprador sin subirla automáticamente de prioridad ni afirmar que la visita ocurrió. Esta lectura requiere dos registros de cita conservados; una reprogramación que sustituya el estado de la misma cita no deja ese antecedente en la tabla actual.
- Una baja registrada muestra **Envío bloqueado** y propone revisión humana sin mensaje. Los casos vencidos proponen respuesta manual y los no asignados, asignar un asesor. Cada gestor puede publicar umbrales opcionales de revisión por abandono y escalación para su dealer. Al cumplirse, la cola cambia prioridad y propone una acción humana. No se crean citas, tareas, envíos ni escalaciones automáticas.
- Cuando el usuario pertenece a varios dealers, Inicio permite elegir el dealer y Bandeja conserva esa elección al abrir un caso o pulsar **Abrir bandeja**. Al volver a Inicio se conserva la selección. Los indicadores y la cola se vacían durante el cambio para evitar mostrar datos del dealer anterior.
- La consulta permanece limitada al dealer y, para un asesor, a sus conversaciones asignadas.

## Validación

- Reglas puras de prioridad: plazo vencido, reasignación, opt-out, ausencia y cita confirmada.
- Prueba PostgreSQL QA aislada: dashboard con cita `no_show`, responsable y espera original conservada tras reasignación; una baja reciente aparece delante de un caso vencido anterior.
- Esa misma prueba verifica que una cita posterior a la ausencia devuelve la fecha de la ausencia previa al gestor y al asesor asignado, sin alterar la espera.
- QA de dos dealers sintéticos: sin plazo publicado el vencimiento queda sin configurar; con A=30 min y B=90 min, una espera de 40 min está vencida solo para A. Cambiar únicamente A a 60 min conserva el inicio original de ambas esperas y no cambia B. La prueba de la API de políticas confirma que el gestor publica la versión de su dealer y el asesor no puede hacerlo.
- Los umbrales son opcionales y se validan entre 1 y 10080 minutos. La API y PostgreSQL confirman que A puede tener escalación a 35 minutos, B revisión por abandono a 35 minutos y que cambiar la versión de A no altera B. Sin configuración, ambos campos son nulos; la baja sigue teniendo prioridad sobre cualquier umbral. El editor permite previsualizar, publicar y restaurar esos valores por dealer.
- La regresión de entregas automáticas comprueba que, al intentar entregar un mensaje pendiente, un opt-out (`denied`) o una conversación pausada por toma humana lo suprimen. Las pruebas existentes también comprueban que `human_takeover` cancela el búfer y el temporizador de SofIA, y que la autorización se revisa inmediatamente antes del envío. Esta comprobación es local; no usó un proveedor real.
- Chrome local muestra esa misma espera en ambos dealers, con motivo y siguiente acción distintos, tanto en escritorio como en móvil. Capturas `output/evidence/po-b02-reglas-dealer-{a,b}-{desktop,mobile}-qa-2026-12-23.png`.
- Chrome local en escritorio y móvil: selector de dealer, separación de indicadores y conversaciones, y salto a Bandeja del dealer B. Capturas `output/evidence/po-b02-politica-dealer-{a,b}-{desktop,mobile}-qa-2026-12-23.png`.
- Cierre local de QA: 2 pruebas PostgreSQL/API de políticas aprobadas, 3 recorridos Chrome de reglas por dealer aprobados (incluido fallo al cambiar), 137/137 pruebas frontend aprobadas y ambos contenedores locales saludables.
- Chrome local: orden, filtro y siguiente acción en escritorio y móvil; regresión de Inicio y navegación de la cola. Capturas `output/evidence/po-b02-cola-nueva-cita-{desktop,mobile}-qa-2026-12-23.png`.

## Pendiente de política D-05

Cada dealer publica sus valores. Ya funcionan por dealer el plazo de respuesta, los dos umbrales opcionales de la cola y la configuración existente de horario silencioso. Los números del QA son sintéticos; ningún dealer real recibió valores por defecto. El QA de esta entrega comprobó lectura y aislamiento de la política y supresión local de envíos pendientes tras opt-out o toma humana, pero no el comportamiento de envíos durante el horario silencioso ni un proveedor real. Aún falta definir con cada dealer el alcance de SofIA y comprobar sus reglas aprobadas en el entorno productivo. No se marca un cliente como abandonado de forma persistente, no se dispara recuperación ni se escala automáticamente. La nueva cita tras una ausencia es un antecedente verificable, no una recuperación de visita comprobada. Esas validaciones quedan pendientes antes de cerrar PO-B02 en producción.
