# Propuesta de mejora de la bandeja HGS Apex

Revisión del 29 de diciembre de 2026. Alcance: captura aportada, inspección del código y medición del layout en Chrome con la cuenta QA existente. Se consultaron referencias oficiales de Front, Intercom, HighLevel y Zendesk. Esta entrega es una propuesta; no modifica la aplicación ni sus contenedores.

## Checked · Revisado

Jerarquía visual, distribución del alto, zonas de scroll, organización de acciones, composición de respuesta/adjuntos, navegación lista–hilo, adaptación a portátil/móvil y continuidad con la identidad HGS. No se realizó una auditoría completa de accesibilidad, rendimiento o comportamiento con teclado físico móvil.

Se midió la conversación **APX-G03 QA · archivos conservados**, manteniendo cuentas, datos y preferencias. La automatización permitió únicamente lectura e inicio de sesión; bloqueó envíos, cambios de configuración y conexiones externas.

| Viewport de Chrome | Historial de mensajes | Ventana visible de su contenedor padre | Respuesta + adjuntos | Scroll real |
| --- | ---: | ---: | ---: | --- |
| 1917×912 | 128 px | 188 px | 297 px | Historial |
| 1440×900 | 116 px | 176 px | 297 px | Historial |
| 1534×728 | 110 px nominales | **48 px** | 297 px | **Padre e historial anidados** |
| 390×844 | 117 px | 189 px | 309 px | Historial |

En la ventana de portátil de menor altura, el padre tiene 48 px visibles y 170 px de contenido; el hijo tiene 110 px de alto y 280 px de contenido. Ambos desbordan. Esto reproduce el problema de scroll anidado de la captura. En las ventanas más altas, el padre no llega a desbordar con estos dos mensajes; no se afirma que ambos scrolls estén siempre activos.

## Hallazgos priorizados

| Actual | Cambio propuesto | Motivo y evidencia |
| --- | --- | --- |
| Título de página, descripción del contacto, cabecera del contacto, asignación y actualización ocupan filas independientes. | En detalle, sustituir esa pila por una cabecera compacta de contacto con canal, estado, asignación y acciones. Mantener el título de Bandeja en la vista de lista. | Principio de jerarquía y densidad apropiada de ui-craft: leer/responder es la tarea principal. Las filas medidas son 97 + 63 + 59 + 56 px. Se renderizan desde [InboxView.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/InboxView.tsx:247). |
| Historial dentro de un padre que también puede desplazarse. | Dar el alto restante al hilo, con un único propietario del scroll de mensajes; cabecera y compositor quedan fuera de esa zona. | Usabilidad: el usuario no debe desplazar un scroll para acceder al otro. Reproducido en Chrome 1534×728. Los dos `overflow:auto` están en [inventory.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/inventory/inventory.css:47), alcanzan la vista mediante [SavedProposal.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/SavedProposal.tsx:7) y [InboxView.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/InboxView.tsx:259). Hay overrides móviles en [apx-responsive.css](C:/dev/1987-bdc-os-frontend/src/presentation/styles/apx-responsive.css:68). |
| Respuesta y adjuntos se presentan como dos formularios apilados, siempre expandidos. | Un compositor visual compacto: texto, barra de herramientas y clip para adjuntar. El archivo seleccionado aparece solo cuando existe. Conservar los envíos separados y el borrador que ya garantiza APX-G03. | Principio de revelado progresivo: no dedicar espacio permanente a instrucciones y selector vacío. El área medida ocupa 297–309 px. Componentes actuales: [AttachmentComposer.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/AttachmentComposer.tsx) y [message-delivery.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/message-delivery.css). |
| La calificación comercial ocupa una franja completa debajo de los mensajes. | Llevar el acceso a calificación al panel Detalles o, en una primera pasada, a una acción compacta de cabecera. | Principio de peso visual según importancia y frecuencia. Consume 60 px en desktop y 72 px en móvil. El acceso lo añade [CommercialQualificationPanel.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/CommercialQualificationPanel.tsx), dentro del padre desplazable. Se conserva su flujo y sus permisos. |
| Lista e hilo son pantallas separadas incluso en escritorio amplio. | Permitir lista compacta y conversación simultáneas en desktop, con modo de enfoque para ocultar la lista. En móvil, conservar una sola conversación con regreso a la lista. | Mejora de continuidad del trabajo: cambiar de cliente sin regresar a la pantalla anterior. Es un cambio de interacción propuesto, no un bug: la separación actual es explícita en [raster.css](C:/dev/1987-bdc-os-frontend/src/presentation/styles/raster.css:915). |

No se amplió el informe con cambios decorativos menores. El naranja, el fondo blanco, el menú oscuro y los controles rectos son parte de la identidad existente. La prioridad es espacio, foco y navegación.

## Propuesta de composición

Esta es una distribución conceptual, no una captura de una implementación:

```text
Lista de conversaciones  │ Cliente · canal · estado · acciones │ Detalles plegables
                        │                                     │ Contacto
Filtros y búsqueda      │ Historial amplio                    │ Asignación
Cliente seleccionado    │ Mensajes y archivos                 │ Calificación
Otros clientes          │                                     │ Información relacionada
                        ├─────────────────────────────────────┤
                        │ Respuesta                           │
                        │ Adjuntar · Vehículos · IA    Enviar  │
```

- Lista orientativa de 280–320 px y panel de detalles de 280–300 px, únicamente cuando el ancho disponible lo permita. La conversación tiene prioridad; el panel lateral se pliega primero.
- Cabecera de conversación orientativa de 56–64 px. Asignación y marcar como no leída mantienen controles accesibles, sin una franja dedicada para cada acción.
- Compositor inicial orientativo de 120–150 px, con expansión explícita para textos largos y crecimiento acotado cuando hay un archivo seleccionado.
- Objetivo de aceptación propuesto: historial de al menos 450 px en 1440×900 en su estado inicial, frente a los 116 px medidos. Es un objetivo de diseño pendiente de implementar y medir, no un resultado ya obtenido.
- En móvil: hilo completo, detalles bajo demanda, compositor visible con el teclado y controles táctiles suficientes. Comprobar con teclado real o emulación apropiada antes de cerrar esa implementación.

Los adjuntos se presentarían como elementos de conversación: nombre y tamaño legibles, estado real de conservación y descarga; imagen con vista previa cuando esté disponible y audio con controles a demanda, sin reproducción automática. Los errores y la diferencia entre QA local y entrega real permanecen visibles.

## Qué aportan las referencias

- **Front:** documenta una cabecera compacta, búsqueda ubicada para liberar espacio vertical y panel lateral de navegación plegable. [Exploring Front’s new inbox experience](https://help.front.com/en/articles/3889728).
- **Intercom:** mantiene un compositor pequeño al pie del hilo y permite expandirlo conservando borrador y archivos pendientes. También ofrece inspección de imágenes dentro de la conversación. [The Inbox explained](https://www.intercom.com/help/en/articles/6258745-the-inbox-explained).
- **HighLevel:** concentra contacto, oportunidades, tareas, citas y documentos en un panel derecho que se puede expandir o plegar sin abandonar el chat. Es una referencia especialmente cercana a la transición de GHL a HGS. [Understanding the Right-Side Panel in Conversations](https://help.gohighlevel.com/support/solutions/articles/155000001321-right-panel-expandable-sidebar-in-conversations).
- **Zendesk:** conserva conversación central y contexto del cliente a la derecha; las respuestas recientes se ubican al fondo del hilo. [About the Zendesk Agent Workspace](https://support.zendesk.com/hc/en-us/articles/4408821259930-About-the-Zendesk-Agent-Workspace).

Se toman patrones de organización para el flujo de un gestor/asesor de HGS; la propuesta conserva la identidad propia de la aplicación.

## Orden de implementación recomendado

1. **Corregir el alto y el scroll.** Una sola zona desplazable para mensajes; cabecera reducida y acción de actualizar compacta. Consolidar únicamente las reglas de bandeja que hoy están repartidas entre estilos globales e inventario.
2. **Integrar visualmente el compositor.** Selector de archivos bajo el clip, archivo seleccionado bajo demanda y acciones secundarias en una barra compacta. Reutilizar la lógica de envío, idempotencia, conservación y estados inciertos.
3. **Organizar navegación y contexto.** Lista persistente opcional en desktop, panel Detalles plegable y calificación fuera de la franja inferior. Mantener el flujo de una columna en móvil.
4. **Validar la propuesta implementada.** Chrome en escritorio, portátil bajo, móvil y con zoom; mensajes largos, historial extenso, adjuntos, estados de error y teclado. Repetir pruebas funcionales de APX-G03 y preservación de QA, y reconstruir/recrear los contenedores afectados.

La primera pasada es un trabajo de frontend y estilos. No requiere cambiar rutas ni la lógica de negocio de APX-G03. Actualización automática, paginación histórica y nuevos comportamientos de envío se evaluarían separadamente para no mezclar la corrección visual con cambios funcionales.

## Left alone · Conservado

Identidad HGS/Apex, paleta actual, navegación general del producto, cuentas QA, mensajes y sus textos literales, archivos archivados, permisos y separación por dealer. No se modificaron fuentes de la aplicación, base de datos de negocio, configuraciones ni contenedores durante esta revisión.

## Verdict · Veredicto

La mejora de mayor impacto es devolver el alto disponible al historial mediante cabecera compacta, scroll único del hilo y compositor reducido; después se incorpora el contexto lateral plegable. La captura y las mediciones confirman un problema de composición que merece esa primera corrección antes del pulido visual fino.
