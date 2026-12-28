# APX-07 - Primera tarea: Resultados con procedencia

Fecha: 28 de diciembre de 2026. Continuidad del cierre del 26. Alcance de esta entrega: inventario de fuentes y mejora de Resultados. APX-07 continúa abierta para la vista Meta y la trazabilidad completa de QA-018.

## Fuentes existentes y límites comprobados

| Dato | Contrato actual | Procedencia y límite |
| --- | --- | --- |
| Captación de contactos | `GET /auth/reports/contacts` | Contactos creados en el período del dealer; filtros de canal/responsable sobre la misma conversación. La respuesta incorpora `generatedAt`, hora de generación de esta consulta. El consentimiento y seguimiento son los actuales: no se afirma que exista una instantánea histórica ni un corte transaccional común con cohortes. |
| Mensajes, chats, calificación y citas | `GET /auth/reports/cohorts` | Mensaje entrante y referencia de anuncio; revisión BDC y cita vinculadas al mensaje de origen. `cutoffAt` limita entradas y creación de evidencia, pero los estados son los vigentes al consultar. Los chats del total se deduplican, no se suman por anuncio. |
| Emisor seleccionado | `GET /auth/commercial-signal-routes?dealerId=…` | Solo gestor. La preparación de GHL/HGS directo y el estado de habilitación ya tienen contrato. Consultar configuración no acredita entrega. La vista Meta queda para la siguiente tarea. |
| Estado de una señal | `GET /auth/conversations/:conversationId/commercial-signals?dealerId=…` | Ledger por oportunidad con mensaje de origen, emisor, versión de ruta, error y `providerAckId`. Conserva controles de dealer, conversación y asesor. No se llama a comparar ni a enviar desde Resultados. |
| Llegada y venta | Citas con `vehicleVin` y evidencia manual persistente | Llegada manual y folio declarado no son check-in verificado ni venta DMS conciliada. Continúa D-02. |
| Gasto publicitario | Sin repositorio/API de gasto identificado en el código revisado | Cohortes declara `adSpend: not_connected`. Se requieren fuente, moneda, período/corte y denominador compatible (D-07). No se muestran gasto, costo ni tasas inventados. |

## Cambio funcional

- La vista del enlace existente **Reportes** se titula **Resultados**. Se conserva el identificador de navegación y la sección guardada. El título y márgenes usan la jerarquía Apex compartida.
- Las cohortes explican fuente, corte de entradas, unidades de conteo y estados vigentes. Los subconjuntos de captación muestran su base de contactos; no se calcula una tasa entre mensajes, chats, contactos y citas.
- Llegadas, ventas, gasto/costo y entrega a Meta muestran el respaldo faltante. Pendiente no equivale a cero.
- Cambiar dealer, fechas, canal, responsable o actualizar oculta inmediatamente las cifras previas. Las respuestas tardías de otra selección no se muestran.
- El error inicial de dealers tiene reintento propio. Los reportes de contactos y cohortes conservan recuperación. Fechas incompletas, invertidas o períodos de más de 366 días no consultan reportes.
- Una respuesta de backend anterior sin `generatedAt` se muestra como pendiente; no se sustituye por la hora del navegador.

## Validación

- Backend: `typecheck` y build correctos. Pruebas de reportes en Docker/PostgreSQL: **3/3, sin omisiones**. Incluyeron atribución A/B, mensajes adicionales sin duplicar chat, `generatedAt`, rechazo de otro dealer, filtros inválidos, asesor limitado a sus conversaciones y respuesta tras reasignación. Los fixtures creados por las pruebas se limpiaron.
- Frontend: suite completa **148/148**. Después de ampliar la comprobación de fechas, la prueba focalizada final pasó **5/5**. Lint sin errores, con advertencias React (también en los módulos de reportes). Build correcto; conserva el aviso de tamaño del bundle.
- Backend y frontend reconstruidos y recreados; ambos saludables. Tras corregir la alineación del título móvil, frontend se volvió a reconstruir y recrear antes de repetir Chrome.
- Chrome instalado (`BDC_PLAYWRIGHT_CHANNEL=chrome`), contenedores locales y respuestas QA interceptadas solo en las pruebas: **2/2** en la repetición final. Viewports **1440×900 y 390×844**. Verificó fuente/corte, datos pendientes, chats únicos, ausencia de desbordamiento horizontal, título cursivo y alineado a 16 px en móvil, cambio de dealer con consulta demorada, errores, recuperación, vacío y fallo inicial de dealers.
- Cinco capturas inspeccionadas: escritorio, captación en escritorio, móvil, error móvil y vacío móvil. Datos sintéticos; ninguna prueba acredita DMS, gasto o entrega real a Meta. Las comprobaciones PostgreSQL invocan los controladores reales; las capturas Chrome prueban la interfaz con dobles de API, no una operación integral con proveedores.

## Archivos propios de esta tarea

Backend (`C:\dev\1987-bdc-os-backend`):

- `src/features/reports/presentation/http/contact-reports.controller.ts`
- `src/features/reports/presentation/http/results-reports.local.e2e.test.ts` (nuevo)

Frontend (`C:\dev\1987-bdc-os-frontend`):

- `src/domain/reports/contact-report.ts`
- `src/presentation/app/navigation.ts`
- `src/presentation/app/App.test.tsx`
- `src/presentation/features/reports/ReportsView.tsx`
- `src/presentation/features/reports/CohortReportPanel.tsx`
- `src/presentation/features/reports/reports.css`
- `src/presentation/features/reports/report-timestamp.ts` (nuevo)
- `src/presentation/features/reports/ReportsView.test.tsx` (nuevo)
- `e2e/apx-07-results.spec.ts` (nuevo)
- `e2e/local-settings-token.spec.ts`
- `e2e/local-two-dealer-isolation.spec.ts`
- Este documento.
- Evidencia nueva: `output/evidence/apx-07-resultados-{escritorio,captacion-escritorio,movil,error-movil,vacio-movil}-qa-2026-12-28.png`.

El usuario autorizó publicar esta tarea en GitHub, backend y frontend, con Conventional Commits. El alcance autorizado comprende los archivos enumerados y las cinco capturas APX-07. Los archivos temporales bajo `tmp/`, los cambios previos ajenos, otras imágenes modificadas y los PDF eliminados quedan fuera de estos commits.

## Siguiente tarea

La [segunda parte local de Meta y trazabilidad](avance-apx-07-meta-local-2026-12-28.md) implementa la consulta de emisores y señales sobre backend/PostgreSQL, con pruebas propias. Conserva anuncio B, contacto, oportunidad, cita y VIN registrados. La atribución no dispone del VIN anunciado: se explica esa ausencia y los manuales siguen pendientes de conciliación. D-02/D-03/D-07, aprobación visual del PO y aceptación productiva permanecen abiertos.
