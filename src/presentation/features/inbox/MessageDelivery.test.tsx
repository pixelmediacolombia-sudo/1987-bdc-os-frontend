import { describe, expect, it } from 'vitest'
import { deliveryLabel } from './MessageDelivery'
import type { ContactMessage } from '../../../domain/contact/contact'

const message: ContactMessage = {
  id: 'm',
  direction: 'outbound',
  senderType: 'agent',
  content: 'Literal',
  status: 'sent',
  createdAt: '2026-12-29T12:00:00Z',
}
describe('delivery evidence', () => {
  it('does not present Graph acceptance as confirmed delivery', () => {
    expect(deliveryLabel(message, false)).toBe('Aceptado · entrega sin confirmar')
    expect(deliveryLabel({ ...message, deliveryStatus: 'delivered' }, true)).toBe('Delivered')
    expect(deliveryLabel({ ...message, deliveryStatus: 'read' }, false)).toBe('Leído')
  })
  it('keeps local QA separate from real provider confirmation', () => {
    expect(
      deliveryLabel({ ...message, deliveryStatus: 'read', deliverySource: 'local_qa' }, false),
    ).toBe('QA local · Leído · sin envío externo')
    expect(deliveryLabel({ ...message, status: 'uncertain' }, true)).toBe('Delivery unconfirmed')
  })
})
