import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import type {
  CommercialSignalRoute,
  CommercialSignalRoutePreview,
} from '../../../domain/dealer/commercial-signal-route'
import { CommercialSignalRoutesPanel } from './CommercialSignalRoutesPanel'

const route = (version: number): CommercialSignalRoute => ({
  channel: 'whatsapp',
  eventName: 'LeadSubmitted',
  selectedEmitter: 'ghl',
  deliveryEnabled: false,
  version,
  changedAt: '2026-12-30T15:00:00Z',
})
const preview = (currentVersion: number): CommercialSignalRoutePreview => ({
  currentVersion,
  currentEmitter: 'ghl',
  requestedEmitter: 'hgs_direct',
  comparedSignals: 0,
  unresolvedLegacy: 0,
  sentLegacy: 0,
  blockers: [],
  deliveryEnabled: false,
  contractStatus: 'D-04 pendiente',
  requiresApproval: true,
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('requires reloading a selection changed by another operator before preparing it', async () => {
  const user = userEvent.setup()
  const list = vi
    .spyOn(appServices.commercialSignalRoutes, 'list')
    .mockResolvedValue({ routes: [route(1)], deliveryEnabled: false })
  const inspect = vi
    .spyOn(appServices.commercialSignalRoutes, 'preview')
    .mockResolvedValue(preview(2))
  const stage = vi
    .spyOn(appServices.commercialSignalRoutes, 'stage')
    .mockResolvedValue({ route: { ...route(3), selectedEmitter: 'hgs_direct' }, replayed: false })
  render(<CommercialSignalRoutesPanel dealerId="dealer-qa" language="es" />)
  const load = screen.getByRole('button', { name: 'Vista previa del cambio' })
  await user.selectOptions(screen.getByLabelText('Emisor propuesto'), 'hgs_direct')
  await user.click(load)
  expect((await screen.findByRole('alert')).textContent).toContain('La selección cambió')
  expect(stage).not.toHaveBeenCalled()
  expect(screen.queryByRole('button', { name: 'Preparar selección' })).toBeNull()
  list.mockResolvedValue({ routes: [route(2)], deliveryEnabled: false })
  await user.click(screen.getByRole('button', { name: 'Volver a cargar selección' }))
  await user.click(load)
  await user.click(await screen.findByRole('button', { name: 'Preparar selección' }))
  expect(inspect).toHaveBeenLastCalledWith(expect.objectContaining({ expectedVersion: 2 }))
  expect(stage).toHaveBeenCalledWith(expect.objectContaining({ expectedVersion: 2 }))
})

it('treats a malformed route response as a recoverable error, not an empty configuration', async () => {
  const user = userEvent.setup()
  vi.spyOn(appServices.commercialSignalRoutes, 'list')
    .mockResolvedValueOnce({} as { routes: CommercialSignalRoute[]; deliveryEnabled: boolean })
    .mockResolvedValue({ routes: [route(2)], deliveryEnabled: false })
  render(<CommercialSignalRoutesPanel dealerId="dealer-qa" language="en" />)
  expect((await screen.findByRole('alert')).textContent).toContain('Could not load')
  expect(
    (screen.getByRole('button', { name: 'Preview change' }) as HTMLButtonElement).disabled,
  ).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Reload selection' }))
  expect(await screen.findByText(/GHL · v2/)).toBeTruthy()
})
