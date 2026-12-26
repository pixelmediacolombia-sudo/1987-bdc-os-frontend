# HGS CRM · bitácora del 26 de diciembre de 2026

**Alcance:** APX-05 y APX-06 en HGS Apex local. Esta bitácora registra pruebas con datos sintéticos; no acredita aceptación visual del PO, conexiones a proveedores ni pruebas de producción.

## Trabajo realizado

1. **APX-05, Hoy y BDC.** Se comprobó QA-018 con PostgreSQL local y Chrome: 50 minutos desde la primera pregunta, insistencia sin reiniciar el reloj, lectura y reasignación sin cerrar el pendiente, asesor ajeno sin acceso, historial y editor en escritorio/móvil, filtros y borrador SofIA sin autoenvío. Se verificó la limpieza de los fixtures. El detalle y el límite de la prueba empaquetada están en [validación APX-05](validacion-apx-05-qa018-local-2026-12-26.md). Su código ya estaba en `origin/main` al iniciar el trabajo de APX-06.
2. **APX-06, inventario.** Las fichas visibles exigen fuente y prueba vigentes; una oferta obsoleta o inconsistente no se presenta. La vista informa fallos y recuperación de la fuente. Se añadieron avisos de cambio de precio o desaparición entre consultas del mismo dealer, sin inferir bajas de una respuesta truncada. Los avisos son de sesión; no se implementó una tarea BDC persistente.
3. **APX-06, Visitas.** Se conservó la agenda bajo el nombre Visitas, con reprogramación y uso móvil. Una cita nueva o existente puede vincularse a un VIN confirmado; el backend vuelve a comprobar dealer y vigencia. Se persistieron llegada manual y folio DMS declarado como hechos separados, con fecha y procedencia. Ambos se muestran pendientes de verificación o conciliación; el estado `completed` de la cita no los acredita. Hay auditoría, rechazo de acceso ajeno y de folios duplicados.
4. **Diseño y evidencia.** Se revisaron capturas de Inventario y Visitas en Chrome de escritorio y móvil. La comparación visual definitiva se dejó a la respuesta del PO, según lo acordado.

## Validación local

- Frontend: build correcto, suite completa 143/143 antes del último control para vincular VIN a citas existentes; después de ese control pasaron build, pruebas de calendario 3/3 y Chrome APX-06. Lint terminó sin errores, con advertencias React preexistentes.
- Backend: typecheck/build correctos y prueba HTTP con PostgreSQL y dos dealers sintéticos aprobada. Cubrió VIN vigente, persistencia de llegada y folio, duplicados, cambio de VIN bloqueado tras venta y aislamiento entre dealers.
- Ambos contenedores se reconstruyeron y recrearon después de los cambios y quedaron saludables. No se enviaron mensajes ni señales a Meta, GHL o clientes.

## Estado y continuidad

- **APX-05:** sin otro criterio funcional local identificado. Pruebas con datos y proveedores autorizados en producción y aprobación visual del PO pendientes.
- **APX-06:** alcance local implementado y probado. D-02 sigue abierto para la fuente que verifica check-in y venta y su conciliación con DMS; D-03 sigue abierto para el contrato y fuente real de inventario. Las pruebas con datos/proveedores reales se harán en producción. Una alerta BDC persistente por cambios de inventario sería una ampliación y no se declara como criterio local pendiente de APX-06.
- **Entrega:** [detalle APX-06](avance-apx-06-local-2026-12-26.md), [backlog Apex](backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md), [decisiones del PO](backlog-po-inteligencia-comercial-hgs-crm-2026-12-18.md) y [plan de producción](backlog-produccion-meta-y-validacion-hgs-crm-2026-12-18.md). Los archivos ajenos ya modificados en los repositorios se excluyen de los commits de hoy.
