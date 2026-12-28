# APX-W01 · Hoy, BDC y Visitas responsive en local

Fecha: 28 de diciembre de 2026. Alcance: web responsive de las páginas 9–12 del PDF del PO, con la adaptación Raster y la identidad Apex existentes. La validación local no acredita producción, aceptación visual del PO ni una app instalable.

QA real exclusivamente con **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**, en **HGS Apex · DEMO QA permanente**, desde <http://localhost:4173>. Se conservan contraseñas, roles, dealer único, sesiones anteriores y demostraciones. Las contraseñas se consultan en `.env.qa.local` y no se incluyen en este documento ni en las capturas.

## Cambios

- **Hoy:** indicadores distribuidos en dos columnas en móvil; acciones adaptables, textos legibles y filas de prioridad con espacio para nombres largos. Se conservan los valores y la distinción entre leer un mensaje y responderlo.
- **BDC:** encabezado compacto al abrir una conversación, regreso a la bandeja, historial con scroll y foco de teclado, y editor dentro del espacio disponible. La altura se actualiza con `visualViewport`; solo el hilo abierto ocupa la ventana. El borrador se conserva al desplazar el historial y redimensionar. La asignación sigue bloqueada para el asesor.
- **Visitas:** controles de fecha, estado y evidencia con tamaños táctiles; texto y referencias largas legibles. El calendario semanal y sus encabezados comparten el mismo desplazamiento horizontal. Al mostrar la semana, esta aparece antes del resumen diario. Formularios de citas y disponibilidad ajustados a la ventana, con acceso al botón de guardar mediante scroll.
- Se adapta el ancho mínimo al espacio útil cuando Chrome muestra barras nativas. La comprobación de desbordamiento compara el contenido con `document.documentElement.clientWidth`, incluyendo la ventana de 320 px y sus diálogos.
- Se preserva la separación entre cita, llegada manual pendiente de verificar y folio DMS pendiente de conciliación. No se convierte una cita atendida en llegada o venta verificada.

No se cambian endpoints, esquema de base de datos, reglas de negocio ni límites del backend. El detalle actual entrega los **diez mensajes más recientes** por conversación; este ajuste conserva ese contrato y no agrega paginación del historial anterior.

## Validación

| Comprobación | Resultado |
| --- | --- |
| Build TypeScript/Vite dentro de Docker | Aprobado; permanece el aviso de bundle mayor de 500 kB. |
| Suite unitaria frontend | **176/176**, 39 archivos. |
| Regresión de Visitas tras el ajuste | **3/3**. |
| Chrome con QA real y backend/PostgreSQL locales | **1/1** recorrido combinado de gestor y asesor. |
| Chrome con respuestas controladas: navegación por rol, Hoy y filtros/paginación de Bandeja | **5/5**. No crea cuentas en la base de datos. |
| Lint | Código 0; conserva las 81 advertencias existentes. |
| Docker | Frontend reconstruido y recreado después de cada lote de código; seis servicios saludables al cierre. Backend sin cambios de código. |

El recorrido con QA real cubre 320×844, 390×844, 768×844 y 1440×844, además de 390×560 y 844×390 para el editor. Comprueba ausencia de desbordamiento horizontal de la página, acceso Hoy → conversación, espera aproximada de 50 minutos desde el primer mensaje sin respuesta, scroll con teclado, borrador conservado, filtros de rol y sesión conservada al recargar.

También comprueba error HTTP 503 de agenda y reintento (única respuesta simulada del recorrido real), agenda sin citas, disponibilidad en 320 px, creación de cita desde el asesor, reprogramación, cancelación y persistencia. El asesor no ve ni modifica la cita privada del gestor. Los encabezados de la semana permanecen alineados con sus columnas al desplazarse y se puede alcanzar el domingo.

Se usa Google Chrome instalado, en modo automatizado. Las dimensiones reducidas comprueban el espacio disponible; **no sustituyen una prueba con el teclado en pantalla de un teléfono real (iOS o Android)**. No se enviaron mensajes, no se solicitó generación de IA, no se publicaron workflows ni se contactaron proveedores reales.

## Conservación de QA y limpieza

Los casos de volumen usan registros temporales identificados dentro del dealer QA y un dealer ajeno temporal sin membresías QA. Se eliminan solamente los IDs y tokens creados por la prueba. La auditoría posterior comprueba cero contactos/dealers temporales y conserva las dos tareas permanentes abiertas, el agente apagado y el workflow v1 sin publicar de APX-08.

Corrección solicitada después de la entrega: **mantener los casos de prueba visibles en los mismos perfiles**. Se conserva una demostración permanente **APX-W01 QA-018 · caso móvil** con contacto, conversación de 38 mensajes, dos oportunidades y tres citas. Las capturas anteriores de volumen corresponden a registros aislados ya limpiados; las nuevas capturas `apx-w01-demo-permanente-*` muestran los datos que siguen disponibles en el navegador.

Para revisar directamente, entrar con **qa.meta.gestor@hgs.test** o **qa.meta.asesor@hgs.test**, abrir **Bandeja → APX-W01 QA-018 · caso móvil** y **Visitas → 28/12/2026**. El asesor ve sus dos citas y conserva sus restricciones; la tercera cita pertenece al gestor. La preparación idempotente no borra ni reinicia datos o modificaciones manuales. [Regla y procedimiento permanentes](qa-cuentas-permanentes.md).

La comprobación Chrome de esta demostración quedó aprobada **1/1** para ambos perfiles, y el recorrido responsive volvió a aprobar **1/1** con los datos permanentes presentes. La decisión posterior de reservar Reportes/Resultados y Meta al gestor y al administrador global tiene su [propio cambio y pruebas](ajuste-reportes-meta-roles-local-2026-12-28.md); no elimina los datos de trabajo del asesor.

## Archivos de esta tarea

**Backend:** ningún archivo modificado. Se reutilizan los servicios locales y la fixture existente; no se requiere migración ni nuevo build del backend.

**Frontend — código y prueba:**

- [App.tsx](../src/presentation/app/App.tsx): carga de los estilos responsive.
- [AppShell.tsx](../src/presentation/layouts/AppShell.tsx): altura de la ventana visual.
- [InboxView.tsx](../src/presentation/features/inbox/InboxView.tsx): estado de detalle, regreso y región accesible del historial.
- [CalendarView.tsx](../src/presentation/features/calendar/CalendarView.tsx): encabezados y semana dentro del mismo scroll.
- [apx-responsive.css](../src/presentation/styles/apx-responsive.css): estilos nuevos para Hoy, BDC y Visitas.
- [apx-w01-responsive-local.spec.ts](../e2e/apx-w01-responsive-local.spec.ts): recorrido Chrome real con las cuentas permanentes y limpieza acotada.
- [seed-apx-w01-qa.cjs](../scripts/seed-apx-w01-qa.cjs): demostración permanente reutilizable, solo en la base local.
- [apx-w01-permanent-demo-local.spec.ts](../e2e/apx-w01-permanent-demo-local.spec.ts): revisión en ambos perfiles sin eliminar datos demo.

**Frontend — documentación:** este informe, [bitácora](bitacora-hgs-crm-2026-12-28.md), [backlog Apex](backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md) y [reglas QA permanentes](qa-cuentas-permanentes.md).

Los archivos temporales de trabajo, credenciales, cambios ajenos anteriores y PDF eliminados preexistentes quedan fuera de la entrega. Las ocho capturas regeneradas por la regresión de Hoy/Bandeja se guardan con prefijo `apx-w01-regresion-`; se conservaron las imágenes históricas originales.

## Capturas de Chrome

La evidencia `apx-w01-manager-*` y `apx-w01-advisor-*` usa las cuentas QA reales y datos locales. `apx-w01-regresion-*` corresponde a escenarios con respuestas controladas, sin métricas ni cuentas productivas.

- [Hoy · gestor en 390 px](../output/evidence/apx-w01-manager-hoy-390-local-2026-12-28.png)
- [BDC · asesor en 390 px](../output/evidence/apx-w01-advisor-bdc-hilo-390-local-2026-12-28.png)
- [BDC · espacio reducido](../output/evidence/apx-w01-advisor-bdc-viewport-teclado-local-2026-12-28.png)
- [Visitas · asesor en 390 px](../output/evidence/apx-w01-advisor-visitas-390-local-2026-12-28.png)
- [Semana · gestor en 320 px](../output/evidence/apx-w01-manager-semana-320-local-2026-12-28.png)
- [Hoy · escritorio](../output/evidence/apx-w01-manager-hoy-1440-local-2026-12-28.png)

Al cerrar las pruebas, antes de la autorización posterior del usuario, APX-W01 seguía sin commit ni push. La base publicada anterior era frontend `abb60d2` y backend `6f2762d`. La [bitácora](bitacora-hgs-crm-2026-12-28.md) registra la preparación de la publicación autorizada; esta no acredita despliegue ni validación productiva.

## Inventario completo de capturas

44 archivos PNG generados para esta tarea: 36 del recorrido QA real y 8 de regresión con respuestas controladas.

- [apx-w01-advisor-bdc-hilo-390-local-2026-12-28.png](../output/evidence/apx-w01-advisor-bdc-hilo-390-local-2026-12-28.png)
- [apx-w01-advisor-bdc-horizontal-local-2026-12-28.png](../output/evidence/apx-w01-advisor-bdc-horizontal-local-2026-12-28.png)
- [apx-w01-advisor-bdc-viewport-teclado-local-2026-12-28.png](../output/evidence/apx-w01-advisor-bdc-viewport-teclado-local-2026-12-28.png)
- [apx-w01-advisor-hoy-390-local-2026-12-28.png](../output/evidence/apx-w01-advisor-hoy-390-local-2026-12-28.png)
- [apx-w01-advisor-nueva-cita-390-local-2026-12-28.png](../output/evidence/apx-w01-advisor-nueva-cita-390-local-2026-12-28.png)
- [apx-w01-advisor-semana-390-local-2026-12-28.png](../output/evidence/apx-w01-advisor-semana-390-local-2026-12-28.png)
- [apx-w01-advisor-visita-creada-reprogramada-local-2026-12-28.png](../output/evidence/apx-w01-advisor-visita-creada-reprogramada-local-2026-12-28.png)
- [apx-w01-advisor-visitas-390-local-2026-12-28.png](../output/evidence/apx-w01-advisor-visitas-390-local-2026-12-28.png)
- [apx-w01-advisor-visitas-sin-citas-local-2026-12-28.png](../output/evidence/apx-w01-advisor-visitas-sin-citas-local-2026-12-28.png)
- [apx-w01-demo-permanente-advisor-bdc-2026-12-28.png](../output/evidence/apx-w01-demo-permanente-advisor-bdc-2026-12-28.png)
- [apx-w01-demo-permanente-advisor-hoy-2026-12-28.png](../output/evidence/apx-w01-demo-permanente-advisor-hoy-2026-12-28.png)
- [apx-w01-demo-permanente-advisor-visitas-2026-12-28.png](../output/evidence/apx-w01-demo-permanente-advisor-visitas-2026-12-28.png)
- [apx-w01-demo-permanente-manager-bdc-2026-12-28.png](../output/evidence/apx-w01-demo-permanente-manager-bdc-2026-12-28.png)
- [apx-w01-demo-permanente-manager-hoy-2026-12-28.png](../output/evidence/apx-w01-demo-permanente-manager-hoy-2026-12-28.png)
- [apx-w01-demo-permanente-manager-visitas-2026-12-28.png](../output/evidence/apx-w01-demo-permanente-manager-visitas-2026-12-28.png)
- [apx-w01-manager-bdc-hilo-1440-local-2026-12-28.png](../output/evidence/apx-w01-manager-bdc-hilo-1440-local-2026-12-28.png)
- [apx-w01-manager-bdc-hilo-320-local-2026-12-28.png](../output/evidence/apx-w01-manager-bdc-hilo-320-local-2026-12-28.png)
- [apx-w01-manager-bdc-hilo-390-local-2026-12-28.png](../output/evidence/apx-w01-manager-bdc-hilo-390-local-2026-12-28.png)
- [apx-w01-manager-bdc-hilo-768-local-2026-12-28.png](../output/evidence/apx-w01-manager-bdc-hilo-768-local-2026-12-28.png)
- [apx-w01-manager-disponibilidad-320-local-2026-12-28.png](../output/evidence/apx-w01-manager-disponibilidad-320-local-2026-12-28.png)
- [apx-w01-manager-hoy-1440-local-2026-12-28.png](../output/evidence/apx-w01-manager-hoy-1440-local-2026-12-28.png)
- [apx-w01-manager-hoy-320-local-2026-12-28.png](../output/evidence/apx-w01-manager-hoy-320-local-2026-12-28.png)
- [apx-w01-manager-hoy-390-local-2026-12-28.png](../output/evidence/apx-w01-manager-hoy-390-local-2026-12-28.png)
- [apx-w01-manager-hoy-768-local-2026-12-28.png](../output/evidence/apx-w01-manager-hoy-768-local-2026-12-28.png)
- [apx-w01-manager-nueva-cita-1440-local-2026-12-28.png](../output/evidence/apx-w01-manager-nueva-cita-1440-local-2026-12-28.png)
- [apx-w01-manager-nueva-cita-320-local-2026-12-28.png](../output/evidence/apx-w01-manager-nueva-cita-320-local-2026-12-28.png)
- [apx-w01-manager-nueva-cita-390-local-2026-12-28.png](../output/evidence/apx-w01-manager-nueva-cita-390-local-2026-12-28.png)
- [apx-w01-manager-nueva-cita-768-local-2026-12-28.png](../output/evidence/apx-w01-manager-nueva-cita-768-local-2026-12-28.png)
- [apx-w01-manager-semana-320-local-2026-12-28.png](../output/evidence/apx-w01-manager-semana-320-local-2026-12-28.png)
- [apx-w01-manager-semana-390-local-2026-12-28.png](../output/evidence/apx-w01-manager-semana-390-local-2026-12-28.png)
- [apx-w01-manager-semana-768-local-2026-12-28.png](../output/evidence/apx-w01-manager-semana-768-local-2026-12-28.png)
- [apx-w01-manager-visitas-1440-local-2026-12-28.png](../output/evidence/apx-w01-manager-visitas-1440-local-2026-12-28.png)
- [apx-w01-manager-visitas-320-local-2026-12-28.png](../output/evidence/apx-w01-manager-visitas-320-local-2026-12-28.png)
- [apx-w01-manager-visitas-390-local-2026-12-28.png](../output/evidence/apx-w01-manager-visitas-390-local-2026-12-28.png)
- [apx-w01-manager-visitas-768-local-2026-12-28.png](../output/evidence/apx-w01-manager-visitas-768-local-2026-12-28.png)
- [apx-w01-manager-visitas-error-320-local-2026-12-28.png](../output/evidence/apx-w01-manager-visitas-error-320-local-2026-12-28.png)
- [apx-w01-regresion-bandeja-busqueda-completa-movil-qa-2026-12-28.png](../output/evidence/apx-w01-regresion-bandeja-busqueda-completa-movil-qa-2026-12-28.png)
- [apx-w01-regresion-hoy-actualizado-escritorio-qa-2026-12-28.png](../output/evidence/apx-w01-regresion-hoy-actualizado-escritorio-qa-2026-12-28.png)
- [apx-w01-regresion-hoy-actualizado-movil-qa-2026-12-28.png](../output/evidence/apx-w01-regresion-hoy-actualizado-movil-qa-2026-12-28.png)
- [apx-w01-regresion-hoy-busqueda-acotada-escritorio-qa-2026-12-28.png](../output/evidence/apx-w01-regresion-hoy-busqueda-acotada-escritorio-qa-2026-12-28.png)
- [apx-w01-regresion-hoy-busqueda-acotada-movil-qa-2026-12-28.png](../output/evidence/apx-w01-regresion-hoy-busqueda-acotada-movil-qa-2026-12-28.png)
- [apx-w01-regresion-hoy-ocho-pendientes-corregido-qa-2026-12-28.png](../output/evidence/apx-w01-regresion-hoy-ocho-pendientes-corregido-qa-2026-12-28.png)
- [apx-w01-regresion-hoy-ocho-pendientes-desplazado-qa-2026-12-28.png](../output/evidence/apx-w01-regresion-hoy-ocho-pendientes-desplazado-qa-2026-12-28.png)
- [apx-w01-regresion-hoy-pendientes-escritorio-qa-2026-12-28.png](../output/evidence/apx-w01-regresion-hoy-pendientes-escritorio-qa-2026-12-28.png)
