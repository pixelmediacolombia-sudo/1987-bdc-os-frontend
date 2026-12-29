import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import AutomationWebhookSettings from './AutomationWebhookSettings'

const mocks = vi.hoisted(() => ({
  getWebhookSettings: vi.fn(),
  saveWebhookSettings: vi.fn(),
  getCrmInboundWebhookSettings: vi.fn(),
  saveCrmInboundWebhookSettings: vi.fn(),
}))

vi.mock('../../../core/container', () => ({ appServices: { automationWorkflows: mocks } }))

afterEach(cleanup)

describe('automation webhook local settings', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getWebhookSettings.mockResolvedValue({
      settings: {
        enabled: false,
        receiverUrl: 'http://webhook-receiver:3031/events',
        eventTypes: ['contact.created'],
        secretConfigured: false,
        updatedAt: null,
        localOnly: true,
      },
      availableEventTypes: ['contact.created', 'contact.updated', 'message.received'],
    })
    mocks.saveWebhookSettings.mockImplementation(async (_dealerId, settings) => ({
      settings: {
        ...settings,
        signingSecret: undefined,
        secretConfigured: Boolean(settings.signingSecret),
        updatedAt: '2026-12-01T12:00:00.000Z',
        localOnly: true,
      },
      availableEventTypes: ['contact.created', 'contact.updated', 'message.received'],
    }))
    mocks.getCrmInboundWebhookSettings.mockResolvedValue({
      settings: {
        enabled: false,
        endpointUrl: 'http://localhost:3000/webhooks/inbound/dealer-1/contacts',
        tokenConfigured: false,
        updatedAt: null,
        localOnly: true,
      },
    })
    mocks.saveCrmInboundWebhookSettings.mockImplementation(async (_dealerId, settings) => ({
      settings: {
        enabled: settings.enabled,
        endpointUrl: 'http://localhost:3000/webhooks/inbound/dealer-1/contacts',
        tokenConfigured: Boolean(settings.token),
        updatedAt: '2026-12-01T12:00:00.000Z',
        localOnly: true,
      },
    }))
  })

  it('loads, saves dealer-only events and never renders the saved secret back', async () => {
    render(<AutomationWebhookSettings dealerId="dealer-1" />)
    expect(await screen.findByDisplayValue('http://webhook-receiver:3031/events')).toBeTruthy()
    const enable = screen.getByLabelText(/Activar entregas locales/)
    fireEvent.click(enable)
    const secret = 'synthetic-local-secret-with-at-least-32-characters'
    fireEvent.change(screen.getByLabelText('Secreto de firma HMAC-SHA256'), {
      target: { value: secret },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar configuración' }))
    await waitFor(() =>
      expect(mocks.saveWebhookSettings).toHaveBeenCalledWith(
        'dealer-1',
        expect.objectContaining({
          enabled: true,
          receiverUrl: 'http://webhook-receiver:3031/events',
          eventTypes: ['contact.created'],
          signingSecret: secret,
        }),
      ),
    )
    expect(
      await screen.findByText('Secreto guardado cifrado. No se vuelve a mostrar.'),
    ).toBeTruthy()
    expect(screen.queryByDisplayValue(secret)).toBeNull()
  })

  it('generates a 32-byte secret locally in the browser', async () => {
    render(<AutomationWebhookSettings dealerId="dealer-1" />)
    await screen.findByDisplayValue('http://webhook-receiver:3031/events')
    fireEvent.click(screen.getByRole('button', { name: 'Generar secreto' }))
    expect(
      (screen.getByLabelText('Secreto de firma HMAC-SHA256') as HTMLInputElement).value,
    ).toMatch(/^[a-f0-9]{64}$/)
  })
})
