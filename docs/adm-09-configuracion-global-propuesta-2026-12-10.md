# ADM-09 — Propuesta de alcance para Configuración global

**Fecha:** 10 de diciembre de 2026
**Estado:** alcance local aprobado por el usuario el 10 de diciembre de 2026.
**Entorno:** solo local.

## Hallazgos verificados

- El backend expone lectura global de salud, usuarios y auditoría; la configuración existente se consulta por dealer. No hay rutas CRUD para ajustes globales de plataforma.
- La configuración operativa del backend se carga desde variables de entorno al iniciar el proceso. Incluye URLs de infraestructura, secretos, credenciales de proveedores, banderas de workers y parámetros de ejecución. Algunos valores locales están bloqueados explícitamente en `production`.
- La configuración CAPI ya separa credenciales por tenant; el nombre de evento es global. No hay una pantalla de configuración global para esos valores.
- El acceso administrativo actual distingue `admin` global de cuentas dealer, sin permisos granulares por ajuste.
- `admin_audit_events` admite la categoría `settings` y tiene protección append-only. Registra actor, acción, resultado, resumen y referencia, pero no guarda valores anteriores/nuevos estructurados. El helper actual de escritura solo registra resultados exitosos.

## Alcance recomendado

1. **Ahora:** no hay ajustes globales editables identificados que deban exponerse en el panel. Mantener Configuración como pantalla informativa. La salud permanece en su vista de solo lectura.
2. **Fuera de Configuración:** secretos, URLs, llaves, credenciales OAuth/CAPI, selección de proveedores y banderas de despliegue/workers. Permanecen en la configuración operativa del entorno. Los ajustes vinculados a un dealer permanecen en la configuración de ese dealer.
3. **Futuro elegible:** un parámetro global no secreto, con efecto en tiempo de ejecución y necesidad operativa demostrada. Debe entrar mediante una lista permitida, con tipo/rango definidos, valor por defecto, validación y estrategia de recuperación.
4. Valores globales con excepciones por dealer pertenecen al diseño de políticas/overrides de ADM-11, no a este paquete.

## Responsable y autorización propuestos

- Un administrador global (`account_type=admin`) puede modificar únicamente los parámetros incluidos en la lista permitida, después de que Producto apruebe el catálogo y Seguridad confirme el modelo de autorización.
- Producto mantiene la definición, valores válidos e impacto funcional de cada parámetro; Plataforma mantiene el servicio, controles de persistencia y recuperación. Se deben asignar responsables nominales antes de habilitar cambios.
- Las cuentas dealer no acceden a configuración global. Los roles finos o cuentas de soporte quedan en ADM-12.

## Auditoría y reversión requeridas antes de escribir

- Guardar el cambio y su evento de auditoría en una transacción; identificar actor, clave, versión previa/nueva, fecha, resultado y `reference_id` correlacionable.
- Guardar valores anteriores/nuevos solo para parámetros no secretos. Para cualquier secreto, auditar únicamente que hubo rotación y su resultado, sin persistir el valor ni su huella reutilizable.
- Registrar también rechazos de validación y fallos de persistencia sin exponer payloads sensibles. El helper actual de auditoría deberá ampliarse para cubrir resultados fallidos.
- Usar versiones y conservar el valor anterior para revertirlo; mostrar vista previa del impacto y validar el valor antes de persistirlo.
- Mantener el registro append-only existente; no permitir editar o eliminar eventos de auditoría.

## Decisión aprobada para la fase local

- El catálogo editable global queda vacío en esta fase local.
- La vista Configuración explica el alcance y permanece sin controles de cambio.
- La operación de plataforma queda en el entorno local; secretos y credenciales no se muestran en la interfaz.
- La configuración por dealer se consulta por separado; Configuración muestra la lista de dealers para abrir su ficha y cargar la vista existente de estado e integraciones. Salud conserva su vista de solo lectura.

## Requisitos para incorporar un ajuste futuro

Cuando exista un parámetro concreto, definir su clave, propósito, valor por defecto, rango, efecto en runtime, responsable nominal, autorización, auditoría y reversión antes de añadirlo. Los registros deben omitir valores secretos y capturar cambios fallidos. Los roles finos siguen ligados a ADM-12.

La aplicación local no añade rutas backend, tablas, controles de escritura ni variables de entorno. La pantalla de Configuración usa el directorio existente y delega la lectura al endpoint seguro de configuración por dealer.
