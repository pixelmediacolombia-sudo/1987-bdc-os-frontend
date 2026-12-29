import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import AutomationInboundWebhookSettings from './AutomationInboundWebhookSettings'

const mocks = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn() }))
vi.mock('../../../core/container', () => ({
  appServices: {
    automationWorkflows: {
      getCrmInboundWebhookSettings: mocks.get,
      saveCrmInboundWebhookSettings: mocks.save,
    },
  },
}))

afterEach(cleanup)

describe('local CRM inbound webhook settings', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.get.mockResolvedValue({
      settings: {
        enabled: false,
        endpointUrl: 'http://localhost:3000/webhooks/inbound/dealer-1/contacts',
        tokenConfigured: false,
        updatedAt: null,
        localOnly: true,
      },
    })
    mocks.save.mockImplementation(async (_dealerId, settings) => ({
      settings: {
        enabled: settings.enabled,
        endpointUrl: 'http://localhost:3000/webhooks/inbound/dealer-1/contacts',
        tokenConfigured: Boolean(settings.token),
        updatedAt: '2026-12-01T12:00:00.000Z',
        localOnly: true,
      },
    }))
  })

  it('shows the local endpoint and stores a generated token without rendering it back from the API', async () => {
    render(<AutomationInboundWebhookSettings dealerId="dealer-1" />)
    expect(
      await screen.findByDisplayValue('http://localhost:3000/webhooks/inbound/dealer-1/contacts'),
    ).toBeTruthy()
    fireEvent.click(screen.getByLabelText(/Activar webhook de entrada local/))
    fireEvent.click(screen.getByRole('button', { name: 'Generar token' }))
    const token = (screen.getByLabelText('Token Bearer por dealer') as HTMLInputElement).value
    expect(token).toMatch(/^[a-f0-9]{64}$/)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar entrada' }))
    await waitFor(() =>
      expect(mocks.save).toHaveBeenCalledWith('dealer-1', { enabled: true, token }),
    )
    expect(
      await screen.findByText(
        'Webhook guardado. Copia el token; por seguridad no se puede recuperar después.',
      ),
    ).toBeTruthy()
  })

  it('documents bearer authentication and idempotency for the request contract', async () => {
    render(<AutomationInboundWebhookSettings dealerId="dealer-1" />)
    expect(await screen.findByText(/Idempotency-Key/)).toBeTruthy()
    expect(screen.getByText(/Si el teléfono o correo ya existe en este dealer/)).toBeTruthy()
  })
})
