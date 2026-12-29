import type { PointerEvent } from 'react'
import type { InboxAssignee } from '../../../domain/contact/contact'
import {
  workflowIfCombinator,
  workflowIfConditions,
  type WorkflowEdge,
  type WorkflowNode,
} from '../../../domain/automation/workflow'
import Icon from '../../components/Icon'
import {
  APPOINTMENT_STATUS_OPTIONS,
  contactFieldTitle,
  fieldTitle,
  nodeHeight,
  nodeIconName,
  nodeIconTone,
  nodeTitle,
  OPPORTUNITY_STAGE_OPTIONS,
  outputPortOffset,
  outputPorts,
} from './automation-workflow-editor.helpers'

type ConnectFrom = { nodeId: string; port: WorkflowEdge['sourcePort'] } | null

type Props = {
  node: WorkflowNode
  assignees: InboxAssignee[]
  selected: boolean
  moving: boolean
  connected: boolean
  connectFrom: ConnectFrom
  onPointerDown: (event: PointerEvent<HTMLElement>, node: WorkflowNode) => void
  onSelect: (node: WorkflowNode) => void
  onMenuSelect: (node: WorkflowNode) => void
  onInputClick: (nodeId: string) => void
  onOutputClick: (nodeId: string, port: WorkflowEdge['sourcePort']) => void
}

export default function AutomationWorkflowNodeCard({
  node,
  assignees,
  selected,
  moving,
  connected,
  connectFrom,
  onPointerDown,
  onSelect,
  onMenuSelect,
  onInputClick,
  onOutputClick,
}: Props) {
  return (
    <article
      data-node-id={node.id}
      className={`automation-node automation-node--${node.type.replace('.', '-')} ${selected ? 'is-selected' : ''}${moving ? ' is-dragging' : ''}`}
      style={{ left: node.position.x, top: node.position.y, height: nodeHeight(node) }}
      onPointerDown={(event) => onPointerDown(event, node)}
      onClick={() => onSelect(node)}
    >
      {node.type !== 'trigger.event' && (
        <button
          className={`automation-port automation-port--input ${connected ? 'is-connected' : ''}`}
          aria-label={`Entrada de ${nodeTitle(node)}`}
          onClick={(event) => {
            event.stopPropagation()
            onInputClick(node.id)
          }}
        />
      )}
      <header className="automation-node-header">
        <span className={`automation-node-icon node-icon--${nodeIconTone(node.type)}`}>
          <Icon name={nodeIconName(node.type)} size={18} />
        </span>
        <span>
          <small>{nodeCategory(node)}</small>
          <strong>{nodeTitle(node)}</strong>
        </span>
        <button
          className="automation-node-menu"
          aria-label={`Seleccionar ${nodeTitle(node)}`}
          onClick={(event) => {
            event.stopPropagation()
            onMenuSelect(node)
          }}
        >
          •••
        </button>
      </header>
      <div className="automation-node-detail">
        <NodeSummary node={node} assignees={assignees} />
      </div>
      <NodeOutputPorts node={node} connectFrom={connectFrom} onOutputClick={onOutputClick} />
    </article>
  )
}

function nodeCategory(node: WorkflowNode) {
  if (node.type === 'trigger.event') return 'TRIGGER'
  if (
    node.type === 'conversation.classify_intent' ||
    node.type === 'conversation.evaluate_messages'
  )
    return 'CONTEXTO'
  if (node.type === 'condition.if' || node.type === 'condition.switch') return 'CONDICIÓN'
  if (
    node.type === 'opportunity.update_stage' ||
    node.type === 'opportunity.assign' ||
    node.type === 'appointment.update_status' ||
    node.type === 'contact.manage_tag' ||
    node.type === 'contact.update_field' ||
    node.type === 'conversation.assign' ||
    node.type === 'conversation.assign_round_robin' ||
    node.type === 'conversation.update_read_status' ||
    node.type === 'task.create' ||
    node.type === 'notification.create' ||
    node.type === 'message.send'
  )
    return 'ACCIÓN CRM'
  return 'CONTROL'
}

function NodeSummary({ node, assignees }: Pick<Props, 'node' | 'assignees'>) {
  if (node.type === 'trigger.event')
    return (
      <>
        <span>Cuando ocurra</span>
        <b>{node.config.eventType}</b>
      </>
    )
  if (node.type === 'condition.if') {
    const conditions = workflowIfConditions(node.config)
    return (
      <>
        <span>
          {conditions.length} {conditions.length === 1 ? 'condición' : 'condiciones'} ·{' '}
          {workflowIfCombinator(node.config) === 'and' ? 'Y' : 'O'}
        </span>
        <b>{conditions.map((condition) => fieldTitle(condition.field)).join(' · ')}</b>
      </>
    )
  }
  if (node.type === 'condition.switch')
    return (
      <>
        <span>Comparar {fieldTitle(node.config.field)}</span>
        <b>{node.config.cases.length} casos + por defecto</b>
      </>
    )
  if (node.type === 'conversation.classify_intent')
    return (
      <>
        <span>Pregunta de clasificación</span>
        <b>{node.config.question || 'sin configurar'}</b>
      </>
    )
  if (node.type === 'conversation.evaluate_messages')
    return (
      <>
        <span>
          {node.config.source === 'latest'
            ? 'Último mensaje'
            : `Historial · ${node.config.maxMessages} mensajes máx.`}
        </span>
        <b>
          {node.config.operator === 'contains' ? 'Contiene' : 'No contiene'}:{' '}
          {node.config.text || 'sin configurar'}
        </b>
      </>
    )
  if (node.type === 'flow.wait')
    return (
      <>
        <span>Pausar durante</span>
        <b>{node.config.durationSeconds} segundos</b>
      </>
    )
  if (node.type === 'opportunity.update_stage')
    return (
      <>
        <span>Etapa objetivo</span>
        <b>{OPPORTUNITY_STAGE_OPTIONS.find((stage) => stage.value === node.config.stage)?.label}</b>
      </>
    )
  if (node.type === 'appointment.update_status')
    return (
      <>
        <span>Etapa objetivo</span>
        <b>
          {APPOINTMENT_STATUS_OPTIONS.find((status) => status.value === node.config.status)?.label}
        </b>
      </>
    )
  if (node.type === 'conversation.update_read_status')
    return (
      <>
        <span>Estado de lectura</span>
        <b>{node.config.isRead ? 'Leída' : 'No leída'}</b>
      </>
    )
  if (node.type === 'opportunity.assign' || node.type === 'conversation.assign')
    return (
      <>
        <span>Responsable</span>
        <b>
          {assignees.find((assignee) => assignee.id === node.config.assignedUserId)?.displayName ??
            'Sin asignar'}
        </b>
      </>
    )
  if (node.type === 'conversation.assign_round_robin')
    return (
      <>
        <span>Ronda</span>
        <b>
          {node.config.advisorIds
            .map((id) => assignees.find((assignee) => assignee.id === id)?.displayName ?? id)
            .join(' → ') || 'Elige asesores'}
        </b>
      </>
    )
  if (node.type === 'contact.manage_tag')
    return (
      <>
        <span>{node.config.action === 'add' ? 'Añadir etiqueta' : 'Quitar etiqueta'}</span>
        <b>{node.config.tag || 'Sin configurar'}</b>
      </>
    )
  if (node.type === 'contact.update_field')
    return (
      <>
        <span>{contactFieldTitle(node.config.field)}</span>
        <b>{node.config.value}</b>
      </>
    )
  if (node.type === 'task.create')
    return (
      <>
        <span>Crear seguimiento</span>
        <b>{node.config.title || 'Sin título configurado'}</b>
      </>
    )
  if (node.type === 'notification.create')
    return (
      <>
        <span>Destinatario</span>
        <b>
          {assignees.find((assignee) => assignee.id === node.config.recipientUserId)?.displayName ??
            'Sin asignar'}
        </b>
      </>
    )
  if (node.type === 'message.send')
    return (
      <>
        <span>Entrega</span>
        <b>Meta · Messenger, Instagram o WhatsApp</b>
      </>
    )
  return (
    <>
      <span>Resultado de la ruta</span>
      <b>{node.config.outcome === 'complete' ? 'Completar' : 'Detener'}</b>
    </>
  )
}

function NodeOutputPorts({
  node,
  connectFrom,
  onOutputClick,
}: Pick<Props, 'node' | 'connectFrom' | 'onOutputClick'>) {
  if (hasNextOutput(node))
    return (
      <button
        className={`automation-port automation-port--output ${connectFrom?.nodeId === node.id ? 'is-armed' : ''}`}
        aria-label={`Salida siguiente de ${nodeTitle(node)}`}
        onClick={(event) => {
          event.stopPropagation()
          onOutputClick(node.id, 'next')
        }}
      />
    )
  if (!hasBranchOutputs(node)) return null
  return (
    <div
      className={`automation-branch-ports${node.type === 'condition.switch' ? ' automation-branch-ports--switch' : ''}`}
    >
      {outputPorts(node).map((item) => (
        <button
          key={item.port}
          className={`automation-port automation-port--branch ${item.port === 'false' ? 'automation-port--false' : ''}${connectFrom?.nodeId === node.id && connectFrom.port === item.port ? ' is-armed' : ''}`}
          aria-label={`Salida ${item.label}`}
          style={
            node.type === 'condition.switch'
              ? { top: outputPortOffset(node, item.port) - 9 }
              : undefined
          }
          onClick={(event) => {
            event.stopPropagation()
            onOutputClick(node.id, item.port)
          }}
        >
          <span>
            {node.type === 'condition.if' ||
            node.type === 'conversation.evaluate_messages' ||
            node.type === 'conversation.classify_intent'
              ? item.port === 'true'
                ? 'V'
                : 'F'
              : item.label.slice(0, 2).toUpperCase()}
          </span>
        </button>
      ))}
    </div>
  )
}

function hasNextOutput(node: WorkflowNode) {
  return (
    node.type === 'trigger.event' ||
    node.type === 'flow.wait' ||
    node.type === 'opportunity.update_stage' ||
    node.type === 'opportunity.assign' ||
    node.type === 'appointment.update_status' ||
    node.type === 'contact.manage_tag' ||
    node.type === 'contact.update_field' ||
    node.type === 'conversation.assign' ||
    node.type === 'conversation.assign_round_robin' ||
    node.type === 'conversation.update_read_status' ||
    node.type === 'task.create' ||
    node.type === 'notification.create' ||
    node.type === 'message.send'
  )
}

function hasBranchOutputs(node: WorkflowNode) {
  return (
    node.type === 'condition.if' ||
    node.type === 'condition.switch' ||
    node.type === 'conversation.evaluate_messages' ||
    node.type === 'conversation.classify_intent'
  )
}
