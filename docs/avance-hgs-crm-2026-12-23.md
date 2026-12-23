# HGS CRM - avance local del 23 de diciembre de 2026

**Ámbito:** frontend local y base PostgreSQL QA aislada. Este corte no acredita inventario de proveedor real, envíos productivos, recepción Meta ni cierre productivo de PO-S01.

## PO-S01: propuesta con inventario verificado

- En Bandeja, **Proponer vehículos** abre un diálogo lateral para confirmar criterios; después de generar, un segundo diálogo lateral muestra las unidades. Así el hilo queda visible en escritorio. El asesor revisa modelo solicitado, alternativas aceptadas, presupuesto total y condición extraídos de declaraciones explícitas del comprador. La inicial no se usa como presupuesto.
- Con un agente activo y consentimiento explícito, el backend consulta unidades verificadas del dealer, filtra modelo, alternativas, presupuesto y condición, y envía hasta 12 candidatos canónicos a SofIA. Solo acepta una respuesta JSON de hasta tres VIN únicos presentes en esa lista; cualquier VIN inventado se rechaza. La respuesta al navegador incluye fichas canónicas, prueba de versión/precio, hora de fuente y foto/URL autorizadas si existen. Sin agente activo queda una consulta manual del inventario verificado.
- Al elegir una unidad se revalida. El borrador visible conserva su prueba de VIN/precio/versión y se revisa antes de enviar. El editor permanece visible al abrir la propuesta en escritorio; se comprobó también el ancho móvil.
- Al enviar, la prueba viaja en el contrato existente de respuesta humana. El backend vuelve a comprobarla antes del proveedor. Un rechazo conserva el borrador y permite reintentar; el resultado visible depende del estado que devuelva la API.
- La selección de SofIA usa el proveedor configurado para el agente activo, pero la validación realizada usa un doble y no confirma una llamada al proveedor real. No hay persistencia del borrador entre sesiones ni filtro de tipo de carrocería, dato ausente en el contrato actual de unidad.

## QA-018: verificación realizada y pendiente

- E2E sintético en Chrome con conversación RAV4 y alternativas Mazda CX-5/Honda CR-V bajo USD 22.000: consentimiento, selección de SofIA simulada, revisión humana, prueba adjunta, rechazo por precio cambiado, reintento y estado enviado simulado por la API. La prueba usa interceptores; no llama a un proveedor. Se revisaron capturas del modal y la respuesta en escritorio y móvil.
- La ruta backend de SofIA pasó 9/9 pruebas focalizadas; confirma que los candidatos enviados al modelo no contienen la RAV4 fuera de presupuesto y rechaza un VIN devuelto por el modelo que no pertenece a los candidatos.
- La prueba PostgreSQL QA del backend de PO-I02 pasó para foto, precio, reserva, venta, VIN omitido en lote completo, interrupción, vencimiento y aislamiento entre dealers.
- La prueba de respuestas del backend pasó en la base PostgreSQL QA aislada con doble de proveedor: entrega confirmada, reintento, aislamiento de dealer, bloqueo de precio cambiado o fuente interrumpida antes de llamar al doble, y conservación de una cita confirmada. El HTTP 500 anterior se debió a una URL de ejecución vacía en el comando de prueba, no a una falla del endpoint.
- QA-018 queda cubierto de forma sintética entre interfaz, selección de SofIA y envío PostgreSQL, con siguiente paso comercial de coordinar visita en el borrador. Falta la aceptación integrada con fuente, fotos y proveedor reales para cerrar el hito productivo.

## Regresión

- Frontend: compilación aprobada; 132/132 pruebas unitarias aprobadas. Las pruebas antiguas de Automatizaciones ahora abren el diálogo con el control actual **Nueva automatización**. Se amplió el tiempo máximo de la suite a 15 s para las interacciones de UI en este entorno.
- Chrome local: pruebas de Inventario, propuesta y regresión de Bandeja aprobadas en escritorio/móvil. Se revisaron capturas del modal y del editor visible.

## Dependencias abiertas

- D-03: fuente real y permisos de inventario/fotos, frecuencia y responsable.
- D-04: contrato y acuse GHL, activos Meta y validación para modo HGS directo.
- D-02: evidencia de visita/venta y vínculo VIN, cita y anuncio.
- PO-B02 puede comenzar como trabajo local después de este QA sintético; la aceptación productiva de PO-S01 sigue condicionada por D-03 y las demás evidencias externas.
