# HGS Apex: navegación superior en local

Fecha: 30 de diciembre de 2026. Alcance autorizado: ajustar la navegación al encabezado
del PDF del PO, conservar todos los menús, permisos, colores y Raster; validar y mostrar
el resultado en local. No se autoriza publicar esta entrega.

## Resultado

- Barra oscura de 64 px en escritorio, con logo HGS Apex, dealer, navegación horizontal
  completa y salida de sesión. Selección con subrayado naranja y controles cuadrados.
- Se conserva la franja de herramientas con contexto, búsqueda, Ctrl+K y notificaciones.
  La vista de trabajo usa el ancho liberado por el antiguo menú lateral.
- El nombre del dealer usa su ancho natural sin puntos suspensivos. El logo, el nombre y
  Cerrar sesión permanecen fijos; solo las opciones desde Inicio se desplazan cuando no
  caben. El gestor conserva sus doce opciones aunque se necesite scroll para verlas todas.
- En 900 px o menos se usa cabecera compacta con logo, búsqueda y herramientas; el botón
  abre el menú existente, con scroll, foco contenido, Escape y retorno al botón de apertura.
- Configuración conserva sus seis apartados del dealer o dos del administrador y la acción
  de volver al menú principal.
- El logo del menú móvil conserva su altura y no se comprime al mostrar muchas opciones.
  Los toast se sitúan bajo las dos franjas para no tapar la búsqueda.

La referencia es `docs/referencias-po/HGS-APEX-CRM-Dealer-2026-12-19.pdf`. Esta entrega
adapta la estructura de navegación de esa referencia a los módulos actuales. Conserva los
nombres, contenido y funciones existentes, incluidos Inicio/Bandeja; no sustituye las
pantallas por fotografías, cifras o conversaciones simuladas del PDF. Raster sigue
aportando la retícula, jerarquía, geometría y foco con la paleta HGS vigente.

## Ajustes posteriores solicitados durante la revisión

- Nombre completo del dealer y scroll limitado a la navegación. La rueda vertical sobre
  las opciones también permite desplazarlas horizontalmente; no mueve el logo ni el nombre.
- Subrayado naranja que se desliza al cambiar de sección y scroll suave para revelar la
  opción activa. Con `prefers-reduced-motion: reduce` el cambio es inmediato. Las pruebas
  emulan ambos modos sin modificar la configuración del PC.
- Retiro de las iniciales personales de la cabecera en todos los roles. La salida muestra
  **Cerrar sesión** en español y **Sign out** en inglés. Por petición posterior del usuario,
  se retiran también el icono de perfil que duplicaba Configuración y la etiqueta CRM.
  Configuración permanece en la navegación de los roles autorizados.
- Separador arrastrable en Bandeja, con ancho mínimo 240 px y máximo limitado por el espacio
  disponible, hasta 560 px. Admite flechas, Shift para pasos mayores, Home/End y doble clic
  para volver a 292 px. Se oculta en móvil y en el modo enfocado. No altera conversaciones,
  borradores, permisos ni el panel de contacto.
- Calendario semanal a todo el ancho y **resumen del día debajo**. Las tarjetas inferiores
  distribuyen los controles en el espacio disponible; la hora ya no se estira en vertical.
- Franjas horarias más altas y textos legibles. Las citas simultáneas se reparten en columnas;
  las citas consecutivas recuperan el ancho completo cuando no coinciden. El detalle íntegro
  permanece disponible en el resumen y el tooltip, sin cambiar fechas ni duraciones reales.
- Correcciones móviles de Contactos, Tareas, Automatizaciones y SofIA: selector de estado debajo del
  texto, botones que se ajustan, campos con ancho mínimo flexible y pestañas desplazables.
- Corrección común del área principal: ancho explícito del navegador y scroll en sus tablas,
  evitando que el ancho intrínseco de los controles expanda la página móvil. Se elimina el
  doble espacio interior de Contactos y se da ancho legible a la columna del nombre.
- El área de trabajo vuelve arriba al cambiar de sección; no se modifica el scroll interno
  del historial ni los borradores de Bandeja.

La auditoría recorre módulos por rol, subapartados de Configuración y resumen de Visitas,
en ES/EN y 1440, 1024, 390 y 320 px. Revisa datos cargados, controles, desbordamiento,
geometría y superposición de citas. Los resultados JSON y capturas quedan en
`output/evidence/apex-layout-audit-local-2026-12-30/`. Esta revisión no acredita cada estado
posible de todas las funciones ni pruebas productivas con proveedores.

## Conservación de funciones y datos

`navigation.ts` y la lógica de permisos no se modifican. El gestor conserva sus doce
accesos, el asesor los siete autorizados y el administrador sus siete accesos globales.
No se modifican backend, endpoints, roles, credenciales ni pertenencias de dealer.

Las pruebas usan las cuentas QA existentes sin sembrar ni limpiar casos permanentes.
La comparación de huellas de todas las filas de `app_users` y
`user_tenant_memberships` antes y después del recorrido comprueba su conservación.
Solo se crean y retiran las sesiones propias de las pruebas automatizadas. La sesión
anterior del perfil Chrome de Juan Fernando se conserva. La revisión de cierre muestra
la cuenta Gestor Meta QA abierta en ese perfil, sin cerrar su sesión.

## Validación de la primera versión del menú

- Compilación TypeScript/Vite correcta, también en la imagen Docker final.
- 256 pruebas unitarias aprobadas en 57 archivos.
- `npm run format` y `npm run format:check` ejecutados. Lint sin errores, con las
  advertencias React existentes; Vite mantiene la advertencia de tamaño del bundle.
- Frontend reconstruido y recreado; la base y los demás contenedores existentes se
  conservaron. Docker estaba detenido al inicio y se inició para hacer la revisión.
- Chrome automatizado: navegación por cada opción de gestor, asesor y administrador en
  español e inglés; comprobaciones en 320, 390, 768, 900, 1024, 1280, 1440 y 1920 px.
  Se verifican geometría del encabezado, logo móvil, ausencia de desbordamiento horizontal,
  Configuración, búsqueda, campana, Escape, foco y consola.
- Regresión adicional: ruta pública local, sesión y recarga por rol, cuenta de roles
  mixtos, pantallas Raster, overlay G y formularios con protección de cambios sin guardar.
- Pasada final conjunta sobre la imagen final: **17/17 pruebas Chrome aprobadas** en
  4,8 minutos, sin omisiones. Incluye seis recorridos de la nueva navegación, cuatro de
  ruta pública/sesiones, uno de roles mixtos, cinco Raster y uno de teclado/formularios.
  `nginx -t` también aprueba la configuración del contenedor.
- Revisión interactiva mediante control nativo del PC en Chrome, perfil **Juan Fernando**:
  entrada local y menú de asesor comprobados. La conexión de la extensión no estaba
  disponible, por lo que se usó el control del escritorio solicitado por el usuario.

La primera comprobación E2E se detuvo porque el backend local aún no estaba iniciado;
se inició el contenedor existente antes de repetir. Una aserción histórica de scroll
vertical del menú se adaptó a su geometría horizontal. Las capturas se esperan hasta que
la animación de apertura móvil termina; se añadió comprobación del logo completo.

## Validación de los ajustes posteriores

- Auditoría de seis combinaciones de rol e idioma: gestor, asesor y administrador, en
  español e inglés. Cada una recorre 1440, 1024, 390 y 320 px, con datos cargados.
- **288 comprobaciones** de vistas y subapartados, sin desbordamientos de controles ni
  superposición de citas: 152 del gestor, 64 del asesor y 72 del administrador.
- La suite unitaria existente aprobó sus 256 pruebas. Las tres nuevas pruebas de distribución
  de citas también aprobaron; se repitieron junto con las tres de CalendarView, 6/6 correctas.
- La primera auditoría encontró recortes reales en móvil y permitió corregir el contenedor
  principal, Contactos, Tareas, Automatizaciones y SofIA. También se ajustó la auditoría para
  apuntar al área principal por ID y esperar solicitudes y renderizado antes de tomar capturas.
- Un caso de adjuntos encontró avisos superpuestos al objetivo de su clic; el recorrido ahora
  descarta esos toast mediante sus controles, sin borrar notificaciones del servidor.
- Un timeout unitario transitorio de CalendarView bajo carga se repitió de forma aislada y
  aprobó, sin cambiar su lógica de negocio ni relajar la aserción.
- La pasada conjunta aprobó **28/28 pruebas de Chrome** en 8,8 minutos: auditoría completa,
  navegación, ruta pública y sesiones, Bandeja, roles mixtos, Raster y teclado/formularios.
- Tras retirar el icono duplicado de Configuración y la etiqueta CRM, y ampliar la columna
  de nombres de Contactos, se reconstruyó y recreó únicamente el frontend. La pasada final
  focalizada aprobó **13/13 pruebas de Chrome** en 3,7 minutos sobre esa versión: los seis
  recorridos de rol/idioma, animación y separador, cinco casos Raster y las 76 comprobaciones
  de vistas del gestor en español. No hubo omisiones.
- La revisión interactiva final en Chrome, perfil Juan Fernando, confirmó el encabezado
  sin la etiqueta CRM ni el acceso inferior duplicado a Configuración, con Cerrar sesión
  y el nombre completo del dealer. Los seis contenedores locales están saludables y
  `nginx -t` aprueba la configuración servida.

Las capturas del menú por rol e idioma y la auditoría del gestor en español corresponden
a la reconstrucción final. El resto de la auditoría de 288 comprobaciones corresponde a la
pasada conjunta anterior a esos últimos ajustes del encabezado y la columna de Contactos.

## Revisión local

Abrir [HGS Apex local](http://localhost:4173/hgs-apex/). La misma versión queda accesible
desde [el backend local](http://127.0.0.1:3000/hgs-apex/). Durante la validación local,
la URL de producción conservaba la entrega publicada anteriormente.

Capturas de esta entrega, obtenidas en Chrome con QA local:

- [Gestor en escritorio](../output/evidence/apex-top-navigation-local-2026-12-30/MANAGER-es-desktop.png).
- [Administrador en escritorio](../output/evidence/apex-top-navigation-local-2026-12-30/ADMIN-es-desktop.png).
- [Asesor en escritorio](../output/evidence/apex-top-navigation-local-2026-12-30/ADVISOR-es-desktop.png).
- [Vista móvil](../output/evidence/apex-top-navigation-local-2026-12-30/MANAGER-es-mobile.png).
- [Menú móvil completo](../output/evidence/apex-top-navigation-local-2026-12-30/MANAGER-es-mobile-menu.png).

## Archivos de aplicación, pruebas y documentación

| Archivo | Cambio |
| --- | --- |
| [AppShell.tsx](../src/presentation/layouts/AppShell.tsx) | Navegación superior, desplazamiento, indicador y salida sin iniciales, icono duplicado ni etiqueta CRM. |
| [apex-navigation.css](../src/presentation/styles/apex-navigation.css) | Encabezado, nombre completo, animación, scroll, adaptación móvil, logo y posición de toast. |
| [App.tsx](../src/presentation/app/App.tsx) | Cargar la adaptación después de los estilos vigentes. |
| [apex-top-navigation.spec.ts](../e2e/apex-top-navigation.spec.ts) | Recorridos con QA existente, roles, idiomas, tamaños, teclado, capturas y huellas de cuentas/pertenencias. |
| [raster-ui.spec.ts](../e2e/raster-ui.spec.ts) | Adaptar la aserción geométrica al menú horizontal y actualizar rutas esperadas del logo a la base pública vigente. |
| [strings.ts](../src/presentation/i18n/strings.ts) | Texto Cerrar sesión. |
| [workspace-layout.css](../src/presentation/styles/workspace-layout.css) | Ajustes de formularios y herramientas en pantallas estrechas. |
| [CalendarView.tsx](../src/presentation/features/calendar/CalendarView.tsx) | Colocación visual de citas y variante compacta para las cortas. |
| [calendar-layout.css](../src/presentation/features/calendar/calendar-layout.css) | Semana completa, escala legible y resumen inferior. |
| [calendar-event-layout.ts](../src/presentation/features/calendar/calendar-event-layout.ts) | Distribución de citas simultáneas en columnas. |
| [calendar-event-layout.test.ts](../src/presentation/features/calendar/calendar-event-layout.test.ts) | Simultaneidad, citas consecutivas y grupos encadenados. |
| [InboxView.tsx](../src/presentation/features/inbox/InboxView.tsx) | Incorporar el separador de ancho. |
| [InboxListResizeHandle.tsx](../src/presentation/features/inbox/InboxListResizeHandle.tsx) | Arrastre con captura de puntero, límites, teclado y restablecimiento. |
| [inbox-layout.css](../src/presentation/features/inbox/inbox-layout.css) | Columnas ajustables y separador responsive. |
| [tasks.css](../src/presentation/features/tasks/tasks.css) | Tarjetas, acciones y filtros móviles sin comprimir el texto. |
| [apex-layout-audit.spec.ts](../e2e/apex-layout-audit.spec.ts) | Auditoría por módulo, rol, idioma y tamaño; controles y citas sin superposición. |
| [inbox-layout-local.spec.ts](../e2e/inbox-layout-local.spec.ts) | Descartar avisos visibles antes de operar el caso de adjuntos, conservando los avisos de servidor. |
| [Este Markdown](ajuste-menu-superior-apex-local-2026-12-30.md) | Resultado, validación, límites e inventario de archivos. |

## Alcance de publicación autorizado

Tras aprobar la revisión local, el usuario autorizó subir a GitHub únicamente los archivos
de aplicación y Markdown de esta entrega. La publicación incluye los doce archivos de
aplicación de la tabla y este documento. Los cinco archivos de pruebas, las capturas,
los reportes de evidencia y los temporales permanecen locales; sus referencias anteriores
describen la validación realizada en el entorno de trabajo.

Los documentos pendientes de otras tareas quedan fuera de esta publicación. No se modifica
la configuración de Render ni se ejecuta un despliegue manual como parte de este paso.
