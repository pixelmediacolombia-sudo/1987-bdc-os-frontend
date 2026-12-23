# PO-R02: demanda no cubierta local, 23 de diciembre de 2026

## Implementado

- La búsqueda de opciones en Bandeja registra el modelo solicitado por el asesor cuando no hay coincidencia exacta verificada. Conserva dealer, contacto, conversación, presupuesto, condición, si había un modelo vendido y si se propuso una alternativa.
- Repetir la búsqueda del mismo modelo para el mismo contacto actualiza el registro sin aumentar los contactos únicos. Inventario muestra por modelo los contactos únicos, casos sin opción, casos con alternativa y búsquedas con una unidad vendida.
- La alerta de nuevo stock se calcula solo con unidades confirmadas y vigentes del dealer, dentro del presupuesto y condición registrados. El botón de tarea requiere acción humana. El backend comprueba nuevamente stock, conversación abierta, asesor asignado, oportunidad abierta y consentimiento concedido; la tarea es idempotente por demanda y VIN. No hay envío al comprador ni cambio de anuncios.
- El asesor ve solo demandas de sus conversaciones asignadas. La tabla tiene separación RLS por dealer.

## Validación y límites

- Caso PostgreSQL QA aislado: RAV4 vendida, CX-5 alternativa, registro repetido, llegada de RAV4 compatible, falta de permiso/oportunidad/asesor, tarea única y corte de la fuente.
- Web local: resumen y tarea en escritorio y móvil; regresión del recorrido QA-018 y pruebas anteriores de Inventario.
- Los registros proceden de búsquedas confirmadas en el formulario de propuesta. No se infieren de todo el historial de mensajes ni se atribuyen a un anuncio sin evidencia.
- D-03 sigue abierto: falta una fuente autorizada de inventario real y su permiso. La validación productiva y cualquier automatización de seguimiento quedan pendientes de esa fuente y de la política del dealer.
