import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import ConversationAgentsView from './ConversationAgentsView'

const mocks = vi.hoisted(() => ({
  listDealers: vi.fn(),
  models: vi.fn(),
  list: vi.fn(),
  save: vi.fn(),
}))
vi.mock('../../../core/container', () => ({
  appServices: {
    contacts: { listDealers: mocks.listDealers },
    conversationAgents: { models: mocks.models, list: mocks.list, save: mocks.save },
  },
}))
vi.mock('../admin/DealerPolicyOverridesPanel', () => ({
  DealerPolicyOverridesPanel: ({ dealerId }: { dealerId: string }) => (
    <div>Política cargada para {dealerId}</div>
  ),
}))
afterEach(cleanup)

describe('conversation agent settings', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.listDealers.mockResolvedValue([{ id: 'dealer-test', name: 'Dealer de prueba' }])
    mocks.models.mockResolvedValue({ models: ['gpt-6-luna'], providerConfigured: true })
    mocks.list.mockResolvedValue([])
    mocks.save.mockImplementation(async (input) => ({
      id: 'agent-test',
      ...input,
      createdAt: '2026-12-03T12:00:00.000Z',
      updatedAt: '2026-12-03T12:00:00.000Z',
    }))
  })

  it('creates agents disabled by default and exposes only the backend model allowlist', async () => {
    render(<ConversationAgentsView />)
    expect(await screen.findByRole('heading', { name: 'SofIA' })).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Dealer de SofIA' })).toBeNull()
    expect(await screen.findByText(/la política y la clasificación A\/B\/C/i)).toBeTruthy()
    expect(await screen.findByRole('option', { name: 'gpt-6-luna' })).toBeTruthy()
    fireEvent.change(screen.getByLabelText('Nombre'), { target: { value: 'Primer contacto' } })
    fireEvent.change(screen.getByLabelText('Instrucciones esenciales'), {
      target: { value: 'Saluda y pregunta en qué podemos ayudar.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Crear agente' }))
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Primer contacto', model: 'gpt-6-luna', enabled: false }),
        undefined,
      ),
    )
    expect(await screen.findByText('Primer contacto')).toBeTruthy()
  })

  it('rejects multiple dealer memberships without loading another dealer', async () => {
    mocks.listDealers.mockResolvedValue([
      { id: 'dealer-test', name: 'Dealer de prueba' },
      { id: 'dealer-other', name: 'Otro dealer' },
    ])
    render(<ConversationAgentsView />)
    expect(await screen.findByText(/un solo dealer/)).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Dealer de SofIA' })).toBeNull()
    expect(mocks.list).not.toHaveBeenCalled()
  })

  it('recovers a failed load and keeps the editor disabled until real data arrives', async () => {
    mocks.list.mockRejectedValueOnce(new Error('Consulta interrumpida.')).mockResolvedValueOnce([])
    render(<ConversationAgentsView />)
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      expect.stringContaining('Consulta interrumpida.'),
    )
    expect(screen.getByLabelText('Nombre').closest('fieldset')).toHaveProperty('disabled', true)
    expect(screen.queryByText('Aún no hay agentes')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar SofIA' }))
    await waitFor(() =>
      expect(screen.getByLabelText('Nombre').closest('fieldset')).toHaveProperty('disabled', false),
    )
    expect(screen.getByText('Aún no hay agentes')).toBeTruthy()
  })

  it('filters agents using the shared search without changing their saved configuration', async () => {
    mocks.list.mockResolvedValue([
      {
        id: 'agent-1',
        name: 'Visita QA',
        instructions: 'Confirmar visita.',
        model: 'gpt-6-luna',
        knowledgeBase: '',
        enabled: false,
      },
    ])
    const view = render(<ConversationAgentsView search="Visita" />)
    expect(await screen.findByText('Visita QA')).toBeTruthy()
    view.rerender(<ConversationAgentsView search="no coincide" />)
    expect(screen.getByText('Sin agentes para esta búsqueda')).toBeTruthy()
    expect(screen.queryByText('Visita QA')).toBeNull()
    expect(mocks.save).not.toHaveBeenCalled()
  })

  it('supports keyboard selection of the policy tab', async () => {
    render(<ConversationAgentsView />)
    await screen.findByRole('option', { name: 'gpt-6-luna' })
    const drafts = screen.getByRole('tab', { name: 'Agentes de borrador' })
    drafts.focus()
    fireEvent.keyDown(drafts, { key: 'ArrowRight' })
    expect(await screen.findByText('Política cargada para dealer-test')).toBeTruthy()
    expect(document.activeElement).toBe(screen.getByRole('tab', { name: 'Política de SofIA' }))
    fireEvent.keyDown(document.activeElement!, { key: 'Home' })
    expect(await screen.findByRole('heading', { name: 'Nuevo agente' })).toBeTruthy()
  })
})
