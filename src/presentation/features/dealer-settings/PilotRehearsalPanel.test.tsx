// @vitest-environment jsdom
import { act, cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import type { PilotDetails } from '../../../domain/dealer/pilot-rehearsal'
import PilotRehearsalPanel from './PilotRehearsalPanel'

vi.mock('../../app/WorkspaceNavigation', () => ({ useUnsavedWorkspaceChanges: vi.fn() }))
const details: PilotDetails = {
  id: 'run-qa',
  caseKey: 'qa-p01-permanent',
  title: 'APX-P01 QA-018 · piloto integral',
  state: 'prepared',
  version: 1,
  createdAt: '2026-12-30T17:00:00Z',
  scope: 'qa_only',
  productionReady: false,
  refs: { contact: 'contact', conversation: 'conversation', signal: 'signal' },
  checks: [
    { code: 'records_preserved', gate: 1, passed: true },
    { code: 'human_takeover', gate: 2, passed: true },
    { code: 'single_frozen_signal', gate: 3, passed: true },
    { code: 'arrival_is_not_sale', gate: 4, passed: true },
  ],
  matched: true,
  realBlockers: ['real_inventory'],
  comparisons: [],
  safety: {
    outboundMessages: 0,
    providerReceipts: 0,
    automationEvents: 0,
    legacyEvents: 0,
    activeReminders: 0,
    signals: 1,
    unexpectedLinks: 0,
  },
  routesMatch: true,
  fingerprint: 'a'.repeat(64),
  canReturn: false,
  realReturnProven: false,
  events: [],
}
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value() {},
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value() {} })
})
beforeEach(() => {
  vi.spyOn(HTMLDialogElement.prototype, 'showModal').mockImplementation(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '')
  })
  vi.spyOn(HTMLDialogElement.prototype, 'close').mockImplementation(function (
    this: HTMLDialogElement,
  ) {
    this.removeAttribute('open')
  })
  vi.spyOn(appServices.pilotRehearsals, 'list').mockResolvedValue({
    items: [details],
    canManage: false,
  })
  vi.spyOn(appServices.pilotRehearsals, 'details').mockResolvedValue(details)
  vi.spyOn(appServices.pilotRehearsals, 'prepare').mockResolvedValue({
    id: details.id,
    reused: false,
  })
  vi.spyOn(appServices.pilotRehearsals, 'record').mockResolvedValue({
    id: 'event',
    version: 2,
    state: 'verified',
    reused: false,
    matched: true,
  })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('lets the manager inspect four gates without write controls or production approval', async () => {
  const user = userEvent.setup()
  render(<PilotRehearsalPanel dealerId="qa" />)
  await user.click(await screen.findByRole('button', { name: 'Ver expediente' }))
  expect(await screen.findByText('Cuatro puertas del piloto')).toBeTruthy()
  expect(screen.getByText(/Producción: pendiente/)).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Registrar conciliación QA' })).toBeNull()
  expect(screen.queryByRole('button', { name: 'Registrar retorno QA' })).toBeNull()
  expect(screen.queryByRole('form', { name: 'Preparar piloto QA' })).toBeNull()
})
it('requires explicit preparation confirmation and preserves the error context for retry', async () => {
  vi.mocked(appServices.pilotRehearsals.list).mockResolvedValue({ items: [], canManage: true })
  vi.mocked(appServices.pilotRehearsals.prepare).mockRejectedValueOnce(
    new Error('La preparación cambió; revisar.'),
  )
  const user = userEvent.setup()
  render(<PilotRehearsalPanel dealerId="qa" />)
  await user.click(await screen.findByRole('button', { name: 'Revisar preparación QA' }))
  const dialog = screen.getByRole('dialog')
  const confirm = within(dialog).getByRole('button', { name: 'Confirmar operación QA' })
  expect((confirm as HTMLButtonElement).disabled).toBe(true)
  expect(appServices.pilotRehearsals.prepare).not.toHaveBeenCalled()
  await user.click(within(dialog).getByRole('checkbox'))
  await user.click(confirm)
  expect((await within(dialog).findByRole('alert')).textContent).toContain('preparación cambió')
  await user.click(confirm)
  expect(await screen.findByText(/Ensayo QA registrado/)).toBeTruthy()
  expect(appServices.pilotRehearsals.prepare).toHaveBeenCalledWith(
    'qa',
    'qa-p01-permanent',
    'APX-P01 QA-018 · piloto integral',
  )
})
it('keeps return blocked until reviewed and sends the exact version and evidence on confirmation', async () => {
  vi.mocked(appServices.pilotRehearsals.list).mockResolvedValue({
    items: [details],
    canManage: true,
  })
  const user = userEvent.setup()
  render(<PilotRehearsalPanel dealerId="qa" />)
  await user.click(await screen.findByRole('button', { name: 'Ver expediente' }))
  expect(
    (screen.getByRole('button', { name: 'Registrar retorno QA' }) as HTMLButtonElement).disabled,
  ).toBe(true)
  await user.click(screen.getByRole('button', { name: 'Registrar conciliación QA' }))
  const dialog = screen.getByRole('dialog')
  await user.type(
    within(dialog).getByLabelText('Motivo y observaciones QA'),
    'Revisado localmente sin proveedores.',
  )
  await user.click(within(dialog).getByRole('checkbox'))
  await user.click(within(dialog).getByRole('button', { name: 'Confirmar operación QA' }))
  expect(appServices.pilotRehearsals.record).toHaveBeenCalledWith(
    'qa',
    details,
    'verify',
    'Revisado localmente sin proveedores.',
  )
})
it('does not turn a recorded discrepancy into approval and does not hide changed native state', async () => {
  const changed: PilotDetails = {
    ...details,
    matched: false,
    canReturn: false,
    state: 'needs_review',
    checks: [{ code: 'human_takeover', gate: 2, passed: false }],
    comparisons: [
      {
        kind: 'assistance',
        key: 'conversation',
        snapshot: { mode: 'human' },
        actual: { mode: 'assisted' },
        matches: false,
        changedFields: ['mode'],
      },
    ],
  }
  vi.mocked(appServices.pilotRehearsals.list).mockResolvedValue({
    items: [changed],
    canManage: true,
  })
  vi.mocked(appServices.pilotRehearsals.details).mockResolvedValue(changed)
  const user = userEvent.setup()
  render(<PilotRehearsalPanel dealerId="qa" />)
  await user.click(await screen.findByRole('button', { name: 'Ver expediente' }))
  expect(await screen.findByText('La atención cambió o falta; revisar.')).toBeTruthy()
  expect(screen.getByText('No cumple QA')).toBeTruthy()
  expect(
    (screen.getByRole('button', { name: 'Registrar retorno QA' }) as HTMLButtonElement).disabled,
  ).toBe(true)
})
it('ignores the late response of a previous dealer and allows retry after loading fails', async () => {
  let resolve: (value: { items: (typeof details)[]; canManage: boolean }) => void = () => {}
  vi.mocked(appServices.pilotRehearsals.list).mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    }),
  )
  const view = render(<PilotRehearsalPanel dealerId="qa" language="en" />)
  vi.mocked(appServices.pilotRehearsals.list).mockRejectedValueOnce(new Error('offline'))
  view.rerender(<PilotRehearsalPanel dealerId="other" language="en" />)
  expect((await screen.findByRole('alert')).textContent).toContain('Could not load')
  await act(async () => {
    resolve({ items: [details], canManage: true })
  })
  expect(screen.queryByRole('form', { name: 'Prepare QA pilot' })).toBeNull()
  vi.mocked(appServices.pilotRehearsals.list).mockResolvedValue({ items: [], canManage: false })
  await userEvent.click(screen.getByRole('button', { name: 'Refresh dossier' }))
  expect(await screen.findByText('No pilot rehearsals yet.')).toBeTruthy()
})
