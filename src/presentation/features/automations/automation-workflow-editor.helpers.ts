import type {
  AutomationEvent,
  ConditionField,
  ConditionOperator,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeType,
} from '../../../domain/automation/workflow'
import type { IconName } from '../../app/navigation'

export type WorkflowListItem = {
  id: string
  name: string
  folderId: string | null
  draftRevision: number
  publishedRevision: number | null
  updatedAt: string
}

export const FIELD_OPTIONS: Array<{ value: ConditionField; label: string }> = [
  { value: 'event.type', label: 'Tipo de evento' },
  { value: 'event.origin', label: 'Origen del evento' },
  { value: 'contact.source', label: 'Origen del contacto' },
  { value: 'message.channel', label: 'Canal del mensaje' },
  { value: 'conversation.status', label: 'Estado de conversación' },
  { value: 'opportunity.stage', label: 'Etapa de oportunidad' },
  { value: 'appointment.status', label: 'Estado de cita' },
]

export const OPERATOR_OPTIONS: Array<{ value: ConditionOperator; label: string }> = [
  { value: 'equals', label: 'es igual a' },
  { value: 'not_equals', label: 'no es igual a' },
  { value: 'contains', label: 'contiene' },
  { value: 'is_empty', label: 'está vacío' },
  { value: 'is_not_empty', label: 'tiene un valor' },
]

export const OPPORTUNITY_STAGE_OPTIONS = [
  { value: 'new', label: 'Nuevo' },
  { value: 'working', label: 'En proceso' },
  { value: 'closing', label: 'Cierre' },
  { value: 'won', label: 'Ganada' },
  { value: 'lost', label: 'Perdida' },
] as const

export const APPOINTMENT_STATUS_OPTIONS = [
  { value: 'scheduled', label: 'Programada' },
  { value: 'confirmed', label: 'Confirmada' },
  { value: 'cancelled', label: 'Cancelada' },
  { value: 'completed', label: 'Completada' },
  { value: 'no_show', label: 'No asistió' },
] as const

export const EVENT_DESCRIPTIONS: Record<AutomationEvent, string> = {
  'contact.created': 'Se activa cuando se crea un contacto nuevo en este dealer.',
  'contact.updated':
    'Se activa cuando cambia información del contacto, como nombre, teléfono, correo, idioma o consentimiento.',
  'message.received': 'Se activa cuando el CRM recibe un mensaje entrante de un cliente.',
  'message.sent': 'Se activa cuando un mensaje saliente queda enviado correctamente.',
  'conversation.assigned':
    'Se activa cuando una conversación se asigna, cambia de asesor o queda sin asignar.',
  'conversation.status_changed':
    'Se activa cuando una conversación cambia de estado, por ejemplo entre abierta y cerrada.',
  'opportunity.created': 'Se activa cuando se crea una oportunidad comercial.',
  'opportunity.stage_changed': 'Se activa cuando una oportunidad cambia de etapa en el pipeline.',
  'opportunity.assigned':
    'Se activa cuando una oportunidad se asigna, cambia de asesor o queda sin asignar.',
  'opportunity.archived': 'Se activa cuando una oportunidad se archiva.',
  'opportunity.restored': 'Se activa cuando una oportunidad archivada vuelve al pipeline.',
  'opportunity.next_action_changed':
    'Se activa cuando cambia la próxima acción o su fecha de seguimiento.',
  'appointment.created': 'Se activa cuando se agenda una cita nueva.',
  'appointment.updated':
    'Se activa cuando cambian los datos de una cita, como hora, lugar o notas.',
  'appointment.status_changed':
    'Se activa cuando una cita cambia de estado, por ejemplo confirmada o cancelada.',
  'appointment.rescheduled': 'Se activa cuando una cita cambia de fecha u hora.',
}

export type WorkflowNodeTone =
  | 'trigger'
  | 'logic'
  | 'conversation'
  | 'intelligence'
  | 'timing'
  | 'sales'
  | 'assignment'
  | 'appointment'
  | 'contact'
  | 'task'
  | 'communication'
  | 'terminal'

export const NODE_PALETTE: Array<{
  type: WorkflowNodeType
  title: string
  description: string
  icon: IconName
  tone: WorkflowNodeTone
}> = [
  {
    type: 'trigger.event',
    title: 'Trigger de evento',
    description: 'Entrada del workflow',
    icon: 'zap',
    tone: 'trigger',
  },
  {
    type: 'condition.if',
    title: 'Condición IF',
    description: 'Rutas verdadero / falso',
    icon: 'git-branch',
    tone: 'logic',
  },
  {
    type: 'condition.switch',
    title: 'Condición Switch',
    description: 'Rutas por valor y una salida por defecto',
    icon: 'route',
    tone: 'logic',
  },
  {
    type: 'conversation.evaluate_messages',
    title: 'Evaluar mensajes',
    description: 'Buscar texto en el último mensaje o historial reciente',
    icon: 'message-search',
    tone: 'conversation',
  },
  {
    type: 'conversation.classify_intent',
    title: 'Clasificar intención con IA',
    description: 'Responder una pregunta sí/no con hasta 5 mensajes recientes',
    icon: 'brain',
    tone: 'intelligence',
  },
  {
    type: 'flow.wait',
    title: 'Esperar',
    description: 'Pausa y reanuda el workflow',
    icon: 'clock',
    tone: 'timing',
  },
  {
    type: 'opportunity.update_stage',
    title: 'Cambiar etapa',
    description: 'Actualizar oportunidad del evento',
    icon: 'trending-up',
    tone: 'sales',
  },
  {
    type: 'opportunity.assign',
    title: 'Asignar oportunidad',
    description: 'Elegir un asesor activo para la oportunidad',
    icon: 'user-round',
    tone: 'assignment',
  },
  {
    type: 'appointment.update_status',
    title: 'Cambiar estado de cita',
    description: 'Actualizar la cita del evento',
    icon: 'calendar-check',
    tone: 'appointment',
  },
  {
    type: 'contact.manage_tag',
    title: 'Gestionar etiqueta',
    description: 'Añadir o quitar del contacto',
    icon: 'tags',
    tone: 'contact',
  },
  {
    type: 'contact.update_field',
    title: 'Actualizar campo',
    description: 'Nombre o idioma preferido',
    icon: 'contact-edit',
    tone: 'contact',
  },
  {
    type: 'task.create',
    title: 'Crear tarea',
    description: 'Crear seguimiento para el contacto del evento',
    icon: 'list-check',
    tone: 'task',
  },
  {
    type: 'conversation.assign',
    title: 'Asignar conversación',
    description: 'Elegir un asesor activo del dealer',
    icon: 'message-user',
    tone: 'conversation',
  },
  {
    type: 'conversation.assign_round_robin',
    title: 'Asignar en ronda',
    description: 'Rotar entre asesores con cada mensaje entrante',
    icon: 'message-rotate',
    tone: 'conversation',
  },
  {
    type: 'conversation.update_read_status',
    title: 'Actualizar estado de lectura',
    description: 'Marcar la conversación leída o no leída',
    icon: 'mail-check',
    tone: 'conversation',
  },
  {
    type: 'notification.create',
    title: 'Aviso interno',
    description: 'Notificar a un usuario activo de este dealer',
    icon: 'bell',
    tone: 'communication',
  },
  {
    type: 'message.send',
    title: 'Enviar mensaje',
    description: 'Enviar al contacto por el canal Meta conectado',
    icon: 'message-send',
    tone: 'communication',
  },
  {
    type: 'flow.end',
    title: 'Fin',
    description: 'Cierra una ruta',
    icon: 'stop-circle',
    tone: 'terminal',
  },
]

export function nodeIconName(type: WorkflowNodeType): IconName {
  return NODE_PALETTE.find((item) => item.type === type)!.icon
}

export function nodeIconTone(type: WorkflowNodeType): WorkflowNodeTone {
  return NODE_PALETTE.find((item) => item.type === type)!.tone
}

export const NODE_WIDTH = 250
export const NODE_HEIGHT = 136
export const CANVAS_WIDTH = 1800
export const CANVAS_HEIGHT = 1150
export const CANVAS_PADDING = 360
export const MINIMAP_INSET = 10
export const MINIMAP_WIDTH = 160
export const MINIMAP_HEIGHT = 94
export const EDITOR_WORKFLOW_KEY = 'bdc-os:automation-editor:'

export function createWorkflowNode(type: WorkflowNodeType, index: number): WorkflowNode {
  const position = () => ({ x: 120 + (index % 4) * 330, y: 100 + Math.floor(index / 4) * 230 })
  const id = crypto.randomUUID()
  switch (type) {
    case 'trigger.event':
      return { id, type, position: position(), config: { eventType: 'message.received' } }
    case 'condition.if':
      return {
        id,
        type,
        position: position(),
        config: { field: 'message.channel', operator: 'equals', value: 'messenger' },
      }
    case 'condition.switch':
      return {
        id,
        type,
        position: position(),
        config: {
          field: 'message.channel',
          cases: [
            { id: crypto.randomUUID(), value: 'whatsapp' },
            { id: crypto.randomUUID(), value: 'messenger' },
          ],
        },
      }
    case 'conversation.evaluate_messages':
      return {
        id,
        type,
        position: position(),
        config: { source: 'latest', operator: 'contains', text: '', maxMessages: 1 },
      }
    case 'conversation.classify_intent':
      return { id, type, position: position(), config: { question: '', maxMessages: 3 } }
    case 'flow.wait':
      return { id, type, position: position(), config: { durationSeconds: 60 } }
    case 'opportunity.update_stage':
      return { id, type, position: position(), config: { stage: 'working' } }
    case 'opportunity.assign':
      return { id, type, position: position(), config: { assignedUserId: null } }
    case 'appointment.update_status':
      return { id, type, position: position(), config: { status: 'confirmed' } }
    case 'contact.manage_tag':
      return { id, type, position: position(), config: { action: 'add', tag: '' } }
    case 'contact.update_field':
      return { id, type, position: position(), config: { field: 'preferredLanguage', value: 'es' } }
    case 'task.create':
      return {
        id,
        type,
        position: position(),
        config: { title: '', description: '', assignedUserId: null, dueInHours: 24 },
      }
    case 'conversation.assign':
      return { id, type, position: position(), config: { assignedUserId: null } }
    case 'conversation.assign_round_robin':
      return { id, type, position: position(), config: { advisorIds: [] } }
    case 'conversation.update_read_status':
      return { id, type, position: position(), config: { isRead: true } }
    case 'notification.create':
      return {
        id,
        type,
        position: position(),
        config: { recipientUserId: '', title: '', body: '' },
      }
    case 'message.send':
      return { id, type, position: position(), config: { body: '' } }
    case 'flow.end':
      return { id, type, position: position(), config: { outcome: 'complete' } }
  }
}

export function nodeTitle(node: WorkflowNode): string {
  if (node.type === 'trigger.event') return 'Evento de CRM'
  if (node.type === 'condition.if') return 'Condición IF'
  if (node.type === 'condition.switch') return 'Condición Switch'
  if (node.type === 'conversation.evaluate_messages') return 'Evaluar mensajes de conversación'
  if (node.type === 'conversation.classify_intent') return 'Clasificar intención con IA'
  if (node.type === 'flow.wait') return 'Esperar'
  if (node.type === 'opportunity.update_stage') return 'Cambiar etapa de oportunidad'
  if (node.type === 'opportunity.assign') return 'Asignar oportunidad'
  if (node.type === 'appointment.update_status') return 'Cambiar estado de cita'
  if (node.type === 'contact.manage_tag')
    return node.config.action === 'add'
      ? 'Añadir etiqueta al contacto'
      : 'Quitar etiqueta del contacto'
  if (node.type === 'contact.update_field') return 'Actualizar campo del contacto'
  if (node.type === 'task.create') return 'Crear tarea de seguimiento'
  if (node.type === 'conversation.assign') return 'Asignar conversación'
  if (node.type === 'conversation.assign_round_robin') return 'Asignar en ronda'
  if (node.type === 'conversation.update_read_status')
    return node.config.isRead ? 'Marcar conversación leída' : 'Marcar conversación no leída'
  if (node.type === 'notification.create') return 'Enviar aviso interno'
  if (node.type === 'message.send') return 'Enviar mensaje'
  return 'Fin de ruta'
}

export function contactFieldTitle(field: 'displayName' | 'preferredLanguage'): string {
  return field === 'displayName' ? 'Nombre' : 'Idioma preferido'
}

export function fieldTitle(field: ConditionField): string {
  return FIELD_OPTIONS.find((item) => item.value === field)?.label ?? field
}

export function nodeHeight(node: WorkflowNode): number {
  return node.type === 'condition.switch'
    ? Math.max(NODE_HEIGHT, 112 + (node.config.cases.length + 1) * 22)
    : NODE_HEIGHT
}

export function outputPorts(
  node: WorkflowNode,
): Array<{ port: WorkflowEdge['sourcePort']; label: string }> {
  if (
    node.type === 'condition.if' ||
    node.type === 'conversation.evaluate_messages' ||
    node.type === 'conversation.classify_intent'
  )
    return [
      { port: 'true', label: 'verdadero' },
      { port: 'false', label: 'falso' },
    ]
  if (node.type === 'condition.switch')
    return [
      ...node.config.cases.map((item) => ({
        port: `case:${item.id}` as const,
        label: item.value || 'Caso sin valor',
      })),
      { port: 'default' as const, label: 'Por defecto' },
    ]
  return []
}

export function outputPortOffset(node: WorkflowNode, port: WorkflowEdge['sourcePort']): number {
  if (
    node.type === 'condition.if' ||
    node.type === 'conversation.evaluate_messages' ||
    node.type === 'conversation.classify_intent'
  )
    return port === 'true' ? 103 : 122
  if (node.type === 'condition.switch')
    return (
      94 +
      Math.max(
        0,
        outputPorts(node).findIndex((item) => item.port === port),
      ) *
        22
    )
  return nodeHeight(node) - 20
}

export function canvasSize(nodes: WorkflowNode[]): { width: number; height: number } {
  return {
    width: Math.max(
      CANVAS_WIDTH,
      ...nodes.map((node) => node.position.x + NODE_WIDTH + CANVAS_PADDING),
    ),
    height: Math.max(
      CANVAS_HEIGHT,
      ...nodes.map((node) => node.position.y + nodeHeight(node) + CANVAS_PADDING),
    ),
  }
}
