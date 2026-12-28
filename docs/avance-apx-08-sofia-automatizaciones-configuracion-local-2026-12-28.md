# APX-08 — SofIA, Flow Builder y Configuración en local

Continuación autorizada por el usuario para completar las vistas pendientes después de Contactos, Oportunidades y Tareas. Incluye el ajuste posterior solicitado de hover en los botones de Automatizaciones. Sin commit, push ni despliegue.

Antes de la publicación autorizada, el usuario pidió un [ajuste final del zoom y del estado de guardado](ajuste-apx-08-zoom-canvas-local-2026-12-28.md). Ese documento registra la comprobación de que las acciones de vista no escriben el workflow y las pruebas finales de publicación. Los resultados de abajo corresponden al cierre previo de la integración.

## Implementación

- Accesos entre SofIA, Automatizaciones y las políticas del dealer desde las vistas de gestión y desde el editor del workflow. SofIA también permite volver a Bandeja, donde se utilizan los borradores. Se conserva la navegación anterior y el retorno desde Configuración.
- Protección de cambios sin guardar en agentes, políticas, perfil/preferencias, workflows y propuestas del editor. Permite permanecer o descartar explícitamente; bloquea la salida durante operaciones pendientes y avisa al recargar/cerrar la página. El diálogo mantiene el foco y admite Escape.
- SofIA integra la búsqueda de la cabecera, conserva el CRUD y activación de agentes, permite cambiar sus pestañas con teclado y presenta reintento tras un fallo de carga. Una carga fallida no se muestra como una lista vacía válida ni habilita el formulario.
- Configuración identifica la sección y el dealer actual. Si falla la consulta, oculta el formulario para evitar guardar un perfil vacío; permite reintentar. Durante el guardado se bloquean los campos y al guardar se actualiza el estado base del formulario.
- Se conservan las políticas y su historial, las carpetas, revisiones, simulación, publicación y ejecuciones del Flow Builder. No se retiran pantallas o duplicaciones sin autorización.
- En móvil, Flow Builder alterna Canvas, Nodos y Configuración del nodo; cada panel usa el ancho disponible. Seleccionar un nodo abre su configuración y se conserva el estado al alternar paneles.
- Hover Apex en volver, ejecuciones, acciones de guardado/publicación, herramientas vinculadas, controles del canvas, paleta y menús. Los botones secundarios invierten a fondo oscuro y los primarios a fondo blanco. Los deshabilitados conservan su aspecto; se mantiene foco visible y se respeta movimiento reducido.
- Gestor y asesor conservan sus permisos: el asesor no ve las pantallas de gestión; la API mantiene sus restricciones y solo le expone agentes activos sin instrucciones ni base de conocimiento.

## QA y demostración permanente

Siempre se utilizan `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, dentro de **HGS Apex · DEMO QA permanente**. Contraseñas en `.env.qa.local`, excluido de Git y Docker. No se recrean usuarios, cambian contraseñas ni añaden membresías. Se conservan las sesiones y demos anteriores, incluidas las dos tareas permanentes de APX-08.

Se añadieron, de forma idempotente y sin sustituir registros existentes:

- Agente **APX08 QA · borradores del dealer**, apagado.
- Carpeta **APX08 QA · gestión**.
- Workflow **APX08 QA · seguimiento revisado**, como borrador sin publicar. Contiene un evento, condición de origen, tarea de revisión y finales separados. Sirve para revisar el canvas y la simulación local.

IDs no secretos en `tmp/apx08/management-demo.json`. Estas demos se conservan para la revisión directa del usuario. Los escenarios temporales de las pruebas se limpian solo por sus IDs; el perfil modificado durante QA se restaura al terminar cada escenario.

## Validación

- **Estado: integración de APX-08 completada y validada en local**, reuniendo esta continuación y las dos entregas anteriores. Quedan aparte la aceptación del PO, producción y las pruebas con proveedores reales.
- Frontend: **174/174 en 39 archivos** en la suite general; después del ajuste móvil se aprobó la regresión de navegación, SofIA y Flow Builder: **39/39 en tres archivos**.
- Backend HTTP/PostgreSQL: **3/3 sin omisiones** para APX-08 con runtime/RLS, dealer único y regresión Meta. Esta continuación no cambia lógica del backend.
- Chrome instalado: aprobados los dos recorridos combinados, **gestión** y **registros**. Gestión usa el gestor en 1440×900 y 390×844, y el asesor en móvil. Comprueba creación, activación/apagado y edición del agente, errores/reintento sin perder texto, cambios pendientes en SofIA/políticas/workflow/perfil, enlaces entre módulos, guardado y publicación de revisión v2, consulta de ejecuciones y perfil persistente tras recargar. El perfil original se restaura en cada escenario.
- El workflow temporal publicado exige un origen de contacto aleatorio exclusivo del escenario; sus acciones no se aplican a contactos reales. Se elimina únicamente ese workflow al terminar. No se solicitó generación con modelos ni envío de mensajes a proveedores.
- La API rechazó inicialmente un grafo de prueba con dos entradas al mismo final. Se corrigió el escenario con finales separados, conservando la validación del DSL. Las aserciones del canvas móvil consideran su ancho exterior para incluir correctamente la barra nativa. Los recorridos finales quedaron aprobados.
- Chrome verifica que Nodos/Canvas/Configuración del nodo alternen en móvil, que el canvas ocupe el ancho disponible y que los controles de zoom permanezcan dentro de la pantalla. Los estados de hover de ocho botones secundarios, el primario Guardar y un botón deshabilitado se comprueban con estilos calculados reales.
- El asesor no tiene accesos de gestión y recibe HTTP 403 al consultar modelos/configuración de agentes, workflows y perfil. La lista de agentes que sí puede usar responde únicamente con agentes activos sin instrucciones ni base aprobada. Las peticiones de gestión a un dealer ajeno se rechazan.
- Se repitió el recorrido de Contactos, Oportunidades y Tareas, incluida la edición lateral compacta, el scroll por etapa, los diez registros de prueba, historial, archivado/restauración, permisos y estados de error/vacío.
- Demostración permanente de gestión: **2/2 recorridos del gestor**, escritorio y móvil, con cero errores de ejecución del navegador. Se generaron **18 capturas** de esta demo y **11 del escenario de gestión**. Se inspeccionaron las principales, incluidas SofIA, Configuración, el editor móvil y el hover.
- Frontend reconstruido y recreado después de los cambios; seis servicios locales saludables. Backend conservado sin cambios nuevos. Volumen PostgreSQL y sesiones anteriores preservados.
- Auditoría: un dealer por cuenta QA, dos tareas demo abiertas, agente permanente apagado, workflow permanente en borrador v1 sin publicar; cero agentes/workflows temporales y cero contactos/dealers temporales residuales.
- Lint: código 0 con **81 advertencias**; no se presentan como advertencias resueltas. Build aprobado con aviso de tamaño de bundle. Diffs sin errores de espacio; los avisos LF/CRLF son de conversión de finales de línea.
- Índices de Git vacíos, sin commits ni push: frontend permanece en `1f91f48` y backend en `1711f1e`.

## Archivos de esta continuación

Frontend (`C:\dev\1987-bdc-os-frontend`):

- `src/presentation/app/App.tsx`
- `src/presentation/app/WorkspaceNavigation.tsx` (nuevo)
- `src/presentation/app/WorkspaceNavigation.test.tsx` (nuevo)
- `src/presentation/app/workspace-navigation.css` (nuevo)
- `src/presentation/components/DealerManagementLinks.tsx` (nuevo)
- `src/presentation/components/dealer-management-links.css` (nuevo)
- `src/presentation/features/conversation-agents/ConversationAgentsView.tsx`
- `src/presentation/features/conversation-agents/ConversationAgentsView.test.tsx`
- `src/presentation/features/automations/AutomationWorkflowsView.tsx`
- `src/presentation/features/automations/AutomationWorkflowsView.test.tsx`
- `src/presentation/features/automations/automation-interactions.css` (nuevo, hover solicitado)
- `src/presentation/features/automations/useAutomationWorkflowActions.ts` (ajuste final de guardado sin revisiones innecesarias)
- `src/presentation/features/dealer-settings/DealerSettingsView.tsx`
- `src/presentation/features/dealer-settings/DealerSettingsView.test.tsx`
- `src/presentation/features/admin/DealerPolicyOverridesPanel.tsx`
- `e2e/apx-08-management-local.spec.ts` (nuevo)
- Este informe, `docs/bitacora-hgs-crm-2026-12-28.md`, `docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md`, `docs/qa-cuentas-permanentes.md` y los enlaces de continuación de los dos informes anteriores de APX-08.
- Evidencias de Chrome `output/evidence/apx-08-gestion-*.png` y `output/evidence/apx-08-demo-gestion-*.png`.

Backend (`C:\dev\1987-bdc-os-backend`): **sin cambios nuevos de código o esquema en esta continuación**. Se reutilizan y verifican las APIs actuales de agentes, workflows, políticas, perfil y permisos. Los cambios locales anteriores de APX-08 siguen pendientes de publicación:

- `src/features/opportunities/presentation/http/controllers/opportunities.controller.ts`
- `src/features/tasks/presentation/http/tasks.routes.ts`
- `src/features/tasks/presentation/http/apx08-records.local.fixture.ts`
- `src/features/tasks/presentation/http/apx08-records.local.e2e.test.ts`

Los scripts de `tmp/apx08/` y las credenciales no son entregables para GitHub. Se mantienen ajenos a esta entrega los cambios preexistentes de imágenes, documentos y PDF eliminados.

## Relación con las partes anteriores

- [Contactos, Oportunidades y Tareas](avance-apx-08-contactos-oportunidades-tareas-local-2026-12-28.md).
- [Tarjetas compactas y panel lateral](avance-apx-08-oportunidades-compactas-local-2026-12-28.md).

Las pruebas y capturas históricas conservan su fecha y alcance. El cierre de esta continuación reúne el alcance local de APX-08; no acredita conexiones reales a Meta/GHL, generación con modelos, entrega de mensajes, migración GHL ni aceptación productiva.

## Capturas principales de Chrome

- [Hover de Ejecuciones](../output/evidence/apx-08-demo-gestion-hover-ejecuciones-1440-local-2026-12-28.png).
- [Guardar deshabilitado cuando no hay cambios](../output/evidence/apx-08-demo-gestion-hover-guardar-1440-local-2026-12-28.png).
- [SofIA con el agente permanente](../output/evidence/apx-08-demo-gestion-sofia-1440-local-2026-12-28.png).
- [Biblioteca de automatizaciones](../output/evidence/apx-08-demo-gestion-biblioteca-1440-local-2026-12-28.png).
- [Canvas móvil](../output/evidence/apx-08-demo-gestion-flow-builder-390-local-2026-12-28.png).
- [Paleta móvil](../output/evidence/apx-08-demo-gestion-flow-nodos-390-local-2026-12-28.png).
- [Configuración de nodo en móvil](../output/evidence/apx-08-demo-gestion-flow-configuracion-390-local-2026-12-28.png).
- [Perfil del dealer](../output/evidence/apx-08-demo-gestion-configuracion-perfil-1440-local-2026-12-28.png).
- [Preferencias regionales en móvil](../output/evidence/apx-08-demo-gestion-configuracion-regional-390-local-2026-12-28.png).

## Archivos de evidencia de esta continuación

- `output/evidence/apx-08-demo-gestion-biblioteca-1440-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-biblioteca-390-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-configuracion-perfil-1440-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-configuracion-perfil-390-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-configuracion-politicas-1440-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-configuracion-politicas-390-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-configuracion-regional-1440-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-configuracion-regional-390-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-flow-builder-1440-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-flow-builder-390-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-flow-configuracion-390-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-flow-nodos-390-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-hover-ejecuciones-1440-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-hover-guardar-1440-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-politica-sofia-1440-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-politica-sofia-390-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-sofia-1440-local-2026-12-28.png`
- `output/evidence/apx-08-demo-gestion-sofia-390-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-configuracion-1440-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-configuracion-390-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-flow-builder-1440-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-flow-builder-390-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-flow-configuracion-nodo-390-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-hover-botones-1440-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-permisos-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-politicas-1440-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-politicas-390-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-sofia-1440-local-2026-12-28.png`
- `output/evidence/apx-08-gestion-sofia-390-local-2026-12-28.png`
