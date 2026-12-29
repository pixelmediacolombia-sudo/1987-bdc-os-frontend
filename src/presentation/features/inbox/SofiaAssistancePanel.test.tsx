import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import SofiaAssistancePanel from './SofiaAssistancePanel'
import type { SofiaAssistanceContext } from '../../../domain/conversation-agent/conversation-agent'

afterEach(cleanup)
const context: SofiaAssistanceContext = {
  conversationId: 'c',
  contactId: 'p',
  state: 'open',
  mode: 'assisted',
  revision: 0,
  consentState: 'granted',
  preferredLanguage: 'es',
  policyVersion: 'shared_dealer_v1',
  changedAt: null,
  changedBy: null,
  latestInboundId: 'm',
  blockReason: null,
  facts: [
    { key: 'down_payment_declared', value: '2000', observedAt: '' },
    { key: 'vehicle_budget_total', value: '22000', observedAt: '' },
  ],
  objectives: [],
  inventory: { availableCount: 2, sources: [] },
  checkedAt: '2026-12-29T15:00:00Z',
}
const props = () => ({
  context,
  loading: false,
  busy: false,
  error: '',
  canDraft: true,
  onRefresh: vi.fn(),
  onControl: vi.fn(),
  onDraft: vi.fn(),
  onInventory: vi.fn(),
})
it('shows separate purchase memory and explicit human takeover without sending', () => {
  const callbacks = props()
  render(<SofiaAssistancePanel {...callbacks} />)
  fireEvent.click(screen.getByText(/Memoria del comprador/))
  expect(screen.getByText('Inicial declarada')).toBeTruthy()
  expect(screen.getByText('Presupuesto total')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Tomar atención humana' }))
  expect(callbacks.onControl).toHaveBeenCalledWith('human')
  expect(callbacks.onDraft).not.toHaveBeenCalled()
})
it('blocks draft generation under human control and requires explicit resumption', () => {
  const callbacks = props()
  render(
    <SofiaAssistancePanel
      {...callbacks}
      context={{ ...context, mode: 'human', revision: 1, blockReason: 'human_control' }}
    />,
  )
  expect(
    (screen.getByRole('button', { name: 'Crear borrador con SofIA' }) as HTMLButtonElement)
      .disabled,
  ).toBe(true)
  const resume = screen.getByRole('button', { name: 'Reactivar asistencia' }) as HTMLButtonElement
  expect(resume.disabled).toBe(true)
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(resume)
  expect(callbacks.onControl).toHaveBeenCalledWith('assisted')
})
it('keeps opt-out blocked and offers refresh after a context error', () => {
  const callbacks = props()
  render(
    <SofiaAssistancePanel
      {...callbacks}
      context={{ ...context, consentState: 'denied', blockReason: 'opt_out' }}
      error="Fallo QA"
    />,
  )
  expect(screen.queryByRole('button', { name: 'Reactivar asistencia' })).toBeNull()
  expect(
    (screen.getByRole('button', { name: 'Crear borrador con SofIA' }) as HTMLButtonElement)
      .disabled,
  ).toBe(true)
  fireEvent.click(screen.getByRole('button', { name: 'Actualizar contexto' }))
  expect(callbacks.onRefresh).toHaveBeenCalledTimes(1)
})
