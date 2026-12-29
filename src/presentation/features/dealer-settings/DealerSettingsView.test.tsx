// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { DealerProfile, DealerProfileUpdate } from '../../../domain/dealer/dealer-profile'
import type { Language } from '../../i18n/strings'
import DealerSettingsView from './DealerSettingsView'

const dealer = { id: 'dealer-settings-local', name: 'Dealer Settings Local' }
const defaults: DealerProfile = {
  dealerId: dealer.id,
  email: '',
  phone: '',
  address: '',
  countryCode: '',
  website: '',
  timezone: 'America/Bogota',
  currency: 'USD',
  language: 'es',
  metaOauthConfigured: false,
  metaConnected: false,
  metaConnectionStatus: 'disabled',
}

function persistentProfileApi(initial: Partial<DealerProfile> = {}) {
  let profile = { ...defaults, ...initial }
  let preparedRoute: {
    channel: string
    eventName: string
    selectedEmitter: string
    deliveryEnabled: false
    version: number
    changedAt: string
  } | null = null
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/auth/contacts/dealers')) return response({ dealers: [dealer] })
    if (url.includes('/auth/dealer/profile?')) {
      if (init?.method === 'PUT')
        profile = { ...profile, ...(JSON.parse(String(init.body)) as DealerProfileUpdate) }
      return response({ profile })
    }
    if (url.includes('/auth/commercial-signal-routes')) {
      if (init?.method === 'POST') {
        const choice = JSON.parse(String(init.body)) as { emitter: string }
        return response({
          currentVersion: preparedRoute?.version ?? 0,
          currentEmitter: preparedRoute?.selectedEmitter ?? null,
          requestedEmitter: choice.emitter,
          comparedSignals: 0,
          unresolvedLegacy: 0,
          sentLegacy: 0,
          blockers: [],
          deliveryEnabled: false,
          contractStatus: 'D-04 pendiente',
          requiresApproval: true,
        })
      }
      if (init?.method === 'PUT') {
        const choice = JSON.parse(String(init.body)) as { channel: string; emitter: string }
        preparedRoute = {
          channel: choice.channel,
          eventName: 'LeadSubmitted',
          selectedEmitter: choice.emitter,
          deliveryEnabled: false,
          version: (preparedRoute?.version ?? 0) + 1,
          changedAt: new Date().toISOString(),
        }
        return response({ route: preparedRoute, replayed: false })
      }
      return response({ routes: preparedRoute ? [preparedRoute] : [], deliveryEnabled: false })
    }
    return response({ error: `Unexpected local request: ${url}` }, 404)
  })
  return { fetchMock, getProfile: () => profile, getRoute: () => preparedRoute }
}

const response = (payload: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => payload,
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function Harness({ section = 'profile' }: { section?: 'profile' | 'preferences' | 'meta' }) {
  const [language, setLanguage] = React.useState<Language>('es')
  return <DealerSettingsView language={language} onLanguageChange={setLanguage} section={section} />
}

import React from 'react'

describe('configuración regional del dealer', () => {
  it('does not expose a blank editable profile after a failed request and recovers on retry', async () => {
    const api = persistentProfileApi({ phone: '+15550180100' })
    let interrupted = true
    vi.stubGlobal(
      'fetch',
      vi.fn((input, init) =>
        String(input).includes('/auth/dealer/profile?') && interrupted
          ? Promise.resolve(response({ error: 'offline' }, 503))
          : api.fetchMock(input, init),
      ),
    )
    const user = userEvent.setup()
    render(<Harness />)
    await screen.findByRole('button', { name: 'Reintentar configuración' })
    expect(screen.queryByLabelText('Teléfono de contacto')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Guardar cambios' })).toBeNull()
    interrupted = false
    await user.click(screen.getByRole('button', { name: 'Reintentar configuración' }))
    expect(await screen.findByLabelText('Teléfono de contacto')).toHaveProperty(
      'value',
      '+15550180100',
    )
    await user.clear(screen.getByLabelText('Teléfono de contacto'))
    await user.type(screen.getByLabelText('Teléfono de contacto'), '+15550180200')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))
    await screen.findByText('Cambios guardados.')
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toHaveProperty('disabled', true)
  })
  it('previews and stages one commercial emitter without enabling delivery', async () => {
    const user = userEvent.setup()
    const api = persistentProfileApi()
    vi.stubGlobal('fetch', api.fetchMock)
    render(<Harness section="meta" />)
    expect(await screen.findByRole('heading', { name: 'Emisor de señal comercial' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Vista previa del cambio' }))
    expect(
      await screen.findByText('Contrato del proveedor pendiente. Sin entrega a Meta ni GHL.'),
    ).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Preparar selección' }))
    expect(
      await screen.findByText('Selección preparada. Los envíos siguen desactivados.'),
    ).toBeTruthy()
    expect(api.getRoute()).toMatchObject({
      selectedEmitter: 'ghl',
      channel: 'whatsapp',
      deliveryEnabled: false,
      version: 1,
    })
  })
  it('guarda perfil, moneda, zona horaria e idioma y los recupera al volver a cargar', async () => {
    const user = userEvent.setup()
    const api = persistentProfileApi()
    vi.stubGlobal('fetch', api.fetchMock)
    const view = render(<Harness />)
    const form = await screen.findByRole('heading', { name: 'Configuración del dealer' })
    await screen.findByLabelText('Correo de contacto')
    expect(screen.queryByLabelText('Dealer')).toBeNull()

    await user.type(screen.getByLabelText('Correo de contacto'), 'sales@dealer.example')
    await user.type(screen.getByLabelText('Teléfono de contacto'), '+1 555 0188')
    await user.type(screen.getByLabelText('Dirección'), '123 Main Street')
    await user.type(screen.getByLabelText('País o región'), 'United States')
    await user.clear(screen.getByLabelText('Zona horaria'))
    await user.type(screen.getByLabelText('Zona horaria'), 'America/New_York')
    await user.type(screen.getByLabelText('Sitio web'), 'https://dealer.example')
    view.rerender(<Harness section="preferences" />)
    expect(screen.getByRole('heading', { name: 'Preferencias regionales' })).toBeTruthy()
    await user.selectOptions(screen.getByLabelText('Moneda del dealer'), 'CAD')
    await user.selectOptions(screen.getByLabelText('Idioma de la interfaz'), 'en')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('heading', { name: 'Dealer settings' })).toBeTruthy()
    expect(screen.getByText('Changes saved.')).toBeTruthy()
    expect(api.getProfile()).toMatchObject({
      email: 'sales@dealer.example',
      phone: '+1 555 0188',
      address: '123 Main Street',
      countryCode: 'United States',
      timezone: 'America/New_York',
      website: 'https://dealer.example',
      currency: 'CAD',
      language: 'en',
    })
    view.rerender(<Harness section="meta" />)
    expect(screen.getByRole('heading', { name: 'Meta connection' })).toBeTruthy()
    expect(screen.getByRole('status', { name: 'Meta connection: Disabled' })).toBeTruthy()
    expect(
      screen.getByText('The HGS CRM administrator has not activated a connection for this dealer.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: /connect|disconnect/i })).toBeNull()

    view.unmount()
    const reloaded = render(<Harness />)
    await screen.findByRole('heading', { name: 'Dealer settings' })
    await waitFor(() =>
      expect(screen.getByLabelText('Contact email')).toHaveProperty(
        'value',
        'sales@dealer.example',
      ),
    )
    expect(screen.getByLabelText('Contact phone')).toHaveProperty('value', '+1 555 0188')
    expect(screen.getByLabelText('Address')).toHaveProperty('value', '123 Main Street')
    expect(screen.getByLabelText('Country or region')).toHaveProperty('value', 'United States')
    expect(screen.getByLabelText('Time zone')).toHaveProperty('value', 'America/New_York')
    expect(screen.getByLabelText('Website')).toHaveProperty('value', 'https://dealer.example')
    reloaded.rerender(<Harness section="preferences" />)
    expect(screen.getByLabelText('Dealer currency')).toHaveProperty('value', 'CAD')
    expect(screen.getByLabelText('Interface language')).toHaveProperty('value', 'en')
    expect(
      within(screen.getByLabelText('Dealer currency').closest('label')!).getByText(/CAD/),
    ).toBeTruthy()
    expect(form).toBeTruthy()
  }, 20000)

  it.each([
    { name: 'active', metaConnectionStatus: 'active' as const, expected: 'Activada' },
    { name: 'simulated', metaConnectionStatus: 'simulated' as const, expected: 'Simulada' },
    { name: 'disabled', metaConnectionStatus: 'disabled' as const, expected: 'Desactivada' },
  ])('shows the read-only Meta state as $name', async ({ metaConnectionStatus, expected }) => {
    const api = persistentProfileApi({ metaConnectionStatus })
    vi.stubGlobal('fetch', api.fetchMock)
    render(<Harness section="meta" />)

    expect(
      await screen.findByRole('status', { name: `Conexión con Meta: ${expected}` }),
    ).toBeTruthy()
    expect(
      screen.queryByRole('button', {
        name: /connect|disconnect|authorize|select page|conectar|desconectar|autorizar|seleccionar página/i,
      }),
    ).toBeNull()
  })
})
