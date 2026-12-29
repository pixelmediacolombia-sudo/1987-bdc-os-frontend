import WorkflowMigrationPanel from './WorkflowMigrationPanel'
import DealerManagementLinks, {
  type ManagementDestination,
} from '../../components/DealerManagementLinks'
import { useUnsavedWorkspaceChanges } from '../../app/WorkspaceNavigation'
import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type { InboxAssignee } from '../../../domain/contact/contact'
import {
  AUTOMATION_EVENTS,
  validateWorkflow,
  type AutomationEvent,
  type AutomationLocalTestEvent,
  type ConditionField,
  type WorkflowDefinition,
  type WorkflowFolder,
  type WorkflowNodeType,
  type WorkflowRecord,
} from '../../../domain/automation/workflow'
import Icon from '../../components/Icon'
import AutomationRunHistory from './AutomationRunHistory'
import CreateWorkflowAiDialog from './dialogs/CreateWorkflowAiDialog'
import CreateWorkflowDialog from './dialogs/CreateWorkflowDialog'
import CreateWorkflowFolderDialog from './dialogs/CreateWorkflowFolderDialog'
import DiscardWorkflowChangesDialog from './dialogs/DiscardWorkflowChangesDialog'
import LocalAutomationTestDialog from './dialogs/LocalAutomationTestDialog'
import WorkflowGenerationResultDialog, {
  type WorkflowGenerationOutcome,
} from './dialogs/WorkflowGenerationResultDialog'
import AutomationWorkflowLocalReview from './AutomationWorkflowLocalReview'
import AutomationWorkflowNodeCard from './AutomationWorkflowNodeCard'
import ConditionIfConfigEditor from './ConditionIfConfigEditor'
import {
  APPOINTMENT_STATUS_OPTIONS,
  canvasSize,
  createWorkflowNode,
  EDITOR_WORKFLOW_KEY,
  EVENT_DESCRIPTIONS,
  FIELD_OPTIONS,
  MINIMAP_HEIGHT,
  MINIMAP_INSET,
  MINIMAP_WIDTH,
  NODE_PALETTE,
  NODE_WIDTH,
  nodeHeight,
  nodeIconName,
  nodeIconTone,
  nodeTitle,
  OPPORTUNITY_STAGE_OPTIONS,
  outputPortOffset,
  outputPorts,
  type WorkflowListItem,
} from './automation-workflow-editor.helpers'
import { useAutomationCanvasInteractions } from './useAutomationCanvasInteractions'
import { useAutomationWorkflowActions } from './useAutomationWorkflowActions'
import './automation-workflows.css'
import './automation-interactions.css'

type Props = { search: string; onOpenManagement?: (destination: ManagementDestination) => void }
const NODE_DRAG_MIME = 'application/x-bdc-workflow-node'
const WORKFLOWS_PAGE_SIZE = 4

export default function AutomationWorkflowsView({ search, onOpenManagement }: Props) {
  const [migrationOpen, setMigrationOpen] = useState(false)
  const [assignees, setAssignees] = useState<InboxAssignee[]>([])
  const [assigneesLoading, setAssigneesLoading] = useState(false)
  const [assigneesError, setAssigneesError] = useState('')
  const [dealerId, setDealerId] = useState('')
  const [items, setItems] = useState<WorkflowListItem[]>([])
  const [folders, setFolders] = useState<WorkflowFolder[]>([])
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all')
  const [workflowSearch, setWorkflowSearch] = useState('')
  const [showCreateFolder, setShowCreateFolder] = useState(false)
  const [folderNameDraft, setFolderNameDraft] = useState('')
  const [creatingFolder, setCreatingFolder] = useState(false)
  const [folderMenuWorkflowId, setFolderMenuWorkflowId] = useState<string | null>(null)
  const [movingWorkflowId, setMovingWorkflowId] = useState<string | null>(null)
  const [libraryPage, setLibraryPage] = useState(1)
  const [workflow, setWorkflow] = useState<WorkflowRecord | null>(null)
  const [definition, setDefinition] = useState<WorkflowDefinition | null>(null)
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null)
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([])
  const [multiSelectMode, setMultiSelectMode] = useState(false)
  const [nodeSearch, setNodeSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [error, setError] = useState('')
  const [nameDraft, setNameDraft] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [showAiBuilder, setShowAiBuilder] = useState(false)
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiConsent, setAiConsent] = useState(false)
  const [aiBusy, setAiBusy] = useState(false)
  const [aiOutcome, setAiOutcome] = useState<WorkflowGenerationOutcome | null>(null)
  const [showAiResult, setShowAiResult] = useState(false)
  const [pendingAiWorkflow, setPendingAiWorkflow] = useState<WorkflowRecord | null>(null)
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false)
  const [mobilePane, setMobilePane] = useState<'canvas' | 'nodes' | 'inspector'>('canvas')
  const [zoom, setZoom] = useState(0.9)
  const [savedNotice, setSavedNotice] = useState('')
  const [showRuns, setShowRuns] = useState(false)
  const [showLocalTest, setShowLocalTest] = useState(false)
  const [localTestBusy, setLocalTestBusy] = useState(false)
  const [localTestError, setLocalTestError] = useState('')
  const [localTestEvent, setLocalTestEvent] = useState<AutomationLocalTestEvent | null>(null)
  const [isCanvasDropTarget, setIsCanvasDropTarget] = useState(false)
  const canvasRef = useRef<HTMLDivElement>(null)
  const canvasFrameRef = useRef<HTMLDivElement>(null)
  const minimapViewportRef = useRef<HTMLSpanElement>(null)
  const canvasUndoStackRef = useRef<
    Array<{
      definition: WorkflowDefinition
      selectedNodeId: string | null
      selectedNodeIds: string[]
    }>
  >([])
  const worldSize = useMemo(() => canvasSize(definition?.nodes ?? []), [definition?.nodes])
  const editorOpen = definition !== null

  function captureCanvasUndo() {
    if (!definition) return
    canvasUndoStackRef.current.push({ definition, selectedNodeId, selectedNodeIds })
    if (canvasUndoStackRef.current.length > 50) canvasUndoStackRef.current.shift()
  }

  const canvasInteractions = useAutomationCanvasInteractions({
    definition,
    setDefinition,
    selectedNodeId,
    setSelectedNodeId,
    selectedNodeIds,
    setSelectedNodeIds,
    multiSelectMode,
    zoom,
    canvasRef,
    onBeforeChange: captureCanvasUndo,
  })
  const {
    addNode,
    changeNode,
    removeSwitchCase,
    removeSelectedNode,
    clickOutput,
    clickInput,
    startMove,
    moveNode,
    startPan,
    endMove,
    isPanning,
    isMovingNode,
    connectFrom,
    connectMessage,
    resetConnections,
    setConnectMessage,
    selectionRect,
  } = canvasInteractions

  useEffect(() => {
    canvasUndoStackRef.current = []
    setSelectedNodeIds([])
    setSelectedNodeId(null)
    setMultiSelectMode(false)
  }, [dealerId, workflow?.id])

  useEffect(() => {
    if (!workflow || !definition || showRuns) return
    const handleEditorKeyDown = (event: KeyboardEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement) || !target.closest('.automation-editor')) return
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]')
      )
        return

      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey) {
        event.preventDefault()
        const previous = canvasUndoStackRef.current.pop()
        if (!previous) return
        setDefinition(previous.definition)
        setSelectedNodeId(
          previous.selectedNodeId &&
            previous.definition.nodes.some((node) => node.id === previous.selectedNodeId)
            ? previous.selectedNodeId
            : null,
        )
        setSelectedNodeIds(
          previous.selectedNodeIds.filter((id) =>
            previous.definition.nodes.some((node) => node.id === id),
          ),
        )
        resetConnections()
        setConnectMessage('Cambio deshecho.')
        return
      }

      if (
        (event.key === 'Delete' || event.key === 'Backspace') &&
        (selectedNodeId || selectedNodeIds.length > 0)
      ) {
        event.preventDefault()
        removeSelectedNode()
      }
    }
    window.addEventListener('keydown', handleEditorKeyDown)
    return () => window.removeEventListener('keydown', handleEditorKeyDown)
  }, [
    workflow,
    definition,
    showRuns,
    selectedNodeId,
    selectedNodeIds,
    resetConnections,
    removeSelectedNode,
  ])

  useEffect(() => {
    const shell = canvasRef.current
    if (!shell) return

    const updateViewport = () => {
      const viewport = minimapViewportRef.current
      if (!viewport) return
      const contentWidth = Math.max(
        shell.clientWidth,
        canvasFrameRef.current?.offsetWidth || worldSize.width * zoom,
      )
      const contentHeight = Math.max(
        shell.clientHeight,
        canvasFrameRef.current?.offsetHeight || worldSize.height * zoom,
      )
      const width = Math.min(MINIMAP_WIDTH, (shell.clientWidth / contentWidth) * MINIMAP_WIDTH)
      const height = Math.min(MINIMAP_HEIGHT, (shell.clientHeight / contentHeight) * MINIMAP_HEIGHT)
      const horizontalRange = Math.max(1, contentWidth - shell.clientWidth)
      const verticalRange = Math.max(1, contentHeight - shell.clientHeight)
      viewport.style.left = `${MINIMAP_INSET + (shell.scrollLeft / horizontalRange) * (MINIMAP_WIDTH - width)}px`
      viewport.style.top = `${MINIMAP_INSET + (shell.scrollTop / verticalRange) * (MINIMAP_HEIGHT - height)}px`
      viewport.style.width = `${width}px`
      viewport.style.height = `${height}px`
    }

    const updateFrame = window.requestAnimationFrame(updateViewport)
    shell.addEventListener('scroll', updateViewport, { passive: true })
    const observer =
      typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(updateViewport)
    observer?.observe(shell)
    if (canvasFrameRef.current) observer?.observe(canvasFrameRef.current)
    return () => {
      window.cancelAnimationFrame(updateFrame)
      shell.removeEventListener('scroll', updateViewport)
      observer?.disconnect()
    }
  }, [editorOpen, zoom, worldSize.width, worldSize.height])

  useEffect(() => {
    let mounted = true
    appServices.contacts
      .listDealers()
      .then(requireSingleDealer)
      .then((result) => {
        if (!mounted) return
        const manageable = result.filter((dealer) => dealer.role !== 'advisor')
        if (manageable[0]) setDealerId(manageable[0].id)
        else {
          setLoading(false)
          setError('Tu usuario no tiene un dealer con permisos de gestor para automatizaciones.')
        }
      })
      .catch((cause: unknown) => {
        if (mounted) {
          setLoading(false)
          setError(cause instanceof Error ? cause.message : 'No pudimos cargar tus dealers.')
        }
      })
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!dealerId) return
    let mounted = true
    setLoading(true)
    setError('')
    setWorkflow(null)
    setDefinition(null)
    setFolders([])
    setSelectedFolderId('all')
    const savedWorkflowId = (() => {
      try {
        return window.sessionStorage.getItem(`${EDITOR_WORKFLOW_KEY}${dealerId}`)
      } catch {
        return null
      }
    })()
    if (savedWorkflowId)
      appServices.automationWorkflows
        .get(dealerId, savedWorkflowId)
        .then((result) => {
          if (mounted) {
            setWorkflow(result.workflow)
            setDefinition(result.workflow.draft.definition)
          }
        })
        .catch(() => {
          try {
            window.sessionStorage.removeItem(`${EDITOR_WORKFLOW_KEY}${dealerId}`)
          } catch {
            /* The editor can still open without browser storage. */
          }
        })
    appServices.automationWorkflows
      .list(dealerId)
      .then((result) => {
        if (mounted) setItems(result)
      })
      .catch((cause: unknown) => {
        if (mounted)
          setError(
            cause instanceof Error ? cause.message : 'No pudimos cargar las automatizaciones.',
          )
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })
    appServices.automationWorkflows
      .listFolders(dealerId)
      .then((result) => {
        if (mounted) setFolders(result)
      })
      .catch((cause: unknown) => {
        if (mounted)
          setError(cause instanceof Error ? cause.message : 'No pudimos cargar las carpetas.')
      })
    return () => {
      mounted = false
    }
  }, [dealerId])

  useEffect(() => {
    if (!dealerId) return
    let mounted = true
    setAssigneesLoading(true)
    setAssigneesError('')
    appServices.contacts
      .listConversationAssignees(dealerId)
      .then((result) => {
        if (mounted) setAssignees(result)
      })
      .catch((cause: unknown) => {
        if (mounted)
          setAssigneesError(
            cause instanceof Error ? cause.message : 'No pudimos cargar los asesores del dealer.',
          )
      })
      .finally(() => {
        if (mounted) setAssigneesLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [dealerId])

  const localIssues = useMemo(() => (definition ? validateWorkflow(definition) : []), [definition])
  const selectedNode = definition?.nodes.find((node) => node.id === selectedNodeId) ?? null
  const query = `${search} ${workflowSearch}`.trim().toLocaleLowerCase('es')
  const activeFolder = folders.find((folder) => folder.id === selectedFolderId) ?? null
  const visibleFolders =
    selectedFolderId === 'all'
      ? folders.filter((folder) => !query || folder.name.toLocaleLowerCase('es').includes(query))
      : []
  const visibleItems = items.filter((item) => {
    const inFolder =
      selectedFolderId === 'all'
        ? Boolean(query) || item.folderId == null
        : item.folderId === selectedFolderId
    return inFolder && (!query || item.name.toLocaleLowerCase('es').includes(query))
  })
  const libraryEntries = [
    ...visibleFolders.map((folder) => ({ kind: 'folder' as const, value: folder })),
    ...visibleItems.map((item) => ({ kind: 'workflow' as const, value: item })),
  ]
  const libraryPageCount = Math.max(1, Math.ceil(libraryEntries.length / WORKFLOWS_PAGE_SIZE))
  const pageEntries = libraryEntries.slice(
    (libraryPage - 1) * WORKFLOWS_PAGE_SIZE,
    libraryPage * WORKFLOWS_PAGE_SIZE,
  )
  const pageFolders = pageEntries
    .filter((entry): entry is { kind: 'folder'; value: WorkflowFolder } => entry.kind === 'folder')
    .map((entry) => entry.value)
  const pageItems = pageEntries
    .filter(
      (entry): entry is { kind: 'workflow'; value: WorkflowListItem } => entry.kind === 'workflow',
    )
    .map((entry) => entry.value)
  useEffect(() => setLibraryPage(1), [query, selectedFolderId])
  useEffect(() => setLibraryPage((page) => Math.min(page, libraryPageCount)), [libraryPageCount])
  const visibleNodes = NODE_PALETTE.filter((item) =>
    `${item.title} ${item.description}`
      .toLocaleLowerCase('es')
      .includes(nodeSearch.trim().toLocaleLowerCase('es')),
  )
  const isGeneratedWorkflow = Boolean(workflow?.id.startsWith('generated:'))
  const hasUnsavedDraft = Boolean(
    workflow &&
    definition &&
    (isGeneratedWorkflow ||
      JSON.stringify(definition) !== JSON.stringify(workflow.draft.definition)),
  )
  useUnsavedWorkspaceChanges({
    dirty:
      hasUnsavedDraft ||
      Boolean(pendingAiWorkflow) ||
      (showCreate && Boolean(nameDraft.trim())) ||
      (showAiBuilder && Boolean(aiPrompt.trim())) ||
      (showCreateFolder && Boolean(folderNameDraft.trim())),
    busy:
      saving ||
      publishing ||
      aiBusy ||
      localTestBusy ||
      creatingFolder ||
      Boolean(movingWorkflowId),
    label: 'Flow Builder',
  })
  const hasImplementedAction = Boolean(
    definition?.nodes.some(
      (node) =>
        node.type === 'opportunity.update_stage' ||
        node.type === 'opportunity.assign' ||
        node.type === 'appointment.update_status' ||
        node.type === 'contact.manage_tag' ||
        node.type === 'contact.update_field' ||
        node.type === 'conversation.assign' ||
        node.type === 'conversation.assign_round_robin' ||
        node.type === 'conversation.update_read_status' ||
        node.type === 'conversation.evaluate_messages' ||
        node.type === 'conversation.classify_intent' ||
        node.type === 'task.create' ||
        node.type === 'notification.create' ||
        node.type === 'message.send',
    ),
  )
  const isPublished = Boolean(workflow && workflow.published?.revision === workflow.draft.revision)
  const triggerEvent = definition?.nodes.find((node) => node.type === 'trigger.event')?.config
    .eventType
  const canRunLocalTest = Boolean(
    triggerEvent &&
    isLocalTestEvent(triggerEvent) &&
    !hasUnsavedDraft &&
    !saving &&
    !publishing &&
    localIssues.length === 0,
  )
  const canPublish = Boolean(
    workflow &&
    definition &&
    !saving &&
    !publishing &&
    !hasUnsavedDraft &&
    hasImplementedAction &&
    localIssues.length === 0 &&
    workflow.published?.revision !== workflow.draft.revision,
  )
  const {
    returnToList,
    requestReturnToList,
    openWorkflow,
    createWorkflow,
    saveDraft,
    publishWorkflow,
  } = useAutomationWorkflowActions({
    dealerId,
    workflow,
    definition,
    nameDraft,
    hasUnsavedDraft,
    canPublish,
    setWorkflow,
    setDefinition,
    setItems,
    setNameDraft,
    setSelectedNodeId,
    setSaving,
    setPublishing,
    setError,
    setSavedNotice,
    setShowCreate,
    setShowRuns,
    setShowDiscardConfirm,
    resetConnections,
  })

  async function submitLocalTest() {
    if (!dealerId || !workflow || !localTestEvent || !canRunLocalTest || localTestBusy) return
    setLocalTestBusy(true)
    setLocalTestError('')
    try {
      await appServices.automationWorkflows.runLocalTest(
        dealerId,
        workflow.id,
        localTestEvent,
        crypto.randomUUID(),
      )
      setShowLocalTest(false)
      setSavedNotice('Prueba local iniciada con el motor real del backend.')
      setShowRuns(true)
    } catch (cause) {
      setLocalTestError(
        cause instanceof Error ? cause.message : 'No pudimos iniciar la prueba local.',
      )
    } finally {
      setLocalTestBusy(false)
    }
  }

  async function generateAiWorkflow(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dealerId || !aiConsent || aiBusy) return
    setAiBusy(true)
    setError('')
    setAiOutcome(null)
    try {
      const result = await appServices.automationWorkflows.generateWorkflow(
        dealerId,
        aiPrompt.trim(),
        aiConsent,
      )
      if ('clarification' in result) {
        setShowAiBuilder(false)
        setShowAiResult(true)
        setPendingAiWorkflow(null)
        setAiOutcome({
          kind: 'error',
          message: `La IA pidió una aclaración y no creó nodos: ${result.clarification}`,
          nodes: [],
        })
      } else {
        const draft = {
          ...result.definition,
          name: result.definition.name.trim() || 'Workflow generado con IA',
        }
        const now = new Date().toISOString()
        setPendingAiWorkflow({
          id: `generated:${crypto.randomUUID()}`,
          name: draft.name,
          draft: { revision: 0, definition: draft, updatedAt: now },
          published: null,
        })
        setShowAiBuilder(false)
        setShowAiResult(true)
        setAiOutcome({
          kind: 'success',
          message: `“${draft.name}” está listo para revisar. Aún no se abrió el canvas ni se guardó o publicó el borrador.`,
          nodes: draft.nodes.map((node) => {
            if (node.type === 'trigger.event')
              return `${nodeTitle(node)}: ${EVENT_DESCRIPTIONS[node.config.eventType] ?? node.config.eventType}`
            if (node.type === 'task.create') return `${nodeTitle(node)}: ${node.config.title}`
            if (node.type === 'flow.end')
              return `${nodeTitle(node)}: ${node.config.outcome === 'complete' ? 'Completar' : 'Detener'}`
            return nodeTitle(node)
          }),
        })
      }
      setAiPrompt('')
      setAiConsent(false)
    } catch (cause) {
      setShowAiBuilder(false)
      setAiPrompt('')
      setAiConsent(false)
      setShowAiResult(true)
      setPendingAiWorkflow(null)
      setAiOutcome({
        kind: 'error',
        message: cause instanceof Error ? cause.message : 'No pudimos generar la propuesta.',
        nodes: [],
      })
    } finally {
      setAiBusy(false)
    }
  }

  function continueToGeneratedWorkflow() {
    if (!pendingAiWorkflow) return
    const draft = pendingAiWorkflow.draft.definition
    setWorkflow(pendingAiWorkflow)
    setDefinition(draft)
    setSelectedNodeId(null)
    setShowRuns(false)
    setShowAiResult(false)
    setPendingAiWorkflow(null)
    setAiOutcome(null)
  }

  function closeAiResult() {
    setShowAiResult(false)
    setPendingAiWorkflow(null)
    setAiOutcome(null)
  }

  function startPaletteDrag(event: DragEvent<HTMLButtonElement>, type: WorkflowNodeType) {
    event.dataTransfer.setData(NODE_DRAG_MIME, type)
    event.dataTransfer.effectAllowed = 'copy'
  }

  function allowCanvasDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setIsCanvasDropTarget(true)
  }

  function finishCanvasDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault()
    setIsCanvasDropTarget(false)
    const type = event.dataTransfer.getData(NODE_DRAG_MIME) as WorkflowNodeType
    if (!NODE_PALETTE.some((item) => item.type === type)) return
    const canvas = event.currentTarget.querySelector('.automation-canvas')
    if (!canvas) return
    const bounds = canvas.getBoundingClientRect()
    const createdNode = createWorkflowNode(type, definition?.nodes.length ?? 0)
    addNode(type, {
      x: Math.max(0, (event.clientX - bounds.left) / zoom - NODE_WIDTH / 2),
      y: Math.max(0, (event.clientY - bounds.top) / zoom - nodeHeight(createdNode) / 2),
    })
  }

  async function createAutomationFolder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = folderNameDraft.trim()
    if (!dealerId || !name || creatingFolder) return
    setCreatingFolder(true)
    setError('')
    try {
      const folder = await appServices.automationWorkflows.createFolder(dealerId, name)
      setFolders((current) =>
        [...current, folder].sort((left, right) => left.name.localeCompare(right.name, 'es')),
      )
      setSelectedFolderId(folder.id)
      setWorkflowSearch('')
      setFolderNameDraft('')
      setShowCreateFolder(false)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos crear la carpeta.')
    } finally {
      setCreatingFolder(false)
    }
  }

  async function moveWorkflow(workflowId: string, folderId: string | null) {
    const item = items.find((candidate) => candidate.id === workflowId)
    if (!dealerId || !item || movingWorkflowId) return
    setMovingWorkflowId(workflowId)
    setError('')
    try {
      await appServices.automationWorkflows.moveToFolder(dealerId, workflowId, folderId)
      setItems((current) =>
        current.map((candidate) =>
          candidate.id === workflowId ? { ...candidate, folderId } : candidate,
        ),
      )
      setFolderMenuWorkflowId(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos mover la automatización.')
    } finally {
      setMovingWorkflowId(null)
    }
  }

  if (workflow && definition)
    return (
      <section className="automation-editor automation-editor--fullscreen">
        <header className="automation-editor-header">
          <button
            className="automation-back"
            disabled={saving || publishing || localTestBusy}
            onClick={requestReturnToList}
            aria-label="Volver a automatizaciones"
          >
            <Icon name="arrow-left" size={16} />
            <span>Volver</span>
          </button>
          <div className="automation-title-group">
            <label className="automation-name-label" htmlFor="workflow-name">
              Nombre del borrador
            </label>
            <input
              id="workflow-name"
              value={definition.name}
              maxLength={120}
              onChange={(event) =>
                setDefinition((current) =>
                  current ? { ...current, name: event.target.value } : current,
                )
              }
            />
          </div>
          <span className="automation-draft-badge">Borrador · v{workflow.draft.revision}</span>
          <button
            className="automation-view-toggle"
            onClick={() => setShowRuns((current) => !current)}
            aria-pressed={showRuns}
          >
            {showRuns ? 'Volver al canvas' : 'Ejecuciones'}
          </button>
          <div className="automation-save-actions">
            <span role="status">
              {saving || publishing
                ? 'Guardando…'
                : hasUnsavedDraft
                  ? 'Cambios sin guardar'
                  : savedNotice || 'Sin cambios pendientes'}
            </span>
            <button
              className="secondary"
              disabled={!canRunLocalTest}
              title={
                hasUnsavedDraft
                  ? 'Guarda el borrador antes de ejecutar QA.'
                  : !triggerEvent || !isLocalTestEvent(triggerEvent)
                    ? 'Las pruebas QA admiten contacto creado, contacto actualizado o mensaje entrante.'
                    : localIssues.length
                      ? 'Corrige la validación del workflow antes de ejecutar QA.'
                      : 'Crea una ejecución persistida con el fixture QA local y el motor backend.'
              }
              onClick={() => {
                setLocalTestError('')
                setLocalTestEvent(
                  triggerEvent && isLocalTestEvent(triggerEvent) ? triggerEvent : null,
                )
                setShowLocalTest(true)
              }}
            >
              Ejecutar con QA
            </button>
            <AutomationWorkflowLocalReview
              draft={definition}
              draftRevision={workflow.draft.revision}
              published={workflow.published}
              assignees={assignees}
            />
            <button
              className="primary"
              disabled={saving || publishing || !hasUnsavedDraft || !definition.name.trim()}
              onClick={() => void saveDraft()}
            >
              Guardar borrador
            </button>
            <button
              className="secondary"
              disabled={!canPublish}
              title={
                hasUnsavedDraft
                  ? 'Guarda el borrador antes de publicarlo.'
                  : !hasImplementedAction
                    ? 'Añade una acción CRM implementada para publicar.'
                    : localIssues.length
                      ? 'Corrige la validación del workflow antes de publicarlo.'
                      : workflow.published?.revision === workflow.draft.revision
                        ? 'Esta revisión ya está publicada.'
                        : 'Publica la última revisión guardada para ejecutar las acciones CRM soportadas.'
              }
              onClick={() => void publishWorkflow()}
            >
              {workflow.published?.revision === workflow.draft.revision
                ? `Publicado · v${workflow.draft.revision}`
                : 'Publicar'}
            </button>
          </div>
        </header>
        {onOpenManagement && (
          <nav className="automation-editor-links" aria-label="Herramientas del workflow">
            <button className="secondary" onClick={() => onOpenManagement({ section: 'SofIA' })}>
              Configurar SofIA
            </button>
            <button
              className="secondary"
              onClick={() =>
                onOpenManagement({ section: 'Configuración', configurationSection: 'policies' })
              }
            >
              Políticas del dealer
            </button>
          </nav>
        )}
        {showLocalTest && (
          <LocalAutomationTestDialog
            revision={workflow.draft.revision}
            triggerEvent={triggerEvent && isLocalTestEvent(triggerEvent) ? triggerEvent : null}
            triggerDescription={
              triggerEvent && isLocalTestEvent(triggerEvent)
                ? EVENT_DESCRIPTIONS[triggerEvent]
                : undefined
            }
            selectedEvent={localTestEvent}
            canRun={canRunLocalTest}
            busy={localTestBusy}
            error={localTestError}
            onEventChange={setLocalTestEvent}
            onCancel={() => setShowLocalTest(false)}
            onSubmit={() => void submitLocalTest()}
          />
        )}
        {error && (
          <div className="automation-alert" role="alert">
            {error}
          </div>
        )}
        {!showRuns && (
          <nav className="automation-mobile-panels" aria-label="Paneles del editor">
            {(
              [
                { id: 'canvas', label: 'Canvas' },
                { id: 'nodes', label: 'Nodos' },
                { id: 'inspector', label: 'Configuración del nodo' },
              ] as const
            ).map((pane) => (
              <button
                key={pane.id}
                type="button"
                aria-pressed={mobilePane === pane.id}
                onClick={() => setMobilePane(pane.id)}
              >
                {pane.label}
              </button>
            ))}
          </nav>
        )}
        {showRuns ? (
          <AutomationRunHistory dealerId={dealerId} workflowId={workflow.id} />
        ) : (
          <>
            <div className="automation-editor-body" data-mobile-pane={mobilePane}>
              <aside className="automation-palette" aria-label="Agregar nodos">
                <p className="eyebrow">NODOS DEL CANVAS</p>
                <h2>Agregar nodo</h2>
                <input
                  className="automation-node-search"
                  aria-label="Buscar nodo"
                  placeholder="Buscar nodo"
                  value={nodeSearch}
                  onChange={(event) => setNodeSearch(event.target.value)}
                />
                <p className="automation-node-drag-hint">
                  Arrastra un nodo al canvas o pulsa + para añadirlo.
                </p>
                {visibleNodes.map((item) => {
                  const disabled =
                    item.type === 'trigger.event' &&
                    definition.nodes.some((node) => node.type === 'trigger.event')
                  return (
                    <button
                      key={item.type}
                      className="automation-node-palette-item"
                      draggable={!disabled}
                      onDragStart={(event) => startPaletteDrag(event, item.type)}
                      onDragEnd={() => setIsCanvasDropTarget(false)}
                      onClick={() => {
                        addNode(item.type)
                        setMobilePane('canvas')
                      }}
                      disabled={disabled}
                    >
                      <span className={`palette-symbol palette-symbol--${item.tone}`}>
                        <Icon name={item.icon} size={18} />
                      </span>
                      <span>
                        <strong>{item.title}</strong>
                        <small>{item.description}</small>
                      </span>
                      <Icon name="plus" size={15} />
                    </button>
                  )
                })}
                {visibleNodes.length === 0 && (
                  <p className="automation-node-search-empty">No se encontraron nodos.</p>
                )}
                <div className="automation-palette-note">
                  <Icon name="clock" size={15} />
                  <span>
                    Las acciones CRM modifican solo el registro que originó el evento y dentro del
                    dealer del workflow.
                  </span>
                </div>
              </aside>
              <div className="automation-workspace">
                <div className="automation-canvas-toolbar">
                  <div className="automation-canvas-selection-tools">
                    <button
                      type="button"
                      className={`automation-multiselect-toggle${multiSelectMode ? ' is-active' : ''}`}
                      aria-pressed={multiSelectMode}
                      aria-label="Selección múltiple de nodos"
                      title="Arrastra para encerrar nodos. Mantén Shift para sumar a la selección."
                      onClick={() => {
                        setMultiSelectMode((current) => !current)
                        setSelectedNodeIds(selectedNodeId ? [selectedNodeId] : [])
                      }}
                    >
                      Selección múltiple
                    </button>
                    {selectedNodeIds.length > 1 && (
                      <span className="automation-selection-count">
                        {selectedNodeIds.length} seleccionados
                      </span>
                    )}
                  </div>
                  <div>
                    <span
                      className={`automation-status-dot${isPublished ? ' is-published' : ''}`}
                    />{' '}
                    {isPublished
                      ? `Publicado · v${workflow.draft.revision}`
                      : 'Borrador sin publicar'}{' '}
                    <span className="automation-separator">·</span> Nueva York
                  </div>
                  <div className="automation-canvas-tools">
                    <button
                      aria-label="Alejar"
                      onClick={() =>
                        setZoom((value) => Math.max(0.55, Math.round((value - 0.1) * 10) / 10))
                      }
                    >
                      −
                    </button>
                    <span>{Math.round(zoom * 100)}%</span>
                    <button
                      aria-label="Acercar"
                      onClick={() =>
                        setZoom((value) => Math.min(1.35, Math.round((value + 0.1) * 10) / 10))
                      }
                    >
                      +
                    </button>
                    <button
                      onClick={() => {
                        setZoom(0.9)
                        if (canvasRef.current)
                          canvasRef.current.scrollTo({ left: 0, top: 0, behavior: 'smooth' })
                      }}
                    >
                      Ajustar
                    </button>
                  </div>
                </div>
                <div
                  className={`automation-canvas-shell${isPanning ? ' is-panning' : ''}${isCanvasDropTarget ? ' is-drop-target' : ''}`}
                  ref={canvasRef}
                  onDragOver={allowCanvasDrop}
                  onDragLeave={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null))
                      setIsCanvasDropTarget(false)
                  }}
                  onDrop={finishCanvasDrop}
                  onPointerDown={startPan}
                  onPointerMove={moveNode}
                  onPointerUp={endMove}
                  onPointerCancel={endMove}
                >
                  <div
                    ref={canvasFrameRef}
                    className="automation-canvas-frame"
                    style={{ width: worldSize.width * zoom, height: worldSize.height * zoom }}
                  >
                    <div
                      className="automation-canvas"
                      style={{
                        width: worldSize.width,
                        height: worldSize.height,
                        transform: `scale(${zoom})`,
                      }}
                      onClick={(event) => {
                        if (event.target === event.currentTarget) {
                          if (!multiSelectMode) {
                            setSelectedNodeId(null)
                            setSelectedNodeIds([])
                          }
                          setConnectMessage('')
                        }
                      }}
                    >
                      <svg
                        className="automation-edges"
                        width={worldSize.width}
                        height={worldSize.height}
                        aria-hidden="true"
                      >
                        {definition.edges.map((edge) => {
                          const source = definition.nodes.find((node) => node.id === edge.source)
                          const target = definition.nodes.find((node) => node.id === edge.target)
                          if (!source || !target) return null
                          const sourceY =
                            source.position.y + outputPortOffset(source, edge.sourcePort)
                          const x1 = source.position.x + NODE_WIDTH
                          const y1 = sourceY
                          const x2 = target.position.x
                          const y2 = target.position.y + 26
                          const bend = Math.max(50, (x2 - x1) * 0.45)
                          const portLabel =
                            outputPorts(source).find((item) => item.port === edge.sourcePort)
                              ?.label ?? ''
                          const isBooleanBranch =
                            edge.sourcePort === 'true' || edge.sourcePort === 'false'
                          return (
                            <g key={edge.id}>
                              <path
                                className="automation-edge-shadow"
                                d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`}
                              />
                              <path
                                className="automation-edge-line"
                                d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`}
                              />
                              <text
                                className={
                                  isBooleanBranch ? 'automation-edge-branch-label' : undefined
                                }
                                x={isBooleanBranch ? x1 + 16 : (x1 + x2) / 2}
                                y={isBooleanBranch ? y1 - 7 : (y1 + y2) / 2 - 8}
                              >
                                {isBooleanBranch
                                  ? edge.sourcePort === 'true'
                                    ? 'Sí'
                                    : 'No'
                                  : portLabel}
                              </text>
                            </g>
                          )
                        })}
                      </svg>
                      {!definition.nodes.length && (
                        <div className="automation-canvas-empty">
                          <span className="automation-canvas-glyph">
                            <Icon name="workflow" size={22} />
                          </span>
                          <h2>Empieza con un trigger</h2>
                          <p>
                            Elige qué evento de CRM inicia este workflow. Después puedes añadir
                            condiciones y conectar sus salidas.
                          </p>
                          <button className="primary" onClick={() => addNode('trigger.event')}>
                            <Icon name="plus" size={15} /> Añadir trigger
                          </button>
                        </div>
                      )}
                      {definition.nodes.map((node) => (
                        <AutomationWorkflowNodeCard
                          key={node.id}
                          node={node}
                          assignees={assignees}
                          selected={selectedNodeIds.includes(node.id)}
                          moving={isMovingNode && selectedNodeIds.includes(node.id)}
                          connected={definition.edges.some((edge) => edge.target === node.id)}
                          connectFrom={connectFrom}
                          onPointerDown={startMove}
                          onSelect={(selectedNode) => {
                            setMobilePane('inspector')
                            setSelectedNodeId(selectedNode.id)
                            if (!selectedNodeIds.includes(selectedNode.id))
                              setSelectedNodeIds([selectedNode.id])
                          }}
                          onMenuSelect={(selectedNode) => {
                            setMobilePane('inspector')
                            setSelectedNodeId(selectedNode.id)
                            setSelectedNodeIds([selectedNode.id])
                          }}
                          onInputClick={clickInput}
                          onOutputClick={clickOutput}
                        />
                      ))}
                    </div>
                  </div>
                </div>
                {selectionRect && (
                  <div
                    className="automation-selection-marquee"
                    aria-hidden="true"
                    style={{
                      left: Math.min(selectionRect.startX, selectionRect.currentX),
                      top: Math.min(selectionRect.startY, selectionRect.currentY),
                      width: Math.abs(selectionRect.currentX - selectionRect.startX),
                      height: Math.abs(selectionRect.currentY - selectionRect.startY),
                    }}
                  />
                )}
                <div
                  className="automation-minimap"
                  role="img"
                  aria-label={`Minimapa del workflow: ${definition.nodes.length} nodos y ${definition.edges.length} conexiones`}
                >
                  <svg
                    className="automation-minimap-graph"
                    viewBox={`0 0 ${worldSize.width} ${worldSize.height}`}
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    {definition.edges.map((edge) => {
                      const source = definition.nodes.find((node) => node.id === edge.source)
                      const target = definition.nodes.find((node) => node.id === edge.target)
                      if (!source || !target) return null
                      const x1 = source.position.x + NODE_WIDTH
                      const y1 = source.position.y + outputPortOffset(source, edge.sourcePort)
                      const x2 = target.position.x
                      const y2 = target.position.y + 26
                      const bend = Math.max(50, (x2 - x1) * 0.45)
                      return (
                        <path
                          key={edge.id}
                          d={`M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`}
                        />
                      )
                    })}
                    {definition.nodes.map((node) => (
                      <rect
                        key={node.id}
                        className={`automation-minimap-node automation-minimap-node--${node.type.replace('.', '-')}`}
                        x={node.position.x}
                        y={node.position.y}
                        width={NODE_WIDTH}
                        height={nodeHeight(node)}
                        rx="12"
                      />
                    ))}
                  </svg>
                  <span
                    ref={minimapViewportRef}
                    style={{
                      left: MINIMAP_INSET,
                      top: MINIMAP_INSET,
                      width: MINIMAP_WIDTH,
                      height: MINIMAP_HEIGHT,
                    }}
                  />
                </div>
                <footer className="automation-canvas-footer">
                  <span>
                    {connectMessage ||
                      (connectFrom
                        ? 'Selecciona un nodo de destino.'
                        : 'Selecciona un nodo para configurar. Arrastra cualquier parte libre de la tarjeta para moverla.')}
                  </span>
                  <span>
                    {definition.nodes.length} nodos · {definition.edges.length} conexiones
                  </span>
                </footer>
              </div>
              <aside className="automation-inspector" aria-label="Configuración del nodo">
                <p className="eyebrow">CONFIGURACIÓN</p>
                {selectedNode ? (
                  <>
                    <div className="automation-inspector-title">
                      <span
                        className={`automation-node-icon node-icon--${nodeIconTone(selectedNode.type)}`}
                      >
                        <Icon name={nodeIconName(selectedNode.type)} size={18} />
                      </span>
                      <div>
                        <h2>{nodeTitle(selectedNode)}</h2>
                        <small>{selectedNode.type}</small>
                      </div>
                    </div>
                    {selectedNode.type === 'trigger.event' && (
                      <label className="automation-field">
                        Evento que inicia el workflow
                        <select
                          value={selectedNode.config.eventType}
                          onChange={(event) =>
                            changeNode(selectedNode.id, (node) =>
                              node.type === 'trigger.event'
                                ? {
                                    ...node,
                                    config: { eventType: event.target.value as AutomationEvent },
                                  }
                                : node,
                            )
                          }
                        >
                          {AUTOMATION_EVENTS.map((item) => (
                            <option key={item} value={item}>
                              {item}
                            </option>
                          ))}
                        </select>
                        <small className="automation-event-description" aria-live="polite">
                          {EVENT_DESCRIPTIONS[selectedNode.config.eventType]}
                        </small>
                      </label>
                    )}
                    {selectedNode.type === 'conversation.classify_intent' && (
                      <>
                        <label className="automation-field">
                          Pregunta de clasificación (sí/no)
                          <input
                            aria-label="Pregunta de clasificación"
                            value={selectedNode.config.question}
                            maxLength={240}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'conversation.classify_intent'
                                  ? {
                                      ...node,
                                      config: { ...node.config, question: event.target.value },
                                    }
                                  : node,
                              )
                            }
                            placeholder="¿El cliente está preguntando por financiación?"
                          />
                          <small>
                            La IA evalúa evidencia explícita; ante duda elige Falso. Se procesan
                            hasta 5 mensajes recientes y 4.000 caracteres. El historial no copia los
                            mensajes.
                          </small>
                        </label>
                        <label className="automation-field">
                          Máximo de mensajes recientes
                          <input
                            aria-label="Máximo de mensajes para IA"
                            type="number"
                            min={1}
                            max={5}
                            step={1}
                            value={selectedNode.config.maxMessages}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'conversation.classify_intent'
                                  ? {
                                      ...node,
                                      config: {
                                        ...node.config,
                                        maxMessages: Number(event.target.value),
                                      },
                                    }
                                  : node,
                              )
                            }
                          />
                          <small>
                            La clasificación externa se desactiva por defecto y solo funciona si se
                            habilita en el entorno local.
                          </small>
                        </label>
                      </>
                    )}
                    {selectedNode.type === 'conversation.evaluate_messages' && (
                      <>
                        <label className="automation-field">
                          Buscar en
                          <select
                            aria-label="Alcance de búsqueda"
                            value={selectedNode.config.source}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'conversation.evaluate_messages'
                                  ? {
                                      ...node,
                                      config: {
                                        ...node.config,
                                        source: event.target.value as 'latest' | 'recent',
                                        maxMessages: event.target.value === 'latest' ? 1 : 10,
                                      },
                                    }
                                  : node,
                              )
                            }
                          >
                            <option value="latest">Último mensaje</option>
                            <option value="recent">Historial reciente</option>
                          </select>
                        </label>
                        <label className="automation-field">
                          Regla de texto
                          <select
                            aria-label="Operador de búsqueda de mensajes"
                            value={selectedNode.config.operator}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'conversation.evaluate_messages'
                                  ? {
                                      ...node,
                                      config: {
                                        ...node.config,
                                        operator: event.target.value as 'contains' | 'not_contains',
                                      },
                                    }
                                  : node,
                              )
                            }
                          >
                            <option value="contains">Contiene</option>
                            <option value="not_contains">No contiene</option>
                          </select>
                        </label>
                        <label className="automation-field">
                          Texto a evaluar
                          <input
                            aria-label="Texto a evaluar en mensajes"
                            value={selectedNode.config.text}
                            maxLength={120}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'conversation.evaluate_messages'
                                  ? {
                                      ...node,
                                      config: { ...node.config, text: event.target.value },
                                    }
                                  : node,
                              )
                            }
                            placeholder="Ej. financiación"
                          />
                          <small>
                            Se compara sin distinguir mayúsculas. El texto de los mensajes no se
                            guarda en el historial de ejecución.
                          </small>
                        </label>
                        {selectedNode.config.source === 'recent' && (
                          <label className="automation-field">
                            Máximo de mensajes
                            <input
                              aria-label="Máximo de mensajes"
                              type="number"
                              min={1}
                              max={20}
                              step={1}
                              value={selectedNode.config.maxMessages}
                              onChange={(event) =>
                                changeNode(selectedNode.id, (node) =>
                                  node.type === 'conversation.evaluate_messages'
                                    ? {
                                        ...node,
                                        config: {
                                          ...node.config,
                                          maxMessages: Number(event.target.value),
                                        },
                                      }
                                    : node,
                                )
                              }
                            />
                            <small>
                              Entre 1 y 20 mensajes más recientes del dealer y conversación de
                              origen.
                            </small>
                          </label>
                        )}
                      </>
                    )}
                    {selectedNode.type === 'condition.if' && (
                      <ConditionIfConfigEditor
                        config={selectedNode.config}
                        onChange={(config) =>
                          changeNode(selectedNode.id, (node) =>
                            node.type === 'condition.if' ? { ...node, config } : node,
                          )
                        }
                      />
                    )}
                    {selectedNode.type === 'condition.switch' && (
                      <>
                        <label className="automation-field">
                          Campo a comparar
                          <select
                            aria-label="Campo de la condición Switch"
                            value={selectedNode.config.field}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'condition.switch'
                                  ? {
                                      ...node,
                                      config: {
                                        ...node.config,
                                        field: event.target.value as ConditionField,
                                      },
                                    }
                                  : node,
                              )
                            }
                          >
                            {FIELD_OPTIONS.map((item) => (
                              <option value={item.value} key={item.value}>
                                {item.label}
                              </option>
                            ))}
                          </select>
                          <small>
                            Compara el valor del evento sin distinguir mayúsculas. Si no coincide,
                            usa “Por defecto”.
                          </small>
                        </label>
                        {selectedNode.config.cases.map((item, index) => (
                          <div className="automation-switch-case" key={item.id}>
                            <label className="automation-field">
                              Caso {index + 1}
                              <input
                                aria-label={`Valor del caso ${index + 1}`}
                                value={item.value}
                                maxLength={200}
                                onChange={(event) =>
                                  changeNode(selectedNode.id, (node) =>
                                    node.type === 'condition.switch'
                                      ? {
                                          ...node,
                                          config: {
                                            ...node.config,
                                            cases: node.config.cases.map((candidate) =>
                                              candidate.id === item.id
                                                ? { ...candidate, value: event.target.value }
                                                : candidate,
                                            ),
                                          },
                                        }
                                      : node,
                                  )
                                }
                                placeholder="Ej. messenger"
                              />
                            </label>
                            <button
                              className="secondary automation-switch-remove"
                              disabled={selectedNode.config.cases.length <= 2}
                              aria-label={`Eliminar caso ${index + 1}`}
                              onClick={() => removeSwitchCase(selectedNode.id, item.id)}
                            >
                              Quitar
                            </button>
                          </div>
                        ))}
                        <button
                          className="secondary automation-switch-add"
                          disabled={selectedNode.config.cases.length >= 5}
                          onClick={() =>
                            changeNode(selectedNode.id, (node) =>
                              node.type === 'condition.switch' && node.config.cases.length < 5
                                ? {
                                    ...node,
                                    config: {
                                      ...node.config,
                                      cases: [
                                        ...node.config.cases,
                                        { id: crypto.randomUUID(), value: '' },
                                      ],
                                    },
                                  }
                                : node,
                            )
                          }
                        >
                          + Añadir caso
                        </button>
                        <small className="automation-switch-default">
                          La salida Por defecto se usa cuando el campo está vacío o no coincide con
                          ningún caso.
                        </small>
                      </>
                    )}
                    {selectedNode.type === 'flow.wait' && (
                      <label className="automation-field">
                        Duración (segundos)
                        <input
                          type="number"
                          min={1}
                          max={31536000}
                          step={1}
                          value={selectedNode.config.durationSeconds}
                          onChange={(event) =>
                            changeNode(selectedNode.id, (node) =>
                              node.type === 'flow.wait'
                                ? {
                                    ...node,
                                    config: { durationSeconds: Number(event.target.value) },
                                  }
                                : node,
                            )
                          }
                        />
                        <small>
                          Entre 1 segundo y 365 días. El run se guarda y se reanuda automáticamente.
                        </small>
                      </label>
                    )}
                    {selectedNode.type === 'opportunity.update_stage' && (
                      <label className="automation-field">
                        Nueva etapa
                        <select
                          aria-label="Nueva etapa de la oportunidad"
                          value={selectedNode.config.stage}
                          onChange={(event) =>
                            changeNode(selectedNode.id, (node) =>
                              node.type === 'opportunity.update_stage'
                                ? {
                                    ...node,
                                    config: {
                                      stage: event.target.value as typeof node.config.stage,
                                    },
                                  }
                                : node,
                            )
                          }
                        >
                          {OPPORTUNITY_STAGE_OPTIONS.map((stage) => (
                            <option value={stage.value} key={stage.value}>
                              {stage.label}
                            </option>
                          ))}
                        </select>
                        <small>
                          Actualiza la oportunidad que originó el evento, dentro del dealer del
                          workflow.
                        </small>
                      </label>
                    )}
                    {selectedNode.type === 'appointment.update_status' && (
                      <label className="automation-field">
                        Nuevo estado
                        <select
                          aria-label="Nuevo estado de la cita"
                          value={selectedNode.config.status}
                          onChange={(event) =>
                            changeNode(selectedNode.id, (node) =>
                              node.type === 'appointment.update_status'
                                ? {
                                    ...node,
                                    config: {
                                      status: event.target.value as typeof node.config.status,
                                    },
                                  }
                                : node,
                            )
                          }
                        >
                          {APPOINTMENT_STATUS_OPTIONS.map((status) => (
                            <option value={status.value} key={status.value}>
                              {status.label}
                            </option>
                          ))}
                        </select>
                        <small>
                          Actualiza el estado de la cita que originó el evento. Los recordatorios no
                          se envían desde esta acción.
                        </small>
                      </label>
                    )}
                    {selectedNode.type === 'contact.manage_tag' && (
                      <>
                        <label className="automation-field">
                          Acción
                          <select
                            aria-label="Acción de etiqueta"
                            value={selectedNode.config.action}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'contact.manage_tag'
                                  ? {
                                      ...node,
                                      config: {
                                        ...node.config,
                                        action: event.target.value as 'add' | 'remove',
                                      },
                                    }
                                  : node,
                              )
                            }
                          >
                            <option value="add">Añadir etiqueta</option>
                            <option value="remove">Quitar etiqueta</option>
                          </select>
                        </label>
                        <label className="automation-field">
                          Etiqueta
                          <input
                            aria-label="Nombre de la etiqueta"
                            value={selectedNode.config.tag}
                            maxLength={64}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'contact.manage_tag'
                                  ? { ...node, config: { ...node.config, tag: event.target.value } }
                                  : node,
                              )
                            }
                            placeholder="Ej. seguimiento"
                          />
                          <small>
                            Se aplica al contacto del evento. Debe iniciar con un evento de
                            contacto.
                          </small>
                        </label>
                      </>
                    )}
                    {selectedNode.type === 'contact.update_field' && (
                      <>
                        <label className="automation-field">
                          Campo
                          <select
                            aria-label="Campo del contacto"
                            value={selectedNode.config.field}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'contact.update_field'
                                  ? {
                                      ...node,
                                      config: {
                                        ...node.config,
                                        field: event.target.value as typeof node.config.field,
                                        value:
                                          event.target.value === 'preferredLanguage' ? 'es' : '',
                                      },
                                    }
                                  : node,
                              )
                            }
                          >
                            <option value="displayName">Nombre</option>
                            <option value="preferredLanguage">Idioma preferido</option>
                          </select>
                        </label>
                        <label className="automation-field">
                          Nuevo valor
                          <input
                            aria-label="Nuevo valor del contacto"
                            value={selectedNode.config.value}
                            maxLength={selectedNode.config.field === 'displayName' ? 120 : 16}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'contact.update_field'
                                  ? {
                                      ...node,
                                      config: { ...node.config, value: event.target.value },
                                    }
                                  : node,
                              )
                            }
                            placeholder={
                              selectedNode.config.field === 'displayName'
                                ? 'Ej. Ana María'
                                : 'Ej. es o en-US'
                            }
                          />
                          <small>
                            {selectedNode.config.field === 'displayName'
                              ? 'Hasta 120 caracteres. El valor se aplica al contacto del evento.'
                              : 'Usa un código de idioma como es, en o en-US. El valor se normaliza a minúsculas.'}
                          </small>
                        </label>
                      </>
                    )}
                    {selectedNode.type === 'task.create' && (
                      <>
                        <label className="automation-field">
                          Título de la tarea
                          <input
                            aria-label="Título de la tarea"
                            value={selectedNode.config.title}
                            maxLength={160}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'task.create'
                                  ? {
                                      ...node,
                                      config: { ...node.config, title: event.target.value },
                                    }
                                  : node,
                              )
                            }
                            placeholder="Ej. Llamar para confirmar interés"
                          />
                        </label>
                        <label className="automation-field">
                          Detalle
                          <textarea
                            aria-label="Detalle de la tarea"
                            value={selectedNode.config.description ?? ''}
                            maxLength={1000}
                            rows={3}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'task.create'
                                  ? {
                                      ...node,
                                      config: { ...node.config, description: event.target.value },
                                    }
                                  : node,
                              )
                            }
                            placeholder="Instrucciones para el asesor (opcional)"
                          />
                        </label>
                        <label className="automation-field">
                          Responsable
                          <select
                            aria-label="Responsable de la tarea"
                            value={selectedNode.config.assignedUserId ?? ''}
                            disabled={assigneesLoading}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'task.create'
                                  ? {
                                      ...node,
                                      config: {
                                        ...node.config,
                                        assignedUserId: event.target.value || null,
                                      },
                                    }
                                  : node,
                              )
                            }
                          >
                            <option value="">Sin asignar</option>
                            {assignees.map((assignee) => (
                              <option key={assignee.id} value={assignee.id}>
                                {assignee.displayName}
                              </option>
                            ))}
                          </select>
                          <small>
                            {assigneesError ||
                              (assigneesLoading
                                ? 'Cargando asesores activos…'
                                : 'Solo aparecen asesores activos de este dealer.')}
                          </small>
                        </label>
                        <label className="automation-field">
                          Vence en horas
                          <input
                            aria-label="Vence en horas"
                            type="number"
                            min={1}
                            max={8760}
                            step={1}
                            value={selectedNode.config.dueInHours}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'task.create'
                                  ? {
                                      ...node,
                                      config: {
                                        ...node.config,
                                        dueInHours: Number(event.target.value),
                                      },
                                    }
                                  : node,
                              )
                            }
                          />
                          <small>
                            La tarea queda ligada al contacto del evento y vence entre 1 hora y 1
                            año.
                          </small>
                        </label>
                      </>
                    )}
                    {(selectedNode.type === 'conversation.assign' ||
                      selectedNode.type === 'opportunity.assign') && (
                      <label className="automation-field">
                        Responsable
                        <select
                          aria-label={
                            selectedNode.type === 'conversation.assign'
                              ? 'Asesor responsable de la conversación'
                              : 'Asesor responsable de la oportunidad'
                          }
                          value={selectedNode.config.assignedUserId ?? ''}
                          disabled={assigneesLoading}
                          onChange={(event) =>
                            changeNode(selectedNode.id, (node) =>
                              node.type === selectedNode.type
                                ? {
                                    ...node,
                                    config: { assignedUserId: event.target.value || null },
                                  }
                                : node,
                            )
                          }
                        >
                          <option value="">Sin asignar</option>
                          {assignees.map((assignee) => (
                            <option key={assignee.id} value={assignee.id}>
                              {assignee.displayName}
                            </option>
                          ))}
                        </select>
                        <small>
                          {assigneesError ||
                            (assigneesLoading
                              ? 'Cargando asesores activos…'
                              : selectedNode.type === 'conversation.assign'
                                ? 'Reasigna la conversación que originó el evento. Solo aparecen asesores activos de este dealer.'
                                : 'Reasigna la oportunidad que originó el evento. Solo aparecen asesores activos de este dealer.')}
                        </small>
                      </label>
                    )}
                    {selectedNode.type === 'conversation.assign_round_robin' && (
                      <div className="automation-field">
                        <label>
                          Añadir asesor a la ronda
                          <select
                            aria-label="Añadir asesor a la ronda"
                            value=""
                            disabled={
                              assigneesLoading || selectedNode.config.advisorIds.length >= 20
                            }
                            onChange={(event) => {
                              const id = event.target.value
                              if (id)
                                changeNode(selectedNode.id, (node) =>
                                  node.type === 'conversation.assign_round_robin' &&
                                  !node.config.advisorIds.includes(id)
                                    ? {
                                        ...node,
                                        config: { advisorIds: [...node.config.advisorIds, id] },
                                      }
                                    : node,
                                )
                            }}
                          >
                            <option value="">Selecciona un asesor</option>
                            {assignees
                              .filter(
                                (assignee) => !selectedNode.config.advisorIds.includes(assignee.id),
                              )
                              .map((assignee) => (
                                <option key={assignee.id} value={assignee.id}>
                                  {assignee.displayName}
                                </option>
                              ))}
                          </select>
                        </label>
                        <small>
                          {assigneesError ||
                            'Orden de asignación para cada mensaje entrante. Al llegar al último, vuelve al primero.'}
                        </small>
                        <ol>
                          {selectedNode.config.advisorIds.map((id, index) => (
                            <li key={id}>
                              {assignees.find((assignee) => assignee.id === id)?.displayName ?? id}
                              <button
                                type="button"
                                className="secondary"
                                aria-label={`Subir asesor ${index + 1}`}
                                disabled={index === 0}
                                onClick={() =>
                                  changeNode(selectedNode.id, (node) => {
                                    if (node.type !== 'conversation.assign_round_robin') return node
                                    const advisorIds = [...node.config.advisorIds]
                                    ;[advisorIds[index - 1], advisorIds[index]] = [
                                      advisorIds[index]!,
                                      advisorIds[index - 1]!,
                                    ]
                                    return { ...node, config: { advisorIds } }
                                  })
                                }
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                className="secondary"
                                aria-label={`Quitar asesor ${index + 1}`}
                                onClick={() =>
                                  changeNode(selectedNode.id, (node) =>
                                    node.type === 'conversation.assign_round_robin'
                                      ? {
                                          ...node,
                                          config: {
                                            advisorIds: node.config.advisorIds.filter(
                                              (candidate) => candidate !== id,
                                            ),
                                          },
                                        }
                                      : node,
                                  )
                                }
                              >
                                Quitar
                              </button>
                            </li>
                          ))}
                        </ol>
                      </div>
                    )}
                    {selectedNode.type === 'conversation.update_read_status' && (
                      <label className="automation-field">
                        Estado de lectura
                        <select
                          aria-label="Estado de lectura"
                          value={selectedNode.config.isRead ? 'read' : 'unread'}
                          onChange={(event) =>
                            changeNode(selectedNode.id, (node) =>
                              node.type === 'conversation.update_read_status'
                                ? { ...node, config: { isRead: event.target.value === 'read' } }
                                : node,
                            )
                          }
                        >
                          <option value="read">Leída</option>
                          <option value="unread">No leída</option>
                        </select>
                        <small>
                          Actualiza read_at en la conversación del evento dentro del dealer del
                          workflow. No genera un nuevo evento.
                        </small>
                      </label>
                    )}
                    {selectedNode.type === 'notification.create' && (
                      <>
                        <label className="automation-field">
                          Destinatario
                          <select
                            aria-label="Destinatario del aviso"
                            value={selectedNode.config.recipientUserId}
                            disabled={assigneesLoading}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'notification.create'
                                  ? {
                                      ...node,
                                      config: {
                                        ...node.config,
                                        recipientUserId: event.target.value,
                                      },
                                    }
                                  : node,
                              )
                            }
                          >
                            <option value="">Selecciona un usuario</option>
                            {assignees.map((assignee) => (
                              <option key={assignee.id} value={assignee.id}>
                                {assignee.displayName}
                              </option>
                            ))}
                          </select>
                          <small>
                            {assigneesError ||
                              (assigneesLoading
                                ? 'Cargando usuarios activos…'
                                : 'El aviso solo se entrega a un usuario activo de este dealer.')}
                          </small>
                        </label>
                        <label className="automation-field">
                          Título
                          <input
                            aria-label="Título del aviso"
                            value={selectedNode.config.title}
                            maxLength={120}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'notification.create'
                                  ? {
                                      ...node,
                                      config: { ...node.config, title: event.target.value },
                                    }
                                  : node,
                              )
                            }
                            placeholder="Ej. Nuevo lead necesita seguimiento"
                          />
                        </label>
                        <label className="automation-field">
                          Aviso
                          <textarea
                            aria-label="Texto del aviso"
                            value={selectedNode.config.body}
                            maxLength={1000}
                            rows={3}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'notification.create'
                                  ? {
                                      ...node,
                                      config: { ...node.config, body: event.target.value },
                                    }
                                  : node,
                              )
                            }
                            placeholder="Describe lo que debe revisar el asesor"
                          />
                          <small>
                            Se verá en la bandeja de notificaciones del asesor. Hasta 1.000
                            caracteres.
                          </small>
                        </label>
                      </>
                    )}
                    {selectedNode.type === 'message.send' && (
                      <>
                        <label className="automation-field">
                          Texto del mensaje
                          <textarea
                            aria-label="Texto del mensaje"
                            value={selectedNode.config.body}
                            maxLength={1000}
                            rows={4}
                            onChange={(event) =>
                              changeNode(selectedNode.id, (node) =>
                                node.type === 'message.send'
                                  ? { ...node, config: { body: event.target.value } }
                                  : node,
                              )
                            }
                            placeholder="Escribe la respuesta al cliente"
                          />
                        </label>
                        <p className="automation-field-hint">
                          Se enviará por Messenger, Instagram o WhatsApp según la conversación.
                          Requiere conexión Meta del dealer, habilitación de envíos en backend y
                          consentimiento vigente; respeta las bajas, nuevas respuestas y la ventana
                          de 24 horas.
                        </p>
                      </>
                    )}
                    {selectedNode.type === 'flow.end' && (
                      <label className="automation-field">
                        Al terminar
                        <select
                          value={selectedNode.config.outcome}
                          onChange={(event) =>
                            changeNode(selectedNode.id, (node) =>
                              node.type === 'flow.end'
                                ? {
                                    ...node,
                                    config: { outcome: event.target.value as 'complete' | 'stop' },
                                  }
                                : node,
                            )
                          }
                        >
                          <option value="complete">Completar workflow</option>
                          <option value="stop">Detener esta ruta</option>
                        </select>
                      </label>
                    )}
                    <button className="automation-delete-node" onClick={removeSelectedNode}>
                      {selectedNodeIds.length > 1
                        ? `Eliminar ${selectedNodeIds.length} nodos`
                        : 'Eliminar nodo'}
                    </button>
                  </>
                ) : (
                  <div className="automation-inspector-empty">
                    <span>⌖</span>
                    <strong>Selecciona un nodo</strong>
                    <p>Sus opciones de configuración aparecerán aquí.</p>
                  </div>
                )}
                {localIssues.length > 0 && (
                  <div className="automation-issues">
                    <h3>Validación · {localIssues.length}</h3>
                    <ul>
                      {localIssues.slice(0, 8).map((issue, index) => (
                        <li key={`${issue.code}-${issue.nodeId ?? ''}-${index}`}>
                          {issue.message}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {connectMessage && (
                  <p className="automation-connect-hint" role="status">
                    {connectMessage}
                  </p>
                )}
              </aside>
            </div>
            <p className="automation-editor-footnote">
              Los borradores se guardan por dealer. Puedes publicar revisiones válidas que usen
              acciones implementadas.
            </p>
          </>
        )}
        {showDiscardConfirm && (
          <DiscardWorkflowChangesDialog
            onKeepEditing={() => setShowDiscardConfirm(false)}
            onDiscard={returnToList}
          />
        )}
      </section>
    )

  return (
    <section className="automation-list-view">
      <header className="automation-page-heading">
        <div>
          <p className="eyebrow">AUTOMATIZA EL TRABAJO DEL DEALER</p>
          <h1>Automatizaciones</h1>
          <p>Diseña flujos visuales con eventos y condiciones de tu CRM.</p>
        </div>
        <div className="automation-page-actions">
          <button
            type="button"
            className="secondary"
            aria-expanded={migrationOpen}
            aria-controls="workflow-migration-panel"
            onClick={() => setMigrationOpen((value) => !value)}
            disabled={!dealerId}
          >
            Workflows GHL
          </button>
          <button
            type="button"
            className="secondary automation-ai-create"
            onClick={() => {
              setShowAiBuilder(true)
              setAiPrompt('')
              setAiConsent(false)
              setAiOutcome(null)
              setError('')
            }}
            disabled={!dealerId}
          >
            Crear con IA
          </button>
          <button
            className="primary"
            onClick={() => {
              setNameDraft('')
              setShowCreate(true)
            }}
            disabled={!dealerId}
          >
            <Icon name="plus" size={15} /> Nueva automatización
          </button>
        </div>
      </header>
      <DealerManagementLinks active="Automatizaciones" onOpen={onOpenManagement} />
      {migrationOpen && dealerId && (
        <div id="workflow-migration-panel">
          <WorkflowMigrationPanel
            key={dealerId}
            dealerId={dealerId}
            onOpenWorkflow={(id) => {
              void openWorkflow(id)
            }}
          />
        </div>
      )}
      {error && (
        <div className="automation-alert" role="alert">
          {error}
          <button
            className="secondary"
            onClick={() => {
              setError('')
              setLoading(true)
              void Promise.all([
                appServices.automationWorkflows.list(dealerId),
                appServices.automationWorkflows.listFolders(dealerId),
              ])
                .then(([workflows, loadedFolders]) => {
                  setItems(workflows)
                  setFolders(loadedFolders)
                })
                .catch((cause: unknown) =>
                  setError(
                    cause instanceof Error
                      ? cause.message
                      : 'No pudimos cargar las automatizaciones.',
                  ),
                )
                .finally(() => setLoading(false))
            }}
          >
            Reintentar
          </button>
        </div>
      )}
      <div className="automation-library-toolbar">
        <form
          className="automation-library-search"
          role="search"
          onSubmit={(event) => event.preventDefault()}
        >
          <label htmlFor="automation-library-search">Buscar automatizaciones</label>
          <div>
            <Icon name="search" size={17} />
            <input
              id="automation-library-search"
              value={workflowSearch}
              onChange={(event) => setWorkflowSearch(event.target.value)}
              placeholder="Buscar por nombre"
            />
          </div>
        </form>
        <button
          type="button"
          className="secondary automation-create-folder-button"
          onClick={() => {
            setFolderNameDraft('')
            setShowCreateFolder(true)
          }}
          disabled={!dealerId}
        >
          <Icon name="plus" size={15} /> Nueva carpeta
        </button>
      </div>
      {loading ? (
        <div className="automation-list-loading" aria-live="polite">
          Cargando automatizaciones…
        </div>
      ) : (
        <div className="automation-library-layout">
          <div className="automation-library-content">
            <nav
              className="automation-library-breadcrumb"
              aria-label="Ubicación de automatizaciones"
            >
              <button
                type="button"
                aria-current={selectedFolderId === 'all' ? 'page' : undefined}
                onClick={() => setSelectedFolderId('all')}
              >
                Todas
              </button>
              {activeFolder && (
                <>
                  <Icon name="chevron" size={14} />
                  <span aria-current="page">{activeFolder.name}</span>
                </>
              )}
            </nav>
            {visibleFolders.length || visibleItems.length ? (
              <div className="automation-list-panel">
                <div className="automation-list-columns">
                  <div>
                    <span>Workflow</span>
                    <span>Estado</span>
                    <span>Borrador</span>
                    <span>Última actualización</span>
                    <span />
                  </div>
                </div>
                {pageFolders.map((folder) => {
                  const folderItems = items.filter((item) => item.folderId === folder.id)
                  const draftItems = folderItems.filter(
                    (item) => item.publishedRevision !== item.draftRevision,
                  )
                  const latestUpdate = folderItems.reduce<string | null>(
                    (latest, item) =>
                      !latest || Date.parse(item.updatedAt) > Date.parse(latest)
                        ? item.updatedAt
                        : latest,
                    null,
                  )
                  const lastUpdated = latestUpdate
                    ? new Date(latestUpdate).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : '—'
                  const draftSummary = folderItems.length
                    ? `${draftItems.length}/${folderItems.length}`
                    : '—'
                  const draftDescription = folderItems.length
                    ? `${draftItems.length} de ${folderItems.length} workflows con cambios en borrador`
                    : 'La carpeta está vacía'
                  return (
                    <button
                      type="button"
                      className="automation-folder-row"
                      key={folder.id}
                      aria-label={`Abrir carpeta ${folder.name}; borradores ${draftSummary}; última actualización ${lastUpdated}`}
                      onClick={() => {
                        setSelectedFolderId(folder.id)
                        setWorkflowSearch('')
                      }}
                    >
                      <span className="automation-library-item-name">
                        <Icon name="folder" size={19} className="automation-folder-icon" />
                        <strong>{folder.name}</strong>
                      </span>
                      <span
                        className="automation-folder-not-applicable"
                        title="No aplica a carpetas"
                        aria-label="Estado no aplicable"
                      >
                        —
                      </span>
                      <span className="automation-folder-draft-count" title={draftDescription}>
                        {draftSummary}
                      </span>
                      <span
                        className="automation-folder-updated"
                        title="Última actualización entre los workflows de la carpeta"
                      >
                        {lastUpdated}
                      </span>
                      <span />
                    </button>
                  )
                })}
                {pageItems.map((item) => {
                  const currentFolder = folders.find((folder) => folder.id === item.folderId)
                  const folderLabel = item.folderId
                    ? (currentFolder?.name ?? 'Carpeta')
                    : 'Sin carpeta'
                  return (
                    <div className="automation-list-row" key={item.id}>
                      <button
                        type="button"
                        className="automation-list-row-open"
                        onClick={() => void openWorkflow(item.id)}
                      >
                        <span className="automation-list-name">
                          <i>
                            <Icon name="workflow" size={17} />
                          </i>
                          <strong>{item.name}</strong>
                        </span>
                        <span>
                          <b className="automation-draft-label">
                            {item.publishedRevision === item.draftRevision
                              ? `Publicado · v${item.publishedRevision}`
                              : item.publishedRevision === null
                                ? 'Borrador'
                                : `Borrador · publicado v${item.publishedRevision}`}
                          </b>
                        </span>
                        <span className="automation-list-version">—</span>
                        <span className="automation-list-updated">
                          {new Date(item.updatedAt).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                          })}
                        </span>
                        <span aria-hidden="true" />
                      </button>
                      <div className="automation-folder-action">
                        <button
                          type="button"
                          className={`automation-folder-action-trigger${item.folderId ? ' has-folder' : ' is-unfiled'}`}
                          aria-label={`Cambiar carpeta de ${item.name}; carpeta actual: ${folderLabel}`}
                          title={`Carpeta actual: ${folderLabel}`}
                          aria-expanded={folderMenuWorkflowId === item.id}
                          onClick={() =>
                            setFolderMenuWorkflowId((current) =>
                              current === item.id ? null : item.id,
                            )
                          }
                          disabled={movingWorkflowId === item.id}
                        >
                          {item.folderId ? (
                            <Icon name="folder" size={16} className="automation-folder-icon" />
                          ) : (
                            <Icon name="workflow" size={15} />
                          )}
                          <Icon name="chevron" size={14} />
                        </button>
                        {folderMenuWorkflowId === item.id && (
                          <div
                            className="automation-folder-menu"
                            role="menu"
                            aria-label={`Mover ${item.name} a una carpeta`}
                          >
                            <button
                              type="button"
                              role="menuitem"
                              aria-current={item.folderId == null ? 'true' : undefined}
                              onClick={() => void moveWorkflow(item.id, null)}
                            >
                              Sin carpeta
                            </button>
                            {folders.map((folder) => (
                              <button
                                type="button"
                                role="menuitem"
                                key={folder.id}
                                aria-current={item.folderId === folder.id ? 'true' : undefined}
                                onClick={() => void moveWorkflow(item.id, folder.id)}
                              >
                                <Icon name="folder" size={15} className="automation-folder-icon" />{' '}
                                {folder.name}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="automation-empty automation-library-empty">
                <span className="automation-empty-mark">
                  <Icon name={workflowSearch ? 'search' : 'workflow'} size={22} />
                </span>
                <h2>
                  {query
                    ? 'No encontramos automatizaciones'
                    : selectedFolderId === 'all'
                      ? 'Empieza con un borrador'
                      : 'Esta carpeta está vacía'}
                </h2>
                <p>
                  {query
                    ? `No hay resultados para «${query}». Prueba otro nombre o limpia la búsqueda.`
                    : selectedFolderId === 'all'
                      ? 'Construye un workflow en el canvas y guárdalo para continuar después.'
                      : 'Mueve una automatización aquí desde su menú de carpeta.'}
                </p>
                {!query && selectedFolderId === 'all' && (
                  <button className="primary" onClick={() => setShowCreate(true)}>
                    <Icon name="plus" size={15} /> Crear automatización
                  </button>
                )}
                {query && (
                  <button type="button" className="secondary" onClick={() => setWorkflowSearch('')}>
                    Limpiar búsqueda
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
      {!loading && libraryEntries.length > WORKFLOWS_PAGE_SIZE && (
        <nav className="automation-library-pagination" aria-label="Paginación de workflows">
          <span>
            Mostrando {(libraryPage - 1) * WORKFLOWS_PAGE_SIZE + 1}–
            {Math.min(libraryPage * WORKFLOWS_PAGE_SIZE, libraryEntries.length)} de{' '}
            {libraryEntries.length}
          </span>
          <div>
            <button
              type="button"
              className="secondary"
              onClick={() => setLibraryPage((page) => Math.max(1, page - 1))}
              disabled={libraryPage <= 1}
            >
              Anterior
            </button>
            <span aria-current="page">
              Página {libraryPage} de {libraryPageCount}
            </span>
            <button
              type="button"
              className="secondary"
              onClick={() => setLibraryPage((page) => Math.min(libraryPageCount, page + 1))}
              disabled={libraryPage >= libraryPageCount}
            >
              Siguiente
            </button>
          </div>
        </nav>
      )}
      {showCreate && (
        <CreateWorkflowDialog
          name={nameDraft}
          saving={saving}
          onNameChange={setNameDraft}
          onCancel={() => setShowCreate(false)}
          onSubmit={(event) => void createWorkflow(event)}
        />
      )}
      {showAiBuilder && (
        <CreateWorkflowAiDialog
          prompt={aiPrompt}
          consent={aiConsent}
          busy={aiBusy}
          onPromptChange={setAiPrompt}
          onConsentChange={setAiConsent}
          onCancel={() => setShowAiBuilder(false)}
          onSubmit={(event) => void generateAiWorkflow(event)}
        />
      )}
      {showAiResult && aiOutcome && (
        <WorkflowGenerationResultDialog
          outcome={aiOutcome}
          onContinue={continueToGeneratedWorkflow}
          onClose={closeAiResult}
        />
      )}
      {showCreateFolder && (
        <CreateWorkflowFolderDialog
          name={folderNameDraft}
          creating={creatingFolder}
          onNameChange={setFolderNameDraft}
          onCancel={() => setShowCreateFolder(false)}
          onSubmit={(event) => void createAutomationFolder(event)}
        />
      )}
    </section>
  )
}

function isLocalTestEvent(value: unknown): value is AutomationLocalTestEvent {
  return value === 'contact.created' || value === 'contact.updated' || value === 'message.received'
}
