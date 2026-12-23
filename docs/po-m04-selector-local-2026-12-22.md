# PO-M04 — selector de señal comercial (avance local)

## Decisiones y alcance

- D-01: una señal `LeadSubmitted` por oportunidad elegible, con ID estable. La comparación PO-M03 conserva ese ID.
- D-04: el usuario confirmó que todavía no existe un workflow GHL aprobado ni contrato de entrada/acuse. El adaptador GHL queda bloqueado. El emisor HGS directo permanece desactivado hasta la validación de producción acordada.
- La selección preparada por dealer, canal (`whatsapp`, `messenger`, `instagram`) y evento (`LeadSubmitted`) se almacena con versión, actor y fecha. `delivery_enabled` permanece `false` por restricción de base de datos. Preparar GHL o HGS directo **no envía** señales.
- La vista previa muestra señales comparadas y eventos CAPI anteriores pendientes o ya enviados. Un cambio de selección se rechaza si requieren conciliación, y la API exige la versión esperada para evitar sobrescrituras concurrentes. Las señales existentes conservan su ID; no reciben dueño nuevo por el mero cambio de propuesta.
- Se implementó el worker HGS directo para WhatsApp con `ctwa_clid`, identificador de contacto, ID estable por oportunidad, instantánea de carga útil, versión de ruta, reintentos y acuse técnico. Arranca desactivado (`COMMERCIAL_SIGNAL_WORKER_ENABLED=false`) y la restricción de base de datos impide habilitar entregas en el entorno operativo. Messenger e Instagram permanecen sin adaptador directo.
- El outbox CAPI anterior conserva su funcionamiento. El worker nuevo evita reclamar una señal que comparta origen con un hito anterior `QualifiedLead` o `LeadSubmitted`; el outbox anterior evita encolar o reclamar bajo una ruta comercial activa. Antes de activación habrá que conciliar eventos en vuelo y comprobar cualquier otro emisor GHL para el mismo dealer, canal y evento.
- La bandeja permite consultar por oportunidad el estado, emisor, versión, error y acuse técnico. Un acuse del proveedor no confirma por sí mismo una conversión comercial.

## Pendiente para la activación

1. Obtener el contrato D-04 del workflow GHL aprobado: entrada autenticada, mapeo mínimo, ID de evento, acuse, responsable y credenciales por dealer.
2. En las pruebas de producción acordadas, validar el contrato Meta y sus permisos con activos controlados por dealer y acuses comprobables.
3. Conciliar el outbox anterior, eventos en vuelo y emisores GHL externos; probar corte y reversión antes de crear una migración que permita `delivery_enabled=true`.
4. Probar el contrato GHL real, cuando exista, antes de implementar o activar ese adaptador.
