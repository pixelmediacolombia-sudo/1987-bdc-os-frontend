# APX-08 — Oportunidades compactas y panel lateral en local

Continuación posterior: [cierre de la integración local de APX-08](avance-apx-08-sofia-automatizaciones-configuracion-local-2026-12-28.md), con SofIA, Flow Builder y Configuración. QA conserva `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`; las pruebas de este documento corresponden al ajuste previo de Oportunidades.

Refinamiento visual y funcional autorizado después de la primera entrega de Contactos, Oportunidades y Tareas. Trabajo local, sin commit, push ni despliegue.

## Cambios

- Tarjetas compactas: título, contacto, valor, responsable y próxima acción. Toda la tarjeta abre el detalle; los formularios dejan de ocupar el tablero.
- Panel lateral con etapa, responsable para gestor, próxima acción y fecha, notas, registros vinculados, historial y archivado/restauración. En móvil ocupa la pantalla.
- Guardado explícito de los campos modificados, errores que conservan el borrador, descarte local y aviso antes de cerrar o navegar con cambios pendientes. Foco inicial, recorrido de teclado dentro del panel y cierre con Escape.
- Cabecera y resumen más cortos. Etapas con encabezado fijo, scroll vertical independiente por columna y scroll horizontal nativo al pie del tablero dentro de la pantalla. Sin botones Anterior/Siguiente.
- Backend permite editar las notas existentes, valida un máximo de 2000 caracteres y registra las modificaciones individuales o combinadas en el historial. No hay migraciones.
- Se conservan los filtros y enlaces de APX-08 y los permisos existentes: el asesor solo accede a sus oportunidades y no reasigna responsables.

## QA permanente

Se utilizan siempre `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, en **HGS Apex · DEMO QA permanente**, conforme a [la regla QA](qa-cuentas-permanentes.md). Las contraseñas permanecen en `.env.qa.local`, excluido de Git y Docker. Se conservan las identidades, contraseñas, membresías, sesiones y demostración existentes. Las pruebas funcionales usan registros temporales identificados y limpian únicamente esos registros.

## Validación

- Backend y frontend compilados, reconstruidos y recreados en Docker antes de validar. Tras el ajuste visual final se reconstruyó y recreó de nuevo el frontend. Los seis servicios locales quedaron saludables; se conservó el volumen PostgreSQL.
- Frontend: suite completa **166/166 en 38 archivos**. Después del ajuste final, regresión **16/16 en cuatro archivos**, incluida una prueba adicional del responsable actual que no aparece en el directorio de asesores. Son 167 casos distintos verificados entre ambas ejecuciones.
- Backend HTTP/PostgreSQL: **3/3 sin omisiones**, con las mismas identidades QA. APX-08 usa el rol runtime con RLS; comprueba notas válidas, inválidas y nulas, persistencia tras consultar de nuevo, historial individual y combinado, denegación de otra oportunidad al asesor y reasignación restringida al gestor. Se repitieron las regresiones de dealer único y trazabilidad Meta.
- Chrome instalado: **1/1 recorrido combinado aprobado**, gestor en 1440×900 y asesor en 390×844. Comprueba tarjetas sin controles de edición, panel lateral, notas, etapa, guardado, fallo 503 simulado conservando el borrador, reintento con API real, historial, archivado/restauración, navegación Contactos → Oportunidades → Tareas, permisos y persistencia de tareas tras recargar. El primer intento señaló un selector exacto de etiqueta de textarea que dejó de coincidir al introducir contenido; se corrigió el selector accesible de la prueba y se repitió el recorrido completo aprobado.
- La misma prueba comprueba una etapa con **diez tarjetas**, scroll vertical independiente sin mover el encabezado, scroll horizontal nativo, ausencia de Anterior/Siguiente, ajuste al reducir la ventana a 720 px de alto y ausencia de desbordamiento horizontal de página.
- Demostración permanente: **2/2 accesos con correo y contraseña aprobados**, una membresía por cuenta, navegación entre registros y cero errores de ejecución del navegador. Se inspeccionaron las capturas finales de escritorio, móvil y prueba de volumen. Las capturas permanentes esperan que termine la carga del historial.
- Auditoría final: se mantienen las dos tareas demo abiertas, las cuentas y el dealer único; cero contactos y dealers temporales residuales. Las pruebas HTTP verifican además que los hashes de contraseña y las membresías no cambien al preparar y limpiar sus escenarios.
- Lint: código 0 con **79 advertencias**, no presentadas como errores resueltos. Diffs sin errores de espacio; los avisos de conversión LF/CRLF y de tamaño de bundle no impiden la compilación.
- Índices de Git vacíos; frontend sigue en `1f91f48` y backend en `1711f1e`. Sin nuevos commits ni push. Estas comprobaciones son locales; no acreditan producción ni conexión real a Meta.

## Archivos de esta mejora

Backend (`C:\dev\1987-bdc-os-backend`):

- `src/features/opportunities/presentation/http/controllers/opportunities.controller.ts`
- `src/features/tasks/presentation/http/apx08-records.local.e2e.test.ts`

Frontend (`C:\dev\1987-bdc-os-frontend`):

- `src/domain/opportunity/opportunity.ts`
- `src/core/container.ts`
- `src/infrastructure/opportunities/http-opportunity-repository.ts`
- `src/presentation/features/opportunities/OpportunitiesView.tsx`
- `src/presentation/features/opportunities/OpportunitiesView.test.tsx`
- `src/presentation/features/opportunities/OpportunityDrawer.tsx` (nuevo)
- `src/presentation/features/opportunities/OpportunityDrawer.test.tsx` (nuevo)
- `src/presentation/features/opportunities/opportunity-compact.css` (nuevo)
- `e2e/apx-08-records-local.spec.ts`
- Este informe, la bitácora y las referencias del informe anterior y backlog.
- Capturas nuevas `output/evidence/apx-08-compacto-*.png`.

La lista anterior corresponde a esta mejora. El [informe de la primera parte de APX-08](avance-apx-08-contactos-oportunidades-tareas-local-2026-12-28.md) enumera los demás cambios locales todavía sin publicar. Se preservan los cambios ajenos preexistentes, incluidas imágenes y PDF eliminados. Los scripts privados de `tmp/apx08/` no son entregables para GitHub.

## Capturas de Chrome

- [Tablero compacto del gestor](../output/evidence/apx-08-compacto-demo-tablero-amplio-gestor-local-2026-12-28.png).
- [Panel lateral del gestor](../output/evidence/apx-08-compacto-demo-panel-gestor-local-2026-12-28.png).
- [Panel del asesor en móvil](../output/evidence/apx-08-compacto-demo-panel-asesor-movil-local-2026-12-28.png).
- [Tablero móvil](../output/evidence/apx-08-compacto-demo-tablero-amplio-asesor-movil-local-2026-12-28.png).
- [Scroll vertical con diez oportunidades temporales](../output/evidence/apx-08-compacto-tablero-volumen-local-2026-12-28.png). Los registros de esta prueba se limpiaron al finalizar; la demostración permanente se conserva.

Evidencias nuevas de esta mejora:

- `output/evidence/apx-08-compacto-demo-contacto-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-demo-contacto-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-demo-panel-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-demo-panel-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-demo-tablero-amplio-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-demo-tablero-amplio-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-demo-tablero-desplazado-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-demo-tablero-desplazado-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-demo-tareas-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-demo-tareas-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-panel-asesor-movil-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-panel-gestor-local-2026-12-28.png`
- `output/evidence/apx-08-compacto-tablero-volumen-local-2026-12-28.png`

El recorrido combinado actualizó también las ocho capturas anteriores de Contactos, Oportunidades y Tareas que se enumeran en el informe inicial. No se regeneraron las capturas históricas del demo anterior.
