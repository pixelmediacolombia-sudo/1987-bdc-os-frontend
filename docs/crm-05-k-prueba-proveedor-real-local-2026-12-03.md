# CRM-05-K: prueba local con proveedor real

**Fecha:** 3 de diciembre de 2026  
**Entorno:** Docker local; Postgres local. Sin despliegue ni acceso a producción.

## Resultado

Se habilitó temporalmente CRM-05-K en el backend local y se ejecutó una generación real mediante OpenAI con el modelo `gpt-6-luna`. Se pasó al contenedor únicamente `CONVERSATIONAL_MODEL_API_KEY`; no se cargó el `.env` completo. La configuración confirmó que el backend estaba conectado a `bdc_os_local`.

Se usó una instrucción sintética, sin contexto de contactos: al crear un contacto, añadir una tarea de seguimiento “Llamar al lead nuevo” con vencimiento en 24 horas y completar la ruta. La generación respondió correctamente y pasó la validación DSL. El modal reportó tres nodos:

1. Evento CRM `contact.created`.
2. Tarea de seguimiento `Llamar al lead nuevo`, vencimiento 24 horas.
3. Fin de ruta `Completar`.

Se revisó el modal de éxito y se abrió la propuesta en el canvas como `Borrador · v0`. No se pulsó **Guardar borrador** ni **Publicar**. La consulta de la base local confirmó cero workflows para el dealer sintético; después se eliminaron el dealer, usuario y sesión de prueba.

## Cierre de la prueba

Al terminar, se recreó el backend local. Quedó saludable, CRM-05-K volvió a apagado, la clave ya no está presente en el contenedor y la base sigue siendo la local. No se modificó la configuración de producción.

## Evidencia visual

- `output/evidence/crm-05-k-real-provider-success-local-2026-12-03.png` — confirmación y lista de tres nodos.
- `output/evidence/crm-05-k-real-provider-canvas-local-2026-12-03.png` — propuesta abierta y editable en canvas como borrador v0.

El E2E temporal usado para esta prueba se eliminó para evitar que una ejecución futura vuelva a hacer una llamada facturable por accidente.

## Guardado explícito y reapertura

En una segunda pasada local se volvió a generar la misma propuesta sintética, se pulsó **Guardar borrador**, se regresó a la lista y se abrió otra vez. La app mostró `Borrador · v1` y mantuvo los tres nodos. En la base local se verificó:

- `draft_revision = 1` y `published_revision = null`.
- Tres nodos; la tarea conserva el título “Llamar al lead nuevo” y vencimiento de 24 horas.
- Cero ejecuciones.

El E2E confirmó respuestas `200` al generar y `201` al crear el borrador. Después se borraron el workflow y las filas de la fixture sintética. El backend volvió a quedar saludable con el flag apagado, la clave ausente y la conexión a la base local. El test temporal se eliminó al terminar.

Capturas de esta segunda pasada:

- `output/evidence/crm-05-k-real-provider-saved-draft-local-2026-12-03.png`
- `output/evidence/crm-05-k-real-provider-reopened-local-2026-12-03.png`
