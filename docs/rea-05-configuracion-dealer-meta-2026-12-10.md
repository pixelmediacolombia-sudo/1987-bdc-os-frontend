# REA-05 / CFG-01 — Configuración del dealer, Meta y tokens de asesor

**Fecha:** 10 de diciembre de 2026  
**Entorno:** investigación local y lectura de referencia en Chrome.  
**Estado:** Este documento conserva la revisión de línea base del 2026-12-10. A 2026-12-11, CFG-01-E cerró su ciclo local y CFG-01-F tiene la interfaz implementada; siguen pendientes la auditoría de rechazos y la regresión consolidada CFG-01-G.  
**Dirección vigente:** HGS CRM se conectará directamente con Meta. GHL no es dependencia ni destino de integración.

## Alcance y límites de la revisión

Se revisó en Chrome, sin modificar datos, la pantalla Business Profile de la cuenta GHL que el usuario dejó abierta y su catálogo de integraciones/Private Integrations. Se inspeccionó además el código fuente actual del frontend y backend HGS CRM y la vista local mostrada por el usuario.

La sesión no tiene herramientas del servidor REA disponibles. Por ello, la página de GHL se registra como **observación manual de solo lectura**, no como captura formal REA ni como evidencia de llamadas de red. No se crearon ni revelaron API keys, no se inició OAuth, no se enviaron solicitudes a Meta, no se editaron perfiles y no se accedió a producción. Las indicaciones o botones observados en GHL son datos de referencia, no instrucciones para HGS CRM.

## Hallazgos observados

### Referencia de configuración

En Business Profile, GHL agrupa:

- **Información general:** nombre comercial, nombre legal, correo, teléfono, dominio de marca, sitio web, giro y moneda.
- **Información del negocio:** tipo/industria, tipo y número de registro, regiones de operación y logo.
- **Dirección y preferencias:** dirección física, zona horaria, idioma de plataforma e idioma de comunicación.
- **Representante autorizado:** nombre, correo, puesto y teléfono.
- **Preferencias generales:** deduplicación de contactos y ajustes de idioma/operación.

El catálogo de integraciones presenta conectores para Facebook, Facebook/Instagram, Instagram, WhatsApp y otros proveedores. La pantalla Private Integrations muestra integraciones privadas por nombre, descripción, fechas y última utilización, además de una acción para crear una integración. Esa pantalla confirma el patrón de credenciales/API privada; no se abrió una integración existente ni se leyó ningún secreto.

La segunda pasada de lectura cubrió también **Users**, **Calendars** y el formulario vacío de creación de Private Integration, sin guardar cambios:

- **Usuarios:** lista filtrable por tipo, búsqueda por nombre/correo/teléfono/ID y acceso para agregar usuarios. Esto evidencia que la configuración de miembros y permisos es otra superficie, separada del perfil comercial. No se crearon usuarios ni se inspeccionaron datos de otros miembros.
- **Calendario:** preferencias de semana, idioma/formato horario del widget, servicios/salas/equipos, conexiones de calendario, horarios semanales por zona horaria y excepciones para fechas específicas. Estos controles pertenecen al producto de agenda; HGS CRM ya tiene zona horaria y disponibilidad semanal en Calendario. Conviene mantener allí las preferencias operativas para evitar dos fuentes de verdad. Excepciones por fecha no se encontraron en el modelo local inspeccionado y quedan como posible ampliación separada de CRM-04, no como requisito de CFG-01.
- **Private Integrations:** se confirmó la versión de API y la existencia del flujo para crear integración privada. No se abrió un registro existente, no se reveló ni copió una credencial, y no se guardó ninguna integración. La referencia no permite concluir qué scopes concretos elegiría GHL para HGS CRM.
- **Duplicados:** GHL expone preferencias de coincidencia por correo/teléfono. HGS CRM ya aplica unicidad de contacto por dealer para esos identificadores; se conserva ese comportamiento por defecto. Permitir duplicados requiere una necesidad de producto explícita y resolver cómo se desambiguan conversaciones e historiales.
- **Idioma y formato:** GHL separa idioma de plataforma, idioma de comunicación y preferencias del widget de calendario. HGS CRM debe distinguir locale de presentación de moneda/fechas de idioma del contenido; el idioma de plataforma no se incluye automáticamente en CFG-01 si aún no hay soporte de traducciones.

Estos grupos sirven para inventariar necesidades, pero HGS CRM no debe replicar el catálogo de proveedores ni los flujos de GHL.

### Estado actual de HGS CRM

- La Configuración del espacio dealer sigue siendo una vista placeholder: faltan definir y conectar sus datos, permisos y endpoints. La captura del usuario muestra ese estado.
- El formulario actual de alta del dealer y el endpoint Admin permiten fijar el nombre del dealer. El cambio de nombre existente es una operación administrativa; no existe una pantalla/autoservicio del dealer para editar su perfil comercial completo.
- El modelo expuesto al panel global incluye nombre, estado y zona horaria del dealer. La ficha Admin consulta configuración dealer-scoped en modo de solo lectura: políticas/flags, presencia y estado de Meta CAPI, e identificadores/permisos/estado de la conexión Meta Messaging. Los tokens se ocultan.
- El backend ya tiene conexión Meta por dealer mediante OAuth: usa la aplicación Meta configurada en el entorno, procesa callback, guarda credenciales de página cifradas y asocia activos de Messenger, Instagram y WhatsApp. Existe un E2E local con simulador HTTP limitado a loopback. Esto no significa que OAuth real o credenciales Meta reales se hayan validado localmente.
- La vista Admin de configuración y el placeholder del usuario dealer son superficies distintas. ADM-09 ya cerró el panel global informativo; no cubre el editor de preferencias comerciales del dealer.
- No se encontró un administrador genérico de claves API por dealer ni un endpoint para que el usuario dealer guarde llaves arbitrarias. Meta debe seguir el flujo OAuth de Meta; el App ID/secret de la aplicación pertenece al entorno backend y no al formulario del dealer.
- No se encontró un emisor de access tokens de API para cuentas individuales de asesores. Los tokens de sesión web actuales son para iniciar sesión y no equivalen a tokens de integración personal.
- El modelo de dealer no expone una moneda comercial. El código frontend formatea montos del inicio y oportunidades como COP, mientras el panel de políticas Admin formatea down payments como USD. Es una inconsistencia y un riesgo de interpretación; CFG-01 debe incorporar moneda ISO 4217 y locale numérico/temporal por dealer, y lograr que dashboard, oportunidades, reportes y políticas consuman una configuración coherente. No realizar conversión implícita: los importes existentes deben conservar su significado o migrarse con una regla explícita antes de cambiar su presentación.
- HGS CRM actualmente distingue usuario global `admin` y `user` de dealer; no hay roles finos de owner/manager/asesor. Emitir tokens ligados a una cuenta individual requiere definir si cada asesor actúa solo sobre datos propios o hereda acceso a todo el dealer. La membresía dealer-scoped no basta para conceder administración de perfil, conexión Meta, disponibilidad o tokens de escritura.
- El backend de calendario soporta disponibilidad semanal; no se encontró persistencia de excepciones por fecha. Esta diferencia con GHL debe registrarse como candidata a ampliación de CRM-04 y priorizarse por necesidad operativa, no replicarse dentro de Configuración.

## Diseño recomendado para CFG-01

La sección Configuración del dealer permite mantener la información comercial y las preferencias regionales propias del espacio. La conexión con Meta la configura y administra el administrador de HGS CRM; el usuario del dealer solo consulta su estado, sin iniciar, cambiar ni desconectar la integración.

### Perfil comercial inicial

Definir y editar los campos que HGS CRM realmente necesita, en lugar de copiar el perfil completo de referencia:

- Nombre visible del negocio, correo y teléfono de contacto.
- Dirección, país/región y zona horaria; conservar formato localizado.
- Moneda comercial (código ISO 4217) y locale numérico/temporal para presentar montos y fechas de forma consistente en dashboard, oportunidades, reportes, políticas y mensajes. Acordar moneda inicial de dealers existentes y no convertir importes sin regla/tasa aprobada.
- Sitio web y logo opcionales.
- Idioma preferido si la aplicación lo usa en notificaciones o contenido.
- Nombre legal, tipo/número de registro y representante autorizado solo si un flujo Meta u otra obligación concreta los necesita. Estos datos son sensibles y no deben pedirse por imitación.

Los cambios que afecten el nombre deben reflejarse de manera consistente en navegación, invitaciones y mensajes del producto, con validación y auditoría. Cambiar la moneda de presentación no debe cambiar por sí solo el valor almacenado: hay que establecer unidades y semántica de cada campo monetario y la compatibilidad con registros existentes antes de guardar esa preferencia.

### Roles, usuarios y calendario

CFG-01 debe iniciar con los permisos que el modelo actual puede hacer cumplir, sin simular roles inexistentes. Decisión de Producto: el administrador de HGS CRM conecta y administra Meta; el usuario del dealer solo ve el estado. El usuario del dealer gestiona el resto de sus preferencias comerciales. Crear, invitar, desactivar o cambiar el rol de usuarios pertenece a identidad/equipo y requiere su propio contrato auditado; no debe quedar implícito en el perfil.

La configuración comercial puede mostrar la zona horaria predeterminada del dealer, mientras horarios y reglas operativas siguen en Calendario. Si se agrega soporte para cierres/excepciones por fecha, debe definirse cómo prevalecen sobre la disponibilidad semanal y su efecto en citas existentes; queda como evolución futura de CRM-04 tras priorización.

### Integraciones permitidas en esta fase

- **Solo Meta:** el administrador conecta Facebook Page/Messenger, Instagram profesional y WhatsApp Business, únicamente según permisos y activos concedidos por OAuth. El dealer solo ve el estado: Activada, Simulada o Desactivada. La interfaz no presentará otras redes ni ofrecerá controles de conexión al usuario del dealer.
- **Primero configurar la aplicación Meta de HGS CRM:** App ID, App Secret, URI de callback y permisos OAuth son configuración de plataforma del backend, no datos que cada dealer copie en el formulario. Los secretos permanecen en variables seguras del entorno y no se muestran en Configuración del dealer. Antes de conectar una página, debe comprobarse que la aplicación local tiene los datos requeridos y presenta un estado claro si falta alguno.
- **Simulación local primero:** simular, en lo posible, la API Meta Graph y OAuth con llamadas limitadas a loopback, incluyendo autorización, callback, intercambio de token, lista de activos, selección de páginas, Instagram vinculado, número de prueba de WhatsApp, permisos insuficientes, denegación, expiración/revocación y fallos de red. Usar IDs y datos sintéticos, persistencia cifrada y dos dealers aislados. Un guard debe bloquear toda solicitud del simulador a destinos externos.
- **Límite de simulación:** únicamente dejar para el plan de producción lo que necesite el proveedor real y no pueda representarse localmente —por ejemplo, aprobación de la app, consentimiento real de una cuenta, verificación de webhook o entrega real— y registrar qué hecho externo se necesita. Si Meta ofrece activos de prueba oficiales utilizables, se evaluarán en la fase externa controlada; no se requieren para cerrar el simulador local.
- **Meta CAPI:** mostrar su estado de configuración y credencial como presencia enmascarada; sin mostrar token ni test event code. Enviar eventos reales requiere la fase y autorización de producción correspondiente.
- **Access token HGS CRM por asesor:** la aplicación debe poder emitir un token distinto ligado a cada cuenta individual de asesor. El token autoriza solo los usos/scopes aprobados para ese asesor y el dealer al que pertenece; no es la sesión web ni un token OAuth/API token de Meta. Mostrarlo una sola vez, almacenar solo su hash, y permitir identificarlo por nombre/metadatos, revocarlo y rotarlo sin revelar nuevamente el valor.
- **API keys de terceros:** no confundirlas con el access token HGS CRM ni con OAuth Meta. No se habilitará un formulario de claves arbitrarias en esta etapa. Si un conector concreto futuro requiere una key, su proveedor, alcance y destino deben aprobarse antes de almacenarla cifrada y diseñar rotación/revocación.

## Subtareas de CFG-01

| Subtarea | Entrega | Dependencias | Criterio de cierre local |
|---|---|---|---|
| **CFG-01-A · Perfil comercial** | Definir el mínimo: nombre, contacto, dirección/país, zona horaria, moneda ISO 4217, locale numérico/temporal, web/logo e idioma solo si aplica. | Aprobación de Producto de campos opcionales/sensibles; inventario y unidades de datos monetarios existentes. | Usuario autorizado puede consultar/editar solo su dealer; moneda y locale se aplican coherentemente a vistas monetarias; valores existentes mantienen semántica sin conversión implícita; auditoría y zona horaria verificadas. Datos legales/representante no se solicitan sin necesidad concreta. |
| **CFG-01-B · Permisos y API** | Contrato backend dealer-scoped para lectura/actualización del perfil, acceso a secretos y auditoría; definir acciones de administrador vs. asesor y alcance de datos por token. | CFG-01-A; identidad/memberships actuales; decisión de roles mínimos. | Solo usuarios autorizados de ese dealer escriben; se rechaza acceso cross-tenant; permiso efectivo no excede rol ni dealer; auditoría sin valores secretos. El nombre Admin existente no se rompe. |
| **CFG-01-C · Configurar Meta API local** | Verificar la configuración de aplicación Meta (App ID/secret, callback y scopes) del entorno sin exponer secretos; implementar simulador OAuth/Graph solo-loopback. | CFG-01-B; cliente OAuth y repositorio Meta actuales. | Simulador cubre authorization URL, callback, canje de token, listado/selección de activos, respuesta de error y guard de red. Funciona con credenciales/IDs sintéticos y explica si la configuración de entorno falta. Sin llamadas Meta reales. |
| **CFG-01-D · Conexión Meta administrada** | UI de administración para conectar/administrar activos Meta por dealer. La vista dealer es de solo lectura y muestra Activada, Simulada o Desactivada. | CFG-01-C. | Dos dealers mantienen conexiones sintéticas aisladas; se prueban los tres estados visibles, permisos, cancelación, ambigüedad, revocación, cifrado y ausencia de acciones de conexión para usuarios dealer. Toda llamada del simulador queda en loopback. |
| **CFG-01-E · Access token por asesor** | HGS CRM emite tokens de acceso para clientes API, ligados a la cuenta del asesor y con scopes explícitos por token. | CFG-01-A/B; matriz inicial de solo lectura. | Token sintético distinto por asesor/integración, ligado a un dealer permitido; cada petición comprueba cuenta activa, membership, dealer, scopes y estado de revocación. Muestra única, hash en reposo, vencimiento, rotación, límites de uso y auditoría sin valor secreto. Scopes de alto impacto se excluyen por defecto. No se confunde con sesión web ni token Meta. |

### Primer corte local de CFG-01-E (2026-12-11)

Este bloque conserva el estado inicial de la implementación. Quedó superado por el cierre local posterior de CFG-01-E y por la UI CFG-01-F; el avance vigente está resumido en `docs/backlog-rea-distribucion.md`. La auditoría de solicitudes rechazadas y la regresión consolidada CFG-01-G siguen pendientes.

CFG-01-E tiene una primera rebanada de backend: administración de tokens propios bajo sesión web en `/auth/api-tokens` (crear, listar y revocar), y `GET /api/v1/contacts` con bearer. El secreto aleatorio solo se devuelve al crear; PostgreSQL conserva su SHA-256, prefijo, asesor, dealer, `contacts:read`, fechas y estado. El token queda ligado a un único dealer; cada uso comprueba cuenta activa, membership vigente, dealer activo, scope y vencimiento/revocación. El token de API nunca se acepta como cookie de sesión.

El único scope habilitado en esta etapa es `contacts:read`, se debe seleccionar explícitamente y vence a los 30, 90 o 365 días. El endpoint no acepta `dealerId` como autoridad y pagina hasta 100 contactos. Los demás scopes de la matriz, escritura, límites de uso y la operación de rotación integrada permanecen pendientes. El typecheck backend pasó; todavía no se considera cerrada ni probada integralmente CFG-01-E.
| **CFG-01-F · Interfaz Configuración** | Reemplazar el placeholder por secciones claras para perfil, estado Meta de solo lectura para dealer y tokens de la cuenta del asesor. | CFG-01-A a E; diseño de estados vacíos, guardado y error. | Vista responde a permisos, confirma cambios guardados, conserva valores válidos ante errores y presenta el estado Meta sin controles para conectar/desconectar desde la cuenta dealer. Se revisa en Chrome local en los anchos principales. No permite ingresar App Secret ni crear credenciales arbitrarias de terceros. |
| **CFG-01-G · Regresión local y cierre** | Matriz de flujos, seguridad, simulación y revisión de servicios. | CFG-01-A a F. | Probar perfil, moneda/locale, emisión/uso/rechazo/revocación de tokens por asesor; Meta OAuth/Graph, páginas e IDs/número de prueba sintéticos; aislamiento, secretos redactados y regresiones Admin/invitaciones. Reconstruir/recrear contenedores afectados, comprobar Docker healthy y documentar cada paso que requiera Meta real. |

## Puerta de salida de la fase local

La fase local se puede declarar terminada cuando CFG-01-A–G estén cerradas y se complete una regresión local consolidada de los flujos ya cerrados, sin repetir suites/capturas vigentes salvo que haya un cambio, fallo o duda concreta. El siguiente hito será preparar y ejecutar solo las pruebas externas que no pudieron simularse, con activos de Meta de prueba y alcance/autorización explícitos; esta REA no las inicia.

## Pregunta de producto pendiente

## Revisión de alcances del access token HGS CRM

### Evidencia actual y límite de identidad

- En la revisión de línea base del 2026-12-10, el backend autenticaba el CRM mediante cookie de sesión (`bdc_os_session`) con expiración y revocación, sin bearer access token por asesor ni middleware de scopes. CFG-01-E incorporó posteriormente esa capacidad nueva; véase el estado actualizado al inicio de este documento.
- Las cuentas distinguen `admin` global y `user` de dealer. No hay roles finos de propietario/manager/asesor por dealer en el contrato actual. Las rutas dealer validan membresía al tenant, pero una pertenencia no demuestra por sí sola autorización para administrar ajustes sensibles.
- Las rutas existentes cubren contactos, conversaciones/mensajes, oportunidades/etapas, tareas, calendario/citas, reportes, notificaciones, automatizaciones, agentes y configuración. Las rutas Admin, salud, auditoría de plataforma, políticas globales, usuarios/invitaciones y credenciales Meta nunca se delegan con el token de asesor.

### Matriz candidata de scopes

Esta matriz se deriva de las operaciones HTTP actuales y es propuesta para aprobar antes de implementarla. Las acciones de escritura no deben quedar implícitas dentro de un permiso de lectura. Los scopes se asignan por token; ningún scope amplía las facultades del usuario ni cruza su dealer.

| Scope candidato | Acceso | Riesgo / regla recomendada |
|---|---|---|
| `contacts:read` | Consultar contactos y fichas. | Incluye datos identificables según las respuestas actuales; consentimiento explícito y solo dealer asignado. |
| `contacts:write` | Crear/editar datos de contacto. | Sin eliminación; validar campos, tenant, auditoría e idempotencia donde aplique. |
| `conversations:read` | Leer conversaciones e historial. | Datos personales y contenido privado; separado de cualquier envío. |
| `conversations:manage` | Cambiar asignación/estado leído y otras acciones de equipo disponibles. | No habilita enviar mensajes ni editar historial. |
| `messages:send` | Enviar una respuesta saliente. | **Alto impacto; denegado por defecto.** Requiere consentimiento, reglas Meta/ventana, idempotencia, cuota y registro del actor. |
| `opportunities:read` / `opportunities:write` | Consultar/crear/editar oportunidades y sus etapas permitidas. | `write` separado; no concede administración de configuración de etapas si el usuario no tiene permiso equivalente. |
| `tasks:read` / `tasks:write` | Consultar tareas y cambiar sus estados. | La API actual solo permite cambiar estado; no ampliar el token a crear/eliminar tareas sin contrato nuevo. |
| `appointments:read` / `appointments:write` | Consultar, crear y editar citas. | Escrituras auditadas, sin acceso a otro dealer; no incluye administrar disponibilidad global. |
| `calendar:availability:write` | Cambiar horarios/disponibilidad del dealer. | **Administrativo; denegado por defecto** hasta definir rol de manager/owner. |
| `reports:read` | Leer métricas de contactos/conversaciones. | Puede revelar conteos y datos recientes; filtrar siempre por dealer autorizado. |
| `notifications:read` / `notifications:write` | Listar y marcar notificaciones como leídas. | `write` no permite crear ni modificar notificaciones de terceros. |
| `webhooks:read` | Consultar estado y entregas de webhooks del dealer. | Nunca mostrar el signing secret ni payloads completos. |
| `webhooks:manage` | Cambiar URL/eventos/secretos de webhooks. | **Alto riesgo; excluido inicialmente** por destino externo/SSRF y gestión de secreto. Mantener disponible solo desde sesión autorizada hasta validar destinos y roles. |
| `automations:read` | Leer workflows, runs y entregas. | Puede revelar configuración interna; restringir por dealer. |
| `automations:draft:write` | Crear/editar workflows sin publicar. | Sin efectos externos. |
| `automations:simulate` | Ejecutar pruebas locales/simuladas. | No habilita entrega externa ni publicación. |
| `automations:publish` | Publicar un workflow. | **Alto impacto; denegado por defecto** porque puede activar mensajes/webhooks reales. Requiere consentimiento del dealer, audit log y protección de rollback. |
| `automations:retry` | Reintentar/reprocesar ejecuciones o entregas. | **Alto impacto; denegado por defecto**; riesgo de efectos duplicados aunque el backend use idempotencia. |
| `agents:read` / `agents:write` | Consultar o editar la configuración de agentes de texto. | No permite ver claves de OpenAI ni cambiar credenciales. |
| `agents:draft:generate` | Solicitar generación de borrador con IA. | **Alto impacto de datos/costo:** requiere opt-in, límites, consentimiento y logging redactado; no envía automáticamente. |
| `settings:profile:read` / `settings:profile:write` | Leer o editar el perfil comercial del dealer. | La edición de datos legales/representante requiere aprobación de los campos; cambios auditados. |
| `meta:connection:read` | Consultar estado e identificadores permitidos de los activos conectados. | Nunca devuelve tokens, App Secret ni credenciales CAPI. |
| `meta:connection:manage` | Iniciar/revocar una conexión Meta. | No se recomienda para bearer tokens inicialmente: requiere OAuth interactivo y consentimiento del titular de Meta. Mantenerlo fuera del primer set hasta diseñar flujo explícito. |
| `meta:capi:read` | Consultar si CAPI está configurado y el estado seguro de eventos. | Nunca devolver access token, test event code ni secretos. |
| `meta:capi:send` | Enviar eventos CAPI de prueba/producción. | **No delegar inicialmente en access tokens de asesor.** Envíos dependen de configuración segura por dealer y autorización separada; pruebas externas solo en fase autorizada. |
| `access_tokens:manage:self` | No es un scope delegable al bearer token. Es el permiso de sesión web para crear/listar/revocar tokens propios. | El token API no puede crear, leer ni revocar tokens ni elevar sus scopes; un asesor jamás administra tokens de otra cuenta. |

### Scopes prohibidos para access tokens de asesor

- Cualquier permiso `admin:*`, lectura de salud global, auditoría de plataforma, gestión de usuarios/invitaciones o cambios a dealers ajenos.
- Lectura/escritura de tokens Meta, App Secret, claves OpenAI, cookies de sesión, datos de otros asesores o credenciales de proveedores.
- `settings:dealer:write`, cambios de políticas/overrides globales, gestión de permisos o asignación de roles mientras no exista autorización granular de owner/manager. El scope propuesto `settings:profile:write` queda igualmente bloqueado hasta definir quién puede cambiar el perfil compartido del dealer; no se infiere ese permiso de una membership.
- Gestión de tokens ajenos, autoasignación de scopes, o intercambio del access token de HGS CRM por credenciales Meta.

### Reglas de emisión y validación recomendadas

1. Desde la sesión web, el asesor crea un token con nombre descriptivo y selección explícita de scopes permitidos; no hay scopes preseleccionados. El backend vuelve a validar que esos scopes sean delegables por la cuenta y el rol.
2. Cada token queda ligado a `app_users.id`, al dealer elegido de `user_tenant_memberships` y a una integración/cliente. Si el asesor pertenece a más de un dealer, elegir un dealer por token; no emitir un token multi-tenant por defecto.
3. Usar secreto aleatorio de alta entropía, mostrarlo una sola vez y guardar solo su hash verificable. En la lista se muestran nombre, prefijo no secreto, scopes, dealer, creación/último uso, vencimiento y estado.
4. Verificar en cada solicitud: firma/hash, revocación, expiración, estado activo del usuario, membership vigente, coincidencia de dealer, scope requerido, cuota y límite de tamaño. No aceptar `dealerId` del cuerpo como autoridad.
5. Rotar/revocar inmediatamente; tokens inválidos o sin scope reciben 401/403 sin filtrar datos. Registrar emisión, revocación, uso sensible y rechazos sin guardar el token ni el cuerpo privado.
6. Separar por scope los efectos externos, con cuota e idempotencia. Mantener lectura y escritura independientes y los scopes de alto impacto sin seleccionar por defecto.
7. Antes del cierre local, simular dos asesores del mismo dealer, dos dealers, scopes insuficientes, usuario desactivado, membership quitada, token vencido/revocado, rotación, replay y límites; todo con datos sintéticos y sin llamadas externas.

La API key de terceros queda fuera hasta que exista un proveedor/caso de uso concreto. La integración externa inicial sigue siendo Meta; los access tokens descritos aquí son credenciales de HGS CRM para clientes API y no reemplazan OAuth de Meta.
