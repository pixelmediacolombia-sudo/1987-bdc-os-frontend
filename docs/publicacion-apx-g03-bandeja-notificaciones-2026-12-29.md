# Publicación APX-G03, bandeja y notificaciones · 29/12/2026

El usuario autorizó publicar en GitHub los cambios de backend y frontend con Conventional Commits después del cierre local. Las menciones «sin commit ni push» de los informes anteriores describen su estado antes de esta autorización.

## Alcance

- Backend, rama `master`: recibos por canal/activo/destinatario, contenido original, envío de imágenes/audio, conservación de archivos en PostgreSQL, worker con reintentos, descarga autenticada y compatibilidad/protección de snapshots importados. Las rutas registran URLs/middleware y utilizan controladores, servicios y repositorios.
- Frontend, rama `main`: configuración por canal, estados de entrega, envío de adjuntos, lista e hilo en escritorio, respuesta compacta, panel Detalles, borradores separados por conversación, miniaturas automáticas, audio sin autoplay, toast y lectura persistente al abrir notificaciones.
- Se incluyen pruebas reproducibles, seeds QA aditivos y documentación Markdown de estas tareas.

Commits previstos por responsabilidad:

- `feat(meta): support durable receipts and conversation attachments`
- `feat(apex): improve inbox attachments and notification toasts`

## Validación del alcance publicado

Frontend: 208 pruebas aprobadas en 47 archivos, build de producción y lint sin errores. Se mantienen avisos de hooks y de tamaño de bundle. Backend: 32 comprobaciones focalizadas repetidas antes de publicar; los cierres anteriores documentan las pruebas HTTP/PostgreSQL, el archivado durable y los envíos al Graph local.

Chrome: regresión APX-G01/G02/G03, composición y estilo de Bandeja, miniaturas, descargas, borradores, gestor/asesor y ES/EN. Notificaciones: cuatro escenarios reales de HTTP/PostgreSQL con persistencia, error/reintento, rechazo por destinatario/dealer y conservación de las notificaciones QA anteriores.

Se conservan cuentas, credenciales, membresías, sesiones anteriores, casos y archivos QA. La auditoría local confirmó los registros originales y los SHA-256 de los dos archivos permanentes. Los contenedores afectados se actualizan y PostgreSQL conserva su volumen existente.

## Archivos que permanecen locales

Capturas, JSON de evidencia, PDF, `.env*`, credenciales y `tmp/` quedan fuera de los commits. También permanecen fuera los cambios ajenos preexistentes del plan de diciembre y sus documentos/artefactos asociados. No se eliminan ni se restauran esos archivos al publicar.

## Informes y listas de archivos

- [APX-G03: canales](avance-apx-g03-canales-local-2026-12-29.md).
- [APX-G03: adjuntos y conservación](cierre-apx-g03-adjuntos-y-archivos-local-2026-12-29.md).
- [Bandeja Raster y miniaturas](cierre-bandeja-raster-local-2026-12-29.md).
- [Toast y lectura de notificaciones](cierre-notificaciones-toast-local-2026-12-29.md).
- [Cuentas QA permanentes](qa-cuentas-permanentes.md).

Publicar el código en GitHub no acredita despliegue ni aceptación en producción. Siguen pendientes la selección del dealer piloto, activos/permisos reales y pruebas controladas de cada canal antes del corte de GHL.
