# Regresión local complementaria — 14 de diciembre de 2026

## Alcance ejecutado

Se amplió la regresión del frontend contra el stack local de Docker. Las pruebas de Playwright usan el backend y PostgreSQL reales del entorno local; los registros que crean están marcados como sintéticos y se eliminan al terminar. No se conectaron proveedores externos ni se ejecutaron pruebas en producción.

| Área | Comprobación local añadida |
| --- | --- |
| Controles globales | Vista de Admin, métricas agregadas, rechazo a sesión dealer, vista previa inválida, guardado y reversión de reglas. La versión activa original se restaura. |
| Invitaciones | Alta de dealer, recepción SMTP en Mailpit, activación desde el enlace, rechazo de segundo uso y membresía persistida. |
| Configuración del dealer | Perfil persistido tras recarga; vista previa y guardado de política; token con permiso `contacts:read`, acceso permitido a contactos, denegación de conversaciones y rechazo tras revocación. |
| Contactos | Lectura de ficha y alta/edición con comprobación por API. |
| Bandeja y tareas | Asignación de conversación, alternancia leído/no leído y cierre de tarea. |
| Reportes y calendario | Filtro de canal; disponibilidad guardada dos veces y cita asociada a un contacto. Reconciliación de contactos por día, canal y responsable contra PostgreSQL alrededor de la medianoche de Bogotá. |
| Aislamiento entre dealers | Dos dealers, dos usuarios y sesiones reales: listas y pantallas separadas para Contactos, Bandeja, Oportunidades, Tareas y Reportes; rechazo de consultas al otro dealer, IDs ajenos y referencias cruzadas; token limitado, sesión vencida y acceso Admin denegado. |
| Automatizaciones y asistentes | Motor local con duplicados, reintentos, fallos transitorios, cancelación y restricciones por dealer; asistente con consentimiento obligatorio, bloqueo por dealer ajeno o agente desactivado, error simulado del generador y borrador sin envío. |

La verificación manual en Chrome confirmó que el panel local de Configuración carga perfil, políticas y lista de tokens. El token de QA que el usuario pidió conservar activo solo se observó; no se modificó. La prueba automatizada utilizó otro token sintético y lo revocó al terminar.

## Hallazgo y corrección

El backend devuelve los horarios de disponibilidad como `HH:mm:ss` desde PostgreSQL, pero acepta `HH:mm` al guardarlos. Por eso fallaba un segundo guardado sin cambios. El repositorio HTTP ahora normaliza los horarios al leer y escribir; una prueba unitaria y la prueba E2E repiten el guardado.

## Resultado de la matriz entre dealers

La nueva matriz pasó **4/4** tanto en Chromium como en el canal del Chrome instalado. La suite E2E completa pasó **47/47** en Chrome. La verificación posterior en PostgreSQL encontró cero dealers y usuarios sintéticos de las pruebas de aislamiento, configuración e invitaciones.

Después de esa suite completa se añadió la reconciliación de Reportes: pasó **1/1** en Chrome. Se compararon los dos contactos del día con una consulta SQL de la fecha local, el contacto del día anterior, las series y los filtros por Messenger, Instagram, WhatsApp y responsable. La UI mostró los mismos conteos. La limpieza posterior dejó cero dealers y usuarios de QA de esa prueba.

El token de lectura de contactos ignora un `dealerId` ajeno en la consulta y devuelve exclusivamente los contactos del dealer al que pertenece, con HTTP 200. La prueba comprueba el contenido devuelto; el resultado es coherente con el contrato de la API.

## Resiliencia de automatizaciones y asistentes

Se ejecutaron en el contenedor backend las dos pruebas de integración local de workflows y la prueba del motor (**3/3**). Usan PostgreSQL local y receptores/proveedores simulados; comprobaron un único efecto tras reintentos, deduplicación de webhooks y runs, fallos transitorios, replay, cancelación y aislamiento entre dealers. La primera invocación de workflows falló al intentar preparar fixtures con el rol limitado del servicio. Con `DATABASE_URL` apuntando a la credencial local de migración y `RUNTIME_DATABASE_URL` al rol normal, pasó **2/2**. El conteo de tenants de esa suite quedó igual antes y después, y no quedó el trigger de fallo temporal.

Los tests de rutas de asistentes y workers de entregas pasaron **15/15** con dobles locales. En Chrome, el caso de error 502 simulado conservó el diálogo para reintentar; el borrador generado después quedó sin enviar. Una prueba adicional contra el backend Docker rechazó consentimiento ausente, dealer ajeno y asistente desactivado (**1/1**) y confirmó cero mensajes nuevos. El contenedor tiene clave de proveedor configurada, por lo que esta pasada no llamó al generador real.

Tras incorporar las pruebas de Reportes y protecciones del asistente, la suite E2E completa pasó **49/49 en Chrome**.

## Calendario, volumen funcional y recuperación local

La integración local del backend de citas pasó **1/1**. Cubrió disponibilidad, horas inexistentes y ambiguas por cambio de horario en `America/New_York`, horario de Bogotá, conflicto de citas (409), horario fuera de disponibilidad (400), aislamiento por dealer, cancelación, reemplazo y recordatorios. En Chrome se añadieron los casos de conflicto y horario inválido al flujo de reserva: el formulario conserva los datos y muestra el error. Otro caso sembró **60 citas sintéticas en 12 semanas**, comparó el total y orden de la API con PostgreSQL, y comprobó la navegación entre semanas en Chrome. No mide rendimiento.

La suite E2E completa, con estos casos, pasó **50/50 en Chrome**. El test de volumen dejó cero dealers y usuarios sintéticos. Los seis servicios del stack seguían saludables al final; no quedaron bases, dumps ni contenedores desechables de estos ensayos.

Se ejecutaron además las integraciones locales existentes del backend para Oportunidades y respuestas de Bandeja (**1/1 cada una**). Oportunidades comprobó creación, etapas, asignación, seguimiento, archivo/restauración, auditoría y separación entre dos dealers. Bandeja comprobó persistencia, identidad del remitente, reintento, idempotencia, estado de entrega incierta y bloqueo entre dealers con proveedor simulado. Los conteos principales antes y después quedaron en `52|3|40|19|9`. Ya había dealers sintéticos de ejecuciones previas; estas pruebas no los limpiaron ni se atribuyen a esta pasada.

La reconciliación de Reportes se amplió a un rango de **31 días** y a un período sin registros. Los conteos, la serie diaria y los días extremos coincidieron con PostgreSQL; el caso pasó **1/1 en Chrome**. La integración local de tokens pasó **1/1** con todas las capacidades disponibles: permisos, aislamiento, duplicados, cuotas, rotación, expiración, desactivación y revocación de credenciales sintéticas. El token de QA que el usuario decidió conservar activo no se tocó. El handshake y la firma del webhook de Meta pasaron **1/1** contra un servidor local de prueba, sin tráfico hacia Meta.

`scripts/verify-local-restore.ps1` creó un dump local, lo restauró en una base desechable y comprobó conteos de tablas, RLS de contactos, permiso del rol de ejecución y lectura/escritura. Pasó con conteos `52|3|40|19|9` en origen y copia. `-VerifyCandidateOnly` levantó de forma aislada la imagen backend etiquetada `:local` contra la copia, verificó `/health` y mantuvo intacto el contenedor activo.

`scripts/verify-local-frontend-rollback.ps1` ensayó en contenedores desechables la secuencia imagen actual → anterior → actual. Cada una sirvió HTTP 200 y el frontend activo no cambió.

La imagen antigua `:crm05f-read-status-candidate` falló contra la base actual: su migración solo admite categorías de auditoría hasta `appointments`, mientras la base contiene 90 eventos `tasks`. Era anterior al commit `0632ffb`, que añadió esa categoría. Además, el ID de la imagen del contenedor activo (`sha256:f3a3c715…`) ya no está en el almacén local, aunque **todos los archivos de `/app`**, incluidas dependencias y código compilado, tienen el mismo hash que los de `1987-bdc-os-backend:local` (`sha256:75f3c199…`). La imagen `:local` arrancó y respondió `/health` contra la base restaurada.

Se construyó desde el commit backend inmediatamente anterior (`eda98b1`) la imagen local `1987-bdc-os-backend:qa-rollback-eda98b1`. En una base restaurada y con Redis y backends desechables, la secuencia **anterior → actual → anterior** respondió `/health` en los tres pasos. La copia conservó sus conteos `52|3|40|19|9`, RLS y permisos; el backend activo no cambió. Así, el ensayo de arranque y reversión local quedó **aprobado para ese par de commits**. Es un smoke de arranque, no una validación funcional completa del backend anterior ni una garantía de reversión de futuras migraciones. Las imágenes que se usen para producción deberán conservarse con identificadores inmutables y ensayarse de nuevo contra su propia copia de datos.

## Límites

Esta pasada comprueba rutas y acciones funcionales representativas. Siguen pendientes las pruebas con proveedores reales, envío externo, OAuth/Meta y la validación de producción. La prueba de rendimiento y concurrencia queda como **última prueba local**. La matriz de validación sigue en [el plan integral](plan-validacion-integral-produccion-hgs-crm.md). La reversión se deberá repetir con las imágenes definitivas antes del preflight de producción.

## Auditoría adicional del backend y CAPI

Después de los ajustes finales de Contactos y Configuración, la suite frontend pasó **125/125 unitarias y 50/50 E2E en Chrome** contra Docker local. La suite compilada del backend pasó **337/358**, con **0 fallos y 21 omisiones**: estas últimas dependen de banderas de integración y no se cuentan como aprobadas por la corrida general. Los contratos Meta/CAPI pasaron **66/66**. La suite de seguridad pasó **46/48**, con los dos casos Redis omitidos allí; se ejecutaron aparte contra Redis local y pasaron **2/2**. La prueba multimodal focalizada pasó **6/6** después de actualizar dos expectativas antiguas: la política sintética no tiene objetivo de enganche, por lo que la respuesta vigente no añade la frase que lo presupone.

Se añadió `qualification-signal.local.e2e.test.ts` en el backend para completar la prueba integrada de CAPI con PostgreSQL local. Crea tres dealers y eventos sintéticos, llama al repositorio real y ejecuta el worker con un proveedor simulado que no usa red. Comprueba entrega y `fbtrace_id` para dos dealers habilitados, ausencia de envío para el tercero, RLS entre dealers y cero duplicados al repetir el ciclo. La primera ejecución reveló que `markCapiSent` enviaba un parámetro SQL sin tipo (`$3` no usado); se corrigió la consulta y la prueba pasó **1/1** desde la imagen Docker reconstruida. La limpieza dejó cero tenants de la prueba. No se usaron datasets ni credenciales Meta reales, y el worker CAPI productivo sigue fuera de esta validación.

Las cifras de **94 % local** y **cerca de 49 % general** mencionadas para el avance anterior son estimaciones de alcance con fecha de corte, no porcentajes derivados del número de tests. Estas pruebas cierran las brechas locales identificadas antes de rendimiento, pero no justifican recalcular esos porcentajes sin revisar el denominador de paquetes y criterios de aceptación. Rendimiento permanece como la última prueba local; las verificaciones de proveedores e infraestructura reales corresponden al plan de producción.

## Cierre de casos omitidos y CRM-07

Los **21 casos omitidos** en la corrida general del backend se ejecutaron por sus vías específicas contra el stack local, con las banderas de integración correspondientes: PostgreSQL de migración para fixtures, rol de ejecución limitado para la API y Redis local. Todos terminaron aprobados y sin omisiones: seguridad RLS, Meta OAuth y mensajería entrante, CAPI, tokens, políticas, Admin, webhooks, automatizaciones, citas, oportunidades, respuestas, recuperación de entrega, cuatro E2E de Sofía y las dos integraciones Redis. El E2E de workflows incluye dos casos. Los cuatro E2E de Sofía pasaron **4/4** tras actualizar aserciones antiguas: la política sintética `shared_dealer_v1` no define un mínimo de enganche, por lo que no debe inventarse $2.500 ni generar un lead de nivel A o un evento CAPI de calificación. La integración CAPI con dealers habilitados permanece cubierta por su prueba independiente **1/1**. Los dealers de ID fijo de esas pruebas quedaron en cero al terminar.

CRM-07 se revalidó con **4/4** pruebas del backend y **2/2** E2E de interfaz y protecciones en Chrome instalado. Confirmó consentimiento, aislamiento, rechazo de agente apagado, límite de solicitudes, error recuperable y borrador sin envío. El alcance local actual de CRM-07 queda cerrado como copiloto de borradores. El ciclo de autoenvío por Meta es una capacidad distinta y no implementada; al preparar esa fase productiva deberá diseñarse, implementarse y probarse primero con simuladores locales, antes de usar un dealer o canal real. Las pruebas de rendimiento y ciberseguridad siguen pendientes como ensayos locales finales.
