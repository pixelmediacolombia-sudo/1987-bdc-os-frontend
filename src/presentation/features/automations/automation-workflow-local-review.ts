import {
  validateWorkflow,
  workflowIfCombinator,
  workflowIfConditions,
  type ConditionField,
  type ConditionOperator,
  type WorkflowDefinition,
  type WorkflowEdge,
  type WorkflowNode,
} from '../../../domain/automation/workflow'
import { NODE_PALETTE } from './automation-workflow-editor.helpers'

export type WorkflowSimulationInput = {
  eventOrigin: string
  contactSource: string
  messageChannel: string
  conversationStatus: string
  opportunityStage: string
  appointmentStatus: string
  latestMessage: string
  recentMessages: string
  intentMatches: boolean
  userNames: Record<string, string>
}

export type WorkflowSimulationStep = {
  index: number
  nodeId: string
  nodeType: WorkflowNode['type']
  title: string
  result: 'ready' | 'branch' | 'preview' | 'complete' | 'stopped' | 'blocked'
  detail: string
  route?: string
}

export type WorkflowSimulationResult = {
  status: 'complete' | 'stopped' | 'blocked'
  steps: WorkflowSimulationStep[]
  issue?: string
}

export type WorkflowDefinitionChange = {
  kind: 'added' | 'removed' | 'changed'
  label: string
  details: string[]
}

export type WorkflowDefinitionDiff = {
  nameChanged: boolean
  nodeChanges: WorkflowDefinitionChange[]
  edgeChanges: WorkflowDefinitionChange[]
  unchanged: boolean
}

const nodeLabel = (node: WorkflowNode) =>
  NODE_PALETTE.find((item) => item.type === node.type)?.title ?? node.type
const stageLabels: Record<string, string> = {
  new: 'Nuevo',
  working: 'En proceso',
  closing: 'Cierre',
  won: 'Ganado',
  lost: 'Perdido',
}
const appointmentLabels: Record<string, string> = {
  scheduled: 'Programada',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  completed: 'Completada',
  no_show: 'No asistió',
}

export const DEFAULT_WORKFLOW_SIMULATION_INPUT: WorkflowSimulationInput = {
  eventOrigin: 'generic_webhook',
  contactSource: 'website-form',
  messageChannel: 'messenger',
  conversationStatus: 'open',
  opportunityStage: 'new',
  appointmentStatus: 'scheduled',
  latestMessage: 'Quiero conocer más información.',
  recentMessages: 'Quiero conocer más información.',
  intentMatches: true,
  userNames: {},
}

export function simulateWorkflow(
  definition: WorkflowDefinition,
  input: WorkflowSimulationInput,
): WorkflowSimulationResult {
  const issues = validateWorkflow(definition)
  if (issues.length)
    return { status: 'blocked', steps: [], issue: issues.map((issue) => issue.message).join(' ') }

  const nodes = new Map(definition.nodes.map((node) => [node.id, node]))
  const trigger = definition.nodes.find((node) => node.type === 'trigger.event')
  if (!trigger || trigger.type !== 'trigger.event')
    return { status: 'blocked', steps: [], issue: 'No encontramos el trigger del workflow.' }

  const steps: WorkflowSimulationStep[] = []
  let current: WorkflowNode | undefined = trigger
  for (let guard = 0; current && guard <= definition.nodes.length; guard += 1) {
    const node = current
    let route: WorkflowEdge['sourcePort'] | undefined
    let result: WorkflowSimulationStep['result'] = 'ready'
    let detail = ''

    switch (node.type) {
      case 'trigger.event':
        detail = `Recibiría el evento ${node.config.eventType} con origen ${input.eventOrigin || 'sin origen'}.`
        route = 'next'
        break
      case 'condition.if': {
        const conditions = workflowIfConditions(node.config)
        const combinator = workflowIfCombinator(node.config)
        const matchedResults = conditions.map((condition) =>
          compare(
            fieldValue(condition.field, input, trigger.config.eventType),
            condition.operator,
            condition.value ?? '',
          ),
        )
        const matched =
          combinator === 'and' ? matchedResults.every(Boolean) : matchedResults.some(Boolean)
        route = matched ? 'true' : 'false'
        result = 'branch'
        detail = `${conditions.length} ${conditions.length === 1 ? 'condición' : 'condiciones'} combinada${conditions.length === 1 ? '' : 's'} con ${combinator === 'and' ? 'Y' : 'O'}; ${matchedResults.filter(Boolean).length} coincide${matchedResults.filter(Boolean).length === 1 ? '' : 'n'}. Ruta ${matched ? 'verdadera' : 'falsa'}.`
        break
      }
      case 'condition.switch': {
        const actual = fieldValue(node.config.field, input, trigger.config.eventType)
        const found = node.config.cases.find((item) => item.value === actual)
        route = found ? `case:${found.id}` : 'default'
        result = 'branch'
        detail = `${fieldLabel(node.config.field)} tiene el valor “${actual || 'vacío'}”. ${found ? `Coincide con “${found.value}”.` : 'Continúa por la ruta por defecto.'}`
        break
      }
      case 'conversation.evaluate_messages': {
        const messages =
          node.config.source === 'latest'
            ? [input.latestMessage]
            : input.recentMessages.split('\n').filter(Boolean).slice(-node.config.maxMessages)
        const contains = messages.some((message) =>
          message.toLocaleLowerCase().includes(node.config.text.toLocaleLowerCase()),
        )
        const matched = node.config.operator === 'contains' ? contains : !contains
        route = matched ? 'true' : 'false'
        result = 'branch'
        detail = `Revisaría ${messages.length} mensaje${messages.length === 1 ? '' : 's'} sintético${messages.length === 1 ? '' : 's'} y ${matched ? 'encontraría' : 'no encontraría'} “${node.config.text}”. Ruta ${matched ? 'verdadera' : 'falsa'}.`
        break
      }
      case 'conversation.classify_intent':
        route = input.intentMatches ? 'true' : 'false'
        result = 'branch'
        detail = `Usaría el resultado sintético “${input.intentMatches ? 'coincide' : 'no coincide'}” para la pregunta “${node.config.question}”. No se llama a un modelo.`
        break
      case 'flow.wait':
        result = 'preview'
        detail = `Esperaría ${node.config.durationSeconds} segundos; el simulador continúa sin pausa ni temporizador.`
        route = 'next'
        break
      case 'flow.end':
        result = node.config.outcome === 'complete' ? 'complete' : 'stopped'
        detail =
          node.config.outcome === 'complete'
            ? 'La ruta terminaría correctamente.'
            : 'La ruta terminaría con resultado detenido.'
        steps.push({
          index: steps.length + 1,
          nodeId: node.id,
          nodeType: node.type,
          title: nodeLabel(node),
          result,
          detail,
        })
        return { status: node.config.outcome === 'complete' ? 'complete' : 'stopped', steps }
      default:
        result = 'preview'
        detail = actionPreview(node, input)
        route = 'next'
        break
    }

    steps.push({
      index: steps.length + 1,
      nodeId: node.id,
      nodeType: node.type,
      title: nodeLabel(node),
      result,
      detail,
      ...(route && result === 'branch' ? { route: routeLabel(route) } : {}),
    })
    const edge = definition.edges.find(
      (candidate) => candidate.source === node.id && candidate.sourcePort === route,
    )
    if (!edge)
      return {
        status: 'blocked',
        steps,
        issue: 'La ruta sintética no tiene una conexión de salida.',
      }
    current = nodes.get(edge.target)
  }

  return {
    status: 'blocked',
    steps,
    issue: 'La simulación alcanzó el límite de nodos sin llegar a un final.',
  }
}

export function diffWorkflowDefinitions(
  draft: WorkflowDefinition,
  published: WorkflowDefinition,
): WorkflowDefinitionDiff {
  const nodeChanges: WorkflowDefinitionChange[] = []
  const draftNodes = new Map(draft.nodes.map((node) => [node.id, node]))
  const publishedNodes = new Map(published.nodes.map((node) => [node.id, node]))
  for (const node of draft.nodes) {
    const old = publishedNodes.get(node.id)
    if (!old)
      nodeChanges.push({
        kind: 'added',
        label: nodeLabel(node),
        details: ['Nodo nuevo en el borrador.'],
      })
    else {
      const details: string[] = []
      if (old.type !== node.type) details.push(`Tipo: ${nodeLabel(old)} → ${nodeLabel(node)}.`)
      if (stableString(old.config) !== stableString(node.config))
        details.push('Cambió la configuración.')
      if (old.position.x !== node.position.x || old.position.y !== node.position.y)
        details.push('Cambió la posición en el canvas.')
      if (details.length) nodeChanges.push({ kind: 'changed', label: nodeLabel(node), details })
    }
  }
  for (const node of published.nodes)
    if (!draftNodes.has(node.id))
      nodeChanges.push({
        kind: 'removed',
        label: nodeLabel(node),
        details: ['El nodo ya no está en el borrador.'],
      })

  const edgeChanges: WorkflowDefinitionChange[] = []
  const draftEdges = new Map(draft.edges.map((edge) => [edge.id, edge]))
  const publishedEdges = new Map(published.edges.map((edge) => [edge.id, edge]))
  for (const edge of draft.edges) {
    const old = publishedEdges.get(edge.id)
    if (!old)
      edgeChanges.push({
        kind: 'added',
        label: connectionLabel(edge, draftNodes),
        details: ['Conexión nueva en el borrador.'],
      })
    else if (
      edge.source !== old.source ||
      edge.sourcePort !== old.sourcePort ||
      edge.target !== old.target ||
      edge.targetPort !== old.targetPort
    ) {
      edgeChanges.push({
        kind: 'changed',
        label: connectionLabel(edge, draftNodes),
        details: ['Cambió el origen, la salida o el destino.'],
      })
    }
  }
  for (const edge of published.edges)
    if (!draftEdges.has(edge.id))
      edgeChanges.push({
        kind: 'removed',
        label: connectionLabel(edge, publishedNodes),
        details: ['La conexión publicada ya no está en el borrador.'],
      })

  const nameChanged = draft.name !== published.name
  return {
    nameChanged,
    nodeChanges,
    edgeChanges,
    unchanged: !nameChanged && nodeChanges.length === 0 && edgeChanges.length === 0,
  }
}

function fieldValue(
  field: ConditionField,
  input: WorkflowSimulationInput,
  eventType: string,
): string {
  switch (field) {
    case 'event.type':
      return eventType
    case 'event.origin':
      return input.eventOrigin
    case 'contact.source':
      return input.contactSource
    case 'message.channel':
      return input.messageChannel
    case 'conversation.status':
      return input.conversationStatus
    case 'opportunity.stage':
      return input.opportunityStage
    case 'appointment.status':
      return input.appointmentStatus
  }
}

function compare(actual: string, operator: ConditionOperator, expected: string): boolean {
  if (operator === 'is_empty') return actual.trim().length === 0
  if (operator === 'is_not_empty') return actual.trim().length > 0
  if (operator === 'contains')
    return actual.toLocaleLowerCase().includes(expected.toLocaleLowerCase())
  const equal = actual.toLocaleLowerCase() === expected.toLocaleLowerCase()
  return operator === 'equals' ? equal : !equal
}

function actionPreview(
  node: Exclude<
    WorkflowNode,
    {
      type:
        | 'trigger.event'
        | 'condition.if'
        | 'condition.switch'
        | 'conversation.evaluate_messages'
        | 'conversation.classify_intent'
        | 'flow.wait'
        | 'flow.end'
    }
  >,
  input: WorkflowSimulationInput,
): string {
  switch (node.type) {
    case 'opportunity.update_stage':
      return `La oportunidad sintética pasaría a “${stageLabels[node.config.stage] ?? node.config.stage}”. No se guardan cambios.`
    case 'opportunity.assign':
      return `La oportunidad sintética ${node.config.assignedUserId ? `se asignaría a ${input.userNames[node.config.assignedUserId] ?? 'el asesor configurado'}` : 'quedaría sin asesor'}. No se guardan cambios.`
    case 'appointment.update_status':
      return `La cita sintética pasaría a “${appointmentLabels[node.config.status] ?? node.config.status}”. No se guardan cambios.`
    case 'contact.manage_tag':
      return `Se ${node.config.action === 'add' ? 'añadiría' : 'quitaría'} la etiqueta “${node.config.tag}” del contacto sintético. No se guarda.`
    case 'contact.update_field':
      return `El contacto sintético cambiaría ${node.config.field === 'displayName' ? 'su nombre' : 'su idioma preferido'} a “${node.config.value}”. No se guarda.`
    case 'task.create':
      return `Se crearía la tarea “${node.config.title}”${node.config.assignedUserId ? ` para ${input.userNames[node.config.assignedUserId] ?? 'el asesor configurado'}` : ''}. No se persiste.`
    case 'conversation.assign':
      return `La conversación sintética ${node.config.assignedUserId ? `se asignaría a ${input.userNames[node.config.assignedUserId] ?? 'el asesor configurado'}` : 'quedaría sin asesor'}. No se guarda.`
    case 'conversation.assign_round_robin':
      return `La conversación sintética se asignaría en ronda entre ${node.config.advisorIds.map((id) => input.userNames[id] ?? 'asesor configurado').join(' → ')}. La vista previa no avanza el turno.`
    case 'conversation.update_read_status':
      return `La conversación sintética quedaría ${node.config.isRead ? 'leída' : 'sin leer'}. No se guarda.`
    case 'notification.create':
      return `Se prepararía el aviso “${node.config.title}” para el destinatario configurado. No se crea ni se envía.`
    case 'message.send':
      return `Se prepararía el mensaje “${node.config.body}” para el canal ${input.messageChannel}. No se envía a Meta ni a otro proveedor.`
  }
}

function fieldLabel(field: ConditionField): string {
  return {
    'event.type': 'Tipo de evento',
    'event.origin': 'Origen',
    'contact.source': 'Fuente del contacto',
    'message.channel': 'Canal',
    'conversation.status': 'Estado de conversación',
    'opportunity.stage': 'Etapa de oportunidad',
    'appointment.status': 'Estado de cita',
  }[field]
}

function routeLabel(route: WorkflowEdge['sourcePort']): string {
  if (route === 'true') return 'Verdadero'
  if (route === 'false') return 'Falso'
  if (route === 'default') return 'Por defecto'
  if (route.startsWith('case:')) return 'Caso'
  return 'Siguiente'
}

function connectionLabel(edge: WorkflowEdge, nodes: Map<string, WorkflowNode>): string {
  const from = nodes.get(edge.source)
  const to = nodes.get(edge.target)
  return `${from ? nodeLabel(from) : 'Nodo'} → ${to ? nodeLabel(to) : 'Nodo'}`
}

function stableString(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableString).join(',')}]`
  if (value && typeof value === 'object')
    return `{${Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, child]) => `${key}:${stableString(child)}`)
      .join(',')}}`
  return JSON.stringify(value)
}
