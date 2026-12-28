# APX-08 — Zoom del canvas y guardado de cambios reales

Antes de publicar APX-08, el usuario pidió que alejar el canvas no se considere una modificación del workflow. Después autorizó repetir pruebas y subir backend y frontend con Conventional Commits.

## Comportamiento

La reproducción con la misma cuenta `qa.meta.gestor@hgs.test` mostró que el zoom ya estaba separado de la definición del workflow: alejar no cambió la revisión ni abrió un aviso al navegar. Sin embargo, **Guardar borrador permanecía habilitado incluso sin modificaciones**, lo que permitía crear revisiones innecesarias.

- Guardar borrador se habilita únicamente cuando la definición del workflow cambió respecto del borrador persistido.
- La acción de guardado también comprueba ese estado antes de llamar a la API; no depende solo de deshabilitar el botón.
- El editor muestra **Sin cambios pendientes** en un borrador intacto y **Cambios sin guardar** cuando corresponde. Después de guardar, el botón vuelve a quedar deshabilitado.
- Alejar, acercar, ajustar, desplazar el canvas y seleccionar nodos son acciones de vista y no crean una revisión ni un aviso de cambios pendientes.
- Editar el nombre, la configuración, nodos, conexiones o sus posiciones conserva la protección de cambios y el guardado. Revertir una edición hasta igualar el borrador guardado limpia el estado pendiente.
- Se conserva el guardado explícito de propuestas generadas que todavía no existen en el backend.

QA siempre con `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, dentro del único dealer **HGS Apex · DEMO QA permanente**. No se recrean cuentas ni se cambian credenciales o membresías. El agente apagado, workflow sin publicar y demás demostraciones permanentes se conservan.

## Validación antes de publicar

- Compilación y reconstrucción/recreación del frontend aprobadas antes de validar en Chrome.
- Pruebas del editor: **34/34**, incluidas dos regresiones nuevas para acciones de vista sin cambios, edición/reversión real y prevención de revisiones duplicadas.
- Chrome instalado: recorrido de gestión **1/1 aprobado** con gestor en escritorio y móvil, y asesor en móvil. Verifica cuatro pasos de alejar hasta 55 %, acercar, ajustar y desplazar; después consulta la API para comprobar que la definición, revisión y publicación no cambiaron y que no hubo peticiones de escritura del workflow. Salir y volver no exige descartar cambios inexistentes. Una edición real sí habilita Guardar y se persiste como revisión v2.
- El hover del primario se comprueba mientras el borrador tiene una edición real; los controles deshabilitados conservan su aspecto.
- Lint: código 0 con 81 advertencias.
- Suite general frontend final: **176/176 en 39 archivos**. Backend HTTP/PostgreSQL repetido: **3/3 sin omisiones**.
- Demostración permanente: **2/2**, escritorio y móvil, zoom a 55 %, Guardar deshabilitado, salida sin aviso y definición/revisión/publicación sin cambios. Se regeneraron las capturas de gestión para mostrar el nuevo estado del botón.
- Auditoría de publicación: se preparan únicamente archivos de APX-08; credenciales QA, `.env*`, scripts de `tmp/`, informes de ejecución y cambios ajenos quedan fuera. Comprobación del contenido preparado sin contraseñas QA ni claves privadas.

## Publicación autorizada

El usuario autorizó publicar backend y frontend con Conventional Commits después de esta corrección y sus pruebas. Backend: `6f2762d` — `feat(crm): scope linked records and support opportunity notes`. Frontend se prepara con `feat(apex): complete APX-08 workspace integration`, incluyendo esta bitácora del ajuste y las evidencias. El resultado remoto se confirma al finalizar el push de cada repositorio.

## Archivos del ajuste

Frontend:

- `src/presentation/features/automations/AutomationWorkflowsView.tsx`
- `src/presentation/features/automations/useAutomationWorkflowActions.ts`
- `src/presentation/features/automations/AutomationWorkflowsView.test.tsx`
- `e2e/apx-08-management-local.spec.ts`
- Este documento y referencias en la bitácora/informe de cierre.
- Nuevas capturas de zoom y regeneración de las evidencias de gestión que muestran el estado de Guardar.

Backend: sin cambios adicionales por el zoom. Se publican los cuatro archivos acumulados de APX-08 que constan en el [informe de cierre](avance-apx-08-sofia-automatizaciones-configuracion-local-2026-12-28.md).

La validación descrita es local. No se solicitó generación con modelos, envío externo ni validación productiva.

Capturas Chrome de la demostración permanente:

- [Zoom 55 % sin cambios, escritorio](../output/evidence/apx-08-demo-gestion-zoom-sin-cambios-1440-local-2026-12-28.png).
- [Zoom 55 % sin cambios, móvil](../output/evidence/apx-08-demo-gestion-zoom-sin-cambios-390-local-2026-12-28.png).
- [Hover de Guardar cuando existe una edición real](../output/evidence/apx-08-gestion-hover-guardar-modificado-1440-local-2026-12-28.png).
