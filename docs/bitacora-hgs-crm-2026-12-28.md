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
