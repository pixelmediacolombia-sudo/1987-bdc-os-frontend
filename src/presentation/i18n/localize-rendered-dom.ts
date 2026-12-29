import { useLayoutEffect, useRef } from 'react'
import type { Language } from './strings'
import { regressionEnglish } from './regression-english'

const english: Record<string, string> = {
  Inventario: 'Inventory',
  Resultados: 'Results',
  Nombre: 'Name',
  Disponibilidad: 'Availability',
  Actualizar: 'Refresh',
  'Actualizar datos': 'Refresh data',
  'Actualizar demanda': 'Refresh demand',
  'Actualizar resultados': 'Refresh results',
  'Actualizar señales': 'Refresh signals',
  'Actualizar estado': 'Refresh status',
  'Actualizar métricas': 'Refresh metrics',
  'Guardar reglas': 'Save rules',
  'Políticas del dealer': 'Dealer policies',
  'Contactos con conversación por canal': 'Contacts with conversations by channel',
  TRABAJO: 'WORK',
  GESTIÓN: 'MANAGEMENT',
  ADMINISTRACIÓN: 'ADMINISTRATION',
  PLATAFORMA: 'PLATFORM',
  'Espacio de trabajo': 'Workspace',
  'Equipo comercial': 'Sales team',
  'Todos los dealers': 'All dealers',
  'Panel global': 'Global panel',
  'Cerrar sesión': 'Sign out',
  'Abrir navegación': 'Open navigation',
  'Navegación principal': 'Main navigation',
  'Perfil de': 'Profile of',
  'Usuario de dealer': 'Dealer user',
  Inicio: 'Home',
  Bandeja: 'Inbox',
  Contactos: 'Contacts',
  Oportunidades: 'Opportunities',
  Tareas: 'Tasks',
  Automatizaciones: 'Automations',
  SofIA: 'SofIA',
  Calendario: 'Calendar',
  Visitas: 'Visits',
  Reportes: 'Reports',
  Configuración: 'Settings',
  Resumen: 'Overview',
  Dealers: 'Dealers',
  Usuarios: 'Users',
  Actividad: 'Activity',
  Salud: 'Health',
  Controles: 'Controls',
  'Cargando…': 'Loading…',
  'Cargando contactos…': 'Loading contacts…',
  'Cargando conversaciones…': 'Loading conversations…',
  'Cargando oportunidades…': 'Loading opportunities…',
  'Cargando tareas…': 'Loading tasks…',
  'Cargando agenda…': 'Loading calendar…',
  'Cargando agentes…': 'Loading agents…',
  'Cargando automatizaciones…': 'Loading automations…',
  'Cargando avisos…': 'Loading notifications…',
  'Cargando datos del período…': 'Loading period data…',
  'Cargando el espacio de trabajo…': 'Loading workspace…',
  'Cargando ficha de contacto…': 'Loading contact profile…',
  'Cargando mensajes…': 'Loading messages…',
  'Buscar en el CRM': 'Search CRM',
  'Buscar contactos': 'Search contacts',
  'Buscar conversaciones': 'Search conversations',
  'Buscar automatizaciones': 'Search automations',
  'Buscar por nombre': 'Search by name',
  'Limpiar búsqueda': 'Clear search',
  'Filtrar conversaciones': 'Filter conversations',
  'Filtrar tareas': 'Filter tasks',
  'Todos los canales': 'All channels',
  'Todos los estados': 'All statuses',
  'Todos los responsables': 'All assignees',
  'Sin asignar': 'Unassigned',
  'Sin leer': 'Unread',
  'No leída': 'Unread',
  'No leídas': 'Unread',
  'No leído': 'Unread',
  'Sin canal': 'No channel',
  'No hay conversaciones sin leer.': 'There are no unread conversations.',
  'No hay contactos nuevos en este período.': 'No new contacts in this period.',
  'No hay contactos disponibles.': 'No contacts available.',
  'No hay oportunidades.': 'No opportunities.',
  'No hay tareas pendientes.': 'No pending tasks.',
  'Todavía no tienes notificaciones.': 'You have no notifications yet.',
  'La actividad registrada aparecerá aquí.': 'Recorded activity will appear here.',
  'Tu operación, en un solo lugar': 'Your operation, all in one place',
  'Necesitan tu atención': 'Needs your attention',
  'Resumen de hoy': "Today's overview",
  'Conversaciones por responder': 'Conversations to answer',
  'Prioriza los mensajes que esperan respuesta humana. Leerlos no detiene la espera.':
    'Prioritize messages awaiting a human reply. Reading them does not stop the clock.',
  'Conversaciones sin leer': 'Unread conversations',
  'Mensajes que esperan respuesta': 'Messages awaiting a reply',
  'Oportunidades abiertas': 'Open opportunities',
  'En seguimiento': 'In follow-up',
  'Valor de oportunidades': 'Opportunity value',
  'Suma estimada de las abiertas': 'Estimated total of open opportunities',
  'Abre una conversación para continuar.': 'Open a conversation to continue.',
  'Cambios guardados en este dealer': 'Changes saved for this dealer',
  'TODO AL DÍA': 'ALL CAUGHT UP',
  'RESUMEN DEL DÍA': 'DAILY SUMMARY',
  'PRIORIDAD DEL EQUIPO': 'TEAM PRIORITIES',
  'SEGUIMIENTO DEL DEALER': 'DEALER FOLLOW-UP',
  'VENTAS DEL DEALER': 'DEALER SALES',
  'POR DEALER': 'BY DEALER',
  'Conversaciones pendientes': 'Pending conversations',
  'Conversaciones del dealer': 'Dealer conversations',
  'Conversaciones por canal': 'Conversations by channel',
  'Contactos creados este mes': 'Contacts created this month',
  'Contactos recientes': 'Recent contacts',
  'Contactos nuevos': 'New contacts',
  'Contactos por día': 'Contacts per day',
  'Oportunidades activas': 'Active opportunities',
  'Pipeline del dealer': 'Dealer pipeline',
  'Pipeline activo': 'Active pipeline',
  'Registros más recientes del período seleccionado': 'Most recent records in the selected period',
  'Revisa la captación y el seguimiento de tus contactos.':
    'Review contact acquisition and follow-up.',
  'Cada contacto merece una respuesta a tiempo.': 'Every contact deserves a timely response.',
  'Una vista clara para saber qué necesita atención y cuál es el siguiente paso.':
    'A clear view of what needs attention and what comes next.',
  'Organiza el seguimiento y mantén cada oportunidad en movimiento.':
    'Organize follow-up and keep every opportunity moving.',
  'Programa visitas, llamadas y pruebas de manejo.': 'Schedule visits, calls, and test drives.',
  'Citas, llegadas y ventas son hechos distintos.':
    'Appointments, arrivals, and sales are separate facts.',
  'Esta agenda registra el estado de la cita. La llegada requiere una fuente de check-in y la venta un folio DMS; todavía no se muestran como verificadas.':
    'This calendar records appointment status. Arrival requires a check-in source and a sale requires a DMS record; neither is shown as verified yet.',
  'Estado de la cita': 'Appointment status',
  'Atendida (sin llegada verificada)': 'Attended (arrival unverified)',
  'Cita registrada': 'Appointment recorded',
  'Llegada sin fuente de check-in': 'Arrival has no check-in source',
  'Venta sin folio DMS': 'Sale has no DMS record',
  Reprogramar: 'Reschedule',
  'Reprogramar cita': 'Reschedule appointment',
  'Duración en minutos': 'Duration in minutes',
  'Guardar nueva hora': 'Save new time',
  'Dealer de Visitas': 'Visits dealer',
  'Ver semana': 'Show week',
  'Ocultar semana': 'Hide week',
  'Día de visita': 'Visit day',
  'Unidades mostradas': 'Units shown',
  'Fuentes vigentes': 'Current sources',
  'Origen de la oferta': 'Offer source',
  Vigente: 'Current',
  Interrumpida: 'Interrupted',
  'Sin confirmación vigente': 'No current confirmation',
  'Inventario temporalmente no disponible. Actualiza para volver a consultar la fuente.':
    'Inventory is temporarily unavailable. Refresh to query the source again.',
  'Demanda temporalmente no disponible.': 'Demand is temporarily unavailable.',
  'Cambios desde la última consulta': 'Changes since the last check',
  'Cambios de inventario detectados': 'Inventory changes detected',
  'Marcar revisados': 'Mark reviewed',
  'Alertas de esta sesión. Confirma en la fuente antes de ofrecer una unidad o contactar al cliente.':
    'Alerts from this session. Check the source before offering a unit or contacting a customer.',
  'Dejó de figurar entre las unidades verificadas. Comprueba stock y fuente.':
    'No longer listed among verified units. Check stock and source.',
  'Precio actualizado:': 'Price updated:',
  'Revalida antes de usarlo.': 'Revalidate before using it.',
  'Diseña flujos visuales con eventos y condiciones de tu CRM.':
    'Design visual workflows with CRM events and conditions.',
  'Administra los datos y revisa el historial de cada persona.':
    'Manage details and review each person’s history.',
  'Revisa y busca conversaciones por nombre, teléfono, mensaje o canal.':
    'Review and search conversations by name, phone, message, or channel.',
  'Directorio de contactos': 'Contact directory',
  'Agentes de borrador': 'Draft agents',
  'Política de SofIA': 'SofIA policy',
  'Nuevo agente': 'New agent',
  'Editar agente': 'Edit agent',
  'Crear agente': 'Create agent',
  'Dealer de SofIA': 'SofIA dealer',
  'Crear primera oportunidad': 'Create your first opportunity',
  'Nueva etapa': 'New stage',
  'Nueva automatización': 'New automation',
  'Crear automatización': 'Create automation',
  'Nueva cita': 'New appointment',
  'Nuevo contacto': 'New contact',
  'Nueva carpeta': 'New folder',
  'Crear con IA': 'Create with AI',
  'Crear borrador con IA': 'Create AI draft',
  'Agendar cita': 'Schedule appointment',
  'Crear cita para este día': 'Create an appointment for this day',
  Guardar: 'Save',
  'Guardar cambios': 'Save changes',
  'Guardar borrador': 'Save draft',
  Cancelar: 'Cancel',
  Cerrar: 'Close',
  Crear: 'Create',
  Editar: 'Edit',
  Eliminar: 'Delete',
  'Restaurar oportunidad': 'Restore opportunity',
  'Completar workflow': 'Complete workflow',
  'Añadir etiqueta': 'Add tag',
  'Quitar etiqueta': 'Remove tag',
  'Añadir trigger': 'Add trigger',
  'Agregar nodo': 'Add node',
  'Agregar nodos': 'Add nodes',
  'Configurar etapas': 'Configure stages',
  'Configurar pipeline': 'Configure pipeline',
  'Añadir caso': 'Add case',
  'Detener esta ruta': 'Stop this path',
  'Ejecutar con QA': 'Run with QA',
  'Ver bandeja': 'View inbox',
  'Abrir bandeja': 'Open inbox',
  'Abrir ficha': 'Open profile',
  'Ir a la bandeja completa': 'Go to full inbox',
  'Nueva oportunidad': 'New opportunity',
  'Nombre de la oportunidad': 'Opportunity name',
  'Nombre del contacto': 'Contact name',
  'Da seguimiento a cada oportunidad y conserva su historial en este dealer.':
    'Follow each opportunity and keep its history in this dealer.',
  Nuevo: 'New',
  Ganada: 'Won',
  Perdida: 'Lost',
  Cierre: 'Closing',
  'Crear oportunidad': 'Create opportunity',
  Etapa: 'Stage',
  Monto: 'Amount',
  Valor: 'Value',
  Notas: 'Notes',
  'Guardar oportunidad': 'Save opportunity',
  'Correo electrónico': 'Email',
  Teléfono: 'Phone',
  Dirección: 'Address',
  'País o región': 'Country or region',
  'Próxima acción': 'Next action',
  'Próxima cita': 'Next appointment',
  'Fecha de próxima acción': 'Next action date',
  'Asignada a': 'Assigned to',
  Responsable: 'Assignee',
  'Sin responsable': 'No assignee',
  'Sin contacto': 'No contact',
  'Sin oportunidad': 'No opportunity',
  'Sin oportunidades': 'No opportunities',
  'Sin recordatorio': 'No reminder',
  'Sin definir': 'Not set',
  'Sin confirmar': 'Unconfirmed',
  'Con conversación': 'Has a conversation',
  'Con teléfono o correo registrado': 'Has a phone or email',
  'Buscar contacto existente': 'Find existing contact',
  'Vincular contacto existente': 'Link existing contact',
  'Quitar vínculo': 'Remove link',
  'Selecciona un dealer': 'Select a dealer',
  'Selecciona un usuario': 'Select a user',
  'Selecciona una conversación': 'Select a conversation',
  'Campo a comparar': 'Field to compare',
  'Campo del contacto': 'Contact field',
  'Campo de la condición Switch': 'Switch condition field',
  'Texto del mensaje': 'Message text',
  'Texto del aviso': 'Notification text',
  'Título de la tarea': 'Task title',
  'Título del aviso': 'Notification title',
  'Estado de lectura': 'Read status',
  'Estado registrado en el CRM': 'Status recorded in CRM',
  'Origen y canal': 'Source and channel',
  'Origen de contactos': 'Contact source',
  'Última actividad': 'Last activity',
  'Última actualización': 'Last updated',
  'Último mensaje': 'Last message',
  'Esta semana': 'This week',
  'Semana anterior': 'Previous week',
  'Este mes': 'This month',
  'Hora de inicio': 'Start time',
  'Disponibilidad semanal': 'Weekly availability',
  'Agenda semanal': 'Weekly calendar',
  'Agenda libre': 'Available time',
  'En curso': 'In progress',
  'En proceso': 'In progress',
  'No asistió': 'Did not attend',
  'Consentimiento otorgado': 'Consent granted',
  'No otorgado': 'Not granted',
  'Aún no hay agentes': 'No agents yet',
  'Empieza con un trigger': 'Start with a trigger',
  'Arrastra un nodo al canvas o pulsa + para añadirlo.':
    'Drag a node onto the canvas or press + to add it.',
  'Los nuevos mensajes de este dealer aparecerán aquí.':
    'New messages from this dealer will appear here.',
  'Esta conversación todavía no tiene mensajes.': 'This conversation has no messages yet.',
  'Este contacto todavía no tiene mensajes registrados.':
    'No messages are recorded for this contact yet.',
  'Todavía no hay oportunidades asociadas a este contacto.':
    'There are no opportunities linked to this contact yet.',
  'Este contacto no tiene etiquetas.': 'This contact has no tags.',
  'Este día no tiene citas programadas.': 'There are no appointments scheduled for this day.',
  'No hay dealers disponibles': 'No dealers available',
  'No hay un dealer asociado': 'No dealer assigned',
  'No hay un dealer disponible': 'No dealer available',
  'Tu cuenta necesita una membresía activa para consultar contactos.':
    'Your account needs an active membership to view contacts.',
  'Tu usuario todavía no tiene acceso a un dealer para consultar.':
    'Your user does not have access to a dealer yet.',
  'La fecha inicial debe ser anterior a la fecha final.':
    'The start date must be before the end date.',
  'Sin cambios registrados todavía.': 'No changes recorded yet.',
  'El historial no está disponible en este momento.': 'History is not available right now.',
  'Verás aquí el historial persistido de mensajes.': 'The saved message history will appear here.',
  'HGS CRM · PRIMERA ENTREGA': 'HGS CRM · FIRST RELEASE',
  'No pudimos conectar con HGS CRM.': 'Could not connect to HGS CRM.',
  'No pudimos conectar con el servicio de acceso. Revisa tu conexión e inténtalo de nuevo.':
    'Could not connect to the sign-in service. Check your connection and try again.',
  'Inicia sesión': 'Sign in',
  'Ingresa tu contraseña': 'Enter your password',
  'Olvidé mi contraseña': 'Forgot password',
  'Actividad reciente': 'Recent activity',
  'Historial reciente': 'Recent history',
  'Altas y cambios guardados': 'Saved additions and changes',
  'Con dato de contacto': 'With contact data',
  'Contactos que ya iniciaron una conversación': 'Contacts who already started a conversation',
  'Conversaciones sin leer del dealer actual': 'Unread conversations for the current dealer',
  'Ajusta los nombres y el orden de las etapas para este dealer.':
    'Adjust stage names and order for this dealer.',
  'Busca por nombre, teléfono, correo o referencia de Meta.':
    'Search by name, phone, email, or Meta reference.',
  'Configura agentes sencillos para preparar respuestas que el equipo revisa antes de enviar.':
    'Set up simple agents to prepare replies for the team to review before sending.',
  'Crea uno con instrucciones cortas y una base de conocimiento aprobada si hace falta.':
    'Create one with brief instructions and an approved knowledge base if needed.',
  'Los borradores se guardan por dealer. Puedes publicar revisiones válidas que usen acciones implementadas.':
    'Drafts are saved per dealer. You can publish valid revisions that use supported actions.',
  'El agente solo crea borradores.': 'The agent only creates drafts.',
  'El historial de mensajes es de solo lectura. Las respuestas se habilitarán en la bandeja.':
    'Message history is read-only. Replies will be enabled in the inbox.',
  'La base se comparte con OpenAI junto con el contexto cuando confirmes una generación.':
    'The knowledge base is shared with OpenAI along with context when you confirm a generation.',
  'Incluir archivadas': 'Include archived',
  'Ordenar por': 'Sort by',
  'Selección múltiple': 'Multiple selection',
  'Selecciona un nodo': 'Select a node',
  'No se encontraron nodos.': 'No nodes found.',
  'Configuración del nodo': 'Node settings',
  'Pregunta de clasificación (sí/no)': 'Classification question (yes/no)',
  'Compara el valor del evento sin distinguir mayúsculas. Si no coincide, usa “Por defecto”.':
    'Compare the event value without case sensitivity. If it does not match, use “Default”.',
  'La salida Por defecto se usa cuando el campo está vacío o no coincide con ningún caso.':
    'The Default output is used when the field is empty or does not match any case.',
  'Se aplica al contacto del evento. Debe iniciar con un evento de contacto.':
    'Applies to the event contact. It must start with a contact event.',
  'Actualiza el estado de la cita que originó el evento. Los recordatorios no se envían desde esta acción.':
    'Updates the status of the appointment that triggered the event. Reminders are not sent by this action.',
  'Actualiza la oportunidad que originó el evento, dentro del dealer del workflow.':
    'Updates the opportunity that triggered the event, within the workflow dealer.',
  'Actualiza read_at en la conversación del evento dentro del dealer del workflow. No genera un nuevo evento.':
    'Updates read_at on the event conversation within the workflow dealer. It does not create a new event.',
  'Entre 1 segundo y 365 días. El run se guarda y se reanuda automáticamente.':
    'Between 1 second and 365 days. The run is saved and resumed automatically.',
  'Entre 1 y 20 mensajes más recientes del dealer y conversación de origen.':
    'From 1 to 20 of the dealer’s most recent messages in the source conversation.',
  'La tarea queda ligada al contacto del evento y vence entre 1 hora y 1 año.':
    'The task is linked to the event contact and is due between 1 hour and 1 year.',
  'Las acciones CRM modifican solo el registro que originó el evento y dentro del dealer del workflow.':
    'CRM actions only change the record that triggered the event, within the workflow dealer.',
  'Se guardará en el pipeline del dealer actual.':
    'It will be saved to the current dealer’s pipeline.',
  'Se verá en la bandeja de notificaciones del asesor. Hasta 1.000 caracteres.':
    'It will appear in the advisor’s notification inbox. Up to 1,000 characters.',
  'El horario se valida con la zona y disponibilidad del dealer.':
    'The schedule is checked against the dealer’s time zone and availability.',
  'La agenda aparecerá cuando tengas acceso a un dealer.':
    'The calendar will appear when you have access to a dealer.',
  'Las automatizaciones pueden crear seguimientos asignados a este dealer.':
    'Automations can create follow-ups assigned to this dealer.',
  'Seguimientos creados por el equipo y las automatizaciones.':
    'Follow-ups created by the team and automations.',
  'Un contacto puede aparecer en más de un canal': 'A contact can appear in more than one channel',
  'Los contactos se consultan por separado para proteger los datos de cada empresa.':
    'Contacts are queried separately to protect each company’s data.',
  'Los contactos manuales no se conectan a Meta ni pueden recibir mensajes hasta vincular un canal.':
    'Manual contacts are not connected to Meta and cannot receive messages until a channel is linked.',
  'Modelo OpenAI': 'OpenAI model',
  'Máximo de mensajes': 'Maximum messages',
  'Máximo de mensajes recientes': 'Maximum recent messages',
  'Duración (segundos)': 'Duration (seconds)',
  'Vence en horas': 'Due in hours',
  'Instrucciones esenciales': 'Essential instructions',
  'Idioma preferido': 'Preferred language',
  'Base de conocimiento aprobada': 'Approved knowledge base',
  'Indicadores del dealer': 'Dealer metrics',
  'Resumen de contactos': 'Contact summary',
  'Filtros del reporte': 'Report filters',
  'Dealer del reporte': 'Report dealer',
  'Detalles para el seguimiento': 'Follow-up details',
  'Detalle de conversación': 'Conversation details',
  'Detalle de la tarea': 'Task details',
  'Lista de conversaciones': 'Conversation list',
  'Nombre de la cita': 'Appointment name',
  'Nuevo estado de la cita': 'New appointment status',
  'Nueva etapa de la oportunidad': 'New opportunity stage',
  'Nuevo valor del contacto': 'New contact value',
  'Acción de etiqueta': 'Tag action',
  'Nombre de la etiqueta': 'Tag name',
  'Paginación de workflows': 'Workflow pagination',
  'Ubicación de automatizaciones': 'Automation location',
  'Arrastra para encerrar nodos. Mantén Shift para sumar a la selección.':
    'Drag to select nodes. Hold Shift to add to the selection.',
  'Escribe un mensaje…': 'Write a message…',
  'Escribe tu mensaje': 'Write your message',
  'Escribe la respuesta al cliente': 'Write a reply to the customer',
  'Escribe un mensaje': 'Write a message',
  'Ej. Llamar para confirmar': 'E.g. Call to confirm',
  'Ej. Nuevo lead necesita seguimiento': 'E.g. New lead needs follow-up',
  'Ej. Prueba de manejo': 'E.g. Test drive',
  'Ej. SUV familiar': 'E.g. Family SUV',
  'Ej. financiación': 'E.g. financing',
  '¿El cliente está preguntando por financiación?': 'Is the customer asking about financing?',
  'Describe lo que debe revisar el asesor': 'Describe what the advisor should review',
  'Instrucciones para el asesor (opcional)': 'Advisor instructions (optional)',
  'Información aprobada del dealer para responder preguntas…':
    'Dealer-approved information for answering questions…',
  'Define el tono, objetivo y límites del agente…': 'Set the agent’s tone, goal, and limits…',
  'Aún no hay oportunidades': 'No opportunities yet',
  'No hay tareas': 'No tasks',
  'Sin conversaciones en la selección actual.': 'No conversations in the current selection.',
  'No se pudo cargar la actividad de todas las oportunidades vinculadas.':
    'Could not load activity for all linked opportunities.',
  'La clasificación externa se desactiva por defecto y solo funciona si se habilita en el entorno local.':
    'External classification is disabled by default and only works when enabled in the local environment.',
  'Confirmo que quiero enviar este contexto a OpenAI para preparar un borrador.':
    'I confirm that I want to send this context to OpenAI to prepare a draft.',
  'Según el registro del contacto': 'Based on the contact record',
  'Según la conversación pendiente más antigua': 'Based on the oldest pending conversation',
  Consentimiento: 'Consent',
  'Integración de Meta para la plataforma y configuración aislada por dealer.':
    'Platform Meta integration and dealer-isolated settings.',
  'ALCANCE DEL ADMINISTRADOR': 'ADMINISTRATOR SCOPE',
  'Meta se configura a nivel plataforma': 'Meta is configured at platform level',
  'Administra el simulador OAuth/Graph de HGS CRM aquí; cada dealer mantiene sus propios activos y conexiones.':
    'Manage the HGS CRM OAuth/Graph simulator here; each dealer keeps its own assets and connections.',
  'INTEGRACIONES · SOLO LOCAL': 'INTEGRATIONS · LOCAL ONLY',
  'Meta API · Simulador': 'Meta API · Simulator',
  'Configura el flujo sintético OAuth/Graph y revisa páginas, Instagram y un número de prueba por dealer.':
    'Configure the synthetic OAuth/Graph flow and review pages, Instagram, and a test number for each dealer.',
  SIMULADO: 'SIMULATED',
  'Sin conexión externa': 'No external connection',
  'Este panel no solicita ni guarda App Secret, no inicia OAuth real y no contacta Meta. El callback debe permanecer en localhost.':
    'This panel does not request or store an App Secret, start real OAuth, or contact Meta. The callback must stay on localhost.',
  'Cargando configuración…': 'Loading configuration…',
  'ID de aplicación simulado': 'Simulated application ID',
  'Callback local': 'Local callback',
  'Permisos incluidos en la simulación': 'Permissions included in the simulation',
  'Ver páginas disponibles': 'View available pages',
  'Mensajería de Facebook': 'Facebook messaging',
  'Consultar Instagram': 'View Instagram',
  'Mensajería de Instagram': 'Instagram messaging',
  'Mensajería de WhatsApp': 'WhatsApp messaging',
  'Guardar simulación': 'Save simulation',
  'Ejecutar prueba local': 'Run local test',
  'Configuración del simulador guardada en la base de datos.':
    'Simulator settings saved to the database.',
  'Simulación completada: 0 solicitudes externas.': 'Simulation complete: 0 external requests.',
  'Resultado:': 'Result:',
  completado: 'complete',
  ' solicitudes externas · datos sintéticos para ': ' external requests · synthetic data for ',
  ' dealers aislados': ' isolated dealers',
  'Activos ficticios': 'Synthetic assets',
  'WhatsApp de prueba ': 'WhatsApp test number ',
  ' · ID ': ' · ID ',
  'oauth authorization': 'OAuth authorization',
  'oauth callback': 'OAuth callback',
  'graph assets': 'Graph assets',
  'permissions denied': 'Permissions denied',
  'cancelled authorization': 'Cancelled authorization',
  'ambiguous assets': 'Ambiguous assets',
  'revoked credentials': 'Revoked credentials',
  'network guard': 'Network guard',
  passed: 'passed',
  failed: 'failed',
  'No pudimos cargar la configuración del simulador.': 'Could not load simulator settings.',
  'No pudimos guardar la configuración.': 'Could not save the settings.',
  'No pudimos ejecutar la simulación.': 'Could not run the simulation.',
  'POLÍTICA DE RESPUESTA': 'DEALER POLICY',
  'Valores del dealer': 'Dealer values',
  'Define el rango de enganche por tipo de vehículo y qué valores hereda de la política compartida.':
    'Set down payment ranges by vehicle type and choose which values inherit from the shared policy.',
  'Versión activa': 'Active version',
  'Base · ': 'Base · ',
  'Enganche por vehículo': 'Down payment by vehicle',
  'El mínimo es el piso de referencia; el objetivo es la meta que SofIA usa para esa categoría, no un tope. Los campos vacíos heredan valores compartidos si existen; si no, SofIA no afirmará un monto. Montos en USD.':
    'The minimum is a reference floor; the target is SofIA’s goal for that category, not a cap. Empty fields inherit shared values when available; otherwise SofIA will not state an amount. Amounts in USD.',
  'Sin mínimo configurado': 'No minimum configured',
  'Sin objetivo configurado': 'No target configured',
  Otro: 'Other',
  'Agrega una categoría y asígnale un nombre, como “Camión” o “Carro de lujo”.':
    'Add a category and name it, such as “Truck” or “Luxury car”.',
  'Nombre del vehículo': 'Vehicle name',
  Quitar: 'Remove',
  Requerido: 'Required',
  Opcional: 'Optional',
  '+ Agregar otro tipo de vehículo': '+ Add another vehicle type',
  'Horario silencioso': 'Quiet hours',
  'Fuera de este horario, el motor puede enviar respuestas automáticas.':
    'Outside these hours, the engine may send automatic replies.',
  'Aplicación para este dealer': 'Apply to this dealer',
  'Heredar política · ': 'Inherit policy · ',
  'Activar para este dealer': 'Enable for this dealer',
  'Desactivar para este dealer': 'Disable for this dealer',
  Desde: 'From',
  Hasta: 'To',
  'Horario compartido:': 'Shared hours:',
  'Revisar cambios': 'Review changes',
  'Preparando…': 'Preparing…',
  'Guardar versión': 'Save version',
  'Guardando…': 'Saving…',
  'VISTA PREVIA': 'PREVIEW',
  'Así responderá SofIA': 'How SofIA will respond',
  'La vista previa vence en 10 minutos y se invalida si otra persona guarda cambios.':
    'The preview expires in 10 minutes and becomes invalid if someone else saves changes.',
  Compartido: 'Shared',
  Dealer: 'Dealer',
  'Historial de versiones': 'Version history',
  'Proponer valores compartidos': 'Propose shared values',
  'No hay overrides guardados. Este dealer usa la política compartida.':
    'No saved overrides. This dealer uses the shared policy.',
  Revisar: 'Review',
  'Cargando política e historial…': 'Loading policy and history…',
  'No pudimos cargar las políticas del dealer.': 'Could not load dealer policies.',
  'No pudimos preparar la vista previa.': 'Could not prepare the preview.',
  'No pudimos guardar la política.': 'Could not save the policy.',
  'El simulador local de Meta está desactivado.': 'The local Meta simulator is disabled.',
  'Indica una URL de callback local válida.': 'Enter a valid local callback URL.',
  'El callback del simulador debe apuntar a loopback (localhost).':
    'The simulator callback must point to loopback (localhost).',
  'Selecciona uno o más permisos del catálogo simulado, sin duplicados.':
    'Select one or more simulated permissions without duplicates.',
  'Ajustes de la plataforma y acceso a la configuración de cada dealer.':
    'Platform settings and access to each dealer’s configuration.',
  SECCIONES: 'SECTIONS',
  'Simulador de la plataforma': 'Platform simulator',
  'Configuración por dealer': 'Dealer settings',
  'INTEGRACIÓN DE PLATAFORMA': 'PLATFORM INTEGRATION',
  'Administra el simulador global de OAuth/Graph. Las conexiones y activos pertenecen a cada dealer.':
    'Manage the global OAuth/Graph simulator. Connections and assets belong to each dealer.',
  'CONFIGURACIÓN AISLADA': 'ISOLATED CONFIGURATION',
}

type TextState = { source: string; output: string }
type AttributeState = Map<string, TextState>

export function translateUiText(value: string, language: Language): string {
  if (language !== 'en') return value
  const trimmed = value.trim()
  let translated = regressionEnglish[trimmed] ?? english[trimmed]
  if (!translated) {
    translated = trimmed
      .replace(
        /^hace (\d+) (min|h|días)$/,
        (_, count, unit) => `${count} ${unit === 'días' ? 'days' : unit} ago`,
      )
      .replace(
        /^(\d+) sin leer · la lectura no cierra la espera$/,
        '$1 unread · reading does not end the wait',
      )
      .replace(
        /^Versión (\d+) · Entrega (habilitada|desactivada)$/,
        (_, version, state) =>
          `Version ${version} · Delivery ${state === 'habilitada' ? 'enabled' : 'disabled'}`,
      )
      .replace(/^Versión (\d+)$/, 'Version $1')
      .replace(/^(\d+) de (\d+) cuentas coinciden$/, '$1 of $2 accounts match')
      .replace(/^Abrir ficha de (.+)$/, 'Open profile for $1')
      .replace(/^Abrir oportunidad: (.+)$/, 'Open opportunity: $1')
      .replace(/^Estado de (.+)$/, 'Status for $1')
      .replace(/^Etapa de (.+)$/, 'Stage for $1')
      .replace(/^Responsable de (.+)$/, 'Assignee for $1')
      .replace(/^Asignada a (.+)$/, 'Assigned to $1')
      .replace(/^Responsable: (.+)$/, 'Assignee: $1')
      .replace(/^Consultado a las (.+)$/, 'Fetched at $1')
      .replace(/^(\d+) contactos$/, '$1 contacts')
      .replace(/^(\d+) cambios recientes$/, '$1 recent changes')
      .replace(/^(\d+) oportunidades vinculadas$/, '$1 linked opportunities')
      .replace(/^(\d+) conversaciones recientes$/, '$1 recent conversations')
      .replace(/^(\d+) activas$/, '$1 active')
      .replace(/^([+-]?\d+) frente al período anterior$/, '$1 compared with the previous period')
      .replace(/^Ver trazabilidad de (.+)$/, 'View trace for $1')
    if (translated === trimmed) return value
  }
  if (!translated) return value
  return value.replace(trimmed, translated)
}

export function localizeRenderedDom(
  root: HTMLElement,
  language: Language,
  sources: WeakMap<Text, TextState>,
  attributes: WeakMap<Element, AttributeState>,
): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let node = walker.nextNode()
  while (node) {
    const text = node as Text
    if (
      text.parentElement?.closest(
        '[translate="no"], [data-ui-content], textarea, script, style, code, pre',
      )
    ) {
      node = walker.nextNode()
      continue
    }
    const state = sources.get(text)
    const source = state && text.data === state.output ? state.source : text.data
    const output = translateUiText(source, language)
    sources.set(text, { source, output })
    if (text.data !== output) text.data = output
    node = walker.nextNode()
  }

  const translatableAttributes = ['aria-label', 'placeholder', 'title', 'alt']
  root.querySelectorAll<HTMLElement>('*').forEach((element) => {
    if (element.closest('[translate="no"], [data-ui-content]')) return
    const state = attributes.get(element) ?? new Map<string, TextState>()
    for (const name of translatableAttributes) {
      const value = element.getAttribute(name)
      if (value === null) continue
      const previous = state.get(name)
      const source = previous && value === previous.output ? previous.source : value
      const output = translateUiText(source, language)
      state.set(name, { source, output })
      if (value !== output) element.setAttribute(name, output)
    }
    attributes.set(element, state)
  })
}

export function useLocalizedRenderedDom(language: Language) {
  const rootRef = useRef<HTMLElement>(null)
  const textSources = useRef(new WeakMap<Text, TextState>())
  const attributeSources = useRef(new WeakMap<Element, AttributeState>())
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const localize = () =>
      localizeRenderedDom(root, language, textSources.current, attributeSources.current)
    localize()
    const observer = new MutationObserver(localize)
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
      attributeFilter: ['aria-label', 'placeholder', 'title', 'alt'],
    })
    return () => observer.disconnect()
  }, [language])
  return rootRef
}
