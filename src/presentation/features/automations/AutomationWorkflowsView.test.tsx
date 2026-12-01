import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import AutomationWorkflowsView from './AutomationWorkflowsView'
import type { WorkflowDefinition, WorkflowRecord } from '../../../domain/automation/workflow'
import { createWorkflowNode, NODE_PALETTE, NODE_WIDTH, nodeHeight, nodeIconName, nodeIconTone } from './automation-workflow-editor.helpers'

const mocks = vi.hoisted(() => ({
  listDealers: vi.fn(), listConversationAssignees: vi.fn(), list: vi.fn(), listFolders: vi.fn(), createFolder: vi.fn(), moveToFolder: vi.fn(), get: vi.fn(), create: vi.fn(), saveDraft: vi.fn(), publish: vi.fn(),
  listRuns: vi.fn(), cancelRun: vi.fn(), retryRun: vi.fn(), replayRun: vi.fn(),
}))

afterEach(cleanup)

vi.mock('../../../core/container', () => ({ appServices: {
  contacts: { listDealers: mocks.listDealers, listConversationAssignees: mocks.listConversationAssignees },
  automationWorkflows: { list: mocks.list, listFolders: mocks.listFolders, createFolder: mocks.createFolder, moveToFolder: mocks.moveToFolder, get: mocks.get, create: mocks.create, saveDraft: mocks.saveDraft, publish: mocks.publish, listRuns: mocks.listRuns, cancelRun: mocks.cancelRun, retryRun: mocks.retryRun, replayRun: mocks.replayRun },
} }))

function blankRecord(name: string): WorkflowRecord {
  const definition: WorkflowDefinition = { schemaVersion: 1, name, nodes: [], edges: [] }
  return { id: '20000000-0000-4000-8000-000000000001', name, draft: { revision: 1, definition, updatedAt: '2026-11-26T12:00:00.000Z' }, published: null }
}

describe('automation workflow canvas', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.sessionStorage.clear()
    mocks.listDealers.mockResolvedValue([{ id: '30000000-0000-4000-8000-000000000001', name: 'Stafford Motors' }])
    mocks.listConversationAssignees.mockResolvedValue([{ id: '30000000-0000-4000-8000-000000000002', displayName: 'Ana Asesora' }])
    mocks.list.mockResolvedValue([])
    mocks.listFolders.mockResolvedValue([])
    mocks.createFolder.mockImplementation(async (_dealerId: string, name: string) => ({ id: 'folder-1', name, workflowCount: 0 }))
    mocks.moveToFolder.mockResolvedValue(undefined)
    mocks.listRuns.mockResolvedValue([])
    mocks.cancelRun.mockResolvedValue({ run: { id: 'run-1', status: 'cancelled', generation: 1 } })
    mocks.retryRun.mockResolvedValue({ run: { id: 'run-1', status: 'queued', generation: 1 } })
    mocks.replayRun.mockResolvedValue({ run: { id: 'run-2', status: 'queued', generation: 2 } })
    mocks.create.mockImplementation(async (_dealerId: string, name: string) => ({ workflow: blankRecord(name), validationIssues: [] }))
    mocks.saveDraft.mockImplementation(async (_dealerId: string, workflow: WorkflowRecord, name: string, definition: WorkflowDefinition) => ({
      workflow: { ...workflow, name, draft: { revision: workflow.draft.revision + 1, definition: { ...definition, name }, updatedAt: '2026-11-26T12:05:00.000Z' } }, validationIssues: [],
    }))
    mocks.publish.mockImplementation(async (_dealerId: string, workflow: WorkflowRecord) => ({
      workflow: { ...workflow, published: { revision: workflow.draft.revision, definition: workflow.draft.definition, publishedAt: '2026-11-26T12:10:00.000Z' } }, validationIssues: [],
    }))
  })

  it('assigns a distinct semantic SVG icon and tone to every workflow node', () => {
    const icons = NODE_PALETTE.map((item) => item.icon)
    expect(new Set(icons).size).toBe(NODE_PALETTE.length)
    for (const item of NODE_PALETTE) {
      expect(nodeIconName(item.type)).toBe(item.icon)
      expect(nodeIconTone(item.type)).toBe(item.tone)
    }
  })

  it('places a large workflow graph without overlapping its node cards', () => {
    const types = ['trigger.event', 'condition.if', 'condition.switch', 'conversation.evaluate_messages', 'conversation.classify_intent', 'flow.wait', 'contact.manage_tag', 'contact.update_field', 'task.create', 'opportunity.assign', 'opportunity.update_stage', 'appointment.update_status', 'conversation.assign', 'conversation.update_read_status', 'notification.create', 'flow.end'] as const
    const nodes = types.map((type, index) => createWorkflowNode(type, index))

    nodes.forEach((node, index) => nodes.slice(index + 1).forEach((other) => {
      const separated = node.position.x + NODE_WIDTH <= other.position.x
        || other.position.x + NODE_WIDTH <= node.position.x
        || node.position.y + nodeHeight(node) <= other.position.y
        || other.position.y + nodeHeight(other) <= node.position.y
      expect(separated).toBe(true)
    }))
  })

  it('shows the published revision in the workflow list', async () => {
    mocks.list.mockResolvedValue([
      { id: 'published-1', name: 'Flujo publicado', draftRevision: 2, publishedRevision: 2, updatedAt: '2026-11-30T12:00:00.000Z' },
      { id: 'draft-1', name: 'Borrador con cambios', draftRevision: 3, publishedRevision: 2, updatedAt: '2026-11-30T12:00:00.000Z' },
      { id: 'draft-2', name: 'Solo borrador', draftRevision: 1, publishedRevision: null, updatedAt: '2026-11-30T12:00:00.000Z' },
    ])

    render(<AutomationWorkflowsView search="" />)

    expect(await screen.findByText('Publicado · v2')).toBeTruthy()
    expect(screen.getByText('Borrador · publicado v2')).toBeTruthy()
    expect(screen.getByText('Borrador', { selector: 'b' })).toBeTruthy()
  })

  it('filters automation names from the page search field', async () => {
    mocks.list.mockResolvedValue([
      { id: 'workflow-1', name: 'Seguimiento de leads', draftRevision: 2, publishedRevision: 2, updatedAt: '2026-11-30T12:00:00.000Z' },
      { id: 'workflow-2', name: 'Confirmación de citas', draftRevision: 1, publishedRevision: null, updatedAt: '2026-11-30T12:00:00.000Z' },
    ])
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)

    const search = await screen.findByRole('textbox', { name: 'Buscar automatizaciones' })
    await user.type(search, 'CITAS')
    expect(screen.getByText('Confirmación de citas')).toBeTruthy()
    expect(screen.queryByText('Seguimiento de leads')).toBeNull()
  })

  it('creates a dealer folder and opens it from the folder breadcrumb', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Nueva carpeta' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Seguimiento')
    await user.click(screen.getByRole('button', { name: 'Crear carpeta' }))

    expect((await screen.findByRole('navigation', { name: 'Ubicación de automatizaciones' })).textContent).toContain('Seguimiento')
    expect(screen.queryByRole('status')).toBeNull()
    expect(mocks.createFolder).toHaveBeenCalledWith('30000000-0000-4000-8000-000000000001', 'Seguimiento')
    expect(screen.queryByRole('navigation', { name: 'Carpetas de automatizaciones' })).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Todas' }))
    expect(await screen.findByRole('button', { name: 'Abrir carpeta Seguimiento; borradores —; última actualización —' })).toBeTruthy()
    expect(screen.queryByText('Vacía')).toBeNull()
  })

  it('lists each folder draft state and latest workflow update, and moves workflows into it', async () => {
    mocks.list.mockResolvedValue([{ id: 'workflow-1', name: 'Seguimiento de leads', folderId: null, draftRevision: 2, publishedRevision: null, updatedAt: '2026-11-30T12:00:00.000Z' }])
    mocks.listFolders.mockResolvedValue([{ id: 'folder-1', name: 'Prospectos', workflowCount: 0 }])
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    expect(await screen.findByRole('button', { name: 'Abrir carpeta Prospectos; borradores —; última actualización —' })).toBeTruthy()
    expect(screen.getByText('Seguimiento de leads')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Cambiar carpeta de Seguimiento de leads; carpeta actual: Sin carpeta' }))
    await user.click(screen.getByRole('menuitem', { name: 'Prospectos' }))

    await waitFor(() => expect(mocks.moveToFolder).toHaveBeenCalledWith('30000000-0000-4000-8000-000000000001', 'workflow-1', 'folder-1'))
    expect(screen.queryByText('Seguimiento de leads')).toBeNull()
    expect(screen.queryByRole('status')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Todas' }))
    const prospectosRow = await screen.findByRole('button', { name: 'Abrir carpeta Prospectos; borradores 1/1; última actualización Nov 30, 2026' })
    expect(prospectosRow.textContent).not.toContain('Borrador')
    await user.click(screen.getByRole('button', { name: 'Abrir carpeta Prospectos; borradores 1/1; última actualización Nov 30, 2026' }))
    expect(screen.getByText('Seguimiento de leads')).toBeTruthy()
  })

  it('shows a draft folder status, draft ratio, and the most recent child update', async () => {
    mocks.list.mockResolvedValue([
      { id: 'published-1', name: 'Flujo publicado', folderId: 'folder-1', draftRevision: 2, publishedRevision: 2, updatedAt: '2026-11-27T12:00:00.000Z' },
      { id: 'draft-1', name: 'Flujo borrador', folderId: 'folder-1', draftRevision: 3, publishedRevision: 2, updatedAt: '2026-11-30T12:00:00.000Z' },
      { id: 'draft-2', name: 'Flujo nuevo', folderId: 'folder-1', draftRevision: 1, publishedRevision: null, updatedAt: '2026-11-29T12:00:00.000Z' },
    ])
    mocks.listFolders.mockResolvedValue([{ id: 'folder-1', name: 'Prospectos', workflowCount: 3 }])
    render(<AutomationWorkflowsView search="" />)

    expect(await screen.findByRole('button', { name: 'Abrir carpeta Prospectos; borradores 2/3; última actualización Nov 30, 2026' })).toBeTruthy()
  })

  it('explains the selected trigger event and updates the explanation when it changes', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Descripción del evento')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))

    const eventSelect = screen.getByRole('combobox', { name: /Evento que inicia el workflow/ })
    expect(screen.getByText('Se activa cuando el CRM recibe un mensaje entrante de un cliente.')).toBeTruthy()
    await user.selectOptions(eventSelect, 'contact.created')
    expect(screen.getByText('Se activa cuando se crea un contacto nuevo en este dealer.')).toBeTruthy()
  })

  it('filters the node palette by name or description', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Buscar nodos')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.type(screen.getByRole('textbox', { name: 'Buscar nodo' }), 'asesor')
    expect(screen.getByRole('button', { name: /Asignar conversación/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Condición IF/ })).toBeNull()
  })

  it('configures an opportunity assignment with an active dealer advisor', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Asignar oportunidad')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.selectOptions(screen.getByRole('combobox', { name: /Evento que inicia el workflow/ }), 'opportunity.assigned')
    await user.click(screen.getByRole('button', { name: /Asignar oportunidad/ }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Asesor responsable de la oportunidad' }), '30000000-0000-4000-8000-000000000002')

    expect(screen.getAllByRole('article').find((article) => article.textContent?.includes('Asignar oportunidad'))?.textContent).toContain('Ana Asesora')
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , , savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    expect(savedDefinition.nodes.find((node) => node.type === 'opportunity.assign')?.config).toEqual({ assignedUserId: '30000000-0000-4000-8000-000000000002' })
  })

  it('configures and saves a supported appointment status action', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Confirmar cita')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.selectOptions(screen.getByRole('combobox', { name: /Evento que inicia el workflow/ }), 'appointment.status_changed')
    await user.click(screen.getByRole('button', { name: /Cambiar estado de cita/ }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Nuevo estado de la cita' }), 'confirmed')
    await user.click(screen.getByRole('button', { name: /FinCierra una ruta/ }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Cambiar estado de cita' }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Cambiar estado de cita' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Fin de ruta' }))
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , , savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    expect(savedDefinition.nodes.find((node) => node.type === 'appointment.update_status')?.config).toEqual({ status: 'confirmed' })
  })

  it('configures a conversation as read or unread and saves the supported action', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Marcar conversación leída')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.selectOptions(screen.getByRole('combobox', { name: /Evento que inicia el workflow/ }), 'conversation.assigned')
    await user.click(screen.getByRole('button', { name: /Actualizar estado de lectura/ }))
    await user.click(screen.getByRole('button', { name: 'Seleccionar Marcar conversación leída' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Estado de lectura' }), 'unread')
    await user.click(screen.getByRole('button', { name: /FinCierra una ruta/ }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Marcar conversación no leída' }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Marcar conversación no leída' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Fin de ruta' }))
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , , savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    expect(savedDefinition.nodes.find((node) => node.type === 'conversation.update_read_status')?.config).toEqual({ isRead: false })
  })

  it('configures and saves a follow-up task action', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Tarea tras nuevo contacto')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.selectOptions(screen.getByRole('combobox', { name: /Evento que inicia el workflow/ }), 'contact.created')
    await user.click(screen.getByRole('button', { name: /Crear tarea/ }))
    await user.type(screen.getByRole('textbox', { name: 'Título de la tarea' }), 'Llamar al contacto')
    await user.type(screen.getByRole('textbox', { name: 'Detalle de la tarea' }), 'Confirmar que recibió la información')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Responsable de la tarea' }), '30000000-0000-4000-8000-000000000002')
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Vence en horas' }), { target: { value: '48' } })
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , , savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    expect(savedDefinition.nodes.find((node) => node.type === 'task.create')?.config).toEqual({ title: 'Llamar al contacto', description: 'Confirmar que recibió la información', assignedUserId: '30000000-0000-4000-8000-000000000002', dueInHours: 48 })
  })

  it('configures and connects an internal notification action', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Avisar al asesor')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.selectOptions(screen.getByRole('combobox', { name: /Evento que inicia el workflow/ }), 'contact.created')
    await user.click(screen.getByRole('button', { name: /Aviso interno/ }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Destinatario del aviso' }), '30000000-0000-4000-8000-000000000002')
    await user.type(screen.getByRole('textbox', { name: 'Título del aviso' }), 'Nuevo contacto')
    await user.type(screen.getByRole('textbox', { name: 'Texto del aviso' }), 'Revisar el contacto recién creado')
    await user.click(screen.getByRole('button', { name: /FinCierra una ruta/ }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Enviar aviso interno' }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Enviar aviso interno' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Fin de ruta' }))
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , , savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    expect(savedDefinition.nodes.find((node) => node.type === 'notification.create')?.config).toEqual({
      recipientUserId: '30000000-0000-4000-8000-000000000002',
      title: 'Nuevo contacto',
      body: 'Revisar el contacto recién creado',
    })
    expect(savedDefinition.edges).toHaveLength(2)
  })

  it('configures a sandbox-only outbound message action', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Respuesta segura local')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.selectOptions(screen.getByRole('combobox', { name: /Evento que inicia el workflow/ }), 'message.received')
    await user.click(screen.getByRole('button', { name: /Enviar mensaje \(sandbox\)/ }))
    await user.type(screen.getByRole('textbox', { name: 'Texto del mensaje sandbox' }), 'Hola, te ayudamos desde el CRM local.')
    expect(screen.getByText(/No envía a Meta/)).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /FinCierra una ruta/ }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Enviar mensaje sandbox' }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Enviar mensaje sandbox' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Fin de ruta' }))
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , , savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    expect(savedDefinition.nodes.find((node) => node.type === 'message.send')?.config).toEqual({ body: 'Hola, te ayudamos desde el CRM local.' })
    expect(savedDefinition.edges).toHaveLength(2)
  })

  it('creates a draft, connects an IF branch graph, and saves its definition', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Messenger follow-up')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))

    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.click(screen.getByRole('button', { name: /Condición IF/ }))
    await user.click(screen.getByRole('button', { name: /EsperarPausa y reanuda/ }))
    await user.click(screen.getAllByRole('button', { name: /FinCierra una ruta/ })[0]!)
    await user.click(screen.getByRole('button', { name: /FinCierra una ruta/ }))

    await user.click(screen.getAllByRole('button', { name: 'Salida siguiente de Evento de CRM' })[0]!)
    await user.click(screen.getByRole('button', { name: 'Entrada de Condición IF' }))
    await user.click(screen.getByRole('button', { name: 'Salida verdadero' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Esperar' }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Esperar' }))
    await user.click(screen.getAllByRole('button', { name: 'Entrada de Fin de ruta' })[0]!)
    await user.click(screen.getByRole('button', { name: 'Salida falso' }))
    await user.click(screen.getAllByRole('button', { name: 'Entrada de Fin de ruta' })[1]!)
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , savedName, savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    expect(savedName).toBe('Messenger follow-up')
    expect(savedDefinition.nodes).toHaveLength(5)
    expect(savedDefinition.edges).toHaveLength(4)
    expect(screen.getByText('Borrador guardado')).toBeTruthy()
  })

  it('configures Switch values and connects each case and the default route', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Rutas por canal')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.click(screen.getByRole('button', { name: /Condición Switch/ }))
    await user.clear(screen.getByRole('textbox', { name: 'Valor del caso 1' }))
    await user.type(screen.getByRole('textbox', { name: 'Valor del caso 1' }), 'whatsapp')
    await user.clear(screen.getByRole('textbox', { name: 'Valor del caso 2' }))
    await user.type(screen.getByRole('textbox', { name: 'Valor del caso 2' }), 'messenger')
    await user.click(screen.getAllByRole('button', { name: /FinCierra una ruta/ })[0]!)
    await user.click(screen.getAllByRole('button', { name: /FinCierra una ruta/ })[0]!)
    await user.click(screen.getByRole('button', { name: /FinCierra una ruta/ }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Condición Switch' }))
    await user.click(screen.getByRole('button', { name: 'Salida whatsapp' }))
    await user.click(screen.getAllByRole('button', { name: 'Entrada de Fin de ruta' })[0]!)
    await user.click(screen.getByRole('button', { name: 'Salida messenger' }))
    await user.click(screen.getAllByRole('button', { name: 'Entrada de Fin de ruta' })[1]!)
    await user.click(screen.getByRole('button', { name: 'Salida Por defecto' }))
    await user.click(screen.getAllByRole('button', { name: 'Entrada de Fin de ruta' })[2]!)
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , , savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    const switchNode = savedDefinition.nodes.find((node) => node.type === 'condition.switch')
    expect(switchNode?.type === 'condition.switch' ? switchNode.config.cases.map((item) => item.value) : []).toEqual(['whatsapp', 'messenger'])
    expect(savedDefinition.edges.filter((edge) => edge.sourcePort.startsWith('case:') || edge.sourcePort === 'default')).toHaveLength(3)
  })

  it('configures a bounded message search with true and false routes', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Buscar intención de financiación')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.click(screen.getByRole('button', { name: /Evaluar mensajes/ }))
    await user.click(screen.getByRole('button', { name: 'Seleccionar Evaluar mensajes de conversación' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Alcance de búsqueda' }), 'recent')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Operador de búsqueda de mensajes' }), 'contains')
    await user.type(screen.getByRole('textbox', { name: 'Texto a evaluar en mensajes' }), 'financiación')
    fireEvent.change(screen.getByRole('spinbutton', { name: 'Máximo de mensajes' }), { target: { value: '8' } })
    await user.click(screen.getAllByRole('button', { name: /FinCierra una ruta/ })[0]!)
    await user.click(screen.getByRole('button', { name: /FinCierra una ruta/ }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Evaluar mensajes de conversación' }))
    await user.click(screen.getByRole('button', { name: 'Salida verdadero' }))
    await user.click(screen.getAllByRole('button', { name: 'Entrada de Fin de ruta' })[0]!)
    await user.click(screen.getByRole('button', { name: 'Salida falso' }))
    await user.click(screen.getAllByRole('button', { name: 'Entrada de Fin de ruta' })[1]!)
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , , savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    expect(savedDefinition.nodes.find((node) => node.type === 'conversation.evaluate_messages')?.config).toEqual({ source: 'recent', operator: 'contains', text: 'financiación', maxMessages: 8 })
    expect(savedDefinition.edges.filter((edge) => edge.sourcePort === 'true' || edge.sourcePort === 'false')).toHaveLength(2)
  })

  it('configures and saves the real opportunity stage action node', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Cambiar etapa local')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))

    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.click(screen.getAllByRole('button', { name: /Cambiar etapaActualizar oportunidad/ })[0]!)
    await user.click(screen.getAllByRole('button', { name: /FinCierra una ruta/ })[0]!)
    await user.click(screen.getAllByRole('button', { name: 'Salida siguiente de Evento de CRM' })[0]!)
    await user.click(screen.getByRole('button', { name: 'Entrada de Cambiar etapa de oportunidad' }))
    await user.click(screen.getByRole('button', { name: 'Seleccionar Cambiar etapa de oportunidad' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Nueva etapa de la oportunidad' }), 'won')
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Cambiar etapa de oportunidad' }))
    await user.click(screen.getAllByRole('button', { name: 'Entrada de Fin de ruta' })[0]!)
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))

    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    const [, , , savedDefinition] = mocks.saveDraft.mock.calls[0] as [string, WorkflowRecord, string, WorkflowDefinition]
    expect(savedDefinition.nodes.find((node) => node.type === 'opportunity.update_stage')?.config).toEqual({ stage: 'won' })
    expect(savedDefinition.edges).toHaveLength(2)
    expect(screen.getByText('Borrador guardado')).toBeTruthy()
    expect(document.querySelector('.automation-editor--fullscreen')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Volver a automatizaciones' }))
    expect(await screen.findByRole('heading', { name: 'Automatizaciones' })).toBeTruthy()
  })

  it('publishes a saved workflow only after its implemented stage action is valid', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Oportunidad nueva a en proceso')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))
    await user.click(screen.getByRole('button', { name: 'Seleccionar Evento de CRM' }))
    await user.selectOptions(screen.getByRole('combobox', { name: /^Evento que inicia el workflow/ }), 'opportunity.created')
    await user.click(screen.getAllByRole('button', { name: /Cambiar etapaActualizar oportunidad/ })[0]!)
    await user.selectOptions(screen.getByRole('combobox', { name: 'Nueva etapa de la oportunidad' }), 'working')
    await user.click(screen.getAllByRole('button', { name: /FinCierra una ruta/ })[0]!)
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Cambiar etapa de oportunidad' }))
    await user.click(screen.getByRole('button', { name: 'Salida siguiente de Cambiar etapa de oportunidad' }))
    await user.click(screen.getByRole('button', { name: 'Entrada de Fin de ruta' }))
    expect((screen.getByRole('button', { name: 'Publicar' }) as HTMLButtonElement).disabled).toBe(true)
    await user.click(screen.getByRole('button', { name: 'Guardar borrador' }))
    await waitFor(() => expect(mocks.saveDraft).toHaveBeenCalledTimes(1))
    expect((screen.getByRole('button', { name: 'Publicar' }) as HTMLButtonElement).disabled).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Publicar' }))
    await waitFor(() => expect(mocks.publish).toHaveBeenCalledTimes(1))
    expect(screen.getByText('Workflow publicado · v2')).toBeTruthy()
    expect(document.querySelector('.automation-canvas-toolbar')?.textContent).toContain('Publicado · v2')
  })

  it('moves the minimap viewport when the canvas scrolls', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Minimapa dinámico')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))

    const canvasShell = document.querySelector('.automation-canvas-shell') as HTMLDivElement
    const minimap = screen.getByRole('img', { name: /^Minimapa del workflow/ }) as HTMLDivElement
    const viewportIndicator = minimap.querySelector('span')!
    expect(viewportIndicator.style.top).toBe('10px')
    Object.defineProperties(canvasShell, {
      clientWidth: { configurable: true, value: 600 }, clientHeight: { configurable: true, value: 400 },
      scrollWidth: { configurable: true, value: 1800 }, scrollHeight: { configurable: true, value: 1150 },
    })
    canvasShell.scrollTop = 400
    canvasShell.scrollLeft = 350
    fireEvent.scroll(canvasShell)

    expect(viewportIndicator.style.top).not.toBe('12px')
    expect(viewportIndicator.style.left).not.toBe('12px')

    canvasShell.setPointerCapture = vi.fn()
    fireEvent.pointerDown(canvasShell, { button: 0, pointerId: 7, clientX: 300, clientY: 300 })
    fireEvent.pointerMove(canvasShell, { pointerId: 7, clientX: 300, clientY: 200 })
    expect(canvasShell.scrollTop).toBe(500)
    expect(viewportIndicator.style.top).not.toBe('12px')
    fireEvent.pointerUp(canvasShell, { pointerId: 7 })
  })

  it('resizes the minimap viewport when zoom changes', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Zoom minimap')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))

    const shell = document.querySelector('.automation-canvas-shell') as HTMLDivElement
    const viewport = screen.getByRole('img', { name: /^Minimapa del workflow/ }).querySelector('span')!
    Object.defineProperties(shell, {
      clientWidth: { configurable: true, value: 600 }, clientHeight: { configurable: true, value: 400 },
      scrollWidth: { configurable: true, value: 1800 }, scrollHeight: { configurable: true, value: 1150 },
    })
    fireEvent.scroll(shell)
    await waitFor(() => expect(Number.parseFloat(viewport.style.width)).toBeGreaterThan(0))
    const beforeZoom = Number.parseFloat(viewport.style.width)
    await user.click(screen.getByRole('button', { name: 'Acercar' }))
    await waitFor(() => expect(Number.parseFloat(viewport.style.width)).toBeLessThan(beforeZoom))
  })

  it('moves a node when dragging its card body', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Mover nodo libre')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))

    const node = screen.getByRole('article')
    node.setPointerCapture = vi.fn()
    const initialLeft = Number.parseFloat((node as HTMLElement).style.left)
    const initialTop = Number.parseFloat((node as HTMLElement).style.top)
    fireEvent.pointerDown(node, { button: 0, pointerId: 9, clientX: 200, clientY: 200 })
    fireEvent.pointerMove(node, { pointerId: 9, clientX: 290, clientY: 245 })

    expect((node as HTMLElement).style.left).toBe(`${initialLeft + 100}px`)
    expect((node as HTMLElement).style.top).toBe(`${initialTop + 50}px`)
    fireEvent.pointerUp(node, { pointerId: 9 })
  })

  it('extends the canvas when nodes are moved beyond its previous edge', async () => {
    const user = userEvent.setup()
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Canvas expandible')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Añadir trigger' }))

    const node = screen.getByRole('article')
    node.setPointerCapture = vi.fn()
    const initialLeft = Number.parseFloat(node.style.left)
    const frame = document.querySelector('.automation-canvas-frame') as HTMLDivElement
    expect(Number.parseFloat(frame.style.width)).toBe(1620)
    fireEvent.pointerDown(node, { button: 0, pointerId: 17, clientX: 100, clientY: 100 })
    fireEvent.pointerMove(node, { pointerId: 17, clientX: 1900, clientY: 100 })

    expect(Number.parseFloat(frame.style.width)).toBeGreaterThan(1620)
    expect(node.style.left).toBe(`${initialLeft + 2000}px`)
    fireEvent.pointerUp(node, { pointerId: 17 })
  })

  it('loads execution history, shows steps, and confirms replay before calling the API', async () => {
    const user = userEvent.setup()
    const record = blankRecord('Historial de workflow')
    mocks.create.mockResolvedValue({ workflow: record, validationIssues: [] })
    mocks.listRuns.mockResolvedValue([{
      id: 'run-1', status: 'failed', generation: 1, eventType: 'opportunity.stage_changed', workflowRevision: 2,
      currentNodeId: null, attempts: 4, availableAt: '2026-11-27T12:00:00.000Z', lastError: 'Falló un paso de CRM',
      createdAt: '2026-11-27T11:00:00.000Z', startedAt: '2026-11-27T11:01:00.000Z', finishedAt: '2026-11-27T11:02:00.000Z',
      steps: [{ nodeId: 'node-1', nodeType: 'opportunity.update_stage', status: 'failed', attempts: 4, output: { message: 'Respuesta simulada' }, error: 'No se pudo cambiar la etapa', startedAt: '2026-11-27T11:01:00.000Z', finishedAt: '2026-11-27T11:02:00.000Z' }],
    }])
    render(<AutomationWorkflowsView search="" />)
    await user.click(await screen.findByRole('button', { name: 'Crear automatización' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Historial de workflow')
    await user.click(screen.getByRole('button', { name: 'Crear borrador' }))
    await user.click(await screen.findByRole('button', { name: 'Ejecuciones' }))

    expect(await screen.findByRole('heading', { name: 'opportunity.stage_changed' })).toBeTruthy()
    expect(screen.getByText('Cambiar etapa')).toBeTruthy()
    expect(screen.getByText('Falló un paso de CRM')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Reproducir desde el inicio' }))
    expect(await screen.findByRole('dialog', { name: '¿Reproducir esta ejecución?' })).toBeTruthy()
    expect(mocks.replayRun).not.toHaveBeenCalled()
    await user.click(screen.getByRole('button', { name: 'Confirmar' }))
    await waitFor(() => expect(mocks.replayRun).toHaveBeenCalledWith(expect.any(String), 'run-1', expect.any(String)))
    await waitFor(() => expect(mocks.listRuns).toHaveBeenCalledTimes(2))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
