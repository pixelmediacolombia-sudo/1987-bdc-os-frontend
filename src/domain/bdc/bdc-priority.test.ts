import { expect, it } from 'vitest'
import { bdcPlan, type BdcCase } from './bdc-priority'

const now = Date.parse('2026-12-23T15:00:00Z')
const pending = (changes: Partial<BdcCase> = {}): BdcCase => ({
  id: 'case', contactId: 'contact', name: 'Cliente', channel: 'whatsapp', lastActivity: '2026-12-23T14:00:00Z',
  waitingSince: '2026-12-23T14:00:00Z', lastInboundAt: '2026-12-23T14:50:00Z',
  dueAt: '2026-12-23T14:45:00Z', assignedUserId: 'advisor', assignedUserName: 'Ana', consentState: 'unknown', summary: 'Busco un SUV',
  ...changes,
})

it('keeps overdue waiting as urgent even after a later inbound message or reassignment', () => {
  expect(bdcPlan(pending(), now)).toMatchObject({ level: 'urgent', nextAction: 'Escalar y responder manualmente' })
  expect(bdcPlan(pending({ assignedUserId: null }), now)).toMatchObject({ level: 'urgent', nextAction: 'Asignar responsable y escalar' })
})

it('blocks outreach after opt-out and suggests only human review', () => {
  expect(bdcPlan(pending({ consentState: 'denied' }), now)).toMatchObject({ level: 'blocked', nextAction: 'Revisar el caso sin enviar mensajes' })
})

it('shows unassigned, no-show and upcoming appointment actions without scheduling automatically', () => {
  const future = '2026-12-23T15:30:00Z'
  expect(bdcPlan(pending({ dueAt: future, assignedUserId: null }), now).reason).toBe('Sin responsable asignado')
  expect(bdcPlan(pending({ dueAt: future, appointmentStatus: 'no_show' }), now).nextAction).toContain('recuperación')
  expect(bdcPlan(pending({ dueAt: future, appointmentStatus: 'confirmed' }), now).reason).toBe('Cita registrada')
})

it('escalates a case after its deadline passes while the queue remains open', () => {
  const item = pending({ dueAt: '2026-12-23T15:01:00Z' })
  expect(bdcPlan(item, now).level).toBe('normal')
  expect(bdcPlan(item, now + 2 * 60_000).level).toBe('urgent')
})
