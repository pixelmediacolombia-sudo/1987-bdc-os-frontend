import {
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type PointerEvent,
  type SetStateAction,
} from 'react'
import type {
  WorkflowDefinition,
  WorkflowEdge,
  WorkflowNode,
  WorkflowNodeType,
} from '../../../domain/automation/workflow'
import { createWorkflowNode } from './automation-workflow-editor.helpers'

export type DragState = {
  nodes: Array<{ id: string; originX: number; originY: number }>
  pointerId: number
  x: number
  y: number
  undoCaptured: boolean
}
export type PanState = {
  pointerId: number
  x: number
  y: number
  scrollLeft: number
  scrollTop: number
}
export type SelectionState = {
  pointerId: number
  startX: number
  startY: number
  currentX: number
  currentY: number
  additive: boolean
  initialNodeIds: string[]
}

type Options = {
  definition: WorkflowDefinition | null
  setDefinition: Dispatch<SetStateAction<WorkflowDefinition | null>>
  selectedNodeId: string | null
  setSelectedNodeId: Dispatch<SetStateAction<string | null>>
  selectedNodeIds: string[]
  setSelectedNodeIds: Dispatch<SetStateAction<string[]>>
  multiSelectMode: boolean
  zoom: number
  canvasRef: MutableRefObject<HTMLDivElement | null>
  onBeforeChange: () => void
}

export function useAutomationCanvasInteractions({
  definition,
  setDefinition,
  selectedNodeId,
  setSelectedNodeId,
  selectedNodeIds,
  setSelectedNodeIds,
  multiSelectMode,
  zoom,
  canvasRef,
  onBeforeChange,
}: Options) {
  const [isPanning, setIsPanning] = useState(false)
  const [isMovingNode, setIsMovingNode] = useState(false)
  const [selectionRect, setSelectionRect] = useState<SelectionState | null>(null)
  const [connectFrom, setConnectFrom] = useState<{
    nodeId: string
    port: WorkflowEdge['sourcePort']
  } | null>(null)
  const [connectMessage, setConnectMessage] = useState('')
  const dragRef = useRef<DragState | null>(null)
  const panRef = useRef<PanState | null>(null)
  const selectionRef = useRef<SelectionState | null>(null)

  function addNode(type: WorkflowNodeType, position?: { x: number; y: number }) {
    if (!definition) return
    if (
      type === 'trigger.event' &&
      definition.nodes.some((node) => node.type === 'trigger.event')
    ) {
      setConnectMessage('Este workflow admite un solo trigger.')
      return
    }
    const createdNode = createWorkflowNode(type, definition.nodes.length)
    const node = position ? { ...createdNode, position } : createdNode
    onBeforeChange()
    setDefinition((current) =>
      current ? { ...current, nodes: [...current.nodes, node] } : current,
    )
    setSelectedNodeId(node.id)
    setSelectedNodeIds([node.id])
    setConnectMessage('')
  }

  function changeNode(nodeId: string, update: (node: WorkflowNode) => WorkflowNode) {
    onBeforeChange()
    setDefinition((current) =>
      current
        ? {
            ...current,
            nodes: current.nodes.map((node) => (node.id === nodeId ? update(node) : node)),
          }
        : current,
    )
  }

  function removeSwitchCase(nodeId: string, caseId: string) {
    const node = definition?.nodes.find((item) => item.id === nodeId)
    if (
      !node ||
      node.type !== 'condition.switch' ||
      node.config.cases.length <= 2 ||
      !node.config.cases.some((item) => item.id === caseId)
    )
      return
    onBeforeChange()
    setDefinition((current) =>
      current
        ? {
            ...current,
            nodes: current.nodes.map((node) =>
              node.id === nodeId && node.type === 'condition.switch' && node.config.cases.length > 2
                ? {
                    ...node,
                    config: {
                      ...node.config,
                      cases: node.config.cases.filter((item) => item.id !== caseId),
                    },
                  }
                : node,
            ),
            edges: current.edges.filter(
              (edge) => edge.source !== nodeId || edge.sourcePort !== `case:${caseId}`,
            ),
          }
        : current,
    )
  }

  function removeSelectedNode() {
    const ids = selectedNodeIds.length ? selectedNodeIds : selectedNodeId ? [selectedNodeId] : []
    if (!ids.length) return
    if (!definition?.nodes.some((node) => ids.includes(node.id))) return
    onBeforeChange()
    setDefinition((current) =>
      current
        ? {
            ...current,
            nodes: current.nodes.filter((node) => !ids.includes(node.id)),
            edges: current.edges.filter(
              (edge) => !ids.includes(edge.source) && !ids.includes(edge.target),
            ),
          }
        : current,
    )
    setSelectedNodeId(null)
    setSelectedNodeIds([])
  }

  function clickOutput(nodeId: string, port: WorkflowEdge['sourcePort']) {
    setConnectFrom({ nodeId, port })
    setConnectMessage('Ahora elige la entrada del nodo de destino.')
  }

  function clickInput(targetId: string) {
    if (!connectFrom || !definition) return
    if (connectFrom.nodeId === targetId) {
      setConnectMessage('Un nodo no puede conectarse consigo mismo.')
      return
    }
    if (definition.edges.some((edge) => edge.target === targetId)) {
      setConnectMessage('Ese nodo ya tiene una entrada conectada.')
      return
    }
    const edge: WorkflowEdge = {
      id: crypto.randomUUID(),
      source: connectFrom.nodeId,
      sourcePort: connectFrom.port,
      target: targetId,
      targetPort: 'in',
    }
    onBeforeChange()
    setDefinition((current) =>
      current ? { ...current, edges: [...current.edges, edge] } : current,
    )
    setConnectFrom(null)
    setConnectMessage('Conexión creada.')
  }

  function startMove(event: PointerEvent<HTMLElement>, node: WorkflowNode) {
    if (
      event.button !== 0 ||
      (event.target as HTMLElement).closest('button,input,select,textarea,a,[role="button"]')
    )
      return
    event.preventDefault()
    event.stopPropagation()
    event.currentTarget.setPointerCapture(event.pointerId)
    const ids = multiSelectMode && selectedNodeIds.includes(node.id) ? selectedNodeIds : [node.id]
    const nodes = (definition?.nodes ?? [])
      .filter((item) => ids.includes(item.id))
      .map((item) => ({ id: item.id, originX: item.position.x, originY: item.position.y }))
    dragRef.current = {
      nodes,
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      undoCaptured: false,
    }
    setSelectedNodeId(node.id)
    setSelectedNodeIds(ids)
    setIsMovingNode(true)
  }

  function moveNode(event: PointerEvent<HTMLElement>) {
    const selection = selectionRef.current
    if (selection && selection.pointerId === event.pointerId) {
      const next = { ...selection, currentX: event.clientX, currentY: event.clientY }
      selectionRef.current = next
      setSelectionRect(next)
      return
    }
    const pan = panRef.current
    if (pan && pan.pointerId === event.pointerId) {
      const shell = canvasRef.current
      if (shell) {
        shell.scrollLeft = pan.scrollLeft - (event.clientX - pan.x)
        shell.scrollTop = pan.scrollTop - (event.clientY - pan.y)
      }
      return
    }
    const drag = dragRef.current
    if (!drag || drag.pointerId !== event.pointerId) return
    const dx = (event.clientX - drag.x) / zoom
    const dy = (event.clientY - drag.y) / zoom
    if (!drag.undoCaptured && (dx !== 0 || dy !== 0)) {
      onBeforeChange()
      drag.undoCaptured = true
    }
    setDefinition((current) =>
      current
        ? {
            ...current,
            nodes: current.nodes.map((node) => {
              const origin = drag.nodes.find((item) => item.id === node.id)
              return origin
                ? {
                    ...node,
                    position: {
                      x: Math.max(0, origin.originX + dx),
                      y: Math.max(0, origin.originY + dy),
                    },
                  }
                : node
            }),
          }
        : current,
    )
  }

  function startPan(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return
    const target = event.target as HTMLElement
    if (target.closest('button,input,select,textarea,a,[role="button"],.automation-node')) return
    const shell = event.currentTarget
    event.preventDefault()
    shell.setPointerCapture(event.pointerId)
    if (multiSelectMode) {
      const selection: SelectionState = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        currentX: event.clientX,
        currentY: event.clientY,
        additive: event.shiftKey,
        initialNodeIds: event.shiftKey ? selectedNodeIds : [],
      }
      selectionRef.current = selection
      setSelectionRect(selection)
      return
    }
    panRef.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      scrollLeft: shell.scrollLeft,
      scrollTop: shell.scrollTop,
    }
    setIsPanning(true)
  }

  function endMove(event: PointerEvent<HTMLElement>) {
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null
      setIsMovingNode(false)
    }
    if (panRef.current?.pointerId === event.pointerId) {
      panRef.current = null
      setIsPanning(false)
    }
    const selection = selectionRef.current
    if (selection?.pointerId === event.pointerId) {
      const left = Math.min(selection.startX, selection.currentX)
      const right = Math.max(selection.startX, selection.currentX)
      const top = Math.min(selection.startY, selection.currentY)
      const bottom = Math.max(selection.startY, selection.currentY)
      const shell = canvasRef.current
      const enclosed = (definition?.nodes ?? [])
        .filter((node) => {
          const element = shell?.querySelector<HTMLElement>(
            `[data-node-id="${CSS.escape(node.id)}"]`,
          )
          if (!element) return false
          const bounds = element.getBoundingClientRect()
          return (
            bounds.right >= left &&
            bounds.left <= right &&
            bounds.bottom >= top &&
            bounds.top <= bottom
          )
        })
        .map((node) => node.id)
      const ids = [...new Set([...selection.initialNodeIds, ...enclosed])]
      setSelectedNodeIds(ids)
      setSelectedNodeId(ids[0] ?? null)
      selectionRef.current = null
      setSelectionRect(null)
    }
  }

  function resetConnections() {
    setConnectFrom(null)
    setConnectMessage('')
  }

  return {
    addNode,
    changeNode,
    removeSwitchCase,
    removeSelectedNode,
    clickOutput,
    clickInput,
    startMove,
    moveNode,
    startPan,
    selectionRect,
    endMove,
    isPanning,
    isMovingNode,
    movingNodeId: dragRef.current?.nodes[0]?.id ?? null,
    connectFrom,
    connectMessage,
    resetConnections,
    setConnectMessage,
  }
}
