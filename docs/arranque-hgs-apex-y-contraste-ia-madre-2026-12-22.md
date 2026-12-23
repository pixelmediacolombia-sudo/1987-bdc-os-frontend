# Arranque HGS Apex: contraste con la guía de IA por dealer

**Fecha:** 22 de diciembre de 2026. **Estado de este corte:** inventario inicial y cierres locales PO-B01/PO-M01. El cierre actualizado de la jornada y el plan del 23 están en [la bitácora diaria](bitacora-hgs-crm-2026-12-22-y-plan-2026-12-23.md). No acredita migración de dealers, conexión GHL, envío Meta ni pruebas productivas.

## Alcance de cada fuente

El backlog integral `HGS-APEX-backlog-integral-y-transicion-GHL-2026-12-19.pdf` entregado por el usuario define la transformación de la web, la sustitución gradual de GHL y las puertas de prueba. La guía `IA_Madre_1987.md` entregada el 22 de diciembre describe el comportamiento conversacional **actual en agentes de WhatsApp de GoHighLevel**. Sus instrucciones son requisitos de producto para preservar y probar por cuenta, no una orden para modificar hoy los agentes activos ni para enviar mensajes. La versión de Stafford es referencia de estilo; cada dealer conserva su agente, reglas, horario y acciones propias, sin sincronización automática.

## Hallazgos del contraste

| Tema | Decisión para HGS Apex | Criterio verificable antes de sustituir GHL |
| --- | --- | --- |
| Identidad del agente | Mantener configuración, memoria, etapas, ofertas, canales y permisos por dealer. La guía común solo aporta estilo y secuencia compartida. | Exportación y comparación por ubicación; dos dealers QA sin mezcla de reglas, datos o credenciales. |
| Saludo y calificación | Ante saludo genérico, una respuesta breve y una pregunta; responder primero la consulta concreta, leer historial, omitir datos conocidos o rechazados y hacer una pregunta útil por turno. Distinguir plazo de compra, visita y disponibilidad para llamada. | Conversaciones sintéticas: saludo, modelo ya indicado, botón genérico, «para mañana», «sí» contextual, dato rechazado y pregunta concreta. |
| Último dato y contacto | Pedir permiso de contacto en el turno en que llega el último dato. La calificación y el permiso son hechos independientes; no disparar etapa por un «sí» ambiguo ni dos veces. Atención humana y rechazo de llamada no obligan a completar un cuestionario. | Transiciones y auditoría por dealer; opt-out detiene seguimiento, preferencia por chat conserva el canal permitido. |
| Hora y llamadas | Usar hora actual fiable de la ubicación en Virginia, no la hora mencionada por el comprador como si fuera el reloj. Antes/después de atención y domingo cambian la propuesta. Confirmar el **horario de llamadas** del equipo piloto, que puede diferir del horario del local o BDC. | Casos antes de abrir, dentro de horario, después de cerrar, sábado noche, domingo y hora local ausente; ninguna llamada inmediata fuera de política. |
| Cierre de GHL | En GHL, un solo `Stop Bot` con despedida en `Final Message` tras acuerdo explícito; sin despedida adicional. La pausa comercial de 24 h, la baja y la toma humana son estados distintos. | Comparar etiqueta, escenario y evento final por agente. Diseñar estados equivalentes en HGS antes del corte, sin copiar una acción propia de GHL como si fuera una API de HGS. |
| Canales compartidos | Lucki Mazda comparte agente WhatsApp/Facebook; limitar acciones específicas de WhatsApp a ese canal. | Simulación por canal y prueba de que un evento Messenger no activa la acción de WhatsApp. |
| Señal Meta | El simulador de diálogo no prueba recepción CAPI. El backlog pide acuse de un evento elegible real/QA, modo GHL o HGS directo exclusivo y un emisor por dealer/canal/tipo/evento. | Conciliar libro, proveedor y acuse; ningún dato de cliente ni señal de prueba en producción fuera de la ventana aprobada. |

### Reglas locales a conservar en la matriz por dealer

| Agente GHL indicado en la guía | Particularidades que requieren comparación con su cuenta | Horario de referencia de la guía, Virginia |
| --- | --- | --- |
| Ia Stafford | Inicial por tipo de vehículo, identificación e ingresos, plazos y etapas Stafford. | Lunes a sábado, 9:00–19:00. |
| Carhub Stafford Whatsapp | Contado/financiado, experiencia previa y comprobantes de ingresos según política local. | Lunes a sábado, 9:00–19:00. |
| Lucki mazda ai | Nuevos/usados, campañas/fotos, solicitud de llamada, coordinación humana y agente compartido con Facebook. | Lunes a sábado, 9:00–20:00. |
| ia_offlease_fredericksburg | Cuenta sin «2», inicial flexible, trade-in, contado, números internacionales y etapas propias. | Lunes a sábado, 9:00–19:00 del BDC. |

Estos horarios son referencias del documento, **no** configuración verificada de llamadas. Tampoco prueban cuál dealer será el piloto. Deben cotejarse con la ubicación y el equipo antes de aplicarlos en HGS.

## APX-00: inventario local comprobado al iniciar

| Función actual | Destino del backlog | Evidencia local y límite |
| --- | --- | --- |
| Inicio | Hoy | `HomeDashboard` y navegación `Inicio` existen. Falta el contrato de prioridades, SLA y métricas con fuente/corte. |
| Bandeja | BDC | `InboxView` existe y el frontend tiene hilo/editor/asignación. El ciclo de espera y la atribución B ya tienen cierre local; vehículo vigente requiere las tareas de inventario. |
| Contactos, Oportunidades, Tareas | Subvistas de trabajo/Core | Vistas y accesos en `App.tsx` y `navigation.ts`; no retirar hasta que sus acciones y enlaces tengan destino probado. |
| Calendario | Visitas | `CalendarView` existe. Llegada y venta verificada no se deducen de una cita. |
| Reportes | Resultados | `ReportsView` existe. Gasto, anuncio, visitas y ventas requieren fuentes y denominadores nuevos. |
| SofIA y Automatizaciones | Borrador en BDC y herramientas de gestor | Vistas actuales de configuración/agentes y Flow Builder existen. El asesor no debe abrir esa configuración; se corrigió el atajo del avatar en esta primera entrega. |
| Configuración/Meta y Admin | Configuración autorizada y panel global | Existen navegación y vistas. La UI por rol no sustituye autorización API ni RLS. |
| Inventario | Crear | Al iniciar no había vista ni fuente DMS autorizada. La vista y el importador local se añadieron después en PO-I01/I02; aún no hay fuente real. No mostrar unidades o fotos de ejemplo como stock. |
| Marca/navegación | Apex | Shell y login aún muestran HGS CRM. El logo/tokens Apex, mapeo de rutas y flag reversible siguen pendientes. |

El backend activo está en el repositorio hermano `C:\dev\1987-bdc-os-backend`, fuera de este checkout. Su código local se inspeccionó, pero esta lectura no acredita la versión desplegada. La carpeta `1987-bdc-os-backend` dentro del frontend y `tmp/backend-33f8a2e-20261218` son copias temporales, no la fuente de edición. El inventario efectivo de GHL, sus cuentas, workflows, números, formularios, credenciales, tráfico y respaldos sigue sin verificar.

### PO-01: hallazgos de código local para reproducir

| Caso | Evidencia observada en el backend hermano | Prueba necesaria |
| --- | --- | --- |
| B-01, espera humana | `opportunities.controller.ts` obtiene el último mensaje entrante mediante `ORDER BY ... DESC LIMIT 1` y usa su `created_at` como `waitingSince` y origen de `dueAt`. El E2E actual comprueba lectura/reasignación, pero no una segunda entrada antes de la respuesta. | Semilla sintética 10:00/10:40/10:50/10:52; verificar 50 minutos de espera y 5 de atraso a las 10:50, cierre solo al enviar la respuesta humana. |
| M-01, anuncio pertinente | `postgres-webhook.repository.ts` conserva `c.ctwa_clid` previo con `COALESCE(c.ctwa_clid, EXCLUDED.ctwa_clid)`. `postgres-qualification-signal.repository.ts` lee ese clic del contacto para armar `LeadSubmitted`. No hay linaje por mensaje/entrada publicitaria en esas rutas. | Dos clics A/B del mismo contacto, calificación causada por B y venta de vehículo alternativo; la señal debe usar B y dejar A en historial, sin herencia en un chat orgánico. |

El caso B-01 se reprodujo después en una base PostgreSQL QA aislada: la segunda entrada movía `waitingSince` de la primera a la última. La corrección local guarda ciclos en `conversation_response_cycles`, abiertos por el primer mensaje entrante sin respuesta humana y cerrados únicamente al confirmar el envío humano. La migración recupera el ciclo pendiente de conversaciones anteriores; no reconstruye los ciclos históricos ya cerrados. La consulta del dashboard usa `opened_at` persistido para `waitingSince` y `dueAt`, conserva el último entrante para el resumen y devuelve `lastInboundAt` por separado. Una entrada posterior a una respuesta abre otro ciclo. La prueba se amplió con insistencia, automatización, lectura, reasignación, borrador y envío humano. El frontend distingue «Sin respuesta desde» de «Último entrante» y muestra 5 minutos de atraso sin redondearlo a 6. A efectos del reloj, toda entrada del cliente abre una espera; clasificar semánticamente si es una pregunta queda pendiente de una política explícita, para evitar excluir consultas válidas por una heurística de texto.

**PO-B01, cierre local:** migración repetida sin reabrir ciclos cerrados; E2E PostgreSQL sintético aprobado con cierre medido en 52 minutos, segundo ciclo y visibilidad del asesor antes/después de asignación. Frontend: compilación, 127 pruebas unitarias y tres casos Chrome aprobados; se revisaron capturas de Hoy en escritorio y móvil. Bandeja y Reportes no calculan hoy este SLA por separado. Las capturas y los datos QA son simulados; no hubo envío a proveedores ni validación productiva.

**PO-M01, cierre local posterior al diagnóstico:** el backend conserva el primer `ctwa_clid` del contacto y registra cada nueva entrada publicitaria en `marketing_touchpoints` con dealer, conversación y mensaje. La señal se asocia al mensaje que produjo la calificación; QA-018 local vinculó el clic B y evitó heredar el clic en el chat orgánico. Fuentes ambiguas o eventos anteriores sin vínculo pasan a revisión de gestor; se probó aislamiento entre dealers y reintentos. La UI de revisión se comprobó en Chrome, escritorio y móvil, contra los contenedores locales. No hubo envío real a Meta ni activación de CAPI. La venta con vehículo alternativo y folio DMS sigue en PO-R01.

## Primer cambio ejecutado y siguiente tramo

Se cerró en el frontend el acceso de un asesor a Configuración a través del avatar. La navegación de `App.tsx` ahora acepta solo secciones presentes en su menú autorizado, y el avatar del asesor deja de ser un botón. Se añadió una prueba de asesor con sección restaurada indebidamente y otra de gestor que conserva el acceso. Es una corrección de interfaz; las pruebas de permisos API/RLS de PO-A01 siguen pendientes.

El siguiente tramo de este corte inicial era PO-M02; quedó implementado localmente más tarde el mismo día, junto con PO-M03/M04 e I01/I02. Véase la [bitácora de cierre](bitacora-hgs-crm-2026-12-22-y-plan-2026-12-23.md) para el estado vigente. Antes de cambiar agentes o cortar GHL, completar APX-G01 con inventario verificable del dealer piloto y revisar los contratos locales de horario, acciones, cierre y datos con sus responsables. El selector CAPI GHL/HGS directo permanece apagado; falta el contrato D-04 y la validación productiva de PO-M04.

Decisión D-01 confirmada por el usuario: `LeadSubmitted` se registra una vez por **oportunidad elegible**, con ID estable ante reintentos o cambios de asesor. Dos oportunidades del mismo contacto pueden tener señales distintas. PO-M03 comienza con comparación local y registro durable por dealer, oportunidad y evento; esta fase no envía eventos a Meta. La activación del emisor sigue sujeta a los contratos de proveedor, reconciliación y validación de PO-M04.
