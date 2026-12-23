# PO-M04 — selector de señal comercial (avance local)

## Decisiones y alcance

- D-01: una señal `LeadSubmitted` por oportunidad elegible, con ID estable. La comparación PO-M03 conserva ese ID.
- D-04: el usuario confirmó que todavía no existe un workflow GHL aprobado ni contrato de entrada/acuse. El adaptador GHL queda bloqueado. Tampoco se habilita aún el emisor HGS directo.
- La selección preparada por dealer, canal (`whatsapp`, `messenger`, `instagram`) y evento (`LeadSubmitted`) se almacena con versión, actor y fecha. `delivery_enabled` permanece `false` por restricción de base de datos. Preparar GHL o HGS directo **no envía** señales.
- La vista previa muestra señales comparadas y eventos CAPI anteriores pendientes o ya enviados. Un cambio de selección se rechaza si requieren conciliación, y la API exige la versión esperada para evitar sobrescrituras concurrentes. Las señales existentes conservan su ID; no reciben dueño nuevo por el mero cambio de propuesta.
- El outbox CAPI anterior conserva su funcionamiento independiente. Antes de activación habrá que reconciliarlo y asignar un único dueño por hito, además de comprobar que no existe otro emisor GHL para el mismo dealer, canal y evento.

## Para completar PO-M04-G/H

1. Obtener el contrato D-04 del workflow GHL aprobado: entrada autenticada, mapeo mínimo, ID de evento, acuse, responsable y credenciales por dealer. Confirmar el contrato Meta y activo QA del modo HGS directo.
2. Implementar adaptadores y worker sobre el ledger por oportunidad. El evento debe conservar el emisor y la versión de ruta capturados al activarse; un fallo no cambia de emisor automáticamente.
3. Ejecutar QA-018 con simuladores sin salida externa para ambos modos, dos dealers y eventos en vuelo. Conciliar los eventos del outbox anterior y probar corte y reversión antes de permitir `delivery_enabled=true`.
4. Validar el mismo digest con activos QA del proveedor y acuses comprobables antes de cualquier activación por dealer.
