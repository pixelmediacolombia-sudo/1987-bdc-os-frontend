import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import { appServices } from '../../../core/container'
import type {
  SignalReviewItem,
  SignalReviewPage,
  SignalRouteHistory,
} from '../../../domain/dealer/commercial-signal-operations'
import { CommercialSignalOperationsPanel } from './CommercialSignalOperationsPanel'

const event = (overrides: Partial<SignalReviewItem> = {}): SignalReviewItem => ({
  source: 'commercial',
  recordId: 'event-qa',
  eventId: 'stable-event-qa',
  channel: 'whatsapp',
  label: 'QA revisión propia',
  status: 'failed',
  emitter: 'hgs_direct',
  attempts: 1,
  ackId: null,
  deliveredAt: null,
  error: 'delivery_outcome_unknown',
  isQa: false,
  frozen: false,
  inFlight: false,
  fingerprint: 'a'.repeat(64),
  allowedOutcomes: ['hold'],
  reconciled: false,
  stale: false,
  review: null,
  ...overrides,
})

const page = (items: SignalReviewItem[] = [event()]): SignalReviewPage => ({
  items,
  history: [],
  total: items.length,
  unresolved: items.filter((item) => !item.reconciled).length,
  limit: 25,
  offset: 0,
  hasMore: false,
})

const history = (): SignalRouteHistory => ({
  route: {
    channel: 'whatsapp',
    eventName: 'LeadSubmitted',
    selectedEmitter: 'hgs_direct',
    deliveryEnabled: false,
    version: 2,
    changedAt: '2026-12-30T15:00:00Z',
  },
  items: [
    {
      id: 'history-qa',
      channel: 'whatsapp',
      action: 'stage',
      previousEmitter: 'ghl',
      selectedEmitter: 'hgs_direct',
      version: 2,
      revertsHistoryId: null,
      actorName: 'Gestor QA',
      note: 'Preparación local sin envíos',
      createdAt: '2026-12-30T15:00:00Z',
      canRollback: true,
    },
  ],
})

function setup(language: 'es' | 'en' = 'es') {
  const api = appServices.commercialSignalOperations
  const reviews = vi.spyOn(api, 'reviews').mockResolvedValue(page())
  const review = vi.spyOn(api, 'review').mockResolvedValue({ id: 'review-qa', replayed: false })
  const getHistory = vi.spyOn(api, 'history').mockResolvedValue(history())
  const rollback = vi.spyOn(api, 'rollback').mockResolvedValue({
    route: { ...history().route!, selectedEmitter: 'ghl', version: 3 },
    replayed: false,
  })
  const changed = vi.fn()
  const lock = vi.fn()
  const view = render(
    <CommercialSignalOperationsPanel
      dealerId="dealer-qa"
      channel="whatsapp"
      language={language}
      onChanged={changed}
      onLockChange={lock}
    />,
  )
  return { reviews, review, getHistory, rollback, changed, lock, ...view }
}

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute('open', '')
    },
  })
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute('open')
    },
  })
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

it('loads only on request and recovers an error without silently inventing an empty ledger', async () => {
  const user = userEvent.setup()
  const { reviews } = setup()
  expect(reviews).not.toHaveBeenCalled()
  reviews.mockRejectedValueOnce(new Error('Consulta QA interrumpida'))
  await user.click(screen.getByRole('button', { name: 'Consultar pendientes' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Consulta QA interrumpida')
  expect(screen.queryByText('No hay eventos para revisar en esta página.')).toBeNull()
  reviews.mockResolvedValue(page([]))
  await user.click(screen.getByRole('button', { name: 'Consultar pendientes' }))
  expect(await screen.findByText('No hay eventos para revisar en esta página.')).toBeTruthy()
})

it('restricts a real uncertain result to a hold and requires explicit evidence and confirmation', async () => {
  const user = userEvent.setup()
  const { review, lock } = setup()
  await user.click(screen.getByRole('button', { name: 'Consultar pendientes' }))
  await user.click(await screen.findByRole('button', { name: 'Revisar evento QA revisión propia' }))
  expect(
    (screen.getByRole('option', { name: 'No entrega con evidencia' }) as HTMLOptionElement)
      .disabled,
  ).toBe(true)
  expect(
    (screen.getByRole('option', { name: 'Entrega con evidencia' }) as HTMLOptionElement).disabled,
  ).toBe(true)
  await waitFor(() => expect(lock).toHaveBeenLastCalledWith(true))
  expect(
    (screen.getByRole('button', { name: 'Registrar revisión' }) as HTMLButtonElement).disabled,
  ).toBe(true)
  await user.type(screen.getByLabelText('Referencia de evidencia'), 'ticket:pendiente-qa')
  await user.type(
    screen.getByLabelText('Nota de revisión'),
    'Conservar sin reenviar hasta conciliar el acuse real.',
  )
  expect(review).not.toHaveBeenCalled()
  await user.click(
    screen.getByLabelText('Revisé la evidencia y conservaré este evento sin reenviarlo.'),
  )
  await user.click(screen.getByRole('button', { name: 'Registrar revisión' }))
  await waitFor(() =>
    expect(review).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: 'hold',
        expectedFingerprint: 'a'.repeat(64),
        confirm: true,
      }),
    ),
  )
  expect(await screen.findByText(/Revisión registrada/)).toBeTruthy()
})

it('labels a synthetic reconciliation and preserves a draft when its event changed', async () => {
  const user = userEvent.setup()
  const { reviews, review, changed } = setup()
  reviews.mockResolvedValue(
    page([event({ isQa: true, allowedOutcomes: ['hold', 'delivered', 'not_delivered'] })]),
  )
  review.mockRejectedValueOnce(new Error('El evento cambió; vuelve a cargarlo antes de conciliar.'))
  await user.click(screen.getByRole('button', { name: 'Consultar pendientes' }))
  await user.click(await screen.findByRole('button', { name: 'Revisar evento QA revisión propia' }))
  await user.selectOptions(screen.getByLabelText('Resultado de revisión'), 'not_delivered')
  await user.type(screen.getByLabelText('Referencia de evidencia'), 'qa:sin-entrega')
  await user.type(
    screen.getByLabelText('Nota de revisión'),
    'Evidencia sintética para comprobar el retorno local.',
  )
  await user.click(
    screen.getByLabelText('Revisé la evidencia y conservaré este evento sin reenviarlo.'),
  )
  await user.click(screen.getByRole('button', { name: 'Registrar revisión' }))
  expect((await screen.findByRole('alert')).textContent).toContain('El evento cambió')
  expect((screen.getByLabelText('Referencia de evidencia') as HTMLInputElement).value).toBe(
    'qa:sin-entrega',
  )
  expect(changed).not.toHaveBeenCalled()
  expect(review).toHaveBeenCalledOnce()
})

it('requires a restoration reason and confirmation, and shows a conflict inside the dialog', async () => {
  const user = userEvent.setup()
  const { rollback } = setup()
  rollback.mockRejectedValueOnce(
    new Error('Hay un cambio posterior; no se restauró una selección antigua.'),
  )
  await user.click(screen.getByRole('button', { name: 'Consultar historial de selección' }))
  await user.click(await screen.findByRole('button', { name: 'Restaurar selección anterior' }))
  const dialog = screen.getByRole('dialog')
  expect(
    (within(dialog).getByRole('button', { name: 'Confirmar retorno' }) as HTMLButtonElement)
      .disabled,
  ).toBe(true)
  await user.type(
    within(dialog).getByLabelText('Motivo del retorno'),
    'Retorno QA después de comprobar los pendientes.',
  )
  await user.click(
    within(dialog).getByLabelText(
      'Restaurar solo la preparación y mantener los envíos desactivados.',
    ),
  )
  await user.click(within(dialog).getByRole('button', { name: 'Confirmar retorno' }))
  expect((await within(dialog).findByRole('alert')).textContent).toContain(
    'Hay un cambio posterior',
  )
  expect(rollback).toHaveBeenCalledWith(
    expect.objectContaining({ historyId: 'history-qa', expectedVersion: 2, confirm: true }),
  )
  expect(rollback).toHaveBeenCalledOnce()
})

it('lets Escape cancel restoration without writing and releases the channel controls', async () => {
  const user = userEvent.setup()
  const { rollback, lock } = setup('en')
  await user.click(screen.getByRole('button', { name: 'Load selection history' }))
  await user.click(await screen.findByRole('button', { name: 'Restore previous selection' }))
  const opener = screen.getByRole('button', { name: 'Restore previous selection' })
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { bubbles: true, cancelable: true }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(rollback).not.toHaveBeenCalled()
  await waitFor(() => expect(lock).toHaveBeenLastCalledWith(false))
  await waitFor(() => expect(document.activeElement).toBe(opener))
})

it('ignores a response after leaving its dealer scope', async () => {
  const user = userEvent.setup()
  const { reviews, changed, unmount } = setup()
  let resolve: (value: SignalReviewPage) => void = () => {}
  reviews.mockReturnValueOnce(
    new Promise((done) => {
      resolve = done
    }),
  )
  await user.click(screen.getByRole('button', { name: 'Consultar pendientes' }))
  unmount()
  resolve(page())
  expect(changed).not.toHaveBeenCalled()
})
