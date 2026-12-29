import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import AutomationWebhookHistory from './AutomationWebhookHistory'

const mocks = vi.hoisted(() => ({
  listWebhookDeliveries: vi.fn(),
  getWebhookSettings: vi.fn(),
  saveWebhookSettings: vi.fn(),
}))

vi.mock('../../../core/container', () => ({
  appServices: {
    automationWorkflows: {
      listWebhookDeliveries: mocks.listWebhookDeliveries,
      getWebhookSettings: mocks.getWebhookSettings,
      saveWebhookSettings: mocks.saveWebhookSettings,
    },
  },
}))

afterEach(cleanup)

describe('automation webhook history', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('shows delivery status, attempts, HTTP response, timestamp and an error', async () => {
    mocks.listWebhookDeliveries.mockResolvedValue([
      {
        id: 'delivery-1',
        eventId: 'event-1',
        eventType: 'contact.created',
        status: 'failed',
        attempts: 3,
        responseStatus: 503,
        lastError: 'El receptor respondió HTTP 503.',
        createdAt: '2026-12-01T12:00:00.000Z',
        updatedAt: '2026-12-01T12:05:00.000Z',
        deliveredAt: null,
        origin: 'crm',
        entityType: 'contact',
      },
    ])

    render(<AutomationWebhookHistory dealerId="dealer-1" />)

    expect(await screen.findByText('contact.created')).toBeTruthy()
    expect(screen.getByText('Fallido')).toBeTruthy()
    expect(screen.getByText('503')).toBeTruthy()
    expect(screen.getByText('El receptor respondió HTTP 503.')).toBeTruthy()
    expect(screen.getByText('3')).toBeTruthy()
    expect(mocks.listWebhookDeliveries).toHaveBeenCalledWith('dealer-1')
  })

  it('explains when there are no outbound webhook deliveries', async () => {
    mocks.listWebhookDeliveries.mockResolvedValue([])
    render(<AutomationWebhookHistory dealerId="dealer-1" />)
    expect(await screen.findByText('Aún no hay webhooks salientes')).toBeTruthy()
  })
})
