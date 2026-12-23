# HGS CRM - bitácora del 22 de diciembre y plan del 23 de diciembre de 2026

**Corte:** 22 de diciembre de 2026, hora local de Colombia. **Ámbito:** desarrollo y validación local en los repositorios frontend y backend. Esta bitácora registra trabajo realizado; no equivale a aceptación en producción ni a pruebas con proveedores reales.

## Qué quedó hecho hoy

1. **PO-B01, espera de respuesta humana.** Se persistieron ciclos de espera por conversación. Una insistencia, lectura, reasignación o borrador no reinicia el reloj; la respuesta humana confirmada cierra el ciclo. Inicio distingue la primera entrada pendiente del último mensaje y muestra el atraso. La migración y el caso QA con dos ciclos se probaron en PostgreSQL aislado. Los ciclos históricos ya cerrados no se reconstruyeron.
2. **PO-M01, atribución por entrada.** Se añadió historial de touchpoints publicitarios por mensaje/dealer y vínculo entre el mensaje que motivó la calificación y la señal. Una entrada orgánica no hereda el clic anterior; una fuente ambigua pasa a revisión de gestor. Se probó el caso sintético de entradas A/B, reintentos, permisos y separación entre dealers. La venta con VIN alternativo y folio DMS sigue pendiente de PO-R01.
3. **Separación de controladores.** Los handlers nuevos de revisión de atribución se movieron de las rutas a controladores. Las rutas de inventario creadas después siguen ese mismo patrón.
4. **PO-M02, calificación comercial.** Se separó del estado A/B/C de SofIA y de la atribución, con reglas/versiones y revisión humana BDC. En Bandeja se añadió la revisión comercial en un modal centrado. Por retroalimentación visual, la conversación pasó a ocupar el ancho disponible con botón para regresar; se ajustaron el editor de respuesta, el alto y los espacios de la ficha del contacto.
5. **PO-M03, señal por oportunidad.** Se aplicó la decisión D-01 del usuario: una señal lógica `LeadSubmitted` por oportunidad elegible, con ID estable. La comparación local registra procedencia y estado sin enviar a Meta; cambios posteriores de calificación y reintentos no deben duplicar la señal.
6. **PO-M04, selección de emisor.** Se preparó selección exclusiva por dealer/canal/evento, vista previa y trazabilidad. El worker HGS directo de WhatsApp quedó implementado pero desactivado. El adaptador GHL permanece bloqueado por falta de workflow y contrato D-04, tal como decidió el usuario. No se activaron envíos reales ni se cambió un dealer de emisor.
7. **PO-I01, contrato e importador local.** Sin fuente autorizada aún, se prepararon esquema, importador JSON, separación por dealer, sucursal, VIN, precio, estado, versión y fotos HTTPS aprobadas. Las importaciones sintéticas permiten repetir un VIN sin duplicarlo. No hay inventario de un proveedor real conectado.
8. **PO-I02, vigencia y gestión por dealer.** Un gestor del dealer puede cargar un lote JSON, declarar si es completo e interrumpir una fuente; un asesor consulta y revalida. Se muestran fotos aprobadas o una ficha sin foto, nunca una imagen inventada. Una confirmación vence a los 30 minutos. Reserva, venta, cambio de precio/foto, VIN ausente de un lote completo e interrupción invalidan ofertas y versiones anteriores. El envío humano acepta una prueba opcional de VIN/precio/versión y la revalida. Aún no hay vínculo VIN-cita-anuncio ni respaldo de inventario para texto libre sin prueba.

## Verificación y entrega

- Migraciones y pruebas PostgreSQL con datos sintéticos en base QA aislada; la prueba de inventario cubrió precio, foto, reserva, venta, lote incompleto/completo, interrupción, recuperación, vencimiento y aislamiento entre dealers. La prueba de respuestas cubrió la barrera antes del proveedor y permisos de gestor/asesor.
- En Chromium pasaron las pruebas de Inventario (fotos y carga de gestor) y la regresión de Bandeja; se revisaron capturas en escritorio y móvil. Backend y frontend se reconstruyeron y quedaron saludables en `http://localhost:3000` y `http://localhost:4173`.
- La suite de frontend terminó con 129/130 pruebas en una ejecución concurrente con Docker; la prueba restante agotó su límite de 5 s y pasó al repetirse de forma aislada. La compilación de ambos repositorios pasó.
- Los commits del día llegaron a `origin/master` del backend (`aed1c21`) y `origin/main` del frontend (`3c24f17`). Se dejaron fuera modificaciones previas de documentos, imágenes y PDF ajenas a esta entrega.

## Plan para mañana: 23 de diciembre

**Prioridad 1 - PO-S01, propuesta asistida con inventario.** Con datos sintéticos importados localmente, hacer que SofIA consulte sólo unidades verificadas del dealer, proponga hasta tres alternativas con motivo, foto/URL y hora de fuente cuando existan, y distinga vehículo solicitado, propuesto y elegido. Filtrar presupuesto total, tipo, condición y preferencias; la inicial no equivale a presupuesto ni aprobación financiera. El asesor revisa el borrador y elige si enviarlo. Mantener prueba de VIN/precio/versión desde propuesta hasta envío y revalidar de inmediato antes de citar disponibilidad. No autoenviar.

**Prioridad 2 - recorrido sintético integral.** Ejecutar el caso QA-018 en una base aislada: conversación, RAV4 vendida, alternativas CX-5 y CR-V bajo el presupuesto indicado, foto autorizada, propuesta, revisión humana, envío simulado y siguiente paso permitido. Repetir con cambio de precio, reserva/venta, VIN ausente de lote, fuente cortada o vencida, y otro dealer. Confirmar que una oferta obsoleta se bloquea sin perder conversación o cita. La secuencia exacta está anotada en `backend/docs/bitacora-pruebas-po-inventario-2026-12-22.md`.

**Si queda tiempo - PO-B02.** Delimitar prioridad y siguiente acción de la cola BDC con la política D-05 del dealer; avanzar sólo en reglas locales comprobables. Escalación, opt-out y toma humana no deben reabrir ni borrar la espera de PO-B01.

**Puertas que siguen abiertas.** D-03: fuente y permiso de fotos/inventario reales, frecuencia y responsable. D-04: contrato/acuse del workflow GHL y validación Meta para modo HGS directo, acordados para pruebas productivas. D-02: fuente que acredita visita/venta y enlaza VIN, cita y anuncio. Sin esas piezas, la entrega de mañana será local y sintética; no se declararán envíos, ventas, sincronización real ni cierre productivo de PO-I02/S01.

## Índice de commits del 22 de diciembre

El historial Git local registra **9 commits de backend y 12 de frontend** antes de este apunte; todos llegaron a sus ramas principales. Los SHA sirven para recuperar cada tramo sin atribuir pruebas productivas a una entrega local.

| Backend `master` | Alcance |
| --- | --- |
| `7a1fb3b` | PO-B01, ciclos de espera humana |
| `79ff631` | PO-M01, atribución por mensaje |
| `d68ed81` | Controladores de revisión de atribución |
| `06c8ab2` | PO-M02, estado comercial separado |
| `086eecc` | PO-M03, comparación de señales por oportunidad |
| `c72b839` | PO-M04, rutas de emisor exclusivo |
| `e05c692` | Worker HGS directo preparado y desactivado |
| `3d20e6e` | PO-I01, contrato e importador local |
| `aed1c21` | PO-I02, vigencia y gestión por dealer |

| Frontend `main` | Alcance |
| --- | --- |
| `fd116cb`, `9400a42` | SLA visible y navegación autorizada del asesor |
| `560a6d3`, `9cac634` | Revisión de atribución y apunte de arranque |
| `03af087`, `133aece`, `f369506`, `0f4c500` | PO-M02 y ajustes visuales de Bandeja/editor |
| `294d127`, `6b729c3`, `fcb018d` | Comparación y estado de emisores comerciales |
| `3c24f17` | PO-I02, Inventario y carga del gestor |
