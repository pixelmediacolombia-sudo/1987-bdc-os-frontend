# CRM-07 — Asistentes conversacionales BDC

**Fecha:** 3 de diciembre de 2026  
**Estado:** CRM-07 terminado y validado localmente; producción pendiente.

## Alcance implementado

- Cada dealer administra varios asistentes con nombre, instrucciones, modelo OpenAI y una base de conocimiento aprobada opcional en texto.
- Los asistentes nuevos quedan apagados. El switch por asistente solo habilita su uso como copiloto.
- En Bandeja, el asesor puede pedir un borrador para la conversación abierta. La respuesta se coloca en el editor para que la revise; el agente no la envía ni la guarda.
- Antes de generar, la interfaz pide confirmar el envío a OpenAI. El backend vuelve a exigir esa confirmación.
- El modelo permitido viene de `OPENAI_CONVERSATION_AGENT_MODELS`; por defecto se usa `gpt-6-luna`. El cliente no elige un modelo fuera de esa lista.
- El contexto usa hasta 12 mensajes recientes, hechos activos y objetivos de la conversación seleccionada dentro del dealer. No consulta nombre, teléfono ni correo del contacto. El texto de los mensajes sí puede contener datos identificables y por eso se muestra el consentimiento antes de cada generación.
- La base opcional y los mensajes se tratan como datos, no como instrucciones. No se conectan acciones API/MCP, navegación web ni envío automático.
- `CONVERSATION_AGENTS_ENABLED` permanece apagado por defecto; el backend rechaza activarlo en `NODE_ENV=production`. En el contenedor local está habilitado para el agente de prueba.

## Persistencia y aislamiento

La migración `conversation_agents` agrega una tabla por dealer con RLS forzado. La API permite listar, crear y editar configuración; valida membresía del usuario, modelo permitido, tamaños y estado habilitado. La generación limita la frecuencia a cinco borradores por minuto por dealer/usuario y recorta cada mensaje de contexto a 2.000 caracteres. No conserva el prompt ni la respuesta generada en logs o en la base.

## Validación local

- Build backend y frontend correctos.
- Suite unitaria frontend: 100/100 tests; suite CRM-07 del backend: 5/5 tests, incluyendo consentimiento, aislamiento cross-dealer, agente apagado, generación y límite de frecuencia.
- E2E Playwright CRM-07: 1/1; confirma que sin consentimiento no hay solicitud, el error del proveedor se puede reintentar y la respuesta queda como borrador sin envío.
- Chrome local: se probó con la app abierta, el agente `Agente de prueba CRM-07` activo, `gpt-6-luna` y datos totalmente sintéticos. OpenAI respondió: “Para pruebas, el horario es de lunes a viernes, de 9:00 a 17:00. ¿Te refieres al horario general de atención?”.
- Verificación PostgreSQL después de generar: seguía existiendo un solo mensaje (el entrante sintético), así que el borrador no se guardó ni se envió. Se eliminó el contacto y conversación temporales; se conservó el agente de prueba activo.
- El contenedor backend local tiene `CONVERSATION_AGENTS_ENABLED=true` y la credencial del proveedor configurada. No se expuso el valor de la clave.
- La suite E2E global se inició pero se detuvo al quedar bloqueada en pruebas existentes de automatizaciones que dependen de otros servicios locales; el E2E específico de CRM-07 pasó.

## Pendiente antes de producción

CRM-07 no se despliega ni habilita en producción. Antes de producción falta una revisión operativa de datos/retención y autorización de uso de transcript por dealer, además de revisar credenciales, controles y configuración específicos de ese entorno. La base de conocimiento inicial es texto manual; no hay carga de archivos ni recuperación documental.
