# HGS CRM - plan de ciberseguridad local

> **Actualización del 18 de diciembre:** este protocolo conserva las pruebas locales con datos sintéticos. Los controles que dependen de la configuración y proveedores reales están enumerados en el [plan de cierre local y validación productiva](plan-cierre-local-y-validacion-produccion-hgs-crm-2026-12-18.md). Su ejecución local con dobles no los aprueba en producción.

**Preparado:** 14 de diciembre de 2026. **Estado al 15 de diciembre:** ejecución local parcial, sin aprobación de seguridad. Los casos ejecutados, hallazgos y pendientes están en [resultados-ciberseguridad-local-hgs-crm-2026-12-15.md](resultados-ciberseguridad-local-hgs-crm-2026-12-15.md). Producción tendrá una ventana y un plan propios.

## Objetivo, alcance y reglas

Comprobar que un usuario, token, webhook, automatización o proveedor comprometido no pueda leer o modificar datos de otro dealer, elevar privilegios, extraer secretos, falsificar mensajes o agotar recursos sin control. RLS es una capa esencial, pero se verificará también autorización HTTP, sesiones, colas, integraciones y despliegue.

La primera ejecución usará exclusivamente la pila Docker aislada `hgs-crm-perf`, dealers y credenciales sintéticas y proveedores simulados. Guardar evidencias sanitizadas; nunca incluir tokens, contraseñas, teléfonos reales, payloads de clientes ni secretos en reportes o Git. Mantener registro de commit, imagen, versión de dependencias, fecha, escenario, petición anonimizada, respuesta y estado de base/colas. No apuntar escáneres de carga ni fuzzing a producción.

## Mapa de superficies del proyecto

| Superficie real | Riesgo a probar | Evidencia esperada |
| --- | --- | --- |
| Sesión `/auth`, cookie `bdc_os_session`, invitaciones y Admin global | apropiación de sesión, CSRF, escalación, enumeración y límites de login | 401/403 consistentes, cookie y revocación correctas, auditoría |
| API `/api/v1` y tokens por dealer con scopes, rotación y cuota | BOLA/IDOR, scope incorrecto, token filtrado, límite eludido | matriz rol × dealer × recurso × método; ningún dato ajeno |
| PostgreSQL y funciones con `SECURITY DEFINER/INVOKER` | bypass de RLS o fuga de contexto tenant en pool | prueba con rol runtime `bdc`, dos dealers y conexiones reutilizadas |
| Webhook Meta y `/webhooks/inbound/:dealerId/contacts` | firma/portador falsos, replay, payload grande, duplicados, consumo | rechazo seguro y una sola mutación por clave válida |
| Automatizaciones, receptor saliente y workers | ejecución cruzada, SSRF, secretos en logs, reintentos y carreras | destino local controlado, firma válida, colas sin mezcla ni pérdida |
| OAuth Meta, CAPI, IA de CRM-07 y generación de flujos | estado OAuth manipulado, permisos excesivos, prompt injection y acciones no autorizadas | grants por dealer, salidas limitadas, borradores sin publicación automática |
| Nginx, contenedores, CI/dependencias, backups | configuración expuesta, componentes vulnerables, restauración incompleta | inventario, hallazgos priorizados y restauración demostrada |

## Fase 1 - inventario y revisión estática

1. Enumerar rutas, métodos, permisos, tablas RLS y funciones privilegiadas desde el código actual. Construir una matriz de acceso para Admin, usuario del dealer, token por scope, webhook y anónimo. Comparar con el contrato previsto. Localizar controles de tamaño, validación, paginación y rate limit de cada ruta.
2. Ejecutar escaneo de dependencias y contenedores, detección de secretos en archivos **versionados** y análisis estático de patrones de SQL, XSS, SSRF y criptografía. Revisar resultados manualmente: un aviso de herramienta no equivale a una vulnerabilidad. Registrar versión, alcance, falsos positivos y corrección propuesta.
3. Revisar configuración de cookie `HttpOnly`, `SameSite`, `Secure` en entorno de producción, encabezados de navegador, CORS/origen, TLS, exposición de puertos, usuario de contenedor, permisos de PostgreSQL, Redis y red interna. La cookie actual es `SameSite=Lax` y el límite de intentos de login se guarda en memoria del proceso; probar si estos controles alcanzan el despliegue previsto antes de calificarlos como hallazgo.

## Fase 2 - pruebas dinámicas con dos dealers sintéticos

4. **Autenticación y sesión:** login inválido y válido, revocación, expiración, reutilización de cookie, invitación vencida/usada dos veces, cambio de rol y sesiones concurrentes. Comprobar protección CSRF para escrituras con cookie y comportamiento con origen ajeno; no asumir que `SameSite=Lax` basta por sí solo. Medir un número acotado de intentos sintéticos en dos procesos para comprobar si el límite persiste al escalar, sin impactar cuentas reales.
5. **Autorización horizontal y vertical:** para contactos, bandeja, oportunidades, tareas, citas, reportes, ajustes, Meta, tokens, automatizaciones y Admin, intentar leer, listar, crear, editar y borrar IDs de otro dealer. Incluir parámetros `dealerId`, IDs en rutas, consultas de búsqueda, exportaciones y campos anidados. Exigir 403/404 sin filtración por cuerpo, conteo, tiempo o mensaje. Revisar propiedades que un cliente no debería poder cambiar.
6. **RLS y pool:** ejecutar la matriz opcional `security-validation.test.ts` con `SECURITY_TEST_DATABASE_URL`, dos tenants limpios y rol runtime. Añadir ensayos de `SET LOCAL app.tenant_id` bajo errores, rollback, pool reutilizado y funciones `SECURITY DEFINER/INVOKER`, incluido `list_admin_dealer_directory()`. Confirmar que el rol de aplicación no puede consultar tablas globales por fuera de las rutas concedidas.
7. **Tokens API:** probar scopes y métodos cruzados, expiración, rotación, revocación inmediata, cuota concurrente, respuestas con y sin cookie y uso desde otro dealer. Verificar que el secreto se muestre una sola vez y que no aparezca en logs, errores ni datos de auditoría. El token de QA que el usuario decidió conservar activo queda fuera de la prueba.
8. **Webhooks y Meta:** firmas incorrectas y cuerpo alterado, portador de otro dealer, clave de idempotencia repetida con contenido igual/distinto, duplicados concurrentes, orden alterado, JSON inválido, límites de tamaño, reintentos y caída del receptor. Verificar ACK, persistencia, firma de salida y consumo final de automatizaciones/CAPI sin duplicados. Confirmar que la URL local permitida no abra una ruta a servicios internos ajenos; revisar DNS/redirecciones antes de habilitar destinos externos en el futuro.
9. **IA y flujos:** introducir instrucciones maliciosas solo en mensajes y datos sintéticos del contacto para comprobar que CRM-07 no revele prompts, credenciales ni datos de otros dealers; no publique flujos ni envíe mensajes por una instrucción del cliente. Validar permisos de acciones, separación de borrador/publicación, límites de tokens/tiempo/costo y trazabilidad de errores del proveedor simulado.

## Fase 3 - resiliencia, evidencia y cierre

10. Evaluar entradas hostiles acotadas y seguras: paginación extrema, cuerpos grandes dentro y fuera del límite, caracteres inesperados, cabeceras repetidas y concurrencia que agotaría pool, Redis o colas. Comprobar 400/401/403/429 según contrato, sin 500 evitables ni fuga de datos. Coordinar con el plan de rendimiento para no confundir límites funcionales con ataques.
11. Revisar redacción de logs, trazas y auditoría; comprobar que eventos sensibles queden registrados con actor/dealer/correlación sin secreto ni PII. Probar respaldo y restauración de una base **sintética** y la recuperación de colas, con objetivo explícito de pérdida y tiempo de recuperación antes de pasar a producción.
12. Registrar cada hallazgo con severidad, ruta, impacto, prueba reproducible, propietario, corrección y verificación. Corregir por prioridad: fuga entre dealers, bypass de Admin, secretos y mensajes falsificados bloquean la salida; luego abuso de recursos y endurecimiento. Tras cada corrección repetir la prueba afectada y, al final, las suites completas de backend/frontend, E2E locales y un smoke de rendimiento.

**Criterio de aceptación:** todos los casos críticos/altos cerrados, ningún cruce de tenant ni exposición de secretos, reintentos e idempotencia correctos, matriz RLS activada y aprobada, respaldo/restauración probados, regresión completa verde y evidencia archivada. Si falta una prueba aplicable o queda un hallazgo abierto, seguridad local sigue **pendiente**, aunque otras fases hayan pasado. La aceptación local no acredita producción.

## Bases de referencia

- [OWASP ASVS 5.0.0](https://asvs.owasp.org/downloads/) para requisitos verificables de aplicación.
- [OWASP API Security Top 10 2023](https://api-security.owasp.org/editions/2023/en/0x11-t10/) para autorización por objeto, propiedad y consumo de recursos.
- [OWASP Web Security Testing Guide](https://wstg.owasp.org/) para método de pruebas dinámicas.
- [OWASP Webhook Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Webhook_Security_Cheat_Sheet.html) y [SSRF Prevention Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html) para integraciones y destinos salientes.
- [OWASP LLM Top 10](https://genai.owasp.org/llm-top-10/) para riesgos del asistente y generación de flujos.
- [NIST SP 800-115](https://csrc.nist.gov/pubs/sp/800/115/final) para planificación, ejecución y reporte de evaluaciones técnicas.
