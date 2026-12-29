import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { DealerConfigurationPanel } from './DealerConfigurationPanel'

const { execute, setMetaConnectionState } = vi.hoisted(() => ({
  execute: vi.fn(),
  setMetaConnectionState: vi.fn(),
}))
vi.mock('../../../core/container', () => ({
  appServices: {
    configuration: {
      getDealer: { execute: (...args: unknown[]) => execute(...args) },
      setMetaConnectionState: (...args: unknown[]) => setMetaConnectionState(...args),
    },
  },
}))

const configuration = (
  oauthConfigured: boolean,
  connectionState: 'active' | 'simulated' | 'disabled' = 'disabled',
) => ({
  dealer: { id: 'dealer-1', name: 'Dealer Local', status: 'active', timezone: 'America/Bogota' },
  policy: { version: 'local-v1', financialPolicyKeys: [] },
  flags: {
    sofiaEnabled: false,
    qualificationFlowEnabled: false,
    qualificationSignalEnabled: false,
    metaCapiEnabled: false,
    conversationAiShadowEnabled: false,
    conversationAiSendEnabled: false,
    facebookPageConfigured: false,
  },
  integrations: {
    metaCapi: {
      enabled: false,
      status: 'disabled' as const,
      credentialSource: 'none' as const,
      hasCredential: false,
      datasetId: null,
      eventName: 'LeadSubmitted',
      testEventCodeConfigured: false,
      lastEventStatus: null,
      lastEventAt: null,
    },
    metaMessaging: {
      oauthConfigured,
      simulatorEnabled: true,
      connectionState,
      status: 'not_connected' as const,
      pageId: null,
      instagramBusinessId: null,
      whatsappPhoneNumberId: null,
      grantedScopes: [],
      connectedAt: null,
      updatedAt: null,
    },
  },
})

afterEach(() => {
  cleanup()
  execute.mockReset()
  setMetaConnectionState.mockReset()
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

    expect((await screen.findByText('OAuth no configurado')).getAttribute('role')).toBe('status')
    expect(screen.queryByRole('button', { name: 'OAuth no configurado' })).toBeNull()
    expect(screen.getByText(/No se iniciará una conexión externa/)).toBeTruthy()
    expect(screen.queryByRole('link', { name: /conectar con meta/i })).toBeNull()
  })

  it('restores the dealer panel and announces a successful callback', async () => {
    window.history.replaceState(null, '', '/?meta_connection=connected&dealer_id=dealer-1')
    execute.mockResolvedValue(configuration(false))
    render(<DealerConfigurationPanel dealerId="dealer-1" />)

    expect(
      await screen.findByText('La conexión Meta quedó actualizada para este dealer.'),
    ).toBeTruthy()
    await waitFor(() => expect(window.location.search).toBe(''))
  })

  it('shows a safe, actionable message when Meta did not grant messaging permissions', async () => {
    window.history.replaceState(
      null,
      '',
      '/?meta_connection=error&meta_error=permissions_missing&dealer_id=dealer-1',
    )
    execute.mockResolvedValue(configuration(false))
    render(<DealerConfigurationPanel dealerId="dealer-1" />)

    expect(
      await screen.findByText(/Meta no concedió permisos de mensajería compatibles/),
    ).toBeTruthy()
    await waitFor(() => expect(window.location.search).toBe(''))
  })

  it('lets Admin persist simulated or disabled state without exposing a dealer control', async () => {
    const user = (await import('@testing-library/user-event')).default.setup()
    execute.mockResolvedValue(configuration(false))
    setMetaConnectionState.mockResolvedValue(undefined)
    render(<DealerConfigurationPanel dealerId="dealer-1" />)

    await user.click(await screen.findByRole('button', { name: 'Activar simulación' }))
    expect(setMetaConnectionState).toHaveBeenCalledWith('dealer-1', 'simulated')
    cleanup()
    execute.mockResolvedValue(configuration(false, 'simulated'))
    render(<DealerConfigurationPanel dealerId="dealer-1" />)
    await user.click(await screen.findByRole('button', { name: 'Desactivar' }))
    expect(setMetaConnectionState).toHaveBeenLastCalledWith('dealer-1', 'disabled')
    expect(screen.queryByRole('button', { name: 'Activar conexión real' })).toBeNull()
  })
})
