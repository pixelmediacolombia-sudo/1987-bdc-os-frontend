# HGS Apex: cuentas permanentes para QA

## APX-G09 · formularios y páginas · 30 de diciembre de 2026

Se reutilizan el administrador global, `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test` sin cambiar
contraseñas, pertenencia al dealer ni datos anteriores. El administrador realiza los ensayos y el
gestor consulta su único dealer. El asesor conserva su operación diaria sin herramientas de migración.

- Administrador: **Dealers → HGS Apex · DEMO QA permanente → Formularios y páginas**.
- Gestor: **Configuración → Respaldo GHL → Formularios y páginas → Ver inventario**.

La demostración permanente **APX-G09 QA · formularios y páginas** contiene dos formularios y una página
con URLs reservadas `.invalid`. Sus dos capturas crean contactos sintéticos distintos, conservan
campos originales, origen, consentimiento de tratamiento y la elección de marketing. Una captura
rechaza marketing y la otra lo acepta solo como evidencia QA. El consentimiento global del contacto
queda `unknown`; no se fusiona con contactos existentes, ni se crean conversaciones o comunicaciones.

El administrador puede cargar un inventario JSON QA o preparar el ejemplo, validar el mapeo,
confirmar su registro y ensayar capturas. Preparar la alternativa exige cubrir todos los activos
en uso. La selección local y su retorno tienen versión, motivo e historial; no publican páginas,
redirigen tráfico ni cambian GHL real. Las capturas y consentimientos se conservan tras el retorno.

Preparación aditiva: `node scripts/seed-apx-g09-qa.cjs`. Revisión sin escritura:
`node scripts/seed-apx-g09-qa.cjs --check`. Repetir la preparación conserva el inventario existente
y los cambios manuales. Los ensayos propios temporales usan otro origen y se limpian por su ID exacto.

[Alcance, comprobaciones y archivos APX-G09](avance-apx-g09-formularios-paginas-local-2026-12-30.md).

## APX-G08 · CAPI y reportes · 30 de diciembre de 2026

Meta, sus reportes y las herramientas de señal comercial corresponden exclusivamente al gestor
de su dealer y al administrador global. Esto incluye consultar/comparar señales dentro de la
bandeja y preparar emisores. El asesor conserva su calificación comercial y operación diaria;
no accede a las herramientas CAPI por interfaz ni API.

Se conservan `qa.meta.gestor@hgs.test`, `qa.meta.asesor@hgs.test`, el administrador global existente,
el dealer, las contraseñas y las sesiones anteriores. No se crean identidades nuevas en la base
de la aplicación. Las pruebas de integración aisladas usan únicamente datos desechables propios.

Para revisar con el gestor: abrir **Meta → Conciliación de señales** y seleccionar la oportunidad
**APX-G08 QA-018 · alternativa al anuncio B**. El administrador abre **Dealers → HGS Apex · DEMO QA
permanente → Meta**; al final de esa vista también puede preparar la selección de emisor.
El gestor también tiene la preparación en **Meta → Emisor de señal comercial** y conserva
**Configuración → Conexión con Meta**.

### Conciliación operativa y retorno local

En **Meta → Emisor de señal comercial**, seleccionar **Instagram** y pulsar **Consultar pendientes**
y **Consultar historial de selección**. El administrador sigue **Dealers → HGS Apex · DEMO QA
permanente → Meta** y usa esos mismos controles. El asesor no tiene acceso a estas herramientas.

El caso **APX-G08 QA · conciliación local** agrega dos señales sintéticas, congeladas sin reintentos,
y tres revisiones con referencia `qa:`. El historial conserva una preparación GHL y su retorno a la
ausencia original de selección en Instagram. La selección WhatsApp GHL v2 se conserva. Los envíos
siguen desactivados; las revisiones QA no acreditan entrega real ni acuse de proveedor.

La revisión exige motivo, referencia y confirmación. Un resultado real incierto solo permite
**Mantener en revisión**. Preparar o restaurar selección vuelve a comprobar pendientes y versión;
una selección posterior no se sobrescribe con un retorno antiguo.

Preparación aditiva: `node scripts/seed-apx-g08-operations-qa.cjs`. Auditoría sin escritura:
`node scripts/seed-apx-g08-operations-qa.cjs --check`. Repetirlo conserva los cambios manuales del caso
existente; no reinicia revisiones, cuentas ni configuración.

[Cierre de comprobaciones e inventario actualizado](cierre-apx-g08-comprobaciones-locales-2026-12-30.md).

La demostración agrega un contacto y conversación con dos mensajes entrantes sintéticos de los
anuncios A/B, tres oportunidades/señales y dos citas del **30/12/2026**. La señal principal conserva
el anuncio B y su VIN con referencia QA. Una cita registra solo llegada; otra usa un VIN diferente
y un folio sintético. Los otros dos estados permiten revisar un resultado incierto y una referencia
de acuse QA. Ninguno acredita entrega real, conversión Meta o venta conciliada con DMS.

Preparación aditiva: `node scripts/seed-apx-g08-qa.cjs`. Comprobación sin escritura:
`node scripts/seed-apx-g08-qa.cjs --check`. Auditoría de roles, membresías y ausencia de efectos:
`node scripts/audit-apx-g08-qa.cjs`. No se reinician cambios manuales ni se limpian estos casos.
Los envíos comerciales continúan desactivados y las citas se crean sin recordatorios.

[Avance, validación e inventario completo de archivos](avance-apx-g08-capi-reportes-local-2026-12-30.md).

Instrucción permanente del usuario, confirmada el 28 de diciembre de 2026. Se aplica a la preparación de QA, los textos del asistente, las bitácoras, los planes y los entregables Markdown del proyecto.

| Perfil | Cuenta de prueba |
| --- | --- |
| Gestor | `qa.meta.gestor@hgs.test` |
| Asesor | `qa.meta.asesor@hgs.test` |

Acceso local: `http://localhost:4173`. Ambas cuentas pertenecen únicamente a **HGS Apex · DEMO QA permanente**. El administrador global existente se conserva para comprobar funciones exclusivas de administración; no sustituye las cuentas de gestor y asesor.

## Reutilización obligatoria

1. Usar siempre estas mismas identidades en QA de gestor y asesor. Los correos de nuevos planes, instrucciones y archivos `.md` deben coincidir con los de esta tabla.
2. No crear cuentas alternativas, eliminar o recrear estas cuentas, cambiar sus contraseñas ni añadirles otros dealers.
3. Conservar sus roles, datos demo y sesiones anteriores del navegador. Si el acceso falla, recuperar la cuenta original antes de continuar; no reemplazarla silenciosamente.
4. Consultar las contraseñas en `.env.qa.local`, excluido de Git y Docker. No escribir contraseñas en Markdown, memoria, capturas ni archivos publicables.
5. Conservar los casos de prueba visibles para revisión del usuario dentro de su único dealer. La limpieza de pruebas aisladas no debe eliminar la demostración visible: debe existir un caso permanente equivalente en los mismos perfiles. No limpiar contactos, conversaciones, mensajes, oportunidades ni citas de demostración; respetar las modificaciones manuales del usuario. Solo limpiar IDs y tokens de escenarios aislados que no sean la demostración conservada, y preservar sesiones anteriores.
6. Para probar aislamiento, un dealer ajeno temporal no debe recibir membresías de estas cuentas. No borrar el volumen PostgreSQL ni reinicializar la base para limpiar pruebas.
7. Adaptar cualquier prueba heredada que cree identidades alternativas antes de volver a utilizarla para QA real. Los objetos simulados de pruebas unitarias no son cuentas de acceso ni credenciales que deban entregarse al usuario.
8. El idioma elegido solo cambia la interfaz: conservar literalmente mensajes entrantes, salientes, vistas previas y borradores del asesor. No traducirlos ni guardar cambios en su contenido al alternar ES/EN.
9. Publicar en GitHub solo archivos de la propia app y actualizaciones `.md`. No subir capturas, JSON de evidencia QA ni carpetas temporales. Conservar esos archivos en local; no volver a solicitar su publicación como parte de las entregas. Esta exclusión no afecta a los archivos JSON de configuración que pertenezcan a la app.
10. La potestad de preparar o ejecutar migraciones corresponde exclusivamente al **administrador global existente**. El gestor solo consulta el estado de su único dealer y recibe avisos persistentes de las operaciones. El asesor no obtiene acceso a las herramientas de migración. En APX-G01 solo se autoriza QA local: las notificaciones distinguen preparación/ensayo QA de una migración real.

Los informes históricos conservan la evidencia de lo que se ejecutó en su fecha; no deben presentarse sus cuentas antiguas como instrucciones vigentes. Esta regla prevalece para las nuevas pruebas y documentación.

La validación del cambio a dealer único está cerrada localmente: frontend **154/154**, backend **16/16**, doce escenarios Chrome comprobados e inicio de sesión real de estas dos cuentas **2/2**. Ver [detalle y archivos](avance-cuenta-dealer-unico-local-2026-12-28.md) y [bitácora](bitacora-hgs-crm-2026-12-28.md). Tras cerrar la validación local, el usuario autorizó publicar el código de la tarea en GitHub con Conventional Commits. La publicación no cambia estas cuentas ni sus credenciales locales.

## Demostración de gestión de APX-08

Para la revisión directa con `qa.meta.gestor@hgs.test` se conservan el agente **APX08 QA · borradores del dealer** (apagado) y la carpeta **APX08 QA · gestión**, que contiene **APX08 QA · seguimiento revisado** (borrador sin publicar). Se conservan también las oportunidades, contactos y dos tareas demo de las partes anteriores. `qa.meta.asesor@hgs.test` mantiene sus permisos de asesor y no accede a la gestión de agentes, workflows o configuración.

Los IDs de la demostración están en `tmp/apx08/management-demo.json`. Las preparaciones posteriores deben reutilizarlos y respetar las modificaciones manuales del usuario: no reiniciar estados ni borrar estos registros como limpieza de QA. [Cierre local de APX-08, pruebas y archivos](avance-apx-08-sofia-automatizaciones-configuracion-local-2026-12-28.md). Esta continuación sigue local y sin publicar; la autorización histórica de APX-07 no autoriza su push.

Actualización posterior: el usuario autorizó expresamente publicar APX-08 después del [ajuste del zoom y las pruebas finales](ajuste-apx-08-zoom-canvas-local-2026-12-28.md). Esa autorización no cambia estas cuentas, contraseñas, sesiones, membresías ni datos permanentes. `.env.qa.local` y los scripts privados continúan excluidos de Git.

## Casos visibles de APX-W01 · conservar para revisión

El usuario reiteró: «No elimines los tests de la vista, quiero mantenerlos en los mismos perfiles de test». La demostración **APX-W01 QA-018 · caso móvil** permanece en `qa.meta.gestor@hgs.test` y `qa.meta.asesor@hgs.test`: contacto, conversación con 38 mensajes, dos oportunidades y tres citas del 28 de diciembre de 2026. El asesor ve sus dos citas; la cita privada del gestor conserva su restricción por rol. La llegada y el folio de la cita con VIN son evidencia manual pendiente de verificación, sin envío a proveedores.

Preparación local: `node scripts/seed-apx-w01-qa.cjs`. Comprobación sin cambios: `node scripts/seed-apx-w01-qa.cjs --check`. Se reutilizan IDs fijos, se insertan solo los registros ausentes y no se reinician nombres, asignaciones, estados, fechas ni mensajes ya existentes. No se usan credenciales nuevas. La prueba `e2e/apx-w01-permanent-demo-local.spec.ts` valida ambos perfiles sin eliminar estos datos al terminar; el recorrido responsive también asegura su existencia antes de iniciar.

Para ver los resultados: abrir **Bandeja → APX-W01 QA-018 · caso móvil**; en **Visitas**, seleccionar **28/12/2026**. Se mantienen además todas las demostraciones previas de APX-07/APX-08. Estos registros quedan protegidos de la limpieza por el identificador `manual:qa-permanent:apx-w01`, distinto de los prefijos temporales.

## Reportes y Meta: decisión posterior del usuario

Las secciones Reportes/Resultados y Meta corresponden al gestor **qa.meta.gestor@hgs.test** y al administrador global existente, con consultas separadas dentro de cada dealer. El asesor **qa.meta.asesor@hgs.test** conserva su operación diaria y sus datos demo, pero deja de ver esas dos secciones y sus consultas directas se rechazan en el backend. El administrador global consulta **Dealers → ficha del dealer → Resultados / Meta**; no requiere membresías de dealer ni nuevas cuentas. [Detalle del cambio local](ajuste-reportes-meta-roles-local-2026-12-28.md).

En APX-Q01 se unifica el nombre visible como **Resultados** (**Results** en inglés), tanto en el menú como en la ruta visible y el título. Para comprobar que ES/EN no altera mensajes, se conserva además **Bandeja → APX-Q01 QA · idiomas** y su historial en Contactos, con cuatro mensajes sintéticos. El saliente aparece como no enviado: no se transmitió a ningún proveedor. `node scripts/seed-apx-q01-qa.cjs` solo inserta registros ausentes; no reinicia cambios manuales ni elimina este caso al terminar las pruebas.

Después de comprobar el cierre local, el usuario autorizó publicar APX-Q01 en backend y frontend. Esta publicación mantiene las mismas cuentas QA, contraseñas, sesiones, membresías y casos visibles; no ejecuta una limpieza ni reinicializa los volúmenes. Las credenciales y archivos temporales continúan fuera de Git.

Publicación autorizada posteriormente: el usuario indicó hacer commit y push de backend y frontend para estas tareas. Se conserva la demostración local y la regla de reutilización de **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**. Publicar los scripts y las pruebas no borra ni exporta la base de datos local. Contraseñas, sesiones y archivos `.env*` no forman parte de los commits. [Registro de publicación](bitacora-hgs-crm-2026-12-28.md).

## APX-G02 · importación sintética permanente del 29 de diciembre

Se conservan las mismas cuentas **qa.meta.gestor@hgs.test** y **qa.meta.asesor@hgs.test**, su único dealer y el administrador global existente. El respaldo **APX-G02 QA · importación permanente** y su contacto **APX-G02 QA · contacto importado**, conversación de dos mensajes y cita del 29/12/2026 permanecen para revisión. Los registros operativos se asignan al asesor original; el gestor mantiene su consulta habitual. No se activan canales, recordatorios ni workflows.

`node scripts/seed-apx-g02-qa.cjs` solo conserva el archivo si falta; no reinicia registros operativos, cambios manuales o lotes revertidos. Las pruebas reutilizan identidades, crean sus lotes temporales con IDs de origen `g02-temp-…` y limpian solo esos IDs. La importación/reversión permanente es una operación explícita del administrador; el gestor consulta y recibe avisos, y el asesor no accede al módulo. [Contrato, alcance e inventario de archivos](avance-apx-g02-importacion-local-2026-12-29.md).


## APX-G03 · casos permanentes de canales (29 de diciembre de 2026)

En el mismo dealer QA y con los mismos usuarios, buscar `APX-G03 QA` en Bandeja: Messenger, Instagram y WhatsApp. Son tres hilos asignados al asesor QA existente, con seis mensajes cada uno y estados rotulados **QA local · sin envío externo**. Las referencias de imagen/audio permiten revisar el error de adjunto no disponible; no son medios válidos ni pruebas de descarga desde Meta. El refresco conserva el borrador.

El seed [seed-apx-g03-qa.cjs](../scripts/seed-apx-g03-qa.cjs) es aditivo: no actualiza usuarios, membresías ni filas ya creadas. No ejecutarlo contra producción. Las pruebas de descarga crean y eliminan solo sus sesiones/filas temporales, conservando las sesiones anteriores. [Informe APX-G03](avance-apx-g03-canales-local-2026-12-29.md).


## APX-G03 · archivos conservados

Buscar **APX-G03 QA · archivos conservados** en Bandeja. Usa el mismo dealer y asesor QA y agrega una imagen PNG y un audio Opus silencioso descargables desde PostgreSQL; no se conectó Meta ni se enviaron mensajes externos. [Seed aditivo](../scripts/seed-apx-g03-files-qa.cjs). No reescribe casos, archivos ni cuentas existentes. Se conserva el borrador al seleccionar/quitar un adjunto. [Cierre y validación](cierre-apx-g03-adjuntos-y-archivos-local-2026-12-29.md).

## APX-G05 · memoria, inventario y atención humana

Buscar **APX-G05 QA-018 · ES** y **APX-G05 QA-018 · EN** en Bandeja. Se usan las mismas cuentas, membresías y dealer QA, con asignación al asesor existente. En **SofIA** se consultan los seis hechos de compra, objetivos y modo de atención. Presupuesto total USD 22.000 e inicial USD 2.000 permanecen separados. Las unidades son sintéticas y no se enviaron mensajes externos.

[Seed aditivo](../scripts/seed-apx-g05-qa.cjs) y [auditoría de conservación](../scripts/audit-apx-g05-qa.cjs). No reinician usuarios, credenciales, sesiones anteriores, datos manuales ni casos ya creados. El seed tampoco renueva fuentes vencidas; la frescura real se respeta. Reactivar asistencia no activa envíos automáticos y no elimina una baja. [Cierre y archivos](cierre-apx-g05-sofia-local-2026-12-29.md).

La autorización posterior para publicar APX-G05 en GitHub no cambia estas cuentas, sus credenciales o las demostraciones permanentes. La evidencia QA y los archivos temporales continúan excluidos de la publicación.

## APX-G06 · workflows QA normalizados

En **Automatizaciones → Workflows GHL**, el gestor habitual consulta **APX-G06 QA · asignación por canal**, **APX-G06 QA · espera y seguimiento** y el caso bloqueado **APX-G06 QA · acción pendiente**. El administrador global existente opera desde **Dealers → ficha del dealer QA → Workflows GHL**. El asesor mantiene su acceso operativo sin herramientas de migración.

Se agregan dos borradores nativos, sin publicación y con ejecutor de origen; no se activan solos. Los casos reutilizan el asesor QA existente. [Seed aditivo](../scripts/seed-apx-g06-qa.cjs) y [auditoría](../scripts/audit-apx-g06-qa.cjs): no reinician cuentas, credenciales, sesiones anteriores, borradores o decisiones manuales. Cada prueba temporal usa una ubicación `qa-g06-…` y limpia únicamente sus propios registros. [Cierre y archivos](cierre-apx-g06-workflows-local-2026-12-29.md). La autorización posterior para publicar el código en GitHub conserva estas cuentas y demostraciones; el inventario real queda diferido por decisión del usuario.

## APX-G07 · embudo, tareas y agenda QA

Los casos **APX-G07 QA** reutilizan el mismo dealer, administrador global y asesor existentes. El administrador revisa **Dealers → ficha → Embudo y agenda**; el gestor consulta **Configuración → Respaldo GHL → Embudo, tareas y agenda**. Las oportunidades, tareas y citas también quedan disponibles en sus módulos nativos según los permisos habituales.

[Seed aditivo](../scripts/seed-apx-g07-qa.cjs) y [auditoría](../scripts/audit-apx-g07-qa.cjs): un comprador, cinco oportunidades, cinco citas y cuatro tareas; dos evidencias QA separan solo llegada de venta verificada sintética. No se activan recordatorios, workflows ni entregas externas. Repetir el seed conserva el lote y los cambios manuales; no reinicia cuentas, credenciales o sesiones anteriores. Las pruebas usan y limpian únicamente ubicaciones temporales `qa-g07-…`. [Cierre y archivos](cierre-apx-g07-operaciones-local-2026-12-29.md). La autorización posterior para publicar APX-G07 y las normas de formato en GitHub conserva estas cuentas y demostraciones; el alcance operativo sigue siendo QA local.

## APX-P01 · piloto integral QA local · 30 de diciembre de 2026

El caso **APX-P01 QA-018 · piloto integral**, clave `qa-p01-permanent`, usa el mismo dealer y las mismas cuentas. El administrador global entra por **Dealers → HGS Apex · DEMO QA permanente → Piloto integral**. El gestor consulta por **Configuración → Respaldo GHL → Piloto integral → Ver expediente**. El asesor no tiene estas herramientas; conserva acceso a sus registros nativos asignados.

El expediente conserva 20 registros: origen A/B del mismo comprador, conversación y respuesta humana de historial sintético, calificación revisada, inventario QA con alternativa, oportunidad, dos citas con llegada y venta QA separadas, tarea y señal congelada. La conciliación y el retorno del expediente quedan en el historial; no constituyen un cambio o retorno real de proveedor. No hay envíos externos.

[Seed aditivo y auditoría](../scripts/seed-apx-p01-qa.cjs): si el caso existe, no lo reinicia ni modifica sus datos o decisiones. `--check` solo consulta. Las pruebas usan claves temporales UUID propias y sesiones nuevas de las identidades existentes; limpian únicamente esos registros. [Alcance, validación y archivos](avance-apx-p01-piloto-integral-local-2026-12-30.md).

Los pendientes recientes también aparecen como toast al entrar, hasta tres, una sola vez por cuenta/navegador; la campana conserva el historial. Descartar un toast no lee el aviso. Los avisos nuevos se consultan cada cinco segundos con la app visible y al volver a ella. El administrador global consulta únicamente los avisos que le estén dirigidos, sin recibir automáticamente los del gestor o asesor.
