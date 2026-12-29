import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import GhlImportPanel from './GhlImportPanel'
import type { ImportBatch, ImportPreview } from '../../../domain/dealer/ghl-import'

const batch: ImportBatch = {
  id: 'batch',
  backupId: 'backup',
  status: 'imported',
  report: { operationalRecords: 5, metadataRecords: 2, externalActions: 0 },
}
const preview: ImportPreview = {
  backupId: 'backup',
  checksum: 'a'.repeat(64),
  canImport: true,
  collections: [
    { kind: 'contacts', count: 1, action: 'import' },
    { kind: 'workflows', count: 1, action: 'inventory' },
  ],
  errors: [],
  warnings: [],
  previous: null,
}
beforeEach(() => {
  vi.spyOn(appServices.ghlImports, 'list').mockResolvedValue({ batches: [] })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
it('manager sees batch outcomes without preview, import, reconciliation IDs or rollback actions', async () => {
  vi.mocked(appServices.ghlImports.list).mockResolvedValue({ batches: [batch] })
  render(<GhlImportPanel dealerId="dealer" backupId="backup" language="es" readOnly />)
  await screen.findByText('Importado')
  expect(screen.queryByRole('button', { name: 'Validar importación QA' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Revertir este lote' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Ver conciliación' })).toBeNull()
})
it('preview makes no writes and import requires explicit confirmation of its checksum', async () => {
  const user = userEvent.setup()
  vi.spyOn(appServices.ghlImports, 'preview').mockResolvedValue(preview)
  const execute = vi.spyOn(appServices.ghlImports, 'execute').mockResolvedValue({
    ...batch,
    reused: true,
    reconciliation: { matched: 5, differences: [], idMap: [] },
  })
  render(<GhlImportPanel dealerId="dealer" backupId="backup" language="es" readOnly={false} />)
  await user.click(await screen.findByRole('button', { name: 'Validar importación QA' }))
  await screen.findByText('Solo inventario')
  expect(execute).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Revisar y confirmar importación' }))
  await user.keyboard('{Escape}')
  expect(screen.queryByRole('alertdialog')).toBeNull()
  expect(execute).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Revisar y confirmar importación' }))
  await user.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Importar lote QA' }),
  )
  await screen.findByText('Lote existente: no se crearon duplicados.')
  expect(execute).toHaveBeenCalledWith('dealer', 'backup', preview.checksum)
})
it('rejected records block import, and an old archive response cannot replace a new preview', async () => {
  const user = userEvent.setup()
  let resolve!: (value: ImportPreview) => void
  vi.spyOn(appServices.ghlImports, 'preview')
    .mockReturnValueOnce(
      new Promise((r) => {
        resolve = r
      }),
    )
    .mockResolvedValue({
      ...preview,
      backupId: 'next',
      canImport: false,
      errors: [
        {
          kind: 'appointments',
          sourceId: 'visit',
          code: 'appointment',
          detail: 'Falta fin de cita.',
        },
      ],
    })
  const view = render(
    <GhlImportPanel dealerId="dealer" backupId="backup" language="es" readOnly={false} />,
  )
  await user.click(await screen.findByRole('button', { name: 'Validar importación QA' }))
  view.rerender(
    <GhlImportPanel key="next" dealerId="dealer" backupId="next" language="es" readOnly={false} />,
  )
  await user.click(await screen.findByRole('button', { name: 'Validar importación QA' }))
  await screen.findByText(/Falta fin de cita/)
  resolve(preview)
  await waitFor(() =>
    expect(
      (screen.getByRole('button', { name: 'Revisar y confirmar importación' }) as HTMLButtonElement)
        .disabled,
    ).toBe(true),
  )
})
it('rollback failure retains the batch and shows recovery without claiming a successful rollback', async () => {
  vi.mocked(appServices.ghlImports.list).mockResolvedValue({ batches: [batch] })
  vi.spyOn(appServices.ghlImports, 'rollback').mockRejectedValue(
    new Error('Reversión bloqueada: registro modificado.'),
  )
  const user = userEvent.setup()
  render(<GhlImportPanel dealerId="dealer" backupId="backup" language="es" readOnly={false} />)
  await user.click(await screen.findByRole('button', { name: 'Revertir este lote' }))
  await user.click(
    within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Revertir lote QA' }),
  )
  await screen.findByText('Reversión bloqueada: registro modificado.')
  expect(screen.getByText('Importado')).toBeTruthy()
  expect(screen.queryByText(/Lote revertido/)).toBeNull()
})
