import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import type {
  OperationBatch,
  OperationDetails,
  OperationPreview,
} from '../../../domain/dealer/operation-migration'
import OperationMigrationPanel from './OperationMigrationPanel'

const item: OperationBatch = {
  id: 'batch',
  locationId: 'qa-local',
  locationName: 'Operación QA',
  status: 'imported',
  checksum: 'a'.repeat(64),
  createdAt: '2026-12-29T12:00:00Z',
  rolledBackAt: null,
  timezone: 'America/New_York',
  counts: [{ kind: 'appointments', count: 1 }],
  externalActions: 0,
}
const preview: OperationPreview = {
  canImport: true,
  checksum: item.checksum,
  issues: [],
  counts: item.counts,
  stageMap: [],
  owners: [],
  previous: null,
  externalActions: 0,
}
const detail: OperationDetails = {
  ...item,
  stages: [],
  calendars: [],
  sourceUsers: [],
  rows: [],
  source: {},
}
beforeEach(() => {
  vi.spyOn(appServices.operationMigrations, 'list').mockResolvedValue({
    items: [item],
    canManage: false,
  })
  vi.spyOn(appServices.operationMigrations, 'details').mockResolvedValue(detail)
  vi.spyOn(appServices.operationMigrations, 'demo').mockResolvedValue({
    bundle: { scope: 'operations' },
  })
  vi.spyOn(appServices.operationMigrations, 'preview').mockResolvedValue(preview)
  vi.spyOn(appServices.operationMigrations, 'execute').mockResolvedValue({
    id: item.id,
    reused: false,
  })
  vi.spyOn(appServices.operationMigrations, 'rollback').mockResolvedValue({
    id: item.id,
    reused: false,
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
it('lets managers review reconciliation without exposing migration writes', async () => {
  render(<OperationMigrationPanel dealerId="qa" />)
  fireEvent.click(await screen.findByRole('button', { name: 'Ver conciliación' }))
  expect(await screen.findByRole('heading', { name: 'Conciliación actual' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Preparar inventario QA' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Revertir lote' })).toBeNull()
})
it('requires preview and explicit confirmation before import', async () => {
  vi.mocked(appServices.operationMigrations.list).mockResolvedValue({ items: [], canManage: true })
  render(<OperationMigrationPanel dealerId="qa" />)
  fireEvent.click(await screen.findByRole('button', { name: 'Preparar inventario QA' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Validar vista previa' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Revisar y confirmar lote' }))
  expect(appServices.operationMigrations.execute).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Importar lote QA' }))
  await waitFor(() =>
    expect(appServices.operationMigrations.execute).toHaveBeenCalledWith(
      'qa',
      { scope: 'operations' },
      item.checksum,
    ),
  )
})
it('blocks confirmation when a source reference is rejected', async () => {
  vi.mocked(appServices.operationMigrations.list).mockResolvedValue({ items: [], canManage: true })
  vi.mocked(appServices.operationMigrations.preview).mockResolvedValue({
    ...preview,
    canImport: false,
    issues: [
      { kind: 'tasks', sourceId: 'task', code: 'reference', detail: 'Responsable ausente.' },
    ],
  })
  render(<OperationMigrationPanel dealerId="qa" />)
  fireEvent.click(await screen.findByRole('button', { name: 'Preparar inventario QA' }))
  fireEvent.click(await screen.findByRole('button', { name: 'Validar vista previa' }))
  const confirm = (await screen.findByRole('button', {
    name: 'Revisar y confirmar lote',
  })) as HTMLButtonElement
  expect(confirm.disabled).toBe(true)
  expect(screen.getByText(/Responsable ausente/)).toBeTruthy()
})
it('shows a blocked rollback and retains the batch for review', async () => {
  vi.mocked(appServices.operationMigrations.list).mockResolvedValue({
    items: [item],
    canManage: true,
  })
  vi.mocked(appServices.operationMigrations.rollback).mockRejectedValue(
    new Error('Reversión bloqueada: cambio manual.'),
  )
  render(<OperationMigrationPanel dealerId="qa" />)
  fireEvent.click(await screen.findByRole('button', { name: 'Revertir lote' }))
  fireEvent.click(screen.getByRole('button', { name: 'Revertir lote QA' }))
  expect((await screen.findByRole('alert')).textContent).toContain('cambio manual')
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(screen.getByText('Operación QA')).toBeTruthy()
})
it('discards a late reconciliation response after the dealer changes', async () => {
  let release!: (value: OperationDetails) => void
  vi.mocked(appServices.operationMigrations.details).mockImplementation(
    () =>
      new Promise((resolve) => {
        release = resolve
      }),
  )
  const view = render(<OperationMigrationPanel dealerId="qa" />)
  fireEvent.click(await screen.findByRole('button', { name: 'Ver conciliación' }))
  vi.mocked(appServices.operationMigrations.list).mockResolvedValue({ items: [], canManage: false })
  view.rerender(<OperationMigrationPanel dealerId="other" />)
  await act(async () => release(detail))
  expect(screen.queryByRole('heading', { name: 'Conciliación actual' })).toBeNull()
})
