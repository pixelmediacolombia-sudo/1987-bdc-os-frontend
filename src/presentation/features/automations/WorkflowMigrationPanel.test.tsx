import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import WorkflowMigrationPanel from './WorkflowMigrationPanel'
import type {
  WorkflowMigrationDetails,
  WorkflowMigrationItem,
} from '../../../domain/automation/workflow-migration'

const item: WorkflowMigrationItem = {
  id: 'first',
  name: 'APX-G06 QA · canal',
  locationName: 'QA',
  sourceId: 'qa-first',
  sourceRevision: 'qa-v1',
  sourceStatus: 'active',
  kind: 'qa',
  revision: 3,
  owner: 'ghl',
  workflowId: 'native-first',
  draftRevision: 1,
  publishedRevision: null,
  approvedRevision: null,
  issues: [],
  steps: [],
  updatedAt: '2026-12-29T12:00:00Z',
  validation: { passed: true, issues: [], draftRevision: 1, cases: [] },
}
const detail = (value = item): WorkflowMigrationDetails => ({
  item: value,
  definition: {},
  history: [
    {
      id: 'history-one',
      action: 'rebuild',
      revision: 2,
      createdAt: '2026-12-29T12:00:00Z',
      snapshot: { definition: {}, draftRevision: 1, owner: 'ghl' },
    },
  ],
})
beforeEach(() => {
  document.documentElement.lang = 'es'
  vi.spyOn(appServices.workflowMigrations, 'list').mockResolvedValue({
    items: [item],
    canManage: false,
    mode: 'local_qa',
    realInventory: 'pending',
  })
  vi.spyOn(appServices.workflowMigrations, 'details').mockImplementation(async (_dealer, id) =>
    detail({ ...item, id, name: id === 'first' ? item.name : 'Segundo QA' }),
  )
  vi.spyOn(appServices.workflowMigrations, 'command').mockResolvedValue({ reused: false })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
it('lets the manager inspect source history and open the native draft without migration writes', async () => {
  const open = vi.fn()
  render(<WorkflowMigrationPanel dealerId="qa" onOpenWorkflow={open} />)
  fireEvent.click(await screen.findByRole('button', { name: /APX-G06 QA · canal/ }))
  fireEvent.click(await screen.findByRole('button', { name: 'Abrir en Flow Builder' }))
  expect(open).toHaveBeenCalledWith('native-first')
  expect(screen.queryByRole('button', { name: 'Reconstruir borrador' })).toBeNull()
  expect(appServices.workflowMigrations.command).not.toHaveBeenCalled()
})
it('requires explicit source-stop confirmation before an administrator activates a validated revision', async () => {
  vi.mocked(appServices.workflowMigrations.list).mockResolvedValue({
    items: [item],
    canManage: true,
    mode: 'local_qa',
    realInventory: 'pending',
  })
  render(<WorkflowMigrationPanel dealerId="qa" />)
  fireEvent.click(await screen.findByRole('button', { name: /APX-G06 QA · canal/ }))
  const activate = (await screen.findByRole('button', {
    name: 'Activar HGS QA',
  })) as HTMLButtonElement
  expect(activate.disabled).toBe(true)
  fireEvent.click(screen.getByLabelText('Confirmo que el ejecutor del origen QA está detenido.'))
  fireEvent.click(activate)
  await waitFor(() =>
    expect(appServices.workflowMigrations.command).toHaveBeenCalledWith(
      'qa',
      expect.objectContaining({ id: 'first' }),
      'activate',
      expect.any(String),
      { sourceDisabledConfirmed: true },
    ),
  )
})
it('discards a late detail response after another source was selected', async () => {
  vi.mocked(appServices.workflowMigrations.list).mockResolvedValue({
    items: [item, { ...item, id: 'second', name: 'Segundo QA' }],
    canManage: false,
    mode: 'local_qa',
    realInventory: 'pending',
  })
  let release!: (v: WorkflowMigrationDetails) => void
  vi.mocked(appServices.workflowMigrations.details).mockImplementation(async (_dealer, id) =>
    id === 'first'
      ? new Promise((resolve) => {
          release = resolve
        })
      : detail({ ...item, id: 'second', name: 'Segundo QA' }),
  )
  render(<WorkflowMigrationPanel dealerId="qa" />)
  fireEvent.click(await screen.findByRole('button', { name: /APX-G06 QA · canal/ }))
  fireEvent.click(screen.getByRole('button', { name: /Segundo QA/ }))
  await screen.findByRole('heading', { name: 'Segundo QA' })
  await act(async () => release(detail()))
  expect(screen.queryByRole('heading', { name: item.name })).toBeNull()
  expect(screen.getByRole('heading', { name: 'Segundo QA' })).toBeTruthy()
})
it('keeps a failed inventory visible as an error and supports a real retry', async () => {
  vi.mocked(appServices.workflowMigrations.list).mockRejectedValueOnce(new Error('Fallo QA'))
  render(<WorkflowMigrationPanel dealerId="qa" />)
  expect((await screen.findByRole('alert')).textContent).toContain('Fallo QA')
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar' }))
  expect(await screen.findByRole('button', { name: /APX-G06 QA · canal/ })).toBeTruthy()
})
it('requires a historical draft and confirmation for restoration', async () => {
  vi.mocked(appServices.workflowMigrations.list).mockResolvedValue({
    items: [item],
    canManage: true,
    mode: 'local_qa',
    realInventory: 'pending',
  })
  render(<WorkflowMigrationPanel dealerId="qa" />)
  fireEvent.click(await screen.findByRole('button', { name: /APX-G06 QA · canal/ }))
  const restore = (await screen.findByRole('button', {
    name: 'Restaurar versión revisada',
  })) as HTMLButtonElement
  expect(restore.disabled).toBe(true)
  fireEvent.change(screen.getByRole('combobox', { name: 'Versión a restaurar' }), {
    target: { value: 'history-one' },
  })
  fireEvent.click(screen.getByLabelText(/Restaurar como borrador inactivo/))
  fireEvent.click(restore)
  await waitFor(() =>
    expect(appServices.workflowMigrations.command).toHaveBeenCalledWith(
      'qa',
      expect.objectContaining({ id: 'first' }),
      'rollback',
      expect.any(String),
      { historyId: 'history-one', expectedWorkflowRevision: 1 },
    ),
  )
})
