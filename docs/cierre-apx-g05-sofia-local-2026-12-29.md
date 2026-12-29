# APX-G05 · SofIA asistida en local · 29/12/2026

APX-G05 incorpora el contexto de SofIA en la bandeja: memoria del comprador, objetivos, inventario vigente y control humano persistente. El asesor revisa y edita el borrador antes de incorporarlo a su respuesta. La selección de Configuración conserva ahora el mismo sombreado y marca lateral que el menú principal, sin el marco claro.

El cierre inicial se realizó exclusivamente en local, sin staging, commit, push ni despliegue. Continúan las mismas cuentas QA, el dealer único y las demostraciones anteriores.

Actualización posterior: el usuario autorizó publicar APX-G05 en GitHub con Conventional Commits separados para backend y frontend. La publicación incluye código, pruebas, scripts QA y Markdown de esta tarea; las capturas, resultados JSON y archivos temporales permanecen en local. No se habilitan proveedores ni se acredita un despliegue productivo.

## Comportamiento implementado

- **Bandeja → conversación → SofIA** abre el contexto en el panel de detalles. Presupuesto total e inicial aparecen por separado; los objetivos conservan su estado y se muestran con etiquetas de operación.
- El borrador utiliza las instrucciones y base aprobada del agente, la política efectiva del dealer, la clasificación A/B/C existente, hechos activos, objetivos, idioma del contacto y los últimos mensajes. Se mantiene la confirmación explícita para procesar contexto con el proveedor configurado.
- El resultado tiene su propia revisión editable. El texto que el asesor estaba escribiendo permanece intacto; reemplazarlo requiere confirmación. Aplicar un borrador no envía mensajes.
- **Vehículos** conserva el flujo de propuestas verificadas: VIN admitidos por el backend, fuente vigente, disponibilidad y presupuesto total. La selección se vuelve a comprobar al finalizar la generación, al preparar la propuesta y al enviar. La respuesta preparada respeta ES/EN. La generación libre no sustituye este flujo de inventario verificado.
- **Tomar atención humana** guarda modo, revisión, responsable y fecha del último cambio. Bloquea borradores IA y respuestas automáticas; mantiene la conversación abierta para atención manual. Reactivar asistencia requiere confirmación y no habilita banderas de envío automático.
- Un opt-out explícito entrante —por ejemplo STOP— persiste el consentimiento denegado y suprime entregas automáticas pendientes. Otro mensaje entrante no lo revierte. Se bloquean respuestas manuales y automáticas; un nuevo consentimiento debe verificarse mediante el proceso correspondiente.
- El control final de envío comparte una exclusión por contacto con la cesión humana y el opt-out. Una llamada al proveedor que ya estaba en curso termina antes de confirmar la cesión. Las llamadas posteriores quedan bloqueadas. Las rutas que conocen la conversación la llevan hasta el control final.
- Se descartan resultados si durante la generación cambian conversación, memoria, objetivos, idioma, política efectiva, configuración del agente o atención. Se conservan el aislamiento por dealer y la restricción del asesor a sus conversaciones asignadas.
- El rollback de una importación GHL también comprueba modificaciones posteriores de atención, para conservar cambios operativos.

## Revisión local

Abrir [la aplicación local](http://localhost:4173). Con las cuentas QA habituales, buscar **APX-G05 QA-018 · ES** o **APX-G05 QA-018 · EN** en Bandeja. Ambos casos están asignados al asesor existente.

La memoria contiene un presupuesto total de USD 22.000 y una inicial de USD 2.000. Se agregaron fuentes y unidades sintéticas: RAV4 vendida, Mazda CX-5 de USD 20.900 y Honda CR-V de USD 21.700. No son anuncios ni existencias comerciales reales. No se agregaron credenciales ni usuarios.

El [seed](../scripts/seed-apx-g05-qa.cjs) inserta únicamente registros ausentes. No reinicia datos manuales, estados, responsables o agentes existentes. Tampoco renueva artificialmente la confirmación de una fuente: al vencer el límite de frescura, sus unidades dejan de ofrecerse. La [auditoría](../scripts/audit-apx-g05-qa.cjs) consulta el estado real y comprueba la limpieza de las pruebas temporales.

## Validación

- Compilación de backend y frontend correcta. Contenedores reconstruidos y recreados conservando PostgreSQL y su volumen.
- Frontend: **214/214 pruebas en 49 archivos**, ejecución completa aprobada. Lint termina sin errores; mantiene advertencias de hooks.
- Raster: **5/5** recorridos de estilo y navegación; selección de Configuración **1/1** en escritorio y móvil.
- Backend: **59 pruebas dirigidas aprobadas**, incluyendo política, memoria, permisos, agente, contrato del adaptador y regresión Meta. Se repitieron las **34** de atención sobre el contenedor final.
- Integración con PostgreSQL real: memoria conservada, asesor asignado, revisión concurrente, cesión persistente, envío manual bajo control humano, bloqueo automático, STOP entrante persistido, ausencia de reactivación con otro inbound, RLS y respuesta confirmada del proveedor conservada ante un fallo al liberar la transacción de lectura.
- Chrome APX-G05: **6/6**. Gestor y asesor, ES en escritorio y EN en móvil; borrador separado, revisión explícita, alternativas verificadas, cesión humana persistida y rechazo por cambio de atención o inventario durante generación.
- Regresión APX-G03: prueba local de seis envíos de imagen/audio contra Graph simulado, idempotencia, incertidumbre sin repetición, archivo permanente, hash, descarga después de vencer el origen, límites y aislamiento. Descargas privadas y cuatro recorridos Chrome de archivos aprobados; upload de 4 MiB por Nginx aprobado.
- Notificaciones: **4/4** recorridos Chrome con lecturas persistentes, reintento y aislamiento del destinatario. Bandeja: **4/4** recorridos de layout, borradores separados y vista previa de medios.
- Configuración: comparación de fondo, texto y marca lateral frente al menú normal, sin bordes adicionales, en escritorio y móvil.
- Se actualizaron los fixtures de Raster para el contrato de inventario de Visitas y las expectativas del estilo y nombre Resultados ya existentes. No se cambió el estilo del resto de módulos para acomodar pruebas antiguas.
- Conservación: **98 filas anteriores** comparadas contra el snapshot sin diferencias; usuarios QA y membresías incluidos. PNG y OGG permanentes conservan exactamente sus bytes y SHA-256. Cero contactos, conversaciones, fuentes o agentes temporales APX-G05 al terminar.

Los tests del modelo y los envíos de integración usan servidores locales aislados. No hubo solicitudes a OpenAI ni mensajes a clientes durante esta validación. El producto conserva su adaptador real y credenciales por dealer. No se habilitaron SofIA automática ni el envío conversacional automático. La aceptación con proveedores reales, el dealer piloto y el corte de GHL siguen pendientes y no forman parte de este cierre local.

## CraftReport

**Checked:** Raster HGS existente, navegación, contraste operativo, controles cuadrados, panel lateral, revisión del borrador, teclado, escritorio/móvil, estados de carga/error/baja y conservación de contenido.

**Verdict:** interfaz coherente con HGS Apex; revisión y cesión humanas explícitas. Las comprobaciones locales no acreditan aceptación productiva ni calidad de respuestas de un modelo externo real.

## Archivos modificados · backend

Las rutas enlazan URLs y middleware. La orquestación queda en controladores y la persistencia/control de envío en sus componentes correspondientes.

- [src/features/contacts/application/conversation-reply-sender.port.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/application/conversation-reply-sender.port.ts)
- [src/features/contacts/presentation/http/controllers/conversation-messages.controller.ts](C:/dev/1987-bdc-os-backend/src/features/contacts/presentation/http/controllers/conversation-messages.controller.ts)
- [src/features/ghl-backups/import.repository.ts](C:/dev/1987-bdc-os-backend/src/features/ghl-backups/import.repository.ts)
- [src/features/meta/infrastructure/meta-outbound-message.provider.ts](C:/dev/1987-bdc-os-backend/src/features/meta/infrastructure/meta-outbound-message.provider.ts)
- [src/infrastructure/database/migrate.ts](C:/dev/1987-bdc-os-backend/src/infrastructure/database/migrate.ts)
- [src/infrastructure/startup/create-backend-runtime.ts](C:/dev/1987-bdc-os-backend/src/infrastructure/startup/create-backend-runtime.ts)
- [src/infrastructure/startup/database-initializer.ts](C:/dev/1987-bdc-os-backend/src/infrastructure/startup/database-initializer.ts)
- [src/modules/automations/application/automation-message-delivery.worker.ts](C:/dev/1987-bdc-os-backend/src/modules/automations/application/automation-message-delivery.worker.ts)
- [src/modules/control/application/hydrating-inbound-conversation-orchestrator.ts](C:/dev/1987-bdc-os-backend/src/modules/control/application/hydrating-inbound-conversation-orchestrator.ts)
- [src/modules/control/application/ports/outbound-message-sender.port.ts](C:/dev/1987-bdc-os-backend/src/modules/control/application/ports/outbound-message-sender.port.ts)
- [src/modules/conversation-agents/presentation/http/controllers/conversation-agents.controller.ts](C:/dev/1987-bdc-os-backend/src/modules/conversation-agents/presentation/http/controllers/conversation-agents.controller.ts)
- [src/modules/conversation-agents/presentation/http/conversation-agents.routes.test.ts](C:/dev/1987-bdc-os-backend/src/modules/conversation-agents/presentation/http/conversation-agents.routes.test.ts)
- [src/modules/conversation-agents/presentation/http/conversation-agents.routes.ts](C:/dev/1987-bdc-os-backend/src/modules/conversation-agents/presentation/http/conversation-agents.routes.ts)
- [src/modules/memory/application/ports/hydration-repository.port.ts](C:/dev/1987-bdc-os-backend/src/modules/memory/application/ports/hydration-repository.port.ts)
- [src/modules/memory/domain/hydrated-context.ts](C:/dev/1987-bdc-os-backend/src/modules/memory/domain/hydrated-context.ts)
- [src/modules/memory/infrastructure/persistence/postgres/postgres-hydration.repository.ts](C:/dev/1987-bdc-os-backend/src/modules/memory/infrastructure/persistence/postgres/postgres-hydration.repository.ts)
- [src/modules/webhooks/infrastructure/persistence/postgres/postgres-webhook.repository.ts](C:/dev/1987-bdc-os-backend/src/modules/webhooks/infrastructure/persistence/postgres/postgres-webhook.repository.ts)
- [src/modules/conversation-agents/application/sofia-outbound-guard.ts](C:/dev/1987-bdc-os-backend/src/modules/conversation-agents/application/sofia-outbound-guard.ts)
- [src/modules/conversation-agents/domain/sofia-assistance.ts](C:/dev/1987-bdc-os-backend/src/modules/conversation-agents/domain/sofia-assistance.ts)
- [src/modules/conversation-agents/infrastructure/persistence/postgres/sofia-assistance.migration.ts](C:/dev/1987-bdc-os-backend/src/modules/conversation-agents/infrastructure/persistence/postgres/sofia-assistance.migration.ts)
- [src/modules/conversation-agents/infrastructure/persistence/postgres/sofia-assistance.repository.ts](C:/dev/1987-bdc-os-backend/src/modules/conversation-agents/infrastructure/persistence/postgres/sofia-assistance.repository.ts)
- [src/modules/conversation-agents/presentation/http/controllers/sofia-assistance.controller.ts](C:/dev/1987-bdc-os-backend/src/modules/conversation-agents/presentation/http/controllers/sofia-assistance.controller.ts)

## Archivos modificados · frontend

- [src/core/container.ts](C:/dev/1987-bdc-os-frontend/src/core/container.ts)
- [src/domain/conversation-agent/conversation-agent.ts](C:/dev/1987-bdc-os-frontend/src/domain/conversation-agent/conversation-agent.ts)
- [src/domain/inventory/read-proposal-criteria.ts](C:/dev/1987-bdc-os-frontend/src/domain/inventory/read-proposal-criteria.ts)
- [src/domain/inventory/read-proposal-criteria.test.ts](C:/dev/1987-bdc-os-frontend/src/domain/inventory/read-proposal-criteria.test.ts)
- [src/infrastructure/conversation-agents/http-conversation-agent-repository.ts](C:/dev/1987-bdc-os-frontend/src/infrastructure/conversation-agents/http-conversation-agent-repository.ts)
- [src/presentation/features/inbox/InboxView.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/InboxView.tsx)
- [src/presentation/features/inbox/SavedProposal.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/SavedProposal.tsx)
- [src/presentation/features/inbox/SofiaAssistancePanel.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/SofiaAssistancePanel.tsx)
- [src/presentation/features/inbox/SofiaAssistancePanel.test.tsx](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/SofiaAssistancePanel.test.tsx)
- [src/presentation/features/inbox/sofia-assistance.css](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/sofia-assistance.css)
- [src/presentation/features/inbox/useSofiaAssistance.ts](C:/dev/1987-bdc-os-frontend/src/presentation/features/inbox/useSofiaAssistance.ts)
- [src/presentation/styles/apex-brand.css](C:/dev/1987-bdc-os-frontend/src/presentation/styles/apex-brand.css)
- [scripts/apx-g05-qa-fixture.cjs](C:/dev/1987-bdc-os-frontend/scripts/apx-g05-qa-fixture.cjs)
- [scripts/seed-apx-g05-qa.cjs](C:/dev/1987-bdc-os-frontend/scripts/seed-apx-g05-qa.cjs)
- [scripts/audit-apx-g05-qa.cjs](C:/dev/1987-bdc-os-frontend/scripts/audit-apx-g05-qa.cjs)
- [e2e/apx-g05-local.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/apx-g05-local.spec.ts)
- [e2e/apx-g05-server.local.cjs](C:/dev/1987-bdc-os-frontend/e2e/apx-g05-server.local.cjs)
- [e2e/apx-g05-guards.local.cjs](C:/dev/1987-bdc-os-frontend/e2e/apx-g05-guards.local.cjs)
- [e2e/configuration-selection-local.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/configuration-selection-local.spec.ts)
- [e2e/raster-ui.spec.ts](C:/dev/1987-bdc-os-frontend/e2e/raster-ui.spec.ts)
- [docs/cierre-apx-g05-sofia-local-2026-12-29.md](C:/dev/1987-bdc-os-frontend/docs/cierre-apx-g05-sofia-local-2026-12-29.md)
- [docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md](C:/dev/1987-bdc-os-frontend/docs/backlog-transformacion-hgs-apex-y-migracion-ghl-2026-12-19.md)
- [docs/qa-cuentas-permanentes.md](C:/dev/1987-bdc-os-frontend/docs/qa-cuentas-permanentes.md)

Las capturas, trazas y resultados temporales permanecen en local. Los cambios preexistentes ajenos a esta tarea no se incluyen en estos inventarios.
