# CRM-05-K — Investigación de creación de workflows con IA

**Fecha:** 2026-12-02
**Evidencia:** documentación oficial de HighLevel. No se abrió una sesión de la cuenta ni se creó, guardó, editó o publicó un workflow externo.

## Hallazgos documentados

- HighLevel ofrece varias entradas: `Build using AI` en la lista de Workflows, un campo de prompt dentro del builder y el asistente conversacional del builder. La experiencia Ask AI puede mostrar una vista previa antes de abrir el workflow en el builder. [Workflow AI Builder](https://help.gohighlevel.com/support/solutions/articles/155000006100-workflow-ai-builder) · [Create Workflows Directly from Ask AI](https://help.gohighlevel.com/support/solutions/articles/155000008812-create-workflows-directly-from-ask-ai)
- El prompt describe una automatización y el generador produce triggers, acciones y estructura. Los ejemplos oficiales incluyen secuencias, tareas, avisos y condiciones. Puede vincular registros que ya existen en la cuenta, como formularios, pipelines, etapas, snippets, etiquetas, usuarios y campos personalizados. Por eso BDC OS debe evitar enviar contexto de clientes al modelo por defecto y usar solo el prompt que el usuario confirme.
- La revisión puede inspeccionar la configuración de cada trigger y acción; los cambios conversacionales pueden acotarse a pasos concretos y abarcan ramas IF/Else y esperas. Hay undo/redo de cambios de IA durante la sesión y una lista de cambios recientes. También existe Chat Mode para planear antes de construir.
- Cuando falta información esencial —por ejemplo trigger, canal o duración— el Clarifying Agent pregunta antes de generar; el usuario puede escoger, escribir una respuesta o dejar que la IA decida. [Workflow AI Builder](https://help.gohighlevel.com/support/solutions/articles/155000006100-workflow-ai-builder)
- Después de generar, HighLevel muestra un resumen y una lista de pendientes que puede señalar credenciales, campos requeridos o valores personalizados. La guía recomienda revisar y probar el workflow antes de publicar.
- Ask AI tiene una vista previa conversacional sin edición manual; el usuario abre el builder para editar, probar y publicar. La documentación avisa que Autosave, cuando está activado, guarda el resultado generado y las ediciones de IA automáticamente. BDC OS conservará revisión humana y guardado explícito: generar y revisar no persistirá ni publicará.
- La generación de workflows completos es distinta de `Build with AI` en la acción `Custom code`, que genera JavaScript para un solo nodo. CRM-05-K no añadirá JavaScript arbitrario; solo podrá producir nodos del DSL allowlist actual. [How to Generate Custom Code with AI in Workflows](https://help.gohighlevel.com/support/solutions/articles/155000004692-how-to-generate-custom-code-with-ai-in-workflows)
- La disponibilidad de Workflow AI Builder puede depender de su activación en Labs, según la guía general de Workflows. La documentación describe el producto; no demuestra qué controles están habilitados en una cuenta específica. [Getting Started with Workflows in HighLevel](https://help.gohighlevel.com/support/solutions/articles/155000002288)

## Diseño local propuesto para BDC OS

1. Pedir un grafo JSON con `name`, `schemaVersion`, `nodes` y `edges`; sin SQL, scripts o campos ejecutables.
2. Enviar al proveedor solo el prompt que el usuario acaba de revisar y confirmar. No adjuntar contactos, mensajes, credenciales, usuarios ni datos de cuenta.
3. Validar en backend el JSON y cada nodo/conexión contra el mismo DSL y reglas del editor antes de devolverlo. Si faltan datos o una rama está incompleta, mostrar preguntas o errores; no inventar credenciales ni valores de dealer.
4. Mostrar el resultado en un canvas editable como propuesta no persistida. El usuario revisa y modifica; `Guardar borrador` persiste explícitamente y `Publicar` permanece como acción separada.
5. Verificar con un proveedor falso: grafos IF/Switch ramificados, trigger faltante, ID duplicado, nodo desconocido, configuración inválida, ciclo, límites del grafo, rechazo cross-dealer y confirmación de que generar/revisar no crea filas ni publica.

## Estado y límites

La revisión documental y la primera implementación local de CRM-05-K están completadas. Se añadió una propuesta editable no persistida hasta Guardar borrador; la ruta backend valida dealer, consentimiento, cuotas, tamaño y DSL. `AUTOMATION_AI_WORKFLOW_BUILDER_ENABLED` permanece apagado por defecto y el proveedor no se invocó. Builds de frontend/backend y la prueba focalizada de UI pasaron. No se inspeccionó la UI autenticada de HighLevel ni se atribuye evidencia directa de la cuenta. CRM-05-H conserva pendiente la fase final de proveedor/credenciales reales; CRM-05-I/J siguen verificadas localmente. La revisión visual de Docker queda pendiente porque el Engine local negó acceso al pipe.
