import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { DealerConfigurationPanel } from './DealerConfigurationPanel'

const { execute } = vi.hoisted(() => ({ execute: vi.fn() }))
vi.mock('../../../core/container', () => ({ appServices: { configuration: { getDealer: { execute: (...args: unknown[]) => execute(...args) } } } }))

const configuration = (oauthConfigured: boolean) => ({
  dealer: { id: 'dealer-1', name: 'Dealer Local', status: 'active', timezone: 'America/Bogota' },
  policy: { version: 'local-v1', financialPolicyKeys: [] },
  flags: { sofiaEnabled: false, qualificationFlowEnabled: false, qualificationSignalEnabled: false, metaCapiEnabled: false, conversationAiShadowEnabled: false, conversationAiSendEnabled: false, facebookPageConfigured: false },
  integrations: {
    metaCapi: { enabled: false, status: 'disabled' as const, credentialSource: 'none' as const, hasCredential: false, datasetId: null, eventName: 'LeadSubmitted', testEventCodeConfigured: false, lastEventStatus: null, lastEventAt: null },
    metaMessaging: { oauthConfigured, status: 'not_connected' as const, pageId: null, instagramBusinessId: null, whatsappPhoneNumberId: null, grantedScopes: [], connectedAt: null, updatedAt: null },
  },
})

afterEach(() => {
  cleanup()
  execute.mockReset()
  window.history.replaceState(null, '', '/')
})

describe('DealerConfigurationPanel Meta connection', () => {
  it('offers the protected dealer-specific OAuth start only when this environment is configured', async () => {
    execute.mockResolvedValue(configuration(true))
    render(<DealerConfigurationPanel dealerId="dealer-1" />)

    const connect = await screen.findByRole('link', { name: 'Conectar con Meta' })
    expect(connect.getAttribute('href')).toBe('/backend/auth/admin/dealers/dealer-1/meta/connect')
    expect(screen.queryByText(/token/i)).not.toBeNull()
  })

  it('explains why OAuth is unavailable in the local environment without linking externally', async () => {
    execute.mockResolvedValue(configuration(false))
    render(<DealerConfigurationPanel dealerId="dealer-1" />)

    expect(await screen.findByRole('button', { name: 'OAuth no configurado' })).toHaveProperty('disabled', true)
    expect(screen.getByText(/No se iniciará una conexión externa/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: /conectar con meta/i })).toBeNull()
  })

  it('restores the dealer panel and announces a successful callback', async () => {
    window.history.replaceState(null, '', '/?meta_connection=connected&dealer_id=dealer-1')
    execute.mockResolvedValue(configuration(false))
    render(<DealerConfigurationPanel dealerId="dealer-1" />)

    expect(await screen.findByText('La conexión Meta quedó actualizada para este dealer.')).toBeTruthy()
    await waitFor(() => expect(window.location.search).toBe(''))
  })

  it('shows a safe, actionable message when Meta did not grant messaging permissions', async () => {
    window.history.replaceState(null, '', '/?meta_connection=error&meta_error=permissions_missing&dealer_id=dealer-1')
    execute.mockResolvedValue(configuration(false))
    render(<DealerConfigurationPanel dealerId="dealer-1" />)

    expect(await screen.findByText(/Meta no concedió permisos de mensajería compatibles/)).toBeTruthy()
    await waitFor(() => expect(window.location.search).toBe(''))
  })
})
