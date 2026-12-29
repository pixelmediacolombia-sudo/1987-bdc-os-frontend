# Notificaciones con toast y lectura al abrir · local · 29/12/2026

Los avisos nuevos también se muestran mediante toast, con la misma identidad Raster/HGS del resto de la app. Abrir la campana o pulsar «Ver notificaciones» marca como leídas las notificaciones cargadas del panel y retira el contador de la campana. La lectura se guarda con el endpoint existente y permanece al recargar.

El historial presente al iniciar la sesión no se repite como toast. Las novedades se consultan cada 15 segundos mientras la ventana está visible y también al volver a ella. Cada aviso se muestra una vez durante la sesión, con un máximo de tres toast simultáneos. Cerrar un toast no marca el aviso como leído.

Cada toast permanece ocho segundos y pausa su cierre al pasar el cursor o mantener el foco de teclado dentro. Tiene acciones para abrir el panel y descartarlo. El contenido literal del aviso se conserva; el panel muestra el cuerpo completo.

La lectura se refleja inmediatamente en el contador y se confirma en el servidor. Si falla, el aviso vuelve a pendiente y se ofrece reintentar. Se limitan a cuatro las escrituras simultáneas, se evitan peticiones duplicadas y una respuesta GET antigua no restablece como pendiente una lectura ya confirmada. Los avisos que llegan con el panel abierto se marcan leídos sin otro toast encima.

## Craft Report

### Checked · Comprobado

Toast en escritorio/móvil, colores y geometría HGS, texto y foco, pausa y descarte, acceso al panel, eliminación del contador, lectura persistente, reintento y aislamiento por destinatario/dealer. Se mantiene la bandeja con miniaturas automáticas y adjuntos de APX-G03.

### Passed · Validación

- Build de producción correcto. Frontend reconstruido y recreado antes de Chrome; frontend y backend saludables y asociados a sus imágenes actuales.
- Suite general final: 208/208 pruebas aprobadas en 47 archivos. Pruebas focalizadas: 29/29 entre notificaciones, temporizador/foco del toast y navegación/dashboard.
- Chrome con HTTP y PostgreSQL reales: 4/4 escenarios, gestor y asesor, español en escritorio e inglés en móvil. Incluyen aviso nuevo, no repetir toast, descartar sin leer, abrir y limpiar contador, recarga, llegada con panel abierto, error/reintento, rechazo a otro destinatario y rechazo a otro dealer.
- Cada prueba usa avisos temporales propios y filtra la lista del navegador a esos IDs. Los registros de notificaciones QA anteriores se comparan por hash y permanecen intactos; solo se eliminan los avisos creados por la prueba.
- Auditoría APX-G03: `preserved: true`, sin diferencias en negocio, cuentas o membresías. Los dos archivos permanentes mantienen sus hashes y sobreviven a las recreaciones. No quedan los contactos/archivos temporales de la prueba de adjuntos.
- Lint sin errores; permanecen avisos de hooks y el aviso de bundle >500 kB.

### Left alone · Conservado

Sin cambios de backend, rutas ni controladores: se reutiliza la lectura por usuario/dealer que ya verificaba el servidor. Cuentas, credenciales, sesiones anteriores y casos QA conservados. Sin envíos externos, cambios de producción, commits ni push.

### Verdict · Veredicto

Implementado y comprobado en local: las novedades tienen toast y abrir el panel elimina el contador con lectura persistente y recuperación de errores.

## Archivos modificados de notificaciones

Backend: ninguno.

Frontend:

1. [NotificationCenter.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/components/NotificationCenter.tsx) · panel, contador y acceso desde toast.
2. [useNotifications.ts](C:/dev/1987-bdc-os-frontend/src/presentation/components/useNotifications.ts) · consulta, novedades, lectura, concurrencia y recuperación.
3. [NotificationToast.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/components/NotificationToast.tsx) · toast, temporizador y pausa por interacción.
4. [notification-toasts.css](C:/dev/1987-bdc-os-frontend/src/presentation/components/notification-toasts.css) · estilo Raster/HGS y adaptación móvil.
5. [NotificationCenter.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/components/NotificationCenter.test.tsx) · lectura al abrir, novedades, deduplicación y error/reintento.
6. [NotificationToast.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/components/NotificationToast.test.tsx) · tiempo, pausa, foco y acciones.
7. [notifications-toast-local.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/notifications-toast-local.spec.ts) · Chrome con QA permanente y persistencia real, sin alterar avisos anteriores.
8. [Este informe](C:/dev/1987-bdc-os-frontend/docs/cierre-notificaciones-toast-local-2026-12-29.md).

Los otros 19 archivos del rediseño y miniaturas de Bandeja están enlazados en [cierre-bandeja-raster-local-2026-12-29.md](C:/dev/1987-bdc-os-frontend/docs/cierre-bandeja-raster-local-2026-12-29.md). Los cambios locales anteriores de APX-G03 siguen presentes; este trabajo no los publicó.

Las capturas de toast y panel con contador limpio quedan locales en [output/evidence/notifications-toast-local](C:/dev/1987-bdc-os-frontend/output/evidence/notifications-toast-local).
