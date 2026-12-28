# APX-07 - Segunda parte local: Meta y trazabilidad

Fecha: 28 de diciembre de 2026. Continuidad de [Resultados](avance-apx-07-resultados-local-2026-12-28.md). Implementación y pruebas realizadas en local. Tras validar el resultado, el usuario autorizó publicar los cambios en GitHub con Conventional Commits; no se solicitó un despliegue de producción.

QA vigente: usar siempre `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`, también en los textos del asistente y archivos `.md`, conforme a la [regla permanente de QA](qa-cuentas-permanentes.md). Conservar cuentas, contraseñas y su único dealer.

## Alcance

- Entrada **Meta** en la navegación de dealer, para gestor y asesor; administración global conserva su navegación propia.
- Consulta de solo lectura `GET /auth/reports/meta-signals?dealerId=…&channel=…&status=…&offset=…`, usando la sesión y la base de datos reales del proyecto. No se conecta otro proveedor ni se cambian las rutas de envío.
- Gestor: señales del dealer y configuración vigente de emisores. Asesor: señales cuya oportunidad y conversación de origen están asignadas a él; únicamente sus citas, sin configuración global de rutas.
- Diferencia explícita entre el emisor/versión guardados en la señal y la configuración actual. Una ruta preparada no acredita un envío.
- Trazabilidad: anuncio y mensaje de origen, contacto, oportunidad, citas, VIN y evidencia registrada. No se usa el anuncio más reciente del contacto en sustitución del origen persistido de la señal.
- Acuse visible como respaldado solo con emisor, estado `sent`/`confirmed`, referencia de acuse y fecha de envío válidos. El acuse no acredita venta ni conversión DMS.
- Estados de carga, vacío, error y reintento; cambio de filtros sin conservar cifras o configuración anteriores. Página de 25 señales; hasta 10 citas visibles por oportunidad, con aviso de truncamiento.

## Límites de los datos existentes

La atribución actual guarda anuncio, campaña y mensaje, pero **no el VIN del vehículo anunciado**. La vista informa que falta esa fuente y muestra por separado el VIN de la cita. No puede acreditarse la venta de un vehículo alternativo sin VIN anunciado y conciliación DMS.

La llegada manual y el folio declarado se muestran con su procedencia y como pendientes. Ni una cita atendida ni una oportunidad en etapa ganada se convierten en llegada o venta verificadas. Gasto y costos permanecen pendientes de fuente y denominador conciliados. Continúan las dependencias D-02/D-03/D-07 y la aceptación productiva.

## Validación

- Compilación Docker correcta en backend y frontend; `npm run typecheck` del backend aprobado.
- Suite frontend completa: **154/154**; lint sin errores, con advertencias React. Después de los ajustes de presentación, la comprobación focalizada final pasó **6/6**.
- Backend HTTP/PostgreSQL: **4/4 sin omisiones**, incluida la prueba nueva de Meta y regresiones de reportes. Comprobó anuncio B, mensaje, oportunidad, VIN, folio manual, diferencias de emisor/versión, acuse sintético, fallos, origen ausente, rechazo de dealer ajeno, sesión ausente, filtros inválidos y pérdida de acceso tras reasignación.
- Comprobación adicional contra el backend en ejecución con su rol/RLS: el anuncio B y su mensaje se conservaron después de registrar una entrada posterior desde anuncio A; 29 señales en páginas de **25+4**, sin duplicados; máximo de **10 citas** con aviso de truncamiento; el asesor solo obtiene su cita y no recibe rutas globales.
- Chrome instalado (`BDC_PLAYWRIGHT_CHANNEL=chrome`): **1/1 recorrido combinado aprobado en la repetición final**, con gestor/asesor y tamaños 1440×900 / 390×844. Usó sesiones, API y PostgreSQL reales locales, con datos QA. Verificó carga, filtros, trazabilidad, cambio de detalle, acuse sintético, error sin datos anteriores, recuperación, vacío y restricciones del asesor. No hubo solicitudes de escritura desde la vista del gestor. Se inspeccionaron las seis capturas finales.
- Backend y frontend se reconstruyeron y recrearon antes de validar. Frontend se volvió a actualizar tras ajustar singular/plural y el contraste de botones desactivados. La verificación final encontró ambos saludables y ejecutando sus imágenes actuales.
- Los fixtures se limpiaron: comprobación final de `APX07 Meta QA` devolvió **0 dealers residuales**. No se modificaron credenciales, políticas ni habilitaciones de envío. No se ejecutaron pruebas productivas ni envíos reales.

La prueba Chrome usa las **mismas cuentas QA permanentes**, crea escenarios aislados en `bdc_os_local` y limpia solo los registros, dealer ajeno y sesiones temporales de la prueba. No elimina cuentas, contraseñas, sesiones anteriores ni la demostración manual. Usa sesión/API/backend/PostgreSQL locales; solo el fallo 503 de recuperación se intercepta en el navegador. Los acuses de las capturas son **sintéticos**, nunca se envían a Meta/GHL. La pantalla no ejecuta acciones de envío ni de configuración.

**Actualización por solicitud del usuario:** se conservan los accesos `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test` y el dealer **HGS Apex · DEMO QA permanente** para revisión directa. La [bitácora del día](bitacora-hgs-crm-2026-12-28.md) documenta la regla de reutilización y preservación. Las contraseñas solo están en el archivo local excluido de Git `.env.qa.local`.

## Archivos de esta tarea

Backend (`C:\dev\1987-bdc-os-backend`):

- `src/features/reports/presentation/http/contact-reports.routes.ts`
- `src/features/reports/presentation/http/meta-signals.controller.ts` (nuevo)
- `src/features/reports/presentation/http/meta-signals.local.fixture.ts` (nuevo, solo pruebas locales)
- `src/features/reports/presentation/http/meta-signals.local.e2e.test.ts` (nuevo)

Frontend (`C:\dev\1987-bdc-os-frontend`):

- `src/core/container.ts`
- `src/domain/reports/meta-signals.ts` (nuevo)
- `src/presentation/app/App.tsx`
- `src/presentation/app/navigation.ts`
- `src/presentation/features/meta/MetaView.tsx` (nuevo)
- `src/presentation/features/meta/meta.css` (nuevo)
- `src/presentation/features/meta/MetaView.test.tsx` (nuevo)
- `e2e/apx-07-meta-local.spec.ts` (nuevo)
- Este documento.
- `docs/avance-apx-07-resultados-local-2026-12-28.md` (enlace de continuidad)
- `docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md` (estado local de APX-07)
- Capturas nuevas: `output/evidence/apx-07-meta-{escritorio,trazabilidad-escritorio,movil,error-movil,vacio-movil,asesor-movil}-local-2026-12-28.png`.

Los archivos de preparación bajo `tmp/apx07-meta/` no son entregables. Se conservan aparte los cambios locales ajenos que ya existían. La publicación en GitHub se autorizó después de cerrar esta validación local; se registra en la bitácora del día.

## Actualización: dealer único por cuenta

Por corrección del usuario, Meta abre directamente el único dealer de la cuenta y ya no presenta selector. El escenario temporal se crea dentro del dealer permanente, con IDs y títulos únicos; el dealer ajeno temporal no recibe membresías QA. Se conservan las cuentas, sus contraseñas, sesiones anteriores y datos demo. La regla se aplica también en backend, invitaciones y PostgreSQL; ver [validación y archivos](avance-cuenta-dealer-unico-local-2026-12-28.md).
