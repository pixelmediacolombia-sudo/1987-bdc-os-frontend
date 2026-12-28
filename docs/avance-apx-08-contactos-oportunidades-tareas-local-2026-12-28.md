# APX-08 — Contactos, Oportunidades y Tareas en local

Revisión posterior autorizada: [tarjetas compactas y edición en panel lateral](avance-apx-08-oportunidades-compactas-local-2026-12-28.md). Ese informe documenta el refinamiento del tablero y sus nuevas pruebas; los resultados de este documento corresponden a la entrega anterior.

Estado posterior: [cierre de la integración local de APX-08 con SofIA, Flow Builder y Configuración](avance-apx-08-sofia-automatizaciones-configuracion-local-2026-12-28.md). Se mantienen `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`. El alcance parcial y las pruebas descritos abajo corresponden a esta primera entrega.

Solicitud del usuario: iniciar APX-08 con estos tres módulos, conservar las mismas cuentas QA, actualizar contenedores, entregar capturas Chrome y archivos modificados. Sin commit, push ni despliegue.

## Alcance de esta primera parte

- Desde la ficha del contacto: abrir una oportunidad vinculada, ver todas sus oportunidades, consultar sus tareas y abrir una conversación en Bandeja.
- Desde Oportunidades: abrir la ficha real del contacto y las tareas cuyo origen es esa oportunidad. Los accesos a una oportunidad concreta incluyen las archivadas para que su historial siga disponible.
- Desde Tareas: abrir contacto u oportunidad de origen, consultar el contexto y quitar el filtro para regresar a la lista general.
- Crear una oportunidad desde el contexto de un contacto lo vincula por ID aunque no aparezca en la primera página del selector. La creación espera a resolver ese vínculo.
- Mantener creación y edición de contactos, etapas, asignación, próxima acción, historial, archivado/restauración y actualización de estados de tareas. Al archivar se retira la oportunidad de la vista sin archivadas.
- APIs de oportunidades y tareas con filtros opcionales `contactId` y `opportunityId`, UUID validados, siempre dentro del dealer y del permiso existente. No se amplían los accesos del asesor.
- Las tareas por oportunidad requieren origen explícito `opportunity` y el ID correspondiente. No se atribuyen a una oportunidad tareas del mismo contacto cuyo origen sea otro registro.
- Tareas descarta respuestas atrasadas al cambiar de estado/contexto y limpia la lista durante carga o error; la consulta fallida no se muestra como una lista vacía válida.
- Componentes de contexto compartidos, controles cuadrados y tipografía legible según la adaptación Raster y la identidad Apex existente. Una cuenta mantiene un único dealer, sin selectores de dealer.
- Ajuste solicitado durante la revisión: tablero de oportunidades con columnas de 340 px en escritorio y ancho adaptable en móvil, scroll nativo horizontal y vertical dentro de la altura disponible de pantalla. La barra horizontal queda al pie del área visible. Por corrección posterior del usuario, se retiraron los botones Anterior/Siguiente. El tablero admite navegación con flechas al enfocarlo; las flechas de los selectores siguen funcionando. Las tarjetas se apilan en su etapa sin comprimirse para hacer caber todas las columnas. Los registros abiertos por enlace y las oportunidades recién creadas se llevan a la vista.

Esta entrega cubre solo Contactos, Oportunidades y Tareas. SofIA, Automatizaciones y Configuración siguen como partes posteriores de APX-08. No incluye nuevas integraciones, envíos a proveedores ni pruebas de producción.

## QA permanente

Conforme a la [regla de cuentas permanentes](qa-cuentas-permanentes.md), usar siempre:

- Gestor: `qa.meta.gestor@hgs.test`.
- Asesor: `qa.meta.asesor@hgs.test`.
- Dealer único: **HGS Apex · DEMO QA permanente**.
- Credenciales en `.env.qa.local`, excluido de Git y Docker; no se copian a Markdown, capturas ni memoria.

Se conservan identidades, contraseñas, membresías, sesiones previas y demostración de APX-07. Se añadieron dos tareas demo permanentes, con referencias idempotentes `qa-permanent:apx08:advisor` y `qa-permanent:apx08:manager`, vinculadas a las oportunidades demo existentes. No se recrean ni se reinician sus estados al preparar pruebas. Los IDs están en `tmp/apx08/permanent-demo.json`.

Las pruebas crean únicamente registros temporales identificados y sesiones propias con las mismas identidades. Un dealer temporal ajeno permite probar denegación sin añadir membresías QA. La limpieza usa IDs exactos y prefijo de contacto de prueba, y conserva las tareas demo permanentes.

## Validación

- Compilación TypeScript de backend y frontend aprobada. Backend y frontend reconstruidos y recreados antes de validar; volumen PostgreSQL conservado.
- Backend HTTP/PostgreSQL: **3/3 sin omisiones**. APX-08 usa el rol runtime con RLS y comprueba filtros por contacto/oportunidad, UUID inválidos, rechazo de dealer ajeno, asignación del asesor, cambio persistente de tarea, próxima acción e historial, archivadas y conservación de usuarios, hashes de contraseña y membresías. Se repitieron las regresiones de dealer único y Meta con las mismas cuentas QA.
- Suite general frontend: **161/161 en 36 archivos**, ejecución secuencial para evitar competencia de procesos. El primer intento tuvo una espera agotada de Calendario; pasó aislada y en la repetición completa, sin modificar Calendario. Tras incorporar el tablero de scroll se aprobó la regresión de los cuatro archivos afectados: **32/32**, incluida su prueba nueva de teclado y ausencia de botones. Se comprobaron 162 casos unitarios distintos entre ambas ejecuciones.
- Chrome instalado: **1/1 recorrido combinado final aprobado** con gestor en 1440×900 y asesor en 390×844, correo/contraseña reales y API/backend/PostgreSQL locales. Comprobó edición de contacto, oportunidad con contacto vinculado, etapa, próxima acción, historial, archivado/restauración, enlaces entre módulos, tareas por origen, permisos, completar una tarea y conservar el cambio tras recargar, error/reintento, vacío y limpieza del contexto. Solo el fallo 503 de Tareas se simula para comprobar recuperación; no hay llamadas a proveedores externos.
- El mismo recorrido comprueba columnas amplias, scroll nativo con teclado, ausencia de Anterior/Siguiente, barra horizontal dentro del alto visible y reajuste de la ventana a 720 px de alto. Las capturas se generan con las barras nativas de Chrome visibles. Se corrigió el desbordamiento móvil de Contactos situando el contenedor de su tabla; no se ocultó el desbordamiento de toda la página.
- Demostración permanente: **2/2 accesos reales verificados** con `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, navegación contacto → oportunidad → tarea, dealer único y sin errores de ejecución del navegador. Sus dos tareas demo se conservan, junto con el demo de Meta y las sesiones previas.
- Diffs revisados sin errores de espacio. Las advertencias de compilación sobre el tamaño del bundle no impiden el build. El detalle de la comprobación final de lint, contenedores y limpieza se registra en la bitácora.

Se inspeccionaron las capturas finales de escritorio y móvil, con barras nativas visibles y sin botones Anterior/Siguiente. Comprobación final: los seis servicios locales saludables; dos tareas demo permanentes conservadas; cero contactos y dealers temporales residuales; credenciales excluidas de Git; índices de Git vacíos y sin nuevos commits. Lint terminó con código 0 y 78 advertencias, conservadas como advertencias y no como errores resueltos. La validación local no acredita aceptación productiva, conexión real a Meta ni integraciones DMS.

## Backend: archivos modificados

Raíz: `C:\dev\1987-bdc-os-backend`.

- `src/features/opportunities/presentation/http/controllers/opportunities.controller.ts`
- `src/features/tasks/presentation/http/tasks.routes.ts`
- `src/features/tasks/presentation/http/apx08-records.local.fixture.ts` (nuevo)
- `src/features/tasks/presentation/http/apx08-records.local.e2e.test.ts` (nuevo)

No hay cambios de esquema ni migraciones en esta entrega.

## Frontend: archivos modificados

Raíz: `C:\dev\1987-bdc-os-frontend`.

- `src/domain/contact/record-scope.ts` (nuevo)
- `src/core/container.ts`
- `src/infrastructure/opportunities/http-opportunity-repository.ts`
- `src/infrastructure/tasks/http-task-repository.ts`
- `src/presentation/app/App.tsx`
- `src/presentation/components/RecordContextBar.tsx` (nuevo)
- `src/presentation/components/record-navigation.css` (nuevo)
- `src/presentation/features/contacts/ContactsView.tsx`
- `src/presentation/features/opportunities/OpportunitiesView.tsx`
- `src/presentation/features/opportunities/OpportunityBoard.tsx` (nuevo)
- `src/presentation/features/opportunities/OpportunityBoard.test.tsx` (nuevo)
- `src/presentation/features/opportunities/opportunity-board-scroll.css` (nuevo)
- `src/presentation/features/tasks/TasksView.tsx`
- `src/presentation/features/records/record-navigation.test.tsx` (nuevo)
- `e2e/apx-08-records-local.spec.ts` (nuevo)
- Este documento.
- `docs/bitacora-hgs-crm-2026-12-28.md`
- `docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md`

Los scripts de preparación y datos locales en `tmp/apx08/` no son entregables para GitHub. Se preservan los cambios locales ajenos existentes, incluidas imágenes y PDF eliminados. El backend parte de `1711f1e` y el frontend de `1f91f48`; no se crea commit ni se hace push para esta tarea.

## Capturas principales del demo permanente

- [Tablero amplio de escritorio](../output/evidence/apx-08-demo-tablero-amplio-gestor-local-2026-12-28.png).
- [Tablero desplazado y ajustado a pantalla](../output/evidence/apx-08-demo-tablero-desplazado-gestor-local-2026-12-28.png).
- [Tablero móvil desplazado](../output/evidence/apx-08-demo-tablero-desplazado-asesor-movil-local-2026-12-28.png).
- [Ficha del contacto](../output/evidence/apx-08-demo-contacto-gestor-local-2026-12-28.png).
- [Tarea vinculada del gestor](../output/evidence/apx-08-demo-tareas-gestor-local-2026-12-28.png).
- [Tarea vinculada del asesor en móvil](../output/evidence/apx-08-demo-tareas-asesor-movil-local-2026-12-28.png).

## Archivos de evidencia generados

- `output/evidence/apx-08-contacto-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-contacto-escritorio-local-2026-12-28.png`
- `output/evidence/apx-08-demo-contacto-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-demo-contacto-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-demo-oportunidad-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-demo-oportunidad-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-demo-tablero-amplio-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-demo-tablero-amplio-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-demo-tablero-desplazado-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-demo-tablero-desplazado-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-demo-tareas-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-demo-tareas-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-oportunidades-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-oportunidades-escritorio-local-2026-12-28.png`
- `output/evidence/apx-08-tareas-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-tareas-error-escritorio-local-2026-12-28.png`
- `output/evidence/apx-08-tareas-escritorio-local-2026-12-28.png`
- `output/evidence/apx-08-tareas-vacio-movil-local-2026-12-28.png`
