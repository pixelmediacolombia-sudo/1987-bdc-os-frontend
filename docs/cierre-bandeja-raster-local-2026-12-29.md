# Bandeja HGS Apex · implementación local · 29/12/2026

Implementación de la [propuesta de bandeja](C:/dev/1987-bdc-os-frontend/docs/propuesta-bandeja-hgs-apex-2026-12-29.md), con Raster adaptado a la identidad HGS que ya utiliza toda la app. Se mantienen el menú oscuro, blanco/gris cálido, naranja existente, tipografía y controles cuadrados. El cambio de composición se concentra en Bandeja.

## Cambios

- Lista de conversaciones de 292 px junto al hilo en escritorio; modo de enfoque para ocultarla. En pantallas estrechas se muestra lista o conversación con regreso explícito.
- Cabecera compacta con contacto, canal, asesor, estado y acciones accesibles. Asignación, marcar leída/no leída y calificación siguen disponibles en Detalles.
- El historial tiene su propio scroll. Su contenedor exterior deja de desplazarse; cabecera y respuesta quedan fuera del historial.
- Respuesta compacta y ampliable. Clip para elegir archivos, selección visible solo cuando existe, herramientas de vehículos e IA conservadas.
- Borradores de texto, propuesta y archivo separados por dealer/conversación en memoria de la vista. Se recuperan al cambiar de hilo y se descartan al abandonar Bandeja o cerrar sesión. Se conservan los identificadores de reintento de adjuntos y el bloqueo de resultados inciertos.
- Imágenes almacenadas con miniatura automática, descarga disponible y recuperación de errores. Audio con controles bajo demanda y sin reproducción automática. Los blobs se revocan al desmontar/cerrar; las peticiones se cancelan al abandonar el componente.
- Se utiliza la descarga autenticada existente, sin URLs directas del proveedor. Nginx permite medios del mismo origen y blobs locales mediante `media-src 'self' blob:`.
- Se retiran las reglas de composición de bandeja de inventario y los overrides duplicados de Raster/responsive. El nuevo CSS queda limitado a Bandeja.

El PNG del caso QA «archivos conservados» es blanco y mide 1×1 píxel. Su miniatura se ve blanca; el archivo original se preservó. El audio QA es silencio. No son una fotografía ni una grabación de cliente.

## Medición en Chrome

Estado inicial, sin adjunto seleccionado ni respuesta ampliada:

| Ventana | Historial antes | Historial después | Respuesta antes | Respuesta después |
| --- | ---: | ---: | ---: | ---: |
| 1917×912 | 128 px | 609 px | 297 px | 140 px |
| 1440×900 | 116 px | 597 px | 297 px | 140 px |
| 1534×728 | 48 px visibles del padre | 425 px | 297 px | 140 px |
| 390×844 | 117 px | 558 px | 309 px | 140 px |

También se comprueban 960×540, 320×728 y altura móvil de 560 px. Son comprobaciones de viewport de Chrome; no equivalen a una prueba de teclado físico de iPhone/Android. El objetivo de historial ≥450 px en 1440×900 se supera.

## Craft Report

### Checked · Comprobado

Composición, jerarquía, controles Raster de HGS, truncado de nombres largos, scroll, respuesta compacta/ampliada, navegación lista/hilo, aislamiento y recuperación de borradores, permisos de asignación, panel lateral y modal de calificación, foco/Tab/Escape, descargas y miniaturas. La revisión del resto de módulos comprueba navegación, ausencia de desbordamiento horizontal, logo, menú, acento y geometría en escritorio/móvil; no sustituye una prueba completa de cada flujo de negocio.

### Passed · Validación

- Frontend: suite general final de 208/208 pruebas aprobadas en 47 archivos, incluyendo el ajuste posterior de notificaciones. Build correcto y lint sin errores; permanecen avisos de hooks y de bundle >500 kB.
- Backend: 19 pruebas repetidas de webhooks, cliente Graph y conservación de medios, todas aprobadas. No hubo cambios de backend.
- Chrome: 18 pruebas APX-G01/G02/G03 aprobadas y 8 pruebas nuevas de composición/estilo aprobadas. Se repitieron además las 5 pruebas de archivos con miniaturas automáticas. Incluyen gestor/asesor, español/inglés, descargas con hashes, carga de 4 MiB, permisos, borradores, recuperación de error y audio sin autoplay.
- Integración de envío: seis imágenes/audios en tres canales mediante Graph local; multipart, idempotencia, rechazo/reintento, resultado incierto sin duplicar, worker de archivado, descarga tras expirar origen, repositorio nuevo, integridad, límites, RLS y asesor. Cero envíos externos.
- Auditoría: `preserved: true`, sin diferencias en las filas existentes de negocio/cuentas/membresías. Ambos archivos permanentes conservan IDs, tamaños y SHA-256; no quedan los contactos/archivos temporales del ensayo.
- Frontend reconstruido y recreado antes de validar cada iteración; backend conservado. PostgreSQL y su volumen no se recrearon. No se creó commit ni se hizo push.

### Left alone · Conservado

Backend, rutas/controladores, contratos Meta, aislamiento por dealer, conservación permanente en PostgreSQL y lógica de envío APX-G03. Las cuentas QA, sus credenciales y membresías no se sustituyen. Los mensajes y nombres conservan su contenido literal. La evidencia de producción y el envío a proveedores reales siguen fuera de esta validación local.

### Verdict · Veredicto

La nueva composición devuelve al historial el alto disponible y mantiene el lenguaje visual del resto de HGS. Las miniaturas automáticas muestran el archivo conservado y mantienen disponible la descarga.

## Archivos modificados en esta tarea

Esta lista corresponde al rediseño de Bandeja y al ajuste de miniaturas. No incluye como nuevos cambios los archivos pendientes de APX-G03 ni otros cambios locales anteriores. No se creó commit ni se subió a GitHub.

Backend: **ningún archivo modificado en esta tarea**.

Frontend, aplicación y configuración:

1. [InboxView.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/InboxView.tsx)
2. [AttachmentComposer.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/AttachmentComposer.tsx)
3. [AttachmentPreview.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/AttachmentPreview.tsx)
4. [MessageAttachments.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageAttachments.tsx)
5. [inbox-drafts.ts](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/inbox-drafts.ts)
6. [inbox-layout.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/inbox-layout.css)
7. [App.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/app/App.tsx)
8. [navigation.ts](C:/dev/1987-bdc-os-frontend/src/presentation/app/navigation.ts)
9. [Icon.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/components/Icon.tsx)
10. [inventory.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/inventory/inventory.css)
11. [raster.css](C:/dev/1987-bdc-os-frontend/src/presentation/styles/raster.css)
12. [apx-responsive.css](C:/dev/1987-bdc-os-frontend/src/presentation/styles/apx-responsive.css)
13. [nginx.conf.template](C:/dev/1987-bdc-os-frontend/nginx.conf.template)

Pruebas:

14. [App.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/app/App.test.tsx)
15. [AttachmentComposer.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/AttachmentComposer.test.tsx)
16. [MessageAttachments.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/MessageAttachments.test.tsx)
17. [inbox-layout-local.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/inbox-layout-local.spec.ts)
18. [inbox-style-smoke-local.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/inbox-style-smoke-local.spec.ts)

Documentación:

19. [Este informe](C:/dev/1987-bdc-os-frontend/docs/cierre-bandeja-raster-local-2026-12-29.md)

Capturas y métricas quedan locales en [output/evidence/inbox-layout-local](C:/dev/1987-bdc-os-frontend/output/evidence/inbox-layout-local). Los scripts temporales de implementación y auditoría permanecen en `tmp/` y no forman parte de los archivos de aplicación.
