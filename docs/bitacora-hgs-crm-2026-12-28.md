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
