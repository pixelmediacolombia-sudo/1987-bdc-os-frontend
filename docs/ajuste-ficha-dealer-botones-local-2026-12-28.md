# Ficha del dealer · botones compactos en local

Fecha: 28 de diciembre de 2026. Corrección visual posterior a los commits APX-G01 backend `9a8589635dc0261733ff4945a194f52e270f1c9a` y frontend `12d8050d676dde2f39de3790949007700fd026ef`. El usuario pidió que los botones no ocuparan todo el ancho y prefirió situarlos a un lado. Tras revisar la corrección, autorizó crear un Conventional Commit local y cerrar las tareas del día. **Sin push ni despliegue.**

## Distribución aplicada

- **Guardar nombre** y **Enviar invitación** usan el ancho de su contenido, alineados al inicio del formulario.
- **Cerrar ficha** y **Eliminar dealer** se agrupan al pie, alineados a la izquierda, con separación y ajuste a otra fila cuando el espacio es insuficiente. Eliminar conserva su tratamiento de advertencia y su confirmación previa.
- **OAuth no configurado** pasa de botón deshabilitado de ancho completo a estado informativo compacto. Conserva el texto explicativo y no inicia ninguna conexión. Cuando OAuth está configurado, el enlace Conectar/Reconectar con Meta conserva su destino y también ocupa solo su contenido.
- Se mantiene el ancho uniforme de las cuatro pestañas de la ficha. Los controles afectados conservan al menos 44 px de alto y foco visible; el estado informativo no es un control interactivo.

## Validación y datos conservados

Frontend reconstruido y recreado antes de comprobarlo en Chrome. Build correcto; pruebas dirigidas de `DealerDetails`, `DealerConfigurationPanel` y `DealerDirectory`: **7/7**. Se adapta la prueba existente de OAuth para comprobar el estado informativo y la ausencia del antiguo botón. No se añade una prueba permanente para las dimensiones CSS.

Chrome real: **2/2 recorridos**. Se prueban 1440 y 390 px en ES/EN, más 320 px en ES, con 22 mediciones de controles. Se verifican ancho menor que el bloque, ajuste dentro del panel, altura táctil, cierre de ficha, apertura/cancelación de eliminar, foco, hover y ausencia de desbordamiento de página. Un segundo recorrido registra en pantalla el estado OAuth completo en escritorio y móvil. Lint sin errores y 81 advertencias existentes.

QA utiliza **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test** como identidades permanentes y el administrador global existente para su ficha exclusiva. No se crean cuentas alternativas, se cambian contraseñas ni se modifican sus casos. La huella de cuentas, membresías y registros operativos antes/después coincide. Solo se elimina por identificador exacto la sesión temporal del administrador creada para cada recorrido; las sesiones anteriores permanecen.

No se guarda el nombre del dealer, envían invitaciones, eliminan dealers ni activan conexiones/simulaciones desde estas pruebas de Chrome. El caso OAuth habilitado se comprueba mediante una respuesta GET controlada en el navegador; no representa una conexión real configurada ni ejecutada. Las pruebas unitarias validan los callbacks con dobles, sin operaciones externas.

## Archivos modificados

**Backend:** ninguno en esta corrección. El commit APX-G01 existente no cambia.

**Frontend: cuatro archivos.**

| Archivo | Cambio |
| --- | --- |
| [DealerDetails.tsx](../src/presentation/features/admin/DealerDetails.tsx) | Agrupación de Cerrar ficha y Eliminar dealer al pie. |
| [dealer-reporting.css](../src/presentation/features/admin/dealer-reporting.css) | Ancho según contenido, alineación izquierda, separación y ajuste responsive. |
| [DealerConfigurationPanel.tsx](../src/presentation/features/admin/DealerConfigurationPanel.tsx) | Estado informativo OAuth sin configurar. |
| [DealerConfigurationPanel.test.tsx](../src/presentation/features/admin/DealerConfigurationPanel.test.tsx) | Adaptación del caso existente al estado informativo. |

**Documentación:** este informe nuevo y [bitácora](bitacora-hgs-crm-2026-12-28.md). Las modificaciones anteriores de otros archivos permanecen fuera de este ajuste.

## Capturas Chrome y evidencia local

Se conservan **21 PNG** de este ajuste y [22 mediciones](../output/evidence/apx-g01-botones-mediciones-local-2026-12-28.json). Todo permanece exclusivamente en local, incluidos los recorridos visuales temporales bajo `tmp/apxg01/`. No se publican capturas, JSON, credenciales o temporales.

| Vista | Escritorio | Móvil |
| --- | --- | --- |
| Guardar nombre | [1440 px](../output/evidence/apx-g01-botones-nombre-es-1440-local-2026-12-28.png) | [390 px](../output/evidence/apx-g01-botones-nombre-es-390-local-2026-12-28.png) · [320 px](../output/evidence/apx-g01-botones-nombre-es-320-local-2026-12-28.png) |
| Invitación, cierre y eliminar | [1440 px](../output/evidence/apx-g01-botones-pie-es-1440-local-2026-12-28.png) | [390 px](../output/evidence/apx-g01-botones-pie-es-390-local-2026-12-28.png) · [320 px](../output/evidence/apx-g01-botones-pie-es-320-local-2026-12-28.png) |
| OAuth informativo | [1440 px](../output/evidence/apx-g01-botones-meta-detalle-es-1440-local-2026-12-28.png) | [390 px](../output/evidence/apx-g01-botones-meta-detalle-es-390-local-2026-12-28.png) |
| Conectar con Meta, GET controlado | [1440 px](../output/evidence/apx-g01-botones-conectar-controlado-1440-local-2026-12-28.png) | [390 px](../output/evidence/apx-g01-botones-conectar-controlado-390-local-2026-12-28.png) |

[Foco visible](../output/evidence/apx-g01-botones-foco-local-2026-12-28.png) · [Hover](../output/evidence/apx-g01-botones-hover-local-2026-12-28.png). Las capturas `apx-g01-botones-*-en-*` corresponden a la interfaz EN; no se traducen ni modifican mensajes o contenido del dealer.

La comprobación se realizó en Chrome con ventanas emuladas, no en un teléfono físico ni en producción. Los commits anteriores permanecen intactos y no se realiza push ni despliegue.

## Commit autorizado y cierre del día

El usuario aceptó dejar la interfaz como está y autorizó el Conventional Commit `fix(admin): compact dealer profile actions`. Se incluyen los cuatro archivos frontend y los dos documentos de este informe. El SHA se confirma después de crear el commit. No se cambia código validado para preparar el cierre ni se necesita una nueva reconstrucción por actualizar solamente estos documentos.

Se conservan **qa.meta.gestor@hgs.test**, **qa.meta.asesor@hgs.test**, el administrador global existente y todos sus casos visibles. El backend sigue en `9a8589635dc0261733ff4945a194f52e270f1c9a`, sin cambios nuevos. Las tareas se pausan por hoy. Quedan pendientes la elección del dealer real de GHL, su inventario/exportación, la importación operativa APX-G02 y validación productiva; este cierre no inicia ninguna de ellas.
