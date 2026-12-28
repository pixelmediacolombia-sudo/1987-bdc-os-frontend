# Bitácora HGS Apex - 28 de diciembre de 2026

## Avance del día

- APX-07, primera parte: Resultados con procedencia, fechas, recuperación y protección frente a respuestas anteriores. Publicado en backend como `55e61b5` y frontend como `8baa743`.
- APX-07, segunda parte: vista Meta de consulta y trazabilidad local. [Detalle, pruebas y archivos](avance-apx-07-meta-local-2026-12-28.md). Validada en local; publicación posterior en GitHub autorizada por el usuario con Conventional Commits.

## Decisión del usuario: QA permanente

El usuario pidió regenerar y **conservar las cuentas QA**, permitir el acceso directo desde el navegador con correo y contraseña, usar las mismas cuentas para pruebas futuras y registrar esta decisión en la bitácora.

**Confirmación posterior del usuario:** reutilizar siempre estas mismas cuentas en QA y nombrarlas de forma consistente en los textos del asistente y archivos `.md`. La [regla permanente de QA](qa-cuentas-permanentes.md) es la referencia vigente para nuevos planes, fixtures, pruebas e informes; no crear identidades sustitutas.

- Acceso local: `http://localhost:4173`, menú **Meta**.
- Dealer de demostración: **HGS Apex · DEMO QA permanente**.
- Gestor: `qa.meta.gestor@hgs.test`.
- Asesor: `qa.meta.asesor@hgs.test`.
- Las contraseñas están en `.env.qa.local`, excluido de Git y del contexto Docker. No se copian a esta bitácora ni a otros archivos publicables.
- Los identificadores locales del demo están en `tmp/apx07-meta/persistent-demo.json`.

### Regla de continuidad y limpieza

1. Reutilizar estas identidades; no eliminarlas, recrearlas ni cambiar sus contraseñas al ejecutar pruebas.
2. Conservar el dealer de demostración, sus datos visibles y las sesiones del navegador del usuario.
3. Las pruebas Meta usan las mismas cuentas y crean registros temporales identificados dentro de su único dealer permanente. Un dealer temporal `APX07 Meta QA`, sin membresías de esas cuentas, sirve únicamente para verificar el rechazo de acceso ajeno.
4. La limpieza solo puede eliminar los registros temporales por sus IDs exactos y prefijo `manual:meta-test:`, el dealer ajeno temporal por ID y nombre, y las sesiones creadas por esa prueba por sus tokens exactos. No puede borrar cuentas, membresías, demo ni sesiones anteriores.
5. Si falta una cuenta, detener la prueba y recuperar el acceso; no generar otra identidad silenciosamente.
6. Mantener la demostración sintética y las entregas reales a Meta/GHL desactivadas. No introducir credenciales de proveedores reales en este demo.
7. Conservar el volumen PostgreSQL local: no reinicializarlo ni eliminarlo como parte de una limpieza de pruebas.

El helper incorpora guardas para rechazar la eliminación de un dealer permanente. La prueba HTTP comprueba que sobrevivan usuarios, hashes de contraseña, sesiones previas y dealers demo. Chrome entra directamente al dealer de la cuenta, sin selector. Los registros temporales tienen títulos únicos para distinguirlos de la demostración manual.

## Validación de la continuidad QA

- Backend y frontend reconstruidos y recreados; ambos saludables. El volumen PostgreSQL se conservó.
- Inicio de sesión real por formulario en Chrome: **2/2 cuentas**, antes y después de ejecutar la limpieza de pruebas. El gestor ve tres señales del demo y el asesor una señal asignada.
- Prueba HTTP/PostgreSQL de preservación: **1/1 aprobada**. Conservó las dos identidades, sus hashes de contraseña, todas las sesiones previas y ambos dealers demo.
- Recorrido Chrome Meta con las mismas cuentas y escenario temporal aislado: **1/1 aprobado**. El escenario temporal se limpió y la demostración permanente continuó accesible.
- Se entregaron al usuario los correos y contraseñas en el chat. El archivo `.env.qa.local` quedó confirmado como excluido de Git; la documentación no contiene contraseñas.

## Archivos de este ajuste

Backend:

- `src/features/reports/presentation/http/meta-signals.local.fixture.ts`
- `src/features/reports/presentation/http/meta-signals.local.e2e.test.ts`

Frontend:

- `e2e/apx-07-meta-local.spec.ts`
- `docs/avance-apx-07-meta-local-2026-12-28.md`
- Este documento.
- Capturas de acceso demo: `output/evidence/apx-07-meta-demo-{gestor,asesor}-permanente-local-2026-12-28.png`.

Las cuentas y datos permanecen en el volumen PostgreSQL local. No se publicó código ni se ejecutó un despliegue para este ajuste.

## Corrección del usuario: una cuenta, un dealer

El usuario aclaró que cada gestor administra un solo dealer y pidió eliminar la posibilidad de múltiples dealers también en backend y BD. Esta decisión sustituye el soporte anterior de una misma cuenta con roles en varios dealers (PO-A01). Se aplica a cuentas de dealer, tanto gestores como asesores; la administración global sigue separada.

- Se retiraron los selectores del espacio operativo, incluida Meta, y la etiqueta «Varios dealers».
- PostgreSQL incorpora un índice único por usuario en las membresías. Antes de crearlo comprueba conflictos y detiene la migración si existen: no elimina ni reasigna accesos automáticamente. La auditoría local encontró cero conflictos.
- Crear o aceptar una invitación a otro dealer con una cuenta ya vinculada devuelve HTTP 409. Las peticiones a un dealer ajeno siguen devolviendo HTTP 403.
- Los clientes y vistas rechazan listas ambiguas antes de consultar datos. La respuesta de compatibilidad de la API contiene como máximo un dealer.
- Las cuentas QA, sus contraseñas y sus datos permanentes se conservan. Las pruebas futuras no deben añadirles membresías adicionales.
- Trabajo exclusivamente local, sin commit ni push. Validaciones y archivos: [detalle de dealer único](avance-cuenta-dealer-unico-local-2026-12-28.md).

Validación final de esta corrección: frontend **154/154**, backend **16/16**, doce escenarios Chrome comprobados y acceso por contraseña de ambas cuentas QA **2/2**. Contenedores reconstruidos, recreados y saludables; índice único aplicado; cero membresías múltiples y cero registros temporales residuales. Se inspeccionaron las capturas de escritorio y móvil. Backend sigue en `55e61b5` y frontend en `8baa743`, sin nuevos commits ni push.

## Publicación autorizada de APX-07 Meta y dealer único

Después de confirmar el cierre local, el usuario pidió subir los cambios de backend y frontend con Conventional Commits. Se prepararon commits sobre `master` y `main`, respectivamente. Se incluyen la consulta Meta y su trazabilidad, el dealer único en PostgreSQL/backend/frontend, las pruebas, la regla de QA permanente y las capturas de esta tarea. Se mantienen las cuentas `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`; `.env.qa.local` y los scripts temporales quedan fuera de Git. Los PDF eliminados y evidencias ajenas anteriores permanecen sin publicar. No se ejecutó despliegue ni prueba de producción.

- Backend: `1711f1e` — `feat(identity)!: enforce single-dealer accounts and add Meta tracing`.
- Frontend: `feat(apex): add Meta tracing for single-dealer accounts`, sobre `main`; este documento forma parte del commit de publicación.
- La nota `BREAKING CHANGE` del backend indica que la migración se detiene ante cuentas heredadas con varios dealers. La revisión de la base local encontró cero conflictos; no se revisó ni modificó producción.

## APX-08: Contactos, Oportunidades y Tareas

El usuario autorizó esta primera parte exclusivamente en local, sin subir cambios. Se conectan fichas, oportunidades y tareas mediante registros vinculados, contexto visible y filtros por ID; se conservan acciones e historial y el aislamiento por rol/dealer. [Alcance, pruebas y archivos](avance-apx-08-contactos-oportunidades-tareas-local-2026-12-28.md).

QA siempre con `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, dentro de **HGS Apex · DEMO QA permanente**. Se añadieron dos tareas demo persistentes a sus oportunidades existentes, sin recrear cuentas ni cambiar contraseñas, membresías o sesiones anteriores. Los escenarios temporales de prueba se limpian por IDs; las tareas demo se conservan para revisión directa.

Durante la revisión, el usuario pidió ensanchar las columnas de Oportunidades y permitir desplazamiento lateral. Después aclaró que el scroll debía ajustarse a pantalla y solicitó quitar Anterior/Siguiente. La versión final conserva columnas de 340 px en escritorio, ancho adaptable en móvil, scroll nativo horizontal/vertical dentro del área visible, teclado y acceso automático a la etapa del registro; no muestra esos botones.

Resultados: backend HTTP/PostgreSQL **3/3**; suite general frontend **161/161** y regresión final del tablero/navegación **32/32** (162 casos unitarios distintos); Chrome combinado con gestor/asesor **1/1**, más **2/2** accesos al demo permanente. Se verificó también el reajuste al reducir la ventana. El detalle y el listado por repositorio están en el [informe de APX-08](avance-apx-08-contactos-oportunidades-tareas-local-2026-12-28.md). Trabajo sin commit ni push; backend sigue en `1711f1e` y frontend en `1f91f48`.

Cierre tras la última corrección: scroll nativo visible al pie del tablero y ajustado al alto disponible, sin Anterior/Siguiente. Chrome repitió el recorrido completo con barras visibles y aprobó **1/1**; ambos accesos demo continuaron aprobados. Se inspeccionaron las capturas finales. Los seis servicios quedaron saludables, se conservaron las dos tareas demo y la limpieza dejó cero contactos/dealers temporales. Lint: código 0 con 78 advertencias. No se prepararon archivos en el índice de Git ni se hicieron commits o push.

## APX-08: tarjetas compactas y panel lateral

El usuario autorizó aplicar el refinamiento visual en local, sin subir nada: tarjetas compactas, edición e historial en panel lateral, cabecera más corta y scroll vertical por etapa. El backend incorpora edición validada de notas y auditoría de cambios combinados sin migraciones. Se mantienen los enlaces entre registros y la reasignación exclusiva del gestor.

QA siempre con `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, conservando identidades, contraseñas, membresías y datos permanentes. [Cambios, validación, capturas y archivos por repositorio](avance-apx-08-oportunidades-compactas-local-2026-12-28.md).

Cierre de esta mejora: suite frontend **166/166** y regresión final **16/16** (167 casos distintos); backend HTTP/PostgreSQL **3/3**; recorrido Chrome escritorio/móvil **1/1** y accesos demo permanentes **2/2**. Se comprobó una etapa con diez tarjetas y guardado fallido/reintento sin perder el borrador. Backend y frontend reconstruidos/recreados, seis servicios saludables; dos tareas demo abiertas y cero contactos/dealers temporales. Lint: código 0 con 79 advertencias. Se generaron trece capturas nuevas y se inspeccionaron las principales, incluidas las del panel móvil, tablero compacto y prueba de volumen. Git sin archivos preparados ni nuevos commits o push; se mantienen `1711f1e` y `1f91f48`.

## Cierre local de APX-08: SofIA, Flow Builder y Configuración

El usuario autorizó continuar con las partes pendientes y después pidió hover visible en los botones de Automatizaciones. Se integraron accesos entre módulos, protección de cambios sin guardar, reintentos y formularios bloqueados ante carga fallida. Flow Builder móvil alterna Canvas, Nodos y Configuración para aprovechar todo el ancho. El hover Apex se verifica en botones habilitados, primarios y deshabilitados. [Alcance completo, archivos y capturas](avance-apx-08-sofia-automatizaciones-configuracion-local-2026-12-28.md).

Se reutilizan siempre `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`. Se mantienen sus credenciales, sesiones, dealer único y demostraciones anteriores. Se añadieron un agente apagado, carpeta y workflow permanente sin publicar para revisión directa. No se solicitó generación con modelos ni envío externo.

Resultados: frontend **174/174**; regresión posterior del ajuste móvil **39/39**; backend HTTP/PostgreSQL **3/3**; aprobados ambos recorridos Chrome de gestión y registros; demo de gestión en escritorio/móvil **2/2**. Se generaron 29 capturas de gestión y se inspeccionaron las principales. Se conservaron las dos tareas demo abiertas; cero agentes/workflows y contactos/dealers temporales residuales. Lint: código 0 con 81 advertencias. Frontend reconstruido/recreado y seis servicios saludables; esta continuación no modifica código del backend.

APX-08 queda completada en su alcance de integración local, con las partes anteriores de Contactos, Oportunidades y Tareas. La aceptación visual del PO, producción y las pruebas de proveedores siguen separadas. Sin archivos preparados en Git, nuevos commits ni push; se mantienen `1711f1e` y `1f91f48`.

## Ajuste del zoom y preparación de publicación autorizada

El usuario autorizó subir APX-08 a GitHub, pidió detener la publicación para que el zoom del canvas no contara como cambio y después indicó probar y publicar. La reproducción no mostró una mutación por zoom, pero Guardar borrador seguía disponible en un workflow intacto. Se corrigieron el botón, la acción de guardado y el estado visible para aceptar únicamente modificaciones reales. [Detalle del ajuste y capturas](ajuste-apx-08-zoom-canvas-local-2026-12-28.md).

QA siempre con `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`. Pruebas finales: frontend **176/176**, editor **34/34**, backend **3/3**, Chrome gestión **1/1** y demo de zoom **2/2** en escritorio/móvil, sin escrituras ni cambio de revisión. Frontend reconstruido/recreado; credenciales, membresías y demostraciones permanentes conservadas. Lint: código 0 con 81 advertencias.

Se prepara la publicación únicamente de APX-08, sus pruebas, documentación y capturas. Backend: `6f2762d` — `feat(crm): scope linked records and support opportunity notes`. Frontend: `feat(apex): complete APX-08 workspace integration`, que incluye esta bitácora. Las credenciales QA, `.env*`, `tmp/`, imágenes ajenas y PDF eliminados preexistentes se excluyen de los commits. La confirmación de los SHA remotos se entrega al terminar los pushes; no se acredita aceptación productiva mediante esta publicación.

## APX-W01 · web responsive de Hoy, BDC y Visitas

Después de la publicación de APX-08 (frontend `abb60d2`, backend `6f2762d`), el usuario autorizó iniciar APX-W01 solo en local. Se compactaron los indicadores de Hoy, se ajustó el hilo BDC al espacio de la ventana con editor accesible y se mejoraron tipografía, controles táctiles, formularios y scroll semanal de Visitas. Se mantiene Raster + Apex y se reutilizan los datos y permisos del backend. [Informe, archivos y capturas](avance-apx-w01-responsive-local-2026-12-28.md).

QA real siempre con **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**. Se conservaron sus contraseñas, membresía única, sesiones y datos demo anteriores. No hubo envíos, generación externa de IA ni publicación de workflows. Solo se limpiaron registros y tokens temporales identificados de la prueba.

Resultados: frontend **176/176**, regresión Visitas **3/3**, Chrome real con backend local **1/1**, regresiones Chrome con respuestas controladas **5/5**. Se probaron 320, 390, 768 y 1440 px, pantalla horizontal y espacio reducido; error/reintento de agenda, agenda vacía, sesión, permisos y cita creada/reprogramada/cancelada. La emulación de ventana no acredita teclado de teléfono real ni producción. Frontend reconstruido/recreado tras cada lote de código y seis servicios saludables; backend sin archivos modificados. Lint código 0 con 81 advertencias existentes. Auditorías: cero contactos/dealers temporales; tareas, agente y workflow permanentes conservados.

APX-W01 queda cerrada en su alcance local. El historial conserva el contrato existente de diez mensajes recientes; no se implementa paginación anterior. La aceptación visual del PO y producción permanecen separadas. No se prepararon archivos en Git ni se hicieron commits o pushes; siguen `abb60d2` y `6f2762d`.

## APX-W01 · conservar los casos visibles en los perfiles QA

El usuario pidió no eliminar los casos de prueba de la vista y mantenerlos en los mismos perfiles. Los escenarios aislados de volumen se habían limpiado; se preparó la demostración permanente **APX-W01 QA-018 · caso móvil** para **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**, con conversación de 38 mensajes, dos oportunidades y tres citas del 28/12/2026. El asesor mantiene dos citas propias y el gestor su cita privada. No se alteran las demostraciones previas ni credenciales, membresías o sesiones.

Se agregó una preparación local idempotente que reutiliza IDs, sin reiniciar registros o cambios manuales, y una prueba Chrome que conserva estos datos al terminar. La regla queda en [cuentas QA permanentes](qa-cuentas-permanentes.md). El recorrido responsive asegura que la demostración exista antes de crear sus registros aislados. Sin cambios de backend, commits ni push; se actualiza el contenedor frontend y se verifica la visibilidad real con ambas cuentas.

## Reportes y Meta para gestor y administrador global, por dealer

El usuario decidió reservar los reportes de Meta al gestor y al administrador global, agrupados por dealer. Se retiran Reportes/Resultados y Meta del menú del asesor, se bloquean las tres APIs de reportes para ese rol y se incorporan las pestañas Resultados/Meta a la ficha global de cada dealer. Se mantiene la cuenta de gestor con un solo dealer y el administrador global sin membresías adicionales. [Detalle y archivos por repositorio](ajuste-reportes-meta-roles-local-2026-12-28.md).

QA siempre con **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test** y el administrador global existente para validar su vista. La demostración APX-W01 queda permanente en ambos perfiles operativos y se respetan sus cambios manuales. Backend y frontend se reconstruyen y recrean antes de validar. La suite frontend conserva 176/176 casos aprobados. Trabajo local, sin commits ni push.

Cierre: Chrome de permisos **1/1** (18 respuestas de API y las tres vistas por rol), Meta HTTP/PostgreSQL **1/1**, Chrome de demostración permanente **1/1** y responsive APX-W01 **1/1**. Se corrigió el desbordamiento móvil del directorio global y se inspeccionaron sus capturas por dealer. Lint sin errores y 81 advertencias existentes. Se conservan contacto, conversación, 38 mensajes, dos oportunidades y tres citas de la demostración permanente, además de APX-07/APX-08. Las capturas `apx-w01-demo-permanente-*` corresponden a los datos que puede abrir el usuario desde el navegador. Seis servicios saludables; sin commit ni push.

## Publicación autorizada: APX-W01, QA permanente y Reportes/Meta por rol

El usuario autorizó expresamente hacer commit y push de backend y frontend. Se revisó el alcance completo y se confirmó que ambas ramas coincidían con su remoto antes de preparar los commits. Se publican únicamente los seis archivos revisados del backend y los 19 archivos de código, pruebas y documentación más 52 capturas del frontend. Se excluyen credenciales, `.env*`, `tmp/`, cambios ajenos anteriores y PDF eliminados preexistentes.

Backend: `e89d242ace31879c4b9a8e60a9b4b22d131defd4` — `feat(reports): restrict reporting to managers and global admins`. Frontend: `feat(apex): complete APX-W01 and dealer-scoped reporting`, que incluye esta bitácora. La confirmación del SHA de frontend y de ambos remotos se entrega después de los pushes; este registro describe el alcance autorizado y preparado.

La validación de código ya consta arriba: frontend 176/176, Meta HTTP/PostgreSQL 1/1 y recorridos Chrome de responsive, demostración permanente y permisos aprobados. Publicar no modifica los contenedores ni borra los casos visibles: se conservan **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test**, sus credenciales y la demostración APX-W01. La publicación en GitHub no acredita despliegue, aceptación del PO ni pruebas productivas.

## APX-Q01 · regresión general y correcciones locales

El usuario autorizó APX-Q01 exclusivamente en local, conservando casos visibles y las mismas cuentas **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**. Se tomó como base frontend `8e9b7d4e0f538e45ea783f0935fb22890b62dd11` y backend `e89d242ace31879c4b9a8e60a9b4b22d131defd4`. No se prepararon commits ni se hicieron pushes de esta tarea.

Se corrigió el arranque regional del asesor mediante un GET de preferencias de solo lectura, sin darle acceso al perfil comercial completo. Se mejoraron foco, Escape y navegación móvil, se eliminó contenido principal anidado y se completaron textos/fechas ES/EN. Se unificó **Resultados** en menú, ruta visible y título, conforme al PDF. Contactos distingue fallo de consulta y vacío: conteo desconocido, aviso recuperable y reintento con registros reales. [Detalle de cambios y pruebas](avance-apx-q01-regresion-local-2026-12-28.md).

Instrucción adicional del usuario: **el idioma de la interfaz no cambia los mensajes entrantes ni salientes**. Se protege el cuerpo y la vista previa, el historial en Contactos y el borrador del asesor. Se conserva **APX-Q01 QA · idiomas**, con cuatro mensajes originales y un saliente sintético marcado como no enviado, sin llamada de entrega a proveedores. Las pruebas comparan los textos y una huella privada de usuarios/contraseñas, membresías, mensajes permanentes y preferencias antes/después. Las cuentas, sus contraseñas y la demostración no se reinician; se respetan cambios manuales.

Resultados: frontend **182/182**; comprobación final App/localización **26/26**; Meta HTTP/PostgreSQL **1/1**; Chrome principal **7/7**, con **104 vistas** y **84 estados** ES/EN; repetición posterior de **42 estados EN**, matriz, mensajes y permisos **5/5**; cierre de recuperación de Contactos y mensajes **3/3**. Regresiones APX-08 gestión/registros y APX-W01 responsive/demo permanente **4/4**. Lint sin errores con las 81 advertencias existentes. Contenedores afectados reconstruidos/recreados y seis servicios saludables.

Se conservan las dos tareas abiertas, el agente apagado, el workflow v1 sin publicar y la demostración APX-W01 con 38 mensajes, dos oportunidades y tres citas. Auditoría: dos cuentas con un único dealer, cero contactos/dealers/agentes/workflows temporales de las pruebas. [Inventario de archivos backend/frontend y capturas Chrome](archivos-apx-q01-local-2026-12-28.md).

APX-Q01 queda completada en su alcance local de regresión y correcciones. La comparación con el PDF registra diferencias visuales de la adaptación Raster; aceptación del PO, activos y proveedores reales, dispositivos físicos y pruebas productivas siguen abiertos. No se convirtió evidencia manual en venta conciliada ni se enviaron mensajes o señales reales. **Sin commit ni push.**

## Publicación autorizada de APX-Q01 · backend y frontend

El usuario autorizó expresamente subir los cambios de ambos repositorios. Antes de preparar los commits se confirmó que `main` del frontend y `master` del backend coincidían con sus respectivos remotos. Se revisó el inventario de APX-Q01: dos archivos de backend y 48 de frontend (43 de código/pruebas/preparación QA y cinco documentos). Se excluyen credenciales, `.env*`, `tmp/`, cambios ajenos anteriores y PDF eliminados preexistentes.

La revisión automática rechazó preparar la publicación de las 278 capturas finales y los cuatro JSON de evidencia por su posible información QA sensible y por requerir autorización explícita adicional. Se excluye completamente `output/evidence/` de este commit y push; sus archivos permanecen en local para revisión. Las rutas de evidencia en el informe y el índice corresponden a esa copia local, no a archivos publicados en GitHub.

Backend: `e9c4f4adbe346767ab6c7a0e6e2b9b95ed928adf` — `feat(identity): expose scoped dealer regional preferences`. Frontend preparado con `feat(apex): complete APX-Q01 local regression fixes`, incluyendo este registro. La confirmación de ambos SHA remotos se entrega al terminar los pushes; esta entrada registra el alcance autorizado y revisado.

La publicación conserva **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test**, sus credenciales, sesiones y demostraciones visibles, incluido APX-Q01 QA · idiomas. El idioma de la interfaz no cambia mensajes entrantes/salientes, vistas previas ni borradores. Las pruebas ya aprobadas constan en el informe; no se modifica código después de esa validación para preparar la publicación. Los contenedores locales permanecen actualizados. Subir a GitHub no acredita por sí solo despliegue ni validación productiva.

## Confirmación de publicación y exclusión permanente de evidencia

Se confirmaron ambos pushes: backend `e9c4f4adbe346767ab6c7a0e6e2b9b95ed928adf` y frontend `4e5402bd7f6ac9617423bdfdf0a8fc450ad6b051`. La evidencia y las carpetas temporales no se publicaron.

El usuario rechazó expresamente subir las capturas y los JSON de evidencia, y estableció que solo se publicarán archivos de la propia app y actualizaciones `.md`. Las capturas, evidencia QA y carpetas temporales permanecen en local; no queda una autorización pendiente para publicarlas. Se mantiene la regla de las mismas cuentas **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**, con sus casos visibles conservados.

## APX-G01 · respaldo e inventario en QA local; administrador global y avisos al gestor

El usuario autorizó trabajar solo con QA local y elegir el dealer real de GHL después. Aclaró que **el administrador global tiene la potestad y ejecuta las operaciones de migración; el gestor consulta su dealer y recibe avisos**. Se aplica esa separación tanto en frontend como en API. El asesor no tiene acceso. La misma regla queda establecida para la importación posterior APX-G02.

Se implementaron doce orígenes de inventario, archivo QA validado e inmutable, integridad, descarga, repetición sin duplicados y ensayo de restauración en almacenamiento aislado con mapa de IDs. La demostración permanente conserva 13 registros sintéticos y dos avisos internos del gestor: respaldo preparado y ensayo aislado verificado. No se importan registros al CRM operativo ni se ejecutan exportaciones, mensajes o migraciones reales de GHL. El contenido de mensajes permanece literal. [Alcance, archivos por repositorio y capturas Chrome](avance-apx-g01-qa-local-2026-12-28.md).

QA siempre con **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test** y el administrador global existente para sus funciones exclusivas. Se conservan contraseñas, membresía única, sesiones anteriores y casos visibles APX-07/APX-08/APX-W01/APX-Q01. Las huellas operativas antes/después coinciden; la auditoría verifica dos tareas abiertas, agente apagado, workflow v1 sin publicar, 38 mensajes, dos oportunidades y tres citas de APX-W01. Solo se elimina el archivo temporal creado para probar alteración de integridad y sus avisos exactos.

Cierre: frontend **185/185**, contrato backend **4/4**, Chrome real APX-G01 **3/3** y regresiones Chrome APX-W01/Reportes-Meta **2/2**. Lint código 0 con 81 advertencias existentes. Backend/frontend reconstruidos y recreados después de los cambios de código; seis servicios saludables. Un respaldo permanente, un ensayo y dos avisos del gestor, cero del asesor; runtime sin contexto de dealer no ve filas. Se conservan 37 capturas locales y dos JSON de evidencia. Un aviso registrado no acredita su lectura.

APX-G01 finalizada en su alcance **QA local**; inventario/exportación real, importación APX-G02 y producción pendientes. Diez archivos backend, quince de app/configuración/pruebas/preparación frontend y cuatro documentos frontend en el inventario. **Sin staging, commit ni push**. Bases conservadas: backend `e9c4f4adbe346767ab6c7a0e6e2b9b95ed928adf`, frontend `4e5402bd7f6ac9617423bdfdf0a8fc450ad6b051`. Capturas, JSON, descargas y temporales permanecen exclusivamente en local.

## APX-G01 · Conventional Commits locales autorizados

Después del cierre y revisión en navegador, el usuario autorizó crear commits con Conventional Commits. Se revisan y preparan solo los diez archivos de backend y diecinueve de frontend del inventario APX-G01, incluidos cuatro documentos. No se incorporan capturas, evidencia JSON, descargas, credenciales, `.env*`, temporales, cambios ajenos ni PDF eliminados preexistentes.

Backend creado: `9a8589635dc0261733ff4945a194f52e270f1c9a` — `feat(migration): add admin-controlled QA backups and manager notices`. Frontend se prepara con `feat(apex): add APX-G01 QA backup workspace`, incluida esta bitácora; el SHA definitivo se confirma al terminar. Se conservan **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test**, sus casos visibles y el administrador global existente. **Esta autorización es para commits locales: no se ejecuta push ni despliegue.**

Antes de cerrar frontend, el usuario señaló la diferencia de espacio entre Ficha y las demás pestañas. Se unifica el ancho del panel para Ficha, Resultados, Meta y Respaldo GHL en el mismo `DealerDetails.tsx` ya incluido. Frontend reconstruido/recreado; pruebas dirigidas **4/4** y Chrome real **1/1**, con 16 mediciones ES/EN de escritorio/móvil, posición y ancho iguales, sin desbordamiento y sin cambios en la huella QA. Se añaden 16 capturas locales y un JSON de mediciones, todos excluidos del commit. El inventario sigue en diez archivos backend y diecinueve frontend. [Capturas y mediciones](avance-apx-g01-qa-local-2026-12-28.md).

## Confirmación de commits APX-G01 y corrección posterior de botones en Ficha

Commits locales creados y verificados: backend `9a8589635dc0261733ff4945a194f52e270f1c9a` — `feat(migration): add admin-controlled QA backups and manager notices`; frontend `12d8050d676dde2f39de3790949007700fd026ef` — `feat(apex): add APX-G01 QA backup workspace`. Incluyen diez y diecinueve archivos respectivamente, sin evidencia ni temporales. No hubo push.

Posteriormente el usuario pidió compactar Guardar nombre, Enviar invitación, Cerrar ficha, Eliminar dealer y el control OAuth. Se alinean las acciones a la izquierda y se agrupan cierre/eliminar al pie. OAuth no configurado se muestra como estado informativo; el enlace de conexión conserva su destino cuando está disponible. El ancho uniforme de las pestañas se mantiene. [Archivos, capturas y límites](ajuste-ficha-dealer-botones-local-2026-12-28.md).

Frontend reconstruido/recreado; pruebas dirigidas **7/7**, Chrome real **2/2**, 22 mediciones de controles en escritorio/móvil ES/EN y 21 capturas locales. Lint código 0 con 81 advertencias existentes. Se conserva la huella de cuentas, membresías y casos operativos de **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test** y se reutiliza el administrador global existente. No se guardan nombres, envían invitaciones, eliminan dealers ni activan conexiones externas durante Chrome; el caso OAuth disponible usa solo un GET controlado.

Esta corrección modifica cuatro archivos frontend y dos documentos, sin archivos backend. El usuario reiteró no subir los cambios al terminar: **sin nuevo commit, push ni despliegue**. Capturas, mediciones y recorridos temporales permanecen exclusivamente en local; los commits APX-G01 anteriores siguen intactos.

## Cierre del día · commit local de los botones de Ficha

El usuario aceptó dejar la interfaz corregida como está, autorizó crear un Conventional Commit y pidió terminar las tareas de hoy. Se prepara `fix(admin): compact dealer profile actions` con los cuatro archivos frontend y los dos documentos del [inventario del ajuste](ajuste-ficha-dealer-botones-local-2026-12-28.md). El SHA definitivo se confirma al finalizar. Se excluyen capturas, JSON de evidencia, temporales, credenciales, modificaciones ajenas y eliminaciones preexistentes. **No se ejecuta push ni despliegue.**

El código conserva la validación anterior: build y recreación frontend correctos, pruebas dirigidas **7/7**, Chrome real **2/2**, 22 mediciones y lint sin errores con 81 advertencias existentes. Para preparar el commit solo se actualiza documentación. Se mantienen las cuentas **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test**, el administrador global existente, sus sesiones anteriores y casos visibles. El backend no recibe cambios nuevos y conserva `9a8589635dc0261733ff4945a194f52e270f1c9a`; el commit previo frontend es `12d8050d676dde2f39de3790949007700fd026ef`.

Se pausan las tareas por hoy. La elección del dealer real de GHL, inventario/exportación real, importación operativa APX-G02 y validación productiva permanecen pendientes. No se inician nuevas tareas ni operaciones externas al cerrar el día.

## Publicación posterior autorizada y actualización del PDF de cierre

El usuario autorizó posteriormente subir los commits pendientes de backend y frontend y actualizar el PDF para reflejar la publicación. Se comprobó que los remotos seguían en el cierre APX-Q01 y que los rangos por publicar contenían exclusivamente archivos de la app, pruebas y actualizaciones `.md`, sin evidencia, credenciales ni temporales.

Pushes completados y comprobados mediante `git ls-remote`: backend `master` en `9a8589635dc0261733ff4945a194f52e270f1c9a`; frontend `main` en `28a4cc1116946a5b3f0e2567967e754945dfbeb8`, que incluye también `12d8050d676dde2f39de3790949007700fd026ef`. Esta publicación no requiere reconstruir contenedores porque no cambia el código ya validado. Se prepara además un Conventional Commit de documentación con este registro y se publica antes de entregar el informe actualizado.

El PDF de cierre del 28 y plan del 29 se actualiza para distinguir código publicado de validación QA local. El documento, capturas, JSON de evidencia y temporales permanecen fuera de GitHub. Se conservan **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test**, el administrador global existente y todos sus casos. No hay despliegue ni migración real de GHL; la prioridad propuesta para el 29 sigue siendo APX-G02 en QA local. La elección del dealer real, exportación real y validación productiva continúan pendientes.
