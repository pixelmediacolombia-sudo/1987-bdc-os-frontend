# CRM-07 — Asistentes conversacionales BDC

**Fecha:** 3 de diciembre de 2026  
**Estado:** primera versión local implementada; producción pendiente.

## Alcance implementado

- Cada dealer administra varios asistentes con nombre, instrucciones, modelo OpenAI y una base de conocimiento aprobada opcional en texto.
- Los asistentes nuevos quedan apagados. El switch por asistente solo habilita su uso como copiloto.
- En Bandeja, el asesor puede pedir un borrador para la conversación abierta. La respuesta se coloca en el editor para que la revise; el agente no la envía ni la guarda.
- Antes de generar, la interfaz pide confirmar el envío a OpenAI. El backend vuelve a exigir esa confirmación.
- El modelo permitido viene de `OPENAI_CONVERSATION_AGENT_MODELS`; por defecto se usa `gpt-6-luna`. El cliente no elige un modelo fuera de esa lista.
- El contexto usa hasta 12 mensajes recientes, hechos activos y objetivos de la conversación seleccionada dentro del dealer. No consulta nombre, teléfono ni correo del contacto. El texto de los mensajes sí puede contener datos identificables y por eso se muestra el consentimiento antes de cada generación.
- La base opcional y los mensajes se tratan como datos, no como instrucciones. No se conectan acciones API/MCP, navegación web ni envío automático.
- `CONVERSATION_AGENTS_ENABLED` permanece apagado por defecto y el backend rechaza activarlo en `NODE_ENV=production` durante esta etapa local.

## Persistencia y aislamiento

La migración `conversation_agents` agrega una tabla por dealer con RLS forzado. La API permite listar, crear y editar configuración; valida membresía del usuario, modelo permitido, tamaños y estado habilitado. La generación limita la frecuencia a cinco borradores por minuto por dealer/usuario y recorta cada mensaje de contexto a 2.000 caracteres. No conserva el prompt ni la respuesta generada en logs o en la base.

## Validación local

- Build backend y frontend correctos.
- Backend focalizado: 5/5 tests con proveedor simulado, incluyendo confirmación, membresía cross-dealer, agente apagado, generación de borrador y límite de frecuencia.
- Frontend: 1/1 test de configuración; crear agente apagado y usar únicamente el modelo de la allowlist.
- Docker: imágenes backend/frontend reconstruidas; migración confirmada, RLS activo y cero agentes de prueba en la tabla.
- Chrome local mostró la navegación, configuración por dealer, `gpt-6-luna` y avisos de privacidad. No se creó un agente de prueba.
- Prueba aislada del endpoint: con pool y sesión simulados, recibió confirmación explícita y generó mediante `api.openai.com` con `gpt-6-luna` a partir de diálogo sintético; no se usó la base del CRM.
- E2E local en Docker: con tenant, usuario, sesión, conversación y mensaje sintéticos en PostgreSQL, se creó y activó un asistente por HTTP; el endpoint generó con OpenAI. Tras generar, los mensajes seguían en 1 (solo el mensaje semilla). Se eliminaron todos los fixtures; consultas posteriores confirmaron cero tenants, usuarios y asistentes de prueba. Backend saludable, flag `false` y clave vacía.

## Pendiente antes de producción

CRM-07 no se despliega ni habilita en producción. Antes de producción falta una revisión operativa de datos/retención y autorización de uso de transcript por dealer, además de revisar credenciales, controles y configuración específicos de ese entorno. La integración local sí se probó contra PostgreSQL y el contenedor backend con fixtures sintéticos, que fueron eliminados. La base de conocimiento inicial es texto manual; no hay carga de archivos ni recuperación documental.
