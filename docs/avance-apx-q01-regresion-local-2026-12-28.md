# APX-Q01 · regresión local de HGS Apex

Fecha: 28 de diciembre de 2026. **Regresión y correcciones del alcance local completadas**, con las diferencias visuales y dependencias productivas descritas abajo. El cierre local se realizó sin commit ni push; posteriormente el usuario autorizó publicar backend y frontend con Conventional Commits. [Registro de publicación](bitacora-hgs-crm-2026-12-28.md). Base publicada anterior: frontend `8e9b7d4e0f538e45ea783f0935fb22890b62dd11`, backend `e89d242ace31879c4b9a8e60a9b4b22d131defd4`.

## Perfiles y casos que se conservan

QA operativo siempre con **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**, en su único dealer **HGS Apex · DEMO QA permanente**, desde <http://localhost:4173>. Para administración se utiliza el administrador global existente mediante una sesión temporal que se elimina por su hash exacto al finalizar. No se crean identidades alternativas ni se cambian contraseñas, roles, membresías o sesiones anteriores. Las contraseñas permanecen en `.env.qa.local`, excluido de Git y de las imágenes Docker.

Se conservan las demostraciones de APX-07, APX-08 y APX-W01, incluido **APX-W01 QA-018 · caso móvil**, sus 38 mensajes, dos oportunidades y tres citas. Los casos aislados de CRUD utilizan IDs temporales y no sustituyen ni eliminan las demostraciones visibles. Las capturas de regresión de tareas anteriores usan `apx-q01-regresion-` para conservar sus evidencias históricas.

Se incorpora el caso permanente **Bandeja → APX-Q01 QA · idiomas**, visible en ambos perfiles operativos. Contiene los textos originales **Nuevo**, **Guardar**, **Cancelar** e **Inventario**. El registro saliente es sintético y está marcado como no enviado; su preparación no llama al servicio de entrega ni envía mensajes a un proveedor. La preparación idempotente solo inserta registros ausentes y respeta modificaciones manuales.

## Correcciones encontradas durante la regresión

- El asesor no cargaba las preferencias de idioma porque el arranque consultaba el perfil comercial, restringido al gestor. Se añade `GET /auth/dealer/preferences`, de solo lectura, autenticado y limitado por membresía, con cuatro campos: `dealerId`, `timezone`, `currency` y `language`. El perfil completo y sus modificaciones conservan el permiso exclusivo del gestor. No requiere migración de esquema.
- El menú móvil oculto podía recibir foco y Escape no lo cerraba. Se agrega enlace para saltar al contenido, fondo inerte al abrir un diálogo, foco contenido, cierre con Escape y devolución del foco al control de origen. El menú deja de bloquear el contenido al volver a escritorio. Se cubre también el aviso de cambios sin guardar.
- Contactos, Inventario y Resultados tenían elementos `main` anidados. Se convierten sus contenedores interiores en secciones, conservando el único contenido principal de la página y sus estilos de scroll.
- Se completan etiquetas, acciones y estados ES/EN y se adaptan las fechas de la interfaz al idioma seleccionado. El acceso y sus mensajes de recuperación también respetan el idioma guardado en el navegador.
- Se unifica el nombre visible **Resultados** en menú, ruta visible y título; en inglés, **Results**. `Reportes` se conserva solamente como clave interna de navegación para no invalidar sesiones guardadas. Los endpoints `/reports/*` mantienen su contrato. Meta permanece separado y reservado al gestor y al administrador global por dealer.
- Contactos distingue una consulta fallida de un directorio vacío: mantiene un aviso recuperable y un conteo desconocido, sin mostrar «Aún no hay contactos» cuando la fuente no respondió. El error de consulta se conserva separado de los errores de edición o detalle, y **Reintentar** vuelve a consultar la fuente.

## El idioma solo afecta a la interfaz

Instrucción explícita del usuario: cambiar ES/EN **no debe traducir, reescribir ni guardar cambios en mensajes entrantes, salientes, sus vistas previas o el borrador del asesor**. Los cuerpos y vistas previas se excluyen de la traducción de la interfaz; los campos de edición mantienen su valor original. Los nombres y textos de los casos conservan su contenido.

Las pruebas comparan los mensajes originales, ambas direcciones, la vista previa y el borrador en las dos cuentas QA y ambos idiomas. También comparan una huella privada antes/después de usuarios, contraseñas almacenadas, membresías, contactos/mensajes permanentes y preferencias del dealer. No se publica el contenido de contraseñas ni sus hashes. La elección de idioma para la matriz se controla en las respuestas GET del navegador y no cambia las preferencias guardadas del dealer.

## Comparación con el PDF del PO

Referencia local: `docs/referencias-po/HGS-APEX-CRM-Dealer-2026-12-19.pdf`, conservada fuera de esta publicación de APX-Q01. Se comparan composición, jerarquía y comportamiento con la web actual y la adaptación Raster existente. No se acredita igualdad de píxeles ni aprobación visual del PO.

| Referencia | Comparación y límite local |
| --- | --- |
| Páginas 1–3: Hoy, caso BDC y supervisión | Se mantiene el recorrido de pendientes a conversación, la separación de permisos y el reloj de espera que no se detiene por leer. La app conserva la navegación lateral y paneles Raster aceptados durante los ajustes anteriores; el PDF propone navegación superior y paneles editoriales con imágenes. Esta diferencia queda registrada para revisión visual del PO. |
| Páginas 4–5: inventario y demanda | Se conserva disponibilidad/fuente verificadas y demanda sin envío automático. La vista QA puede estar vacía al no tener una fuente vigente. No se copian vehículos, fotografías, precios ni conteos del PDF como datos reales. Integración de inventario y activos autorizados siguen pendientes. |
| Página 6: visita, llegada y venta | Se prueba agenda, roles y registro local. Llegada manual y folio declarado continúan pendientes de verificar con check-in/DMS; no se convierten en venta comprobada. El recorrido completo con proveedores reales queda para producción. |
| Página 7: Resultados | Se corrige el nombre visible y se conserva la cohorte por origen. Gasto, visitas verificadas, ventas conciliadas y costos carecen todavía de fuentes conciliadas; se muestran pendientes. No se reproducen métricas demo del PDF como resultados del dealer. |
| Página 8: Meta | Se preserva trazabilidad, estado y emisor por señal. Acuse o envío no acredita venta. La conexión y entrega reales a Meta/GHL se validarán con credenciales del dealer en producción. |
| Páginas 9–12: navegador móvil | Se comprueban las variantes responsive existentes de Hoy, BDC y Visitas, formularios de 320 px y espacio reducido para el editor. La ventana automatizada de Chrome no acredita teclado ni dispositivo iOS/Android real. |

La matriz actual usa los roles realmente implementados: gestor, asesor y administrador global. No existe una cuarta cuenta operativa independiente de ventas habilitada por esta tarea. Se conservan las restricciones del asesor y las consultas globales por dealer.

## Validación

| Comprobación | Resultado |
| --- | --- |
| Build frontend y backend dentro de Docker | Aprobados. Frontend y backend reconstruidos/recreados antes de sus comprobaciones. |
| Suite unitaria frontend | **182/182**, 41 archivos. |
| Revisión unitaria después de completar textos de recuperación | **26/26**, App y localización. |
| HTTP/PostgreSQL de Meta | **1/1**, ejecutado, sin casos omitidos. |
| Chrome APX-Q01 y permisos de Resultados/Meta | **7/7**: preferencias/API, mensajes, teclado, acceso, estados, matriz y permisos. |
| Cierre de Contactos en el contenedor final | **3/3**: preferencias/API, mensajes originales en ambos perfiles y recuperación de Contactos en ES/EN. Este último recorrido es adicional a los siete anteriores. |
| Matriz de páginas con datos locales | **104 vistas**: gestor, asesor y administrador global; ES/EN; 1440 y 390 px. Idioma real del documento, un único contenido principal, controles con nombre y ausencia de desbordamiento horizontal comprobados. |
| Estados controlados | **84 escenarios**: 14 módulos × dos idiomas × carga, vacío y error. La recuperación del error se comprueba retirando la respuesta controlada y recargando la misma sección. |
| Regresiones de tareas anteriores | **4/4**: APX-08 gestión, APX-08 registros, APX-W01 responsive y demostración permanente. |
| Lint | Sin errores; 81 advertencias existentes. |
| Preservación y contenedores | Dos cuentas QA con un único dealer cada una; demostraciones conservadas; cero contactos/dealers/agentes/workflows temporales pendientes de las pruebas; seis servicios saludables. |

Después de revisar visualmente las capturas se completaron textos de recuperación y de la ficha de Contactos. Se repitieron **42 estados en inglés**, la matriz de 104 vistas, los mensajes originales y los permisos: **5/5 recorridos aprobados**. Las pruebas no confunden un aviso de consulta fallida con una confirmación de ausencia de registros.

El cierre adicional de Contactos comprueba conteo desconocido ante HTTP 503, ausencia del falso aviso de directorio vacío, botón Reintentar y recuperación real de los registros. Se prueba en ES/EN sin guardar datos. Tras ese ajuste vuelven a aprobar **26/26** casos de App/localización y se renuevan las capturas de error de Contactos y de mensajes originales.

Las respuestas de carga/vacío/error son controladas por el navegador y no modifican registros. La matriz normal consulta el backend y PostgreSQL locales; solo se sobreescribe en el navegador el idioma recibido de las preferencias para recorrer ES/EN sin guardar cambios. Las pruebas de API comprueban respuestas reales, autenticación y aislamiento. El asesor no obtiene el perfil completo ni las tres consultas de reportes; el administrador global sigue consultando Resultados/Meta dentro de la ficha de cada dealer.

Se usa Google Chrome instalado, en modo automatizado. También se verifican 320 px, formulario de cita, espacio reducido del editor y foco con teclado mediante las regresiones conservadas. Estos chequeos no constituyen una auditoría completa de WCAG ni pruebas en un teléfono físico. No hubo envíos a proveedores ni generación externa de IA. Las ejecuciones de workflows de los casos aislados permanecen dentro del motor local; no se publica la demostración permanente, que conserva borrador v1 y agente apagado.

Permanece el aviso de Vite sobre el tamaño del bundle superior a 500 kB. La comparación visual registra diferencias con el PDF; aceptación del PO, activos autorizados, integraciones y pruebas productivas siguen separadas de la validación local.

## Archivos de backend

- [dealer-profile.routes.ts](../../1987-bdc-os-backend/src/features/identity/presentation/http/dealer-profile.routes.ts)
- [dealer-profile.controller.ts](../../1987-bdc-os-backend/src/features/identity/presentation/http/routes/controllers/dealer-profile.controller.ts)

## Archivos de frontend y capturas

**43 archivos** de código, pruebas y preparación QA; **cinco documentos**. El [inventario completo por repositorio](archivos-apx-q01-local-2026-12-28.md) contiene cada ruta y el índice de capturas de Chrome. Se excluyen `tmp/`, credenciales, cambios ajenos anteriores y los PDF eliminados que ya existían al iniciar APX-Q01.

La evidencia estructurada conserva la [matriz de 104 vistas](../output/evidence/apx-q01-matrix-local-2026-12-28.json), los [84 estados ES/EN](../output/evidence/apx-q01-states-local-2026-12-28.json) y la [preservación QA con contenedores](../output/evidence/apx-q01-preservacion-y-contenedores-local-2026-12-28.json).

La [repetición de 42 estados en inglés](../output/evidence/apx-q01-states-en-local-2026-12-28.json) usa los textos finales de recuperación. Las capturas de error de Contactos se renuevan después de separar consulta fallida y vacío, con comprobación del reintento real.

**Evidencia disponible solamente en la copia local:** esta publicación incluye código y documentación. La revisión automática rechazó subir las 278 capturas y los cuatro JSON por posible información QA sensible; su publicación requiere autorización explícita adicional. Los enlaces de evidencia de este informe corresponden al directorio local conservado y no a archivos publicados en GitHub.

Para revisión directa, abrir las mismas cuentas QA y **Bandeja → APX-Q01 QA · idiomas**, o su ficha en **Contactos**. Cambiar el idioma de la interfaz no modifica los textos originales. Las demostraciones de APX-07, APX-08 y APX-W01 siguen disponibles.

Capturas principales:

- [Resultados: menú, ruta visible y título](../output/evidence/apx-q01-manager-es-1440-9-Resultados-local-2026-12-28.png)
- [Interfaz EN con mensajes y borrador originales](../output/evidence/apx-q01-mensajes-originales-advisor-en-local-2026-12-28.png)
- [Historial original en la ficha de Contactos](../output/evidence/apx-q01-contactos-mensajes-advisor-en-local-2026-12-28.png)
- [Contactos: consulta fallida con conteo desconocido](../output/evidence/apx-q01-state-manager-2-es-error-local-2026-12-28.png)
- [Contactos: recuperación con Reintentar](../output/evidence/apx-q01-contactos-recuperados-es-local-2026-12-28.png)
- [Formulario de cita y teclado en 320 px](../output/evidence/apx-q01-teclado-cita-320-local-2026-12-28.png)
