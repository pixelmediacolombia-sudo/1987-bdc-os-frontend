# HGS Apex — transformación del CRM y migración gradual desde GHL

## Continuidad APX-G09 · 30 de diciembre de 2026

Se incorpora un inventario QA por dealer de formularios y páginas, validación del mapeo y los textos
de consentimiento, ensayo de captura sin duplicados y selección/retorno local con historial. El
administrador global opera y el gestor consulta su dealer; el asesor no accede a migración. Se
conservan las cuentas QA existentes y sus datos. Solo se aceptan manifiestos QA con URLs `.invalid`;
no es un importador de exportaciones reales de GHL ni un constructor de páginas.

Las capturas QA conservan campos originales y normalizados, formulario/página de origen, actor,
fecha y consentimiento de tratamiento/marketing. Crean únicamente contactos sintéticos propios,
sin fusionar ni cambiar el consentimiento de los anteriores. No se publican formularios o páginas,
no se aplican redirecciones y no hay llamadas ni envíos a proveedores. El inventario real, decisión
de alternativa, contratos, consentimiento legal, accesos del dealer piloto y pruebas de tráfico real
siguen pendientes. GHL conserva los flujos que dependan de sus formularios y páginas.

[Avance local APX-G09 y archivos](avance-apx-g09-formularios-paginas-local-2026-12-30.md).

## Continuidad APX-G08 · 30 de diciembre de 2026

Se implementan y ensayan en QA local la procedencia del anuncio B y el VIN declarado con referencia,
los denominadores del conjunto filtrado, la distinción de acuses sintéticos y el bloqueo de reenvíos
inciertos, reservas vencidas y segundas oportunidades con el mismo origen. Meta, sus reportes y las
herramientas de señales quedan restringidos al gestor de su dealer y al administrador global,
incluidas las herramientas de la bandeja. El asesor conserva la calificación y operación comercial.

La continuación local incorpora conciliación manual con evidencia, bloqueo de reintentos,
historial de selección y retorno con comprobación de pendientes, concurrencia y versiones. Los
registros originales conservan identidad, emisor y acuse. El ensayo permanente de Instagram
restaura la selección original; las pruebas de workers se ejecutan en una base desechable.

La activación real de CAPI y el corte de emisor siguen pendientes de contratos, adaptador GHL y credenciales por
dealer, conciliación de emisores externos/en vuelo y validación con Meta/GHL y DMS. Se mantiene
`delivery_enabled=false`; no se elimina esa restricción en la base de la aplicación. No se declara
una sustitución real de GHL ni cierre productivo de APX-G08.

[Demostración QA, validaciones y archivos de esta continuación](avance-apx-g08-capi-reportes-local-2026-12-30.md).

[Cierre posterior de las comprobaciones locales](cierre-apx-g08-comprobaciones-locales-2026-12-30.md).

**Registro:** 19 de diciembre de 2026. **Inicio previsto:** lunes 21 de diciembre de 2026. **Estado:** backlog y decisiones originales; las entregas locales posteriores se registran por fecha abajo. **Alcance actual:** web HGS Apex de escritorio y móvil responsive, plataforma HGS, migración de un dealer piloto y luego expansión por dealer. **Fase futura separada:** app móvil instalable, sin bloquear el piloto actual. Este documento complementa el [backlog comercial del PO](backlog-po-inteligencia-comercial-hgs-crm-2026-12-18.md) y el [plan de producción](backlog-produccion-meta-y-validacion-hgs-crm-2026-12-18.md).

**Fuentes del PO:** [HGS Apex CRM Dealer](referencias-po/HGS-APEX-CRM-Dealer-2026-12-19.pdf), 13 páginas, es la referencia visual y del caso QA-018; [Plan de transición desde GHL](referencias-po/HGS-APEX-Plan-de-transicion-desde-GHL-2026-12-19.pdf), 5 páginas, define cobertura, dependencias y puertas de migración. Ambas contienen prototipos y datos simulados. Los elementos visuales se reproducirán con activos y tipografía aprobados, sin presentar la simulación como dato real.

## Decisión de producto y límites de la transformación

- **HGS** guarda datos, permisos, historial y reglas. **Apex** es la experiencia de escritorio y móvil para 1987, dealer, BDC y ventas. **SofIA** asiste al humano. El producto puede ofrecerse como HGS Core, HGS Intelligence y servicios de 1987; la modularidad comercial no autoriza a debilitar aislamiento por dealer.
- **Raster sigue siendo la skill de UI**: retícula, alineación, controles cuadrados, jerarquía, foco y estados claros. Se adapta a la identidad HGS Apex del PDF: cabecera oscura, superficies claras, acento naranja, tipografía de alto contraste, fotografía aprobada y composición por rol. La instrucción nueva del usuario reemplaza la regla histórica de conservar la paleta y presentación de HGS CRM.
- **El logo objetivo es el HGS Apex del PDF**, por decisión expresa del usuario: tres trazos naranjas, palabra HGS y APEX. Sustituye en la presentación al asset actual `public/hgs-crm.png`, que usa el símbolo sonriente. APX-01 preparará el arte maestro fiel al PDF (vector, variantes clara/oscura, favicon, ícono móvil, tamaño mínimo y uso); comprobará derechos/fuente original antes de publicarlo. No usar una captura borrosa como logo final.
- **Fidelidad visual:** los diseños de escritorio de las páginas 1–8 y las tres experiencias móviles de las páginas 9–12 son el objetivo de apariencia, orden, densidad y estados por rol. Los textos, cifras, fotos y vehículos ilustrativos se sustituyen por datos autorizados. El diseño debe seguir siendo usable con textos reales, ES/EN, estados vacíos, error y carga.
- **GHL continúa durante la transición.** Se retira de la operación de cada dealer solo después de probar las sustituciones y la reversión. Los dos modos de señal CAPI ya pedidos —GHL emite o HGS directo— permanecen en el producto como capacidad opcional, pero un dealer migrado debe funcionar sin GHL. Para cada dealer, canal y evento hay un único dueño/emisor activo; nunca hacer fallback automático tras un fallo.
- **Móvil ahora:** construir las experiencias de las páginas 9–12 como **web responsive** en el proyecto React/Vite existente. La decisión posterior del usuario aplaza una app instalable. No hay proyecto Android/iOS/Expo/Flutter/Capacitor en este repositorio; APX-M00…M04 quedan en una fase futura y no bloquean el piloto ni el cierre web de HGS Apex.

## Inventario de lo que tenemos y destino propuesto

**Base observada:** `src/presentation/app/navigation.ts`, `App.tsx`, `layouts/AppShell.tsx`, `styles/App.css`, `styles/raster.css`, `styles/viewport-shell.css`, vistas de cada módulo y `public/hgs-crm.png`. Esto inventaría la interfaz en el repositorio; el estado de cada integración externa y del backend se verificará en APX-00 antes de marcar una función como sustituida.

| Hoy en HGS CRM | En HGS Apex | Decisión de migración |
| --- | --- | --- |
| `Inicio` / resumen diario | **Hoy** para gerencia, líder y asesor, con prioridades, espera, inversión y siguiente acción según rol (PDF pp. 1, 9–10). | **Transformar** la vista; reutilizar fuentes de pendientes y métricas válidas. No trasladar tarjetas duplicadas ni cifras sin fuente/corte. |
| `Bandeja` + asignación | **BDC** con cola, hilo, SLA continuo, contexto publicitario, inventario y borrador SofIA (pp. 2–3, 11). | **Conservar la operación y rediseñar** la presentación; mantener filtros, paginación, historial, editor, lectura/respuesta, asignación y scroll del hilo. |
| `Contactos` | Ficha del comprador dentro de BDC/Core: origen, consentimiento, historial y responsable. | **Conservar datos y funciones**; decidir acceso secundario desde BDC, no borrar la ruta ni los permisos antes de validar uso y enlaces. |
| `Oportunidades` | Etapas comerciales ligadas a BDC, cita, visita y venta. | **Conservar el embudo** y ampliarlo; puede quedar como subvista, sin perder cambios de etapa ni auditoría. |
| `Tareas` | Próxima acción y alertas BDC/inventario/visitas. | **Conservar motor y datos**; integrar tareas en las vistas de trabajo, evitando una segunda cola contradictoria. |
| `Calendario` | **Visitas**: cita, reprogramación, llegada y cierre verificado (pp. 6, 12). | **Transformar** la agenda existente; la llegada no acredita venta y se conserva historial de cambios. |
| `Reportes` | **Resultados** por anuncio, mensajes, chats únicos, calificados, citas, visitas y ventas (p. 7). | **Ampliar** los reportes actuales; mantener filtros y exportación autorizada, aclarar fuente y denominador. |
| `SofIA` | Configuración de inteligencia para gestor/admin y borrador contextual en BDC para asesor. | **Conservar el motor y políticas**; evitar que el asesor entre a configuración o que un borrador se envíe solo. |
| `Automatizaciones` | **Apex Flow Builder** para gestores/admin: diseñar, simular, versionar y observar flujos (plan GHL p. 2). | **Conservar el motor actual** y evolucionar su editor; no borrar workflows, ejecuciones ni reglas de ronda. Puede salir del menú principal operativo y quedar en herramientas del gestor. |
| `Configuración` del dealer y panel Admin | Configuración, personas, activos y Meta para roles autorizados; administración global separada. | **Conservar** invitaciones, políticas, tokens, auditoría, salud y control global. Reordenar menús; nunca exponer secretos ni opciones de gestor al asesor. |
| Sin módulo de inventario | **Inventario** y demanda sin coincidencia (pp. 4–5). | **Crear** sobre la fuente autorizada del dealer, sin inventar stock/fotos ni sustituir datos de otro dealer. |
| Integración Meta actual / CAPI parcial | **Meta**: canales autorizados, procedencia, estado de señal y modo GHL/HGS (p. 8). | **Ampliar** según PO-M01…M04-H; pantallas de diagnóstico solo para roles permitidos. |
| Sidebar Raster, marca HGS CRM y `product-tag` CRM | Barra/nav HGS Apex del PDF para escritorio, navegación adaptada por rol en móvil. | **Sustituir** presentación, logo, etiquetas y tokens. Mantener teclado, búsqueda, notificaciones y acceso por rol si aportan valor; ocultar o retirar elementos redundantes solo tras auditoría APX-00. |
| Web responsive | Web Apex con **Hoy, BDC y Visitas móviles** por rol, según pp. 9–12. | **Transformar** la web actual; APX-W01 verifica móvil responsive. App instalable queda como trabajo futuro y reutilizará API/reglas cuando se autorice. |

**Candidatos a retirar de la experiencia principal, sujetos a APX-00:** marca y copy “HGS CRM”/“primera entrega”, tarjetas de resumen repetidas o sin trazabilidad, menús principales que solo repiten una subvista de BDC/Visitas/Resultados, controles demostrativos sin contrato real y decoración Raster que contradiga Apex. Su retiro es de **presentación**, no eliminación automática de datos, endpoints, permisos, automatizaciones, contactos o auditoría. Cada retiro exige inventario de uso, reemplazo navegable, prueba de enlaces y plan de reversión.

### Retiro concreto y condición para hacerlo

| Elemento actual o transitorio | Acción prevista | Condición previa |
| --- | --- | --- |
| `public/hgs-crm.png`, textos HGS CRM y `product-tag` CRM | Sustituir por logo HGS Apex del PDF y nombre nuevo en shell, login, favicon y metadatos visibles. | APX-01 aprueba asset nítido; APX-04 prueba navegación y login; referencia anterior queda disponible para rollback durante el piloto. |
| Sidebar de navegación como menú principal y estilo negro/gris actual | Reemplazar por navegación Apex según rol y viewport; conservar Raster como retícula y sistema de controles. | APX-03 asigna destino a cada ruta; APX-Q01 prueba desktop/móvil y accesos de asesor, gestor, ventas y admin. |
| Tarjetas, métricas y accesos duplicados entre Inicio, Bandeja y Reportes | Consolidar en Hoy/BDC/Resultados con una fuente de verdad y hora de corte. | Comparar números y acciones anteriores/nuevos; no eliminar una acción sin destino. |
| Entradas principales Contactos, Oportunidades, Tareas, SofIA, Automatizaciones y Configuración cuando no correspondan al rol | Mover a subnavegación contextual o herramientas de gestor/admin; ocultar al asesor lo que no puede operar. | Verificar rutas directas, búsqueda, permisos de API y tareas reales por rol; conservar módulo y datos. |
| Placeholders de “primera entrega”, demos no conectadas y cifras ilustrativas | Retirar al conectar el módulo real; mostrar estados honestos de carga, vacío, error o pendiente. | Fuente/contrato verificable y prueba de ausencia de datos de ejemplo en producción. |
| Flujos, números y emisiones GHL de un dealer migrado | Desactivar por **función/canal/evento** y eventualmente retirar su dependencia operativa; conservar exportación, historial, auditoría y opción GHL de CAPI aislada si se requiere respaldo. | APX-P01/APX-P03 con conciliación, permiso de corte y reversión; cancelar suscripción GHL solo cuando ningún dealer/proceso activo dependa. |

### Pantallas que deben parecerse al PDF

| Referencia | Vista web Apex y comprobación |
| --- | --- |
| Páginas 1 y 9–10 | **Hoy** de gerencia: barra negra, logo Apex, hero fotográfico aprobado, bloque de métricas con corte y lista de tres prioridades; en móvil, misma información sin desbordamiento ni cifras ficticias. |
| Páginas 2–3 y 11 | **BDC** de asesor y supervisor: caso QA-018, espera 50 min, asignación, anuncio B, borrador SofIA y panel de inventario; en móvil el hilo sigue legible y desplazable. |
| Páginas 4–5 | **Inventario** y demanda no cubierta: fichas de unidades con VIN, precio, millas, estado/fuente y alerta de anuncio de RAV4 vendida. |
| Páginas 6 y 12 | **Visitas**: línea de tiempo, cita, llegada y venta comprobada como hechos separados, con vista móvil de ventas. |
| Página 7 | **Resultados**: gasto, mensajes, chats únicos, calificados, citas, visitas y ventas con denominador/corte y fuente verificable. |
| Página 8 | **Meta**: origen A/B y una señal lógica; mostrar emisor activo, acuse y motivo sin exponer secretos ni duplicar envíos. |

El PDF fija jerarquía, composición, logo y color. La fotografía y tipografías de producción necesitan origen autorizado; los datos del ejemplo no sustituyen resultados reales. Registrar capturas del mismo viewport, rol, idioma y estado de datos para comparar antes/después, con diferencias justificadas por accesibilidad o contenido dinámico.

## Cobertura de GHL antes de retirar un dealer

| Función que podría depender de GHL | Sustitución y prueba exigida en HGS Apex | Estado del plan |
| --- | --- | --- |
| Contactos, CRM, subcuentas | Importación por dealer de identificadores, responsables, origen, consentimiento e historial; aislamiento de usuarios, activos, números y destinos. | APX-G01/G02; verificar integridad, duplicados y permisos. |
| WhatsApp, Messenger, Instagram y conversaciones | Webhook firmado, bandeja, entrega/estado, respuesta humana, adjuntos permitidos, deduplicación, reintento y continuidad del hilo. | APX-G03, canal por canal y número por número. |
| SMS y llamadas | Inventario de números/proveedor, reglas legales/consentimiento, enrutamiento y continuidad; proveedor conectado directamente a HGS. | APX-G04; no declarar reemplazado hasta probar recepción y salida reales. |
| SofIA / IA conversacional | Historial y memoria en HGS, inventario vigente, borrador revisado, toma humana y opt-out. | PO-S01 y APX-G05; sin autoenvío no autorizado. |
| Automatizaciones / Flow Builder | Importar o reconstruir disparadores, condiciones, esperas y acciones usados; versión, simulación, logs, idempotencia y rollback. | APX-G06; no migrar workflows ciegamente ni duplicar acciones. |
| Embudo, tareas, calendarios | Etapas, responsables, citas, reprogramaciones, cancelaciones, llegada y venta acreditada. | APX-G07; comparar registros y tiempos. |
| CAPI, reportes y anuncios | Señal única, atribución de entrada B, acuse y denominadores con fuente; modos GHL/HGS exclusivos. | PO-M01…M04-H, PO-R01 y APX-G08. |
| Formularios y páginas | Inventariar dependencias por dealer y definir alternativa; constructor propio en fase posterior. | APX-G09; GHL sigue activo para esta función mientras no exista sustitución aprobada. |

**Servicios que seguirán externos:** Meta para canales/anuncios, proveedor de modelos para SofIA, nube, DMS/inventario, y proveedor de SMS/voz si se ofrece. n8n es opcional para integraciones puntuales; el flujo esencial debe ejecutarse en HGS. Pasarela de cobro es opcional. Comparar costo real de GHL con canales, IA, nube, soporte y mantenimiento antes de afirmar ahorros.

## Backlog ordenado para iniciar el lunes

| ID | Prioridad y entrega | Criterio observable de cierre |
| --- | --- | --- |
| APX-00 | P0 · Inventariar por dealer funciones reales usadas en GHL, rutas/módulos HGS, datos, dependencias, assets, pantallas, accesos y tráfico. Marcar **conservar / transformar / retirar / crear** con dueño. Capturar base visual web y uso de navegación. | Matriz firmada por 1987/dealer, brechas reales y rutas críticas; ningún módulo se elimina por apariencia. Estado actual y destino documentados. |
| APX-01 | P0 · Adoptar el logo HGS Apex de tres trazos del PDF; obtener o reconstruir fielmente su arte escalable, variantes, favicon, tokens de color, fuentes, iconografía, fotografía con derechos y guía ES/EN. | Comparación con el PDF y asset original si se entrega; logo claro/oscuro nítido en web responsive, contraste y foco visibles. El símbolo sonriente actual deja de mostrarse cuando el shell Apex pase sus pruebas. |
| APX-02 | P0 · Adaptar Raster a Apex en tokens/componentes: barra oscura, naranja, fondos claros, números, tablas, botones, estados y composición escritorio/móvil. Documentar piezas reutilizables y variantes por rol. | Catálogo visual consistente; sin estilos locales que contradigan tokens; componentes responden a contenido real y teclado. |
| APX-03 | P0 · Definir mapa de información y rutas: Hoy, BDC, Inventario, Visitas, Resultados, Meta; acceso secundario a Contactos, Oportunidades, Tareas, SofIA, Flow Builder y Configuración según rol. Mantener enlaces antiguos durante migración. | Cada función actual tiene destino y permiso explícito; deep links, búsqueda y retorno conservados; asesor no ve configuración ni casos no asignados. |
| APX-04 | P0 · Migrar shell, login/invitaciones, navegación y cabecera a HGS Apex con flag por dealer/rol. Admin global mantiene operación propia bajo identidad Apex. | Cambio reversible entre shell anterior y Apex; sesión, idioma, roles, notificaciones, búsqueda y accesibilidad sin regresión. |
| APX-05 | P0 · Construir Hoy y BDC Apex con QA-018 (PDF pp. 1–3) sobre servicios existentes y nuevas reglas PO-B01/M01. | Comparación visual por viewport y rol; 50 min de espera reales, borrador sin autoenvío, caso ajeno inaccesible, historial/filtros/editor íntegros. |
| APX-06 | P0 · Inventario y Visitas Apex (pp. 4–6), fuente DMS/proveedor, VIN, stock, precio, demanda, agenda y check-in. | Oferta obsoleta bloqueada; cita, llegada y venta separadas; falla de fuente visible y reversible. |
| APX-07 | P1 · Resultados y Meta Apex (pp. 7–8) con gasto, cohortes y señales trazables. | Mismo anuncio B, vehículo alternativo vendido, acuse del emisor seleccionado; datos ilustrativos nunca aparecen como reales. |
| APX-08 | P1 · Integrar SofIA, Flow Builder, Contactos, Oportunidades, Tareas y Configuración en la nueva arquitectura de vistas; retirar solo duplicaciones aprobadas. | Sin pérdida de CRUD, políticas, workflows, historial o permisos; navegación clara para asesor, gestor y admin. |
| APX-W01 | P0 · Web responsive de las pp. 9–12: Hoy de gerencia, BDC del asesor y Visitas de ventas, con la misma identidad Raster + Apex y datos compartidos con escritorio. | Pruebas en navegadores móviles/tamaños representativos: sin desbordamiento ni controles tapados; navegación, hilo con scroll, sesiones, permisos y QA-018 conservados. No se presenta como app instalable. |
| APX-M00 | **Fase futura** · Elegir tecnología, distribución y alcance de app instalable iOS/Android; definir login, revocación, notificaciones, cámara/offline si hacen falta y telemetría. | Decisión posterior con costo, mantenimiento, permisos y reutilización de API; no bloquea APX-P01. |
| APX-M01…M04 | **Fase futura** · Si se autoriza la app instalable, portar identidad, roles, BDC, Hoy y Visitas sobre API HGS, sin duplicar reglas de negocio. | Pruebas propias en dispositivos/emuladores y publicación separada; fuera del alcance y métricas del piloto web actual. |
| APX-G01 | P0 · Inventariar GHL por dealer y extraer copia verificable de contactos, mensajes, consentimientos, citas, origen, workflows, números, formularios y páginas usados. | Archivo/backup restaurable, conteos y mapa de IDs sin secretos en el informe; propietario y ventana por origen. |
| APX-G02 | P0 · Normalizar e importar datos a HGS con IDs de origen, procedencia, consentimientos, responsables y fechas; preservar historial y soporte de reejecución. | Importación repetida no duplica; conteos y muestras conciliados, rollback de prueba y cero mezcla de dealers. |
| APX-G03 | P0 · Conectar WhatsApp, Messenger e Instagram directamente a HGS, uno por activo; migrar bandeja, estados de entrega y adjuntos admitidos. | Webhook firmado, entrada/salida QA y deduplicación por canal/número; no se corta GHL en un canal no validado. |
| APX-G04 | P1 si el piloto lo usa · Definir proveedor directo de SMS/voz, números, consentimiento, enrutamiento y continuidad de llamadas/historial. | Recibir/enviar y registrar estado en QA antes de mover número; si no existe sustituto, mantener GHL para ese flujo y no declarar retiro total. |
| APX-G05 | P0 · Trasladar la atención asistida a SofIA sobre memoria y reglas HGS con inventario vigente y cesión humana. | QA-018 en ES/EN; borrador revisado, opt-out y toma humana detienen respuestas automáticas; cero fuga entre dealers. |
| APX-G06 | P0 · Inventariar workflows GHL activos y reconstruir los esenciales en Apex Flow Builder con versión, simulación, logs y rollback. | Misma condición/acción en casos QA, asignación en ronda conservada, reintentos idempotentes y cero doble acción mientras coexisten. |
| APX-G07 | P0 · Migrar embudo, tareas y agenda: etapa, responsable, confirmación/reprogramación/cancelación, llegada y venta verificada. | Citas y estados conciliados, sin cita duplicada o perdida; llegada y venta separadas con fuente. |
| APX-G08 | P0 · Migrar CAPI y reportes con origen de anuncio, emisor único por dealer/canal/evento, acuse y denominadores verificables. | Modo GHL o HGS directo exclusivo; cambio con pendientes conciliados, QA-018 vincula anuncio B a venta de alternativa, cero doble conversión. |
| APX-G09 | P1 condicionado · Inventariar formularios/páginas GHL por dealer y construir o contratar alternativa si están en uso; el constructor HGS propio es fase posterior. | Captura y consentimiento no se pierden al redirigir; si no hay alternativa aprobada, GHL sigue activo para esos formularios/páginas. |
| APX-Q01 | P0 · Regresión visual y funcional de la **web responsive** contra PDF y comportamiento previo. | Capturas comparadas en escritorio y navegador móvil por rol, ES/EN, carga/vacío/error; unitarias, API, E2E, accesibilidad y contenedores verificados. App instalable fuera de esta puerta. |
| APX-P01 | P0 · Piloto de una sucursal con datos/activos QA y plan de retorno; pasar por las cuatro puertas de migración de la p. 5 del PO. | Demostración anuncio → conversación → cita → visita → venta, conciliación sin pérdida/duplicado y reversión ensayada antes de autorizar corte. |

## Apunte de ejecución · 26 de diciembre de 2026

| ID | Estado de este corte | Evidencia y límite |
| --- | --- | --- |
| APX-05 | Validación funcional local de Hoy y BDC completada con QA-018. | [Prueba de 50 minutos, roles, historial, filtros y borrador sin autoenvío](validacion-apx-05-qa018-local-2026-12-26.md). Aprobación visual del PO y pruebas productivas diferidas. |
| APX-06 | Inventario y Visitas implementados y probados localmente. Se bloquea oferta obsoleta; la fuente fallida se muestra y se recupera; cita, llegada manual y folio declarado se conservan separados. | [Detalle, pruebas y capturas](avance-apx-06-local-2026-12-26.md). D-02 y D-03 siguen abiertos para check-in, DMS e inventario reales. No se atribuye una venta verificada a un folio escrito a mano. |

La [bitácora del día](bitacora-hgs-crm-2026-12-26.md) separa lo ejecutado de las dependencias productivas. Las alertas de precio/stock actuales son de sesión; una tarea BDC persistente no forma parte del criterio local de cierre de APX-06.

## Secuencia de migración y reglas de reversión

### Continuidad local · 28 de diciembre de 2026

APX-07 incorporó [Resultados con procedencia](avance-apx-07-resultados-local-2026-12-28.md) y la [vista Meta de consulta y trazabilidad](avance-apx-07-meta-local-2026-12-28.md). Meta distingue emisor actual e histórico y liga la señal a su anuncio/mensaje, contacto, oportunidad, citas y evidencia visible por rol. Su validación local no acredita gasto, una venta DMS, un VIN anunciado que aún no se persiste ni una entrega real a Meta/GHL. APX-07 conserva abiertos esos criterios de fuente/proveedor y la aprobación productiva; los detalles y resultados finales de la tarea están en su documento de avance.

APX-08 tiene una primera parte implementada y validada con [Contactos, Oportunidades y Tareas](avance-apx-08-contactos-oportunidades-tareas-local-2026-12-28.md): navegación entre registros, contexto, acciones e historial con permiso por rol y dealer único. Oportunidades incorpora columnas amplias y scroll nativo ajustado a pantalla, sin Anterior/Siguiente, por corrección del usuario. Solo local, sin publicación autorizada para esta entrega. QA reutiliza siempre `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`; SofIA, Automatizaciones y Configuración continúan después.

Revisión visual posterior de la misma primera parte: [tarjetas compactas y panel lateral de Oportunidades](avance-apx-08-oportunidades-compactas-local-2026-12-28.md), con edición explícita, notas e historial y scroll vertical por etapa. Conserva las mismas cuentas QA permanentes y el alcance exclusivamente local.

**Cierre posterior de APX-08 en local:** [SofIA, Flow Builder y Configuración integrados y validados](avance-apx-08-sofia-automatizaciones-configuracion-local-2026-12-28.md). Se completan las vistas pendientes, navegación entre herramientas, protección de ediciones, recuperación de errores, editor móvil y hover solicitado para Automatizaciones. Se mantienen `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, el dealer único y las demos permanentes. Frontend 174/174, regresión móvil 39/39, backend 3/3 y recorridos Chrome aprobados. Este cierre sustituye el estado parcial anterior de APX-08 para su alcance local; no sustituye aceptación del PO, proveedores o producción. Sin commit ni push.

Autorización posterior de publicación: el usuario pidió subir APX-08 después de [corregir el estado de guardado al usar zoom](ajuste-apx-08-zoom-canvas-local-2026-12-28.md). Suite frontend final 176/176, backend 3/3 y Chrome aprobado; las acciones de vista no escriben el workflow ni crean revisiones. Se preparan Conventional Commits para backend y frontend conservando las mismas cuentas QA y excluyendo credenciales, scripts privados y cambios ajenos.

1. **Preparar datos propios:** inventario GHL por dealer; exportación y copia; importación idempotente de contactos, mensajes, consentimientos, citas, inventario y procedencia; conciliación con identificadores y restauración de prueba. Mantener GHL como origen operativo.
2. **Operar en Apex sin salida externa nueva:** web y app sobre HGS con datos QA; BDC atiende/reasigna, SofIA prepara borradores, se verifican unidades y citas. Una intervención humana detiene respuestas automáticas. Comparar comportamiento con GHL y cerrar brechas.
3. **Migrar canales y eventos uno por uno:** cada número/página/activo tiene dueño, fecha de corte, estado en vuelo y plan de reversión. Primero GHL emite CAPI y HGS compara; pausar GHL, conciliar pendientes y activar HGS directo solo con autorización. Un evento mantiene ID y dueño originales; ante acuse incierto investigar antes de reenviar. Las dos implementaciones siguen disponibles, pero solo una activa por dealer/canal/evento.
4. **Piloto y expansión:** una sucursal opera anuncio → venta sin depender de GHL; verificar mensajes, historial, citas, reporte y ausencia de doble CAPI. Repetir por dealer y función. Cancelar el servicio GHL solo cuando ningún dealer ni proceso activo lo necesite; conservar exportación y evidencia de cierre.

**Reversión mínima:** congelar nuevas salidas del flujo afectado, listar y conciliar pendientes/acuse, preservar el libro de eventos y el estado de conversación, volver al dueño anterior solo para eventos nuevos o pendientes inequívocos, verificar un caso QA y registrar quién autorizó el cambio. La reversión visual mediante flag no modifica datos ni vuelve a enviar mensajes.

## Puertas para no “arreglar uno y dañar otro”

- **Visual:** revisar en tamaños de referencia de escritorio y móvil cada pantalla de las pp. 1–12, con capturas anterior/nueva y diferencias aprobadas por PO. Mantener Raster; el PDF manda en identidad, orden y composición. Comparar estados reales de carga, cero datos, error, textos largos, ES/EN y zoom, no solo el caso ideal.
- **Funcional:** contratos API y permisos por rol, aislamiento de dos dealers, historial, búsqueda/filtros, asignación en ronda, lectura frente a respuesta, SLA, oportunidades, tareas, agenda, workflows y SofIA. Cada sección trasladada pasa sus pruebas anteriores antes de ocultar la vista vieja.
- **Móvil responsive actual:** pruebas web en anchos móviles, navegador real/emulado, red intermitente, sesión caducada, cambio de dealer, reintento y apertura de enlace. No duplicar un envío por reconexión. Las pruebas de una app instalable serán una fase futura independiente.
- **Migración:** conteos y muestras por entidad antes/después; consentimiento, identidad, medio, citas y atribución; backup/restauración; canal y evento con emisor único; prueba de rollback. Ningún “100 %” se declara con pruebas omitidas.
- **Producción:** mismas puertas en dealer QA y digest publicado; después rendimiento, ciberseguridad y recorrido general final. GHL permanece para las funciones no sustituidas. Ver [plan de producción](backlog-produccion-meta-y-validacion-hgs-crm-2026-12-18.md).

## Definiciones que se resolverán al iniciar

| ID | Decisión necesaria | Efecto si falta |
| --- | --- | --- |
| AX-D01 | Conseguir el arte maestro o confirmar reconstrucción fiel del **logo HGS Apex del PDF**, ya elegido por el usuario; verificar derechos de fotos y tipografías del prototipo. | El logo objetivo no está en duda, pero la publicación espera un asset nítido y con derecho de uso; se pueden construir tokens y layout con placeholders etiquetados. |
| AX-D02 | Mapa definitivo de roles: asesor, líder, gerencia, ventas en lote y 1987; cuáles pueden ver inversión, reasignar, registrar llegada y operar Meta. | No se publica una pantalla con datos amplios por suposición. |
| AX-D03 | Dealer/sucursal piloto, funciones GHL que realmente usa, números/páginas, exportaciones y responsable de cada canal. | No hay fecha de corte ni declaración de independencia de GHL. |
| AX-D04 | Para la **fase futura** de app instalable: tecnología, distribución, dispositivos mínimos, necesidad de push, cámara y offline. | No bloquea la web responsive ni el piloto; no se declara app instalable terminada por tener la web móvil. |
| AX-D05 | Fuente de inventario/visita/venta y acceso QA; proveedor de SMS/voz si aplica; alternativa de formularios/páginas. | GHL permanece en el flujo que aún dependa de ello. |
| AX-D06 | Contratos de cada emisor CAPI y autorización de corte por dealer, canal y evento. | HGS directo sigue apagado; no se arriesga doble conversión. |

## Estado local de APX-W01 · 28 de diciembre de 2026

APX-W01 completada y validada localmente para Hoy, BDC y Visitas, manteniendo Raster + Apex, los datos compartidos y los permisos existentes. QA real con **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**, sin cambiar cuentas, credenciales ni dealer. [Alcance, resultados, limitaciones, archivos y capturas Chrome](avance-apx-w01-responsive-local-2026-12-28.md).

Decisión posterior para AX-D02: **Reportes/Resultados y Meta** se reservan al **gestor** y al **administrador global**, con datos separados por dealer dentro de su ficha global. El asesor conserva su operación diaria; no accede a esos reportes por menú ni API. QA con **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test** y el administrador global existente para ese alcance exclusivo. [Implementación, archivos y validación](ajuste-reportes-meta-roles-local-2026-12-28.md). Esta decisión concreta no resuelve los demás permisos de líder/ventas ni la aceptación productiva.

Frontend reconstruido/recreado con cada lote de código; backend sin cambios en el alcance responsive original. Pruebas: frontend 176/176, Visitas 3/3, Chrome real 1/1 y regresiones Chrome con respuestas controladas 5/5. Al cerrar esa validación todavía no había commit ni push; el usuario autorizó después publicar APX-W01, sus casos QA permanentes y el ajuste de Reportes/Meta. Ver [preparación de publicación en bitácora](bitacora-hgs-crm-2026-12-28.md). La aprobación visual del PO, pruebas en teléfonos reales, proveedores y producción siguen abiertas. La siguiente tarea de regresión general es APX-Q01; no se ejecuta ni se declara cerrada mediante APX-W01.

## Estado local de APX-Q01 · 28 de diciembre de 2026

Regresión y correcciones completadas en su alcance local: **104 vistas** por rol, ES/EN y escritorio/móvil; **84 estados** de carga/vacío/error; teclado y foco de diálogos; API y aislamiento; preservación de mensajes y datos QA. Se corrigieron las preferencias de idioma del asesor, etiquetas ES/EN, contenido principal anidado, navegación móvil, nombre **Resultados** y la distinción entre error de consulta y directorio vacío en Contactos. [Informe, comparación con el PDF y límites](avance-apx-q01-regresion-local-2026-12-28.md).

QA siempre con **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**; se conservan cuentas, contraseñas, dealer único y casos visibles. El administrador global existente se utiliza solo para sus funciones. Se mantiene el caso **APX-Q01 QA · idiomas** en Bandeja y Contactos: el idioma de la interfaz no traduce ni modifica mensajes entrantes/salientes, vistas previas o borradores. No hubo envíos a proveedores.

Validación: **182/182** unitarias frontend, **26/26** tras los ajustes finales, Meta HTTP/PostgreSQL **1/1**, Chrome principal **7/7**, comprobaciones posteriores de textos **5/5**, cierre de Contactos **3/3** y regresiones APX-08/APX-W01 **4/4**. Se reconstruyeron/recrearon los contenedores afectados y se verificaron seis servicios saludables. [Archivos por repositorio y capturas](archivos-apx-q01-local-2026-12-28.md).

Este cierre local **no acredita aprobación visual del PO ni igualdad de píxeles con el PDF**. Quedan registradas las diferencias de composición Raster, fuentes/activos reales y roles de ventas pendientes. La aceptación visual, pruebas en dispositivos físicos, conexiones Meta/GHL, inventario/check-in/DMS y puertas del piloto productivo continúan abiertas. APX-P01 conserva esas dependencias. El cierre se realizó sin commit ni push; posteriormente el usuario autorizó publicar APX-Q01 en ambos repositorios con Conventional Commits. [Registro de publicación](bitacora-hgs-crm-2026-12-28.md).

## Estado local de APX-G01 · 28 de diciembre de 2026

**Completado el alcance autorizado de QA local.** El usuario decidió elegir el dealer real de GHL después. Se incorporan doce orígenes, respaldo QA verificable de 13 registros sintéticos y ensayo de recuperación en archivo aislado, con conteos, mapa de IDs y conservación literal del contenido. La extracción real y su cobertura no se declaran completadas. [Informe, diez archivos backend, quince de frontend, cuatro documentos y capturas](avance-apx-g01-qa-local-2026-12-28.md).

Decisión de autoridad: **solo el administrador global ejecuta operaciones de migración**. El gestor consulta el estado de su único dealer y recibe avisos persistentes internos; no carga, descarga ni restaura archivos, tampoco por API. El asesor permanece bloqueado. Esta regla también rige APX-G02. QA reutiliza **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test** y el administrador global existente, conservando contraseñas, sesiones, membresías y casos visibles.

Validación: frontend **185/185**, contrato backend **4/4**, Chrome real APX-G01 **3/3** y regresiones Chrome APX-W01/Reportes-Meta **2/2**. Se reconstruyen/recrean los servicios afectados y quedan seis saludables. La auditoría confirma un respaldo, un ensayo, dos avisos del gestor y cero del asesor; el runtime sin contexto de dealer no ve filas. No se modifica ningún registro operativo mediante el ensayo. Lint código 0 y 81 advertencias existentes.

No hubo exportación real de GHL, importación operativa, envíos externos, commit ni push. Las capturas/evidencia y temporales siguen solo en local. Para continuar con datos reales debe elegirse el dealer y verificarse su inventario; la importación idempotente y conciliación operativa pertenecen a APX-G02. Los permisos y avisos deberán mantenerse en esos recorridos. La migración real y aceptación productiva de APX-G01 permanecen abiertas.

## APX-G02 · continuación QA local del 29 de diciembre

Se implementa la importación sintética de contactos, conversaciones, mensajes y citas con vista previa, correspondencia de responsables existentes, metadatos de consentimiento/procedencia y conciliación de origen/destino. Los calendarios, workflows, números, formularios y páginas quedan como inventario. La repetición conserva el lote y los conflictos de origen no sobrescriben datos anteriores. La reversión comprueba cambios y vínculos posteriores antes de eliminar exclusivamente registros del lote. [Contrato, validación, límites y archivos por repositorio](avance-apx-g02-importacion-local-2026-12-29.md).

Solo el administrador global existente opera; **qa.meta.gestor@hgs.test** consulta su dealer y recibe avisos internos, y **qa.meta.asesor@hgs.test** conserva su operación sin acceso a migración. Se mantienen identidades, contraseñas, sesiones anteriores, membresías y casos permanentes. La demostración APX-G02 queda visible en los mismos perfiles; importar historial no activa workflows, ciclos de espera ni recordatorios. Trabajo local, sin staging, commit, push ni despliegue.

El inventario/exportación real de APX-G01, elección del dealer piloto, conciliación con datos reales, pruebas de proveedores y producción siguen pendientes. Este avance QA no acredita una migración real ni habilita APX-G03 por sí solo.


## APX-G03 · avance local del 29 de diciembre de 2026

Se implementaron recibos durables por activo y destinatario, compatibilidad de orden/idempotencia, texto y hora originales, referencias de imagen/audio y descarga autenticada, estados en bandeja y configuración por canal. Se conserva APX-G02 al comparar snapshots históricos. Hay tres casos QA visibles, con evidencia explícita de simulación local y sin envíos externos.

La aceptación real y el corte de GHL siguen pendientes: dealer/activos reales, credenciales, suscripciones y prueba controlada de cada canal/número. [Detalle, validación y links de archivos](avance-apx-g03-canales-local-2026-12-29.md). Sin commit ni push.


## APX-G03 · ampliación de adjuntos y archivo local

Implementados envío de imagen/audio con upload multipart por activo y copia persistente en PostgreSQL; archivo automático de entrantes, reintentos durables, descarga sin depender del origen, estados de conservación y controles por dealer/asignación. El borrador se conserva y un envío incierto no se repite automáticamente. Las cuentas y casos QA anteriores permanecen. [Cierre, pruebas y todos los links de archivos](cierre-apx-g03-adjuntos-y-archivos-local-2026-12-29.md). Sin commit ni push; la aceptación real y el corte de GHL siguen pendientes.

## APX-G05 · SofIA asistida local · 29 de diciembre de 2026

Implementados contexto de memoria y objetivos en Bandeja, borrador editable con revisión explícita, propuesta de inventario vigente, cesión humana persistente y bloqueo por opt-out. QA-018 validado en ES/EN con gestor y asesor; se conservan las cuentas y casos anteriores. Se agregan dos casos permanentes APX-G05 sin envíos externos. También se iguala el sombreado de Configuración con el menú principal.

[Cierre local, validación, límites y links de todos los archivos](cierre-apx-g05-sofia-local-2026-12-29.md). Backend y frontend actualizados en contenedores locales. Tras el cierre, el usuario autorizó publicar APX-G05 con Conventional Commits en ambos repositorios. La aceptación con proveedores reales y producción continúa pendiente. APX-G06 sigue como trabajo posterior del backlog.

## APX-G06 · continuación QA local · 29 de diciembre de 2026

El usuario eligió continuar solo con QA local y dejar el dealer real para después. Implementados inventario QA normalizado, reconstrucción revisada a Flow Builder, comparación de condiciones/acciones y ramas, control del ejecutor, historial y rollback a un nuevo borrador inactivo. Los workflows QA no se suscriben a eventos reales ni envían mensajes externos. El gestor consulta y abre el borrador; el administrador global opera la migración. Se conservan las cuentas y los casos anteriores.

[Cierre, validación, límites e inventario de archivos](cierre-apx-g06-workflows-local-2026-12-29.md). Contenedores locales actualizados. Tras el cierre, el usuario autorizó publicar APX-G06 en GitHub con Conventional Commits para backend y frontend, excluyendo evidencia y archivos temporales. El inventario y equivalencia de workflows reales, el corte GHL y producción siguen pendientes.

## APX-G07 · continuación QA local · 29 de diciembre de 2026

Implementado el lote operativo QA normalizado para oportunidades, tareas, citas y evidencia independiente de llegada/venta QA. Incluye mapas explícitos de etapas y usuarios existentes, fechas con zona, historial de agenda, vista previa, importación atómica/idempotente, conciliación campo a campo y reversión protegida ante cambios o vínculos posteriores. El gestor consulta su dealer y el administrador global opera la migración. Se mantienen Raster, las cuentas y casos QA anteriores; las citas importadas no activan recordatorios ni workflows.

[Alcance, validación local e inventario de archivos](cierre-apx-g07-operaciones-local-2026-12-29.md). Cierre QA local aprobado: frontend 224/224, backend 54/54, integración HTTP/PostgreSQL y 17 casos Chrome; 108 filas anteriores intactas, cero lotes temporales y un lote permanente idempotente. Contenedores finales actualizados y saludables. Tras la revisión de formato y sus regresiones, el usuario autorizó publicar APX-G07 y las normas de código con Conventional Commits en ambos repositorios. Capturas y temporales permanecen en local. El inventario real de GHL, sus calendarios/proveedores y producción siguen pendientes.

## APX-P01 · expediente integral y toast · 30 de diciembre de 2026

Implementado el ensayo QA local de las cuatro puertas del PO con un caso nativo aditivo: anuncio B y mismo comprador, atención humana de historial sintético, calificación revisada, alternativa de inventario, citas y evidencia separada de llegada/venta QA, señal congelada y conciliación de 20 registros. El administrador global prepara y registra decisiones; el gestor consulta su dealer; el asesor conserva su operación asignada. La evidencia modificada bloquea el retorno y nunca se reescribe para simular coincidencia.

El retorno registra el cierre del expediente QA y conserva registros y emisores. No cambia tráfico ni prueba reversión de proveedor. Las cuatro puertas reales siguen pendientes: inventario/restauración real, aceptación operativa y DMS, credenciales/acuses por canal y corte/retorno autorizados. `productionReady` y `realReturnProven` permanecen en `false`.

Incluye corrección de toast para pendientes al entrar y novedades con la app abierta, deduplicación por destinatario, pausa en pestaña oculta y campana privada del administrador. Se conservan cuentas, credenciales, sesiones previas y casos permanentes. El cierre fue exclusivamente local; después el usuario autorizó publicar aplicación, pruebas, scripts y Markdown en ambos repositorios, sin evidencias, temporales ni cambios ajenos. El piloto real y producción siguen pendientes. [Informe, pruebas, límites e inventario completo de archivos](avance-apx-p01-piloto-integral-local-2026-12-30.md).
