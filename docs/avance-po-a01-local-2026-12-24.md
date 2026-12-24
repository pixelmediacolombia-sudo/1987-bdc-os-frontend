# PO-A01: validación local de acceso y aislamiento, 24 de diciembre de 2026

## Mapa de acceso revisado en código

| Función | Asesor asignado | Asesor sin asignación | Gestor del dealer | Administrador global |
| --- | --- | --- | --- | --- |
| Inicio y Bandeja | Consulta sus conversaciones; puede abrir detalle y responder en la asignada. | No recibe ni abre la conversación ajena al filtrar la lista o pedir su ID. | Consulta y reasigna dentro de su dealer a asesores activos de ese dealer. | Las rutas de dealer exigen cuenta de dealer; su espacio de administración es distinto. |
| Propuesta SofIA de QA-018 | Genera selección de inventario solo para conversación abierta asignada; el envío humano vuelve a revalidar VIN, precio y versión. | La búsqueda directa de borrador no encuentra la conversación. | Puede generar y revisar dentro de su dealer. | Sin acceso a esta ruta de dealer. |
| Inventario | Consulta y revalida unidades vigentes del dealer. | Puede consultar inventario general del dealer; no accede al detalle de QA-018 por eso. | Además importa lotes e interrumpe fuentes solo en su dealer. | Sin acceso a estas rutas de dealer. |
| Demanda no cubierta | Registra, consulta y crea tarea solo desde sus conversaciones asignadas. | No registra ni ve demanda de una conversación ajena. | Consulta y actúa sobre demanda de su dealer. | Sin acceso a estas rutas de dealer. |
| Cohortes comerciales | Consulta solo filas de conversaciones asignadas; un filtro de otro asesor es rechazado. | No recibe filas de QA-018 si no tiene la asignación. | Consulta su dealer y puede filtrar por un asesor miembro del mismo. | Sin acceso al reporte detallado de dealer; los agregados administrativos son una vista separada. |

Las rutas revisadas usan sesión, membresía del dealer y contexto de tenant. Bandeja filtra tanto la lista como la consulta por ID, y la API de asignación comprueba que el destino sea un asesor activo del mismo dealer. No existe una exportación propia de cohortes en la interfaz actual; la API de consulta aplica el mismo filtro de dealer y asesor. La navegación de la aplicación usa secciones internas en lugar de rutas URL de detalle; la consulta por ID es el acceso directo relevante para Bandeja.

## Hueco corregido en la interfaz

El indicador `dealerRole` de la sesión representa el rol más alto del usuario entre sus membresías. Inventario lo usaba para mostrar la administración en todos los dealers de un usuario mixto. La vista ahora consulta `canEdit` de la política del dealer seleccionado, oculta la administración mientras llega la respuesta y al cambiar de dealer, y exige ese permiso antes de iniciar la importación o interrupción. El backend ya autorizaba ambas acciones por dealer.

La vista también descarta respuestas de inventario, revalidación e importación que llegan después de cambiar de dealer. Al seleccionar otro, limpia las unidades, el archivo pendiente y los avisos del dealer anterior.

## Verificación local

Se añadió un recorrido Chrome sintético de dos dealers: gestor en A y asesor en B, con respuestas tardías de inventario e importación A. Comprueba que B no ofrece administración ni muestra la unidad o el aviso de importación de A; al volver a A, aparece el control de gestor. Se guardaron las capturas `output/evidence/po-a01-asesor-dealer-b-{desktop,mobile}-qa-2026-12-24.png` y `output/evidence/po-a01-gestor-dealer-a-desktop-qa-2026-12-24.png`. También se guardaron `output/evidence/po-a01-qa018-propuesta-{desktop,mobile}-qa-2026-12-24.png` con la propuesta de QA-018 en Bandeja. Los nombres, permisos, conversación y unidades de las capturas son datos interceptados de QA, no dealers ni stock reales.

La prueba `src/features/identity/presentation/http/po-a01-access.local.e2e.test.ts` del backend usa PostgreSQL local y dos dealers sintéticos. Ejercita las rutas HTTP con gestor, asesor asignado, asesor sin asignación y administrador global. Verifica búsqueda y acceso por ID de QA-018, contacto, inventario por dealer, borrador SofIA, bloqueo del envío ajeno, demanda no cubierta, cohortes y reasignación dentro del dealer. La prueba pasó 1/1 después de reconstruir el contenedor. El generador y el emisor están simulados; se comprueba que una solicitud sin permiso no los invoque.

- Compilación frontend: aprobada.
- Chrome local sobre frontend Docker reconstruido: PO-A01, importación del gestor PO-I02, fotos y revalidación PO-I02, y propuesta QA-018 PO-S01, 4/4 aprobadas con Chrome y límite de 60 s.
- Pruebas unitarias frontend: 137/137 aprobadas en 32 archivos.
- Pruebas unitarias backend relacionadas con SofIA, política e inventario: 20/20 aprobadas en el contenedor reconstruido.
- Docker Compose: frontend y backend reconstruidos y recreados; ambos saludables al cierre de la validación.
- `npm run lint`: salida 0, con avisos del analizador en varias vistas; no se añadió una falla de lint.

## Seguimiento local: roles distintos entre dealers

La lista `/auth/contacts/dealers` devuelve ahora el rol de la membresía propia en cada dealer activo. Con el mismo usuario como gestor en A y asesor en B, la navegación conserva acceso a los módulos de gestor para A, pero SofIA, Automatizaciones y Configuración solo permiten elegir dealers donde es gestor. Oportunidades y Calendario permiten cambiar de dealer; muestran sus controles de gestor únicamente en A y descartan las respuestas tardías del dealer anterior. El menú lateral indica «Gestor y asesor según dealer» y usa «Varios dealers» como espacio de trabajo para no atribuir una pantalla al primer dealer por error.

La matriz PostgreSQL/API de PO-A01 se amplió con esa membresía mixta: comprueba los roles que recibe el frontend, la política de edición de A y B y que el usuario no puede reasignar en B. El recorrido Chrome `e2e/po-a01-mixed-roles.spec.ts` prueba el cambio A/B en Oportunidades y Calendario, el acceso de gestor a SofIA, Automatizaciones y Configuración solo en A, y el menú móvil. Se guardaron `output/evidence/po-a01-roles-mixtos-asesor-b-escritorio-qa-2026-12-24.png` y `output/evidence/po-a01-roles-mixtos-gestor-a-movil-qa-2026-12-24.png`. Son capturas con respuestas simuladas, sin datos ni mensajes reales.

- Frontend: compilación aprobada; 138/138 pruebas unitarias aprobadas en 32 archivos y 8/8 pruebas focalizadas tras el ajuste final de Calendario y Configuración. Chrome de roles mixtos y la regresión de inventario, propuesta y navegación aprobados sobre Docker reconstruido.
- Backend: prueba PostgreSQL/API PO-A01 1/1 aprobada sobre Docker reconstruido.

## Pendiente para el cierre de producción

La matriz local y las capturas usan datos sintéticos. Falta comprobar permisos y asignaciones de dealers reales en un entorno autorizado antes de declarar aceptación de producción. El rol global de la sesión sigue habilitando las entradas de navegación para usuarios gestores de al menos un dealer; cada vista de gestor filtra los dealers a los que realmente puede administrar y la API aplica el permiso por dealer.
