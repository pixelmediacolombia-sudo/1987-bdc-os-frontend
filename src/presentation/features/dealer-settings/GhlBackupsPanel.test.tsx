import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import GhlBackupsPanel from './GhlBackupsPanel'
import type { GhlBackup } from '../../../domain/dealer/ghl-backup'

const archive: GhlBackup = {
  id: 'backup-qa',
  dealerId: 'dealer-qa',
  locationId: 'qa-permanent-apx-g01',
  locationName: 'APX-G01 QA',
  capturedAt: '2026-12-28T16:00:00Z',
  createdAt: '2026-12-28T16:00:00Z',
  checksum: 'a'.repeat(64),
  restoreCheckedAt: null,
  inventory: {
    totalRecords: 13,
    complete: true,
    unresolvedReferences: 0,
    collections: [
      {
        kind: 'contacts',
        status: 'complete',
        count: 1,
        sourceTotal: 1,
        owner: 'qa.meta.gestor@hgs.test',
        from: '2026-12-28T00:00:00Z',
        to: '2026-12-28T23:59:59Z',
      },
    ],
  },
}
beforeEach(() => {
  vi.spyOn(appServices.pilotRehearsals, 'list').mockResolvedValue({ items: [], canManage: false })
  vi.spyOn(appServices.captureMigrations, 'list').mockResolvedValue({ items: [], canManage: false })
  vi.spyOn(appServices.ghlBackups, 'list').mockResolvedValue({ backups: [archive] })
  vi.spyOn(appServices.ghlImports, 'list').mockResolvedValue({ batches: [] })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
it('keeps the manager on read-only status without upload, download or restore controls', async () => {
  render(<GhlBackupsPanel dealerId="dealer-qa" readOnly />)
  await screen.findByText('13')
  expect(screen.getByText(/Acceso de consulta del gestor/)).toBeTruthy()
  expect(screen.queryByLabelText('Archivo de respaldo QA')).toBeNull()
  expect(screen.queryByRole('button', { name: 'Descargar respaldo' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Ensayar restauración aislada' })).toBeNull()
})
it('requires administrator confirmation and reports the isolated copy separately from manager notification', async () => {
  const user = userEvent.setup(),
    restore = vi.spyOn(appServices.ghlBackups, 'restore').mockResolvedValue({
      id: 'check-qa',
      backupId: archive.id,
      checksum: archive.checksum,
      checkedAt: '2026-12-28T17:00:00Z',
      totalRecords: 13,
      idMap: { messages: ['g01-in', 'g01-out'] },
      destination: 'isolated_archive',
      operationalRecordWrites: 0,
      managerNotificationRecorded: true,
    })
  render(<GhlBackupsPanel dealerId="dealer-qa" />)
  await screen.findByText('13')
  await user.click(screen.getByRole('button', { name: 'Ensayar restauración aislada' }))
  expect(restore).not.toHaveBeenCalled()
  await user.click(screen.getByRole('button', { name: 'Confirmar ensayo aislado' }))
  expect(await screen.findByText('Restauración aislada verificada')).toBeTruthy()
  expect(screen.getByText('Aviso registrado para el gestor.')).toBeTruthy()
  expect(screen.getByText('Contactos, mensajes, citas y workflows modificados: 0.')).toBeTruthy()
})
it('shows a recoverable load failure instead of a false empty archive, including English copy', async () => {
  vi.mocked(appServices.ghlBackups.list).mockRejectedValueOnce(new Error('Offline'))
  const user = userEvent.setup()
  render(<GhlBackupsPanel dealerId="dealer-qa" language="en" readOnly />)
  await user.click(await screen.findByRole('button', { name: 'Retry backups' }))
  expect(await screen.findByText('13')).toBeTruthy()
  expect(screen.queryByText('No saved archives yet')).toBeNull()
})
