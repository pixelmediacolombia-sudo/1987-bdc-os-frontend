# Bitácora HGS Apex · 29 de diciembre de 2026

## APX-G02 · continuación del cierre del 28

El usuario entregó el cierre del día anterior y pidió continuar con la siguiente tarea. Se retoma APX-G02 en QA local: normalización, vista previa, importación idempotente, conciliación y reversión. No se elige ni se opera un dealer real de GHL. [Contrato, decisiones, archivos por repositorio y validación](avance-apx-g02-importacion-local-2026-12-29.md).

Solo el administrador global existente opera. **qa.meta.gestor@hgs.test** consulta su único dealer y recibe avisos internos; **qa.meta.asesor@hgs.test** conserva su operación y no accede a migración. Se mantienen contraseñas, sesiones anteriores, membresías y casos visibles previos. La demostración APX-G02 añade únicamente registros sintéticos propios y queda disponible en los mismos perfiles.

Se reconstruyen y recrean los servicios afectados antes de validar. Se comprueban fallas sin escrituras parciales, repetición simultánea, conflictos de origen, conservación literal de mensajes, responsables/fechas, ausencia de eventos y recordatorios, permisos y reversión bloqueada ante modificaciones o referencias posteriores. La corrección de los disparadores mantiene el comportamiento normal fuera de la transacción histórica.

Estado: **APX-G02 completada en QA local**. Frontend 189/189; backend 20/20; cuatro casos APX-G02 y seis regresiones Chrome distintos aprobados, con repetición focalizada de administrador/Visitas 2/2. Lint sin errores y 81 advertencias existentes. Seis servicios saludables; cinco registros operativos conciliados, cero eventos/ciclos/recordatorios del lote y cero respaldos/contactos temporales. Se conserva un aviso de importación para el gestor y los 38 mensajes/tres citas de APX-W01. Trabajo exclusivamente local, **sin staging, commit, push ni despliegue**. Las capturas y evidencia siguen excluidas de publicación por decisión del usuario; solo app/pruebas y documentos `.md` podrán incluirse cuando lo autorice.

## Refactor solicitado: rutas GHL, controlador y middleware

El usuario pidió separar las funciones de `backup.routes.ts` para que el archivo solo registre rutas. Se añaden `backup.controller.ts` y `backup-access.middleware.ts`: el controlador recibe/valida las peticiones, coordina la lógica de negocio y prepara las respuestas; el middleware comprueba sesión/rol/dealer y los repositorios se utilizan para acceder a los datos. Las URLs, contratos y permisos se mantienen.

Cambios de esta continuación: tres archivos backend y dos documentos frontend, sin código frontend modificado. Se reconstruye el backend y se recrean backend/frontend antes de validar APIs y Chrome. QA usa **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test** y el administrador global existente; se conservan credenciales, sesiones anteriores y todos los casos visibles. Validación de la separación: **20/20 pruebas backend, 189/189 frontend y 7/7 escenarios E2E locales aprobados**, con revisión visual en Google Chrome de administrador y gestor. Backend reconstruido; backend/frontend recreados y seis servicios saludables. La auditoría confirma las mismas cuentas QA con una membresía cada una, cinco registros importados coincidentes, dos mensajes literales, cero diferencias, cero eventos/ciclos del lote y cero respaldos/contactos temporales. Se conservan los 38 mensajes y tres citas de APX-W01 y el workflow permanente sin publicar. Sin staging, commit, push ni despliegue.

Regla permanente reiterada por el usuario: las rutas se encargan de las URLs y del enlace a funciones; los controladores se encargan de la lógica de negocio. Mantener esta separación en los siguientes endpoints.

## Publicación autorizada de APX-G02 y separación de rutas/controlador

El usuario solicitó subir los cambios de backend y frontend a GitHub con Conventional Commits. Se confirmó que `master` del backend y `main` del frontend coincidían con sus remotos antes de preparar la publicación. El alcance revisado contiene once archivos backend y quince frontend: once de app/pruebas/preparación QA y cuatro Markdown.

Se preparan `feat(migration): add idempotent QA imports and protected rollback` en backend y `feat(apex): add APX-G02 import and reconciliation workspace` en frontend. Esta autorización comprende ambos commits y sus pushes. Los SHA remotos se comprueban al finalizar y se entregan en el chat.

La publicación conserva **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test**, el administrador global existente, sus credenciales, sesiones y casos visibles. Incluye la separación de URLs y controladores y las validaciones ya aprobadas: backend 20/20, frontend 189/189 y siete escenarios E2E locales. No se modifica código de la app después de esa validación para preparar los commits; los contenedores locales conservan la versión validada.

Solo se publican archivos de la app, pruebas/preparación y actualizaciones `.md`. Capturas, JSON de evidencia, credenciales, `.env*`, `tmp/`, PDF y cambios ajenos preexistentes quedan fuera. Los enlaces de evidencia del informe son rutas locales. Publicar en GitHub no acredita una migración real de GHL ni validación productiva.

Commit backend creado: `9f15f959f3aa4754ec716f715cbf6bd3b13a2928` — `feat(migration): add idempotent QA imports and protected rollback`. El frontend incluye este registro en su commit de publicación; su SHA y la coincidencia de ambos remotos se confirman al terminar los pushes.


## APX-G03 · canales directos en local

Avance local de WhatsApp, Messenger e Instagram: contrato de texto, firma, deduplicación por activo, recibos durables anticipados/fuera de orden, persistencia literal y adjuntos imagen/audio con descarga privada. Bandeja con estados y refresco sin perder borrador; administración con configuración por canal. Se mantienen rutas como registro de URLs y controladores/repositorios para la lógica y persistencia.

QA permanente conservado y tres casos APX-G03 añadidos sin cambiar los anteriores. Contenedores reconstruidos/recreados. La validación usa destinatarios y Graph de prueba locales; no acredita entrega real ni corte de GHL. Sin GitHub. [Informe y todos los archivos modificados](avance-apx-g03-canales-local-2026-12-29.md).


## APX-G03 · envío y conservación de archivos

Se completaron los dos faltantes locales: envío de imagen/audio y conservación de sus bytes en PostgreSQL. Se añadieron archivo automático con reintentos, acceso a la copia local tras caducidad del origen, controles de carga y estados en bandeja. Nuevo caso aditivo **APX-G03 QA · archivos conservados**, con los mismos usuarios QA. Se mantienen auditoría append-only, volumen de PostgreSQL y cambios exclusivamente locales. [Informe de cierre y archivos](cierre-apx-g03-adjuntos-y-archivos-local-2026-12-29.md).
