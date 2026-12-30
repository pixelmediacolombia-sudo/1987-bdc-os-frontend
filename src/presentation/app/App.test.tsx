// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import LoginScreen from '../features/auth/LoginScreen'

const localUser = {
  id: 'dealer-user',
  email: 'asesor@dealer.local',
  displayName: 'Asesor Dealer',
  accountType: 'user' as const,
}
const localAdmin = {
  id: 'local-admin',
  email: 'admin@bdc-os.local',
  displayName: 'Admin HGS CRM local',
  accountType: 'admin' as const,
}
const jsonResponse = (payload: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => payload,
})
const localDealer = { id: 'dealer-1', name: 'Dealer de prueba' }
const policySettings = {
  basePolicyVersion: 'shared_dealer_v1',
  currentVersion: 0,
  currentOverrides: {},
  baseline: {
    downPayment: { min: null, max: null, currency: 'USD' },
    vehicleDownPayments: {
      sedan: { min: null, target: null },
      suv: { min: null, target: null },
      truck: { min: null, target: null },
      other: [],
    },
    quietHours: { enabled: false, start: null, end: null },
  },
  effective: {
    downPayment: { min: null, max: null, currency: 'USD' },
    vehicleDownPayments: {
      sedan: { min: null, target: null },
      suv: { min: null, target: null },
      truck: { min: null, target: null },
      other: [],
    },
    quietHours: { enabled: false, start: null, end: null },
  },
  history: [],
}
const dashboardData = {
  metrics: {
    unreadConversations: 2,
    pendingResponses: 3,
    newContacts: 2,
    activeOpportunities: 1,
    pipelineValueCents: '2500000000',
  },
  attention: [
    {
      id: 'conversation-1',
      contactId: 'contact-1',
      name: 'Laura Méndez',
      channel: 'whatsapp',
      lastActivity: '2026-11-26T10:00:00.000Z',
      dueAt: new Date(Date.now() - 10 * 60_000).toISOString(),
      assignedUserId: 'advisor-1',
      assignedUserName: 'Ana',
      summary: 'Consulta por una SUV familiar.',
    },
    {
      id: 'conversation-2',
      contactId: 'contact-2',
      name: 'Julián Torres',
      channel: 'messenger',
      lastActivity: '2026-11-26T09:00:00.000Z',
      dueAt: new Date(Date.now() + 30 * 60_000).toISOString(),
      assignedUserId: 'advisor-1',
      assignedUserName: 'Ana',
      summary: 'Pregunta por disponibilidad.',
    },
    {
      id: 'conversation-3',
      contactId: 'contact-3',
      name: 'Valentina Cruz',
      channel: 'instagram',
      lastActivity: '2026-11-26T08:00:00.000Z',
      dueAt: new Date(Date.now() + 30 * 60_000).toISOString(),
      assignedUserId: 'advisor-1',
      assignedUserName: 'Ana',
      summary: 'Quiere agendar una visita.',
    },
  ],
  activities: [],
}
const opportunityStages = [
  { stageKey: 'new', label: 'Nuevo', position: 0 },
  { stageKey: 'working', label: 'En proceso', position: 1 },
  { stageKey: 'closing', label: 'Cierre', position: 2 },
  { stageKey: 'won', label: 'Ganada', position: 3 },
  { stageKey: 'lost', label: 'Perdida', position: 4 },
]
const adminDealers = [
  {
    id: 'dealer-andino',
    name: 'Grupo Andino Motors',
    status: 'active',
    user_count: 5,
    pending_invitation_count: 0,
  },
  {
    id: 'dealer-valle',
    name: 'Autocentro del Valle',
    status: 'active',
    user_count: 3,
    pending_invitation_count: 0,
  },
  {
    id: 'dealer-norte',
    name: 'Ruta Norte Autos',
    status: 'active',
    user_count: 0,
    pending_invitation_count: 1,
  },
  {
    id: 'dealer-costa',
    name: 'Costa Motor Group',
    status: 'suspended',
    user_count: 2,
    pending_invitation_count: 0,
  },
]

function stubAdminApis() {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/admin/dealers') && init?.method === 'POST') {
        return Promise.resolve(
          jsonResponse(
            {
              dealer: { id: 'new-dealer', name: 'Nuevo Dealer', status: 'onboarding' },
              invitation: {
                url: 'http://localhost:3000/auth/invitations/accept?token=sample-token',
                expiresInHours: 72,
              },
            },
            201,
          ),
        )
      }
      if (String(input).endsWith('/admin/dealers'))
        return Promise.resolve(jsonResponse({ dealers: adminDealers }))
      if (String(input).endsWith('/admin/system/health'))
        return Promise.resolve(
          jsonResponse({
            overall: 'healthy',
            checked_at: '2026-12-10T14:00:00.000Z',
            services: { api: 'healthy', postgresql: 'healthy', redis: 'healthy' },
          }),
        )
      return Promise.resolve(jsonResponse({ authenticated: true, user: localAdmin }))
    }),
  )
}

beforeEach(() => {
  window.sessionStorage.clear()
  vi.stubGlobal(
    'fetch',
    vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/session'))
        return Promise.resolve(jsonResponse({ authenticated: true, user: localUser }))
      if (url.endsWith('/auth/contacts/dealers'))
        return Promise.resolve(jsonResponse({ dealers: [localDealer] }))
      if (url.includes('/auth/dealer/policies/'))
        return Promise.resolve(jsonResponse(policySettings))
      if (url.endsWith('/auth/notifications'))
        return Promise.resolve(jsonResponse({ notifications: [] }))
      if (url.includes('/auth/dashboard?')) return Promise.resolve(jsonResponse(dashboardData))
      if (url.includes('/auth/opportunities/stages?'))
        return Promise.resolve(jsonResponse({ stages: opportunityStages }))
      if (url.includes('/auth/opportunities?'))
        return Promise.resolve(jsonResponse({ opportunities: [] }))
      if (url.includes('/auth/conversations/assignees?'))
        return Promise.resolve(jsonResponse({ assignees: [] }))
      if (url.includes('/auth/conversations?') && url.includes('conversationId=conversation-1'))
        return Promise.resolve(
          jsonResponse({
            conversations: [
              {
                id: 'conversation-1',
                dealerId: localDealer.id,
                contactId: 'contact-1',
                contactName: 'Laura Méndez',
                phone: null,
                channel: 'whatsapp',
                owner: null,
                state: 'open',
                lastActivity: '2026-11-26T10:00:00.000Z',
                lastMessage: 'Consulta por una SUV familiar.',
                lastDirection: 'inbound',
                assignedUserId: 'advisor-1',
                assignedUserName: 'Ana',
                isRead: false,
              },
            ],
            total: 1,
            limit: 1,
            offset: 0,
          }),
        )
      if (url.includes('/auth/contacts/contact-1?'))
        return Promise.resolve(
          jsonResponse({
            contact: {
              id: 'contact-1',
              conversations: [
                {
                  id: 'conversation-1',
                  channel: 'whatsapp',
                  owner: null,
                  state: 'open',
                  lastActivity: '2026-11-26T10:00:00.000Z',
                  messages: [],
                },
              ],
              activities: [],
            },
          }),
        )
      if (url.includes('/auth/conversations?'))
        return Promise.resolve(jsonResponse({ conversations: [], total: 0, limit: 100, offset: 0 }))
      return Promise.resolve(jsonResponse({}))
    }),
  )
})
afterEach(() => {
  cleanup()
  window.sessionStorage.clear()
  vi.unstubAllGlobals()
})

async function renderDashboard() {
  render(<App />)
  await screen.findByRole('heading', { name: 'Resumen de hoy' })
  await screen.findByText('Laura Méndez')
}

describe('HGS CRM first screen', () => {
  it('shows dealer metrics and attention items returned by the API', async () => {
    await renderDashboard()
    const responseMetric = screen
      .getByText('Pendientes de respuesta')
      .closest('.metric') as HTMLElement | null
    expect(responseMetric && within(responseMetric).getByText('3')).toBeTruthy()
    expect(responseMetric && within(responseMetric).getByText(/2 sin leer/)).toBeTruthy()
    expect(screen.getByText('Laura Méndez')).toBeTruthy()
    expect(screen.getByText('Asesor Dealer')).toBeTruthy()
    expect(screen.getByText('Dealer de prueba')).toBeTruthy()
    expect(screen.queryByText('1987 Marketing')).toBeNull()
  })

  it('updates the pending count and queue after a manual refresh', async () => {
    const user = userEvent.setup()
    await renderDashboard()
    const originalFetch = globalThis.fetch
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        if (String(input).includes('/auth/dashboard?'))
          return Promise.resolve(
            jsonResponse({
              ...dashboardData,
              metrics: { ...dashboardData.metrics, pendingResponses: 1, unreadConversations: 0 },
              attention: dashboardData.attention.slice(0, 1),
            }),
          )
        return originalFetch(input, init)
      }),
    )
    await user.click(screen.getByRole('button', { name: 'Actualizar datos' }))
    const responseMetric = screen
      .getByText('Pendientes de respuesta')
      .closest('.metric') as HTMLElement
    await waitFor(() => expect(within(responseMetric).getByText('1')).toBeTruthy())
    expect(within(responseMetric).getByText(/0 sin leer/)).toBeTruthy()
    expect(screen.getByText('Laura Méndez')).toBeTruthy()
    expect(screen.queryByText('Julián Torres')).toBeNull()
    expect(screen.getByRole('status').textContent).toContain('Consultado a las')
  })

  it('focuses the visible search field with the advertised keyboard shortcut', async () => {
    await renderDashboard()
    const search = screen.getByRole('textbox', { name: 'Buscar en el CRM' })
    expect(search.getAttribute('aria-keyshortcuts')).toBe('Control+K Meta+K')
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true })
    expect(document.activeElement).toBe(search)
  })

  it('filters the work queue to cases with an explainable priority', async () => {
    const user = userEvent.setup()
    await renderDashboard()
    expect(screen.getByText('Julián Torres')).toBeTruthy()
    expect(screen.getByText('Valentina Cruz')).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Prioridad' }))
    expect(screen.getByText('Laura Méndez')).toBeTruthy()
    expect(screen.queryByText('Julián Torres')).toBeNull()
    expect(screen.queryByText('Valentina Cruz')).toBeNull()
  })

  it('searches the dealer attention queue', async () => {
    const user = userEvent.setup()
    await renderDashboard()
    await user.type(screen.getByRole('textbox', { name: 'Buscar en el CRM' }), 'Valentina')
    expect(screen.getByText('Valentina Cruz')).toBeTruthy()
    expect(screen.queryByText('Laura Méndez')).toBeNull()
  })

  it('opens the live opportunities module from the dashboard action', async () => {
    const user = userEvent.setup()
    await renderDashboard()
    await user.click(screen.getByRole('button', { name: 'Nueva oportunidad' }))
    expect(await screen.findByRole('heading', { name: 'Oportunidades' })).toBeTruthy()
  })

  it('opens the inbox from the highest-priority conversation', async () => {
    const user = userEvent.setup()
    await renderDashboard()
    await user.click(screen.getByRole('button', { name: /Laura Méndez/ }))
    expect(await screen.findByRole('heading', { name: 'Bandeja' })).toBeTruthy()
    expect(await screen.findByRole('heading', { name: 'Laura Méndez' })).toBeTruthy()
    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('conversationId=conversation-1'),
      expect.any(Object),
    )
  })

  it('loads contact reports from the dealer-scoped reports API', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/session'))
        return Promise.resolve(jsonResponse({ authenticated: true, user: localUser }))
      if (url.endsWith('/auth/contacts/dealers'))
        return Promise.resolve(jsonResponse({ dealers: [localDealer] }))
      if (url.includes('/auth/reports/contacts?'))
        return Promise.resolve(
          jsonResponse({
            period: {
              from: '2026-11-08',
              to: '2026-12-07',
              timeZone: 'America/Bogota',
              previousFrom: '2026-10-09',
              previousTo: '2026-11-07',
            },
            filters: { dealerId: localDealer.id, channel: '', assignedUserId: '' },
            summary: {
              newContacts: 7,
              previousPeriodContacts: 3,
              withConversation: 4,
              reachable: 6,
              consentGranted: 2,
              consentDenied: 1,
              consentUnknown: 4,
            },
            daily: [{ date: '2026-12-07', contacts: 7 }],
            channels: [{ channel: 'messenger', contacts: 4 }],
            sources: [
              { source: 'manual', contacts: 2 },
              { source: 'meta', contacts: 5 },
            ],
            consent: [
              { state: 'granted', contacts: 2 },
              { state: 'unknown', contacts: 4 },
              { state: 'denied', contacts: 1 },
            ],
            assignees: [{ id: 'advisor-1', name: 'Asesor local' }],
            recentContacts: [
              {
                id: 'synthetic-contact',
                name: 'Contacto sintético nuevo',
                source: 'manual',
                consentState: 'unknown',
                createdAt: '2026-12-07T10:00:00.000Z',
                channels: [],
              },
            ],
          }),
        )
      if (url.includes('/auth/reports/cohorts?'))
        return Promise.resolve(
          jsonResponse({
            cutoffAt: '2026-12-23T15:00:00.000Z',
            period: { from: '2026-12-01', to: '2026-12-23', timeZone: 'America/Bogota' },
            filters: { dealerId: localDealer.id, channel: '', assignedUserId: '' },
            summary: { messages: 3, uniqueChats: 1, qualifiedContacts: 1, linkedAppointments: 1 },
            cohorts: [
              {
                weekStart: '2026-12-21',
                campaignId: 'QA',
                adId: 'Ad B',
                messages: 1,
                uniqueChats: 1,
                qualifiedContacts: 1,
                linkedAppointments: 1,
              },
            ],
            truncated: false,
            evidence: { visits: 'pending_source', sales: 'pending_dms', adSpend: 'not_connected' },
          }),
        )
      if (url.endsWith('/auth/notifications'))
        return Promise.resolve(jsonResponse({ notifications: [] }))
      if (url.includes('/auth/dashboard?')) return Promise.resolve(jsonResponse(dashboardData))
      return Promise.resolve(jsonResponse({}))
    })
    vi.stubGlobal('fetch', fetchMock)
    await renderDashboard()
    await user.click(screen.getByRole('button', { name: 'Resultados' }))
    expect(screen.getByRole('heading', { name: 'Resultados' })).toBeTruthy()
    expect(screen.queryByRole('combobox', { name: 'Dealer del reporte' })).toBeNull()
    expect(document.querySelector('.reports-filters--single-dealer')).not.toBeNull()
    expect(await screen.findByText('Contacto sintético nuevo')).toBeTruthy()
    expect(screen.getByText('7', { selector: 'strong' })).toBeTruthy()
    expect(screen.getByText('Registro manual')).toBeTruthy()
    expect(await screen.findByRole('heading', { name: 'Cohortes comerciales' })).toBeTruthy()
    expect(screen.getByText('Ad B')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringMatching(
        /\/auth\/reports\/contacts\?dealerId=dealer-1&from=\d{4}-\d{2}-\d{2}&to=\d{4}-\d{2}-\d{2}/,
      ),
      expect.any(Object),
    )
    await user.click(screen.getByRole('button', { name: 'Inicio' }))
    expect(screen.getByRole('heading', { name: 'Resumen de hoy' })).toBeTruthy()
  })

  it('loads the dealer contact directory and 360 detail from scoped APIs', async () => {
    const user = userEvent.setup()
    const contact = {
      id: 'contact-1',
      dealerId: 'dealer-1',
      providerContactId: 'meta-contact-1',
      displayName: null,
      source: 'meta',
      phone: '+1 555 0100',
      email: 'buyer@example.test',
      preferredLanguage: 'en',
      consentState: 'unknown',
      createdAt: '2026-11-24T10:00:00.000Z',
      updatedAt: '2026-11-24T10:00:00.000Z',
      conversationCount: 1,
      lastActivity: '2026-11-24T10:00:00.000Z',
      channels: ['messenger'],
    }
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/contacts/dealers'))
        return Promise.resolve(
          jsonResponse({ dealers: [{ id: 'dealer-1', name: 'Dealer de prueba' }] }),
        )
      if (url.endsWith('/auth/notifications'))
        return Promise.resolve(jsonResponse({ notifications: [] }))
      if (url.includes('/auth/dashboard?')) return Promise.resolve(jsonResponse(dashboardData))
      if (url.includes('/auth/contacts/contact-1?'))
        return Promise.resolve(
          jsonResponse({
            contact: {
              ...contact,
              activities: [],
              conversations: [
                {
                  id: 'conversation-1',
                  channel: 'messenger',
                  owner: null,
                  state: 'open',
                  lastActivity: contact.lastActivity,
                  messages: [
                    {
                      id: 'message-1',
                      direction: 'inbound',
                      senderType: 'contact',
                      content: 'Consulta sintética de prueba',
                      createdAt: contact.lastActivity,
                    },
                  ],
                },
              ],
            },
          }),
        )
      if (url.includes('/auth/contacts?'))
        return Promise.resolve(
          jsonResponse({ contacts: [contact], total: 1, limit: 25, offset: 0 }),
        )
      return Promise.resolve(jsonResponse({ authenticated: true, user: localUser }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await screen.findByRole('heading', { name: 'Resumen de hoy' })
    await user.click(screen.getByRole('button', { name: 'Contactos' }))

    expect(await screen.findByRole('heading', { name: 'Directorio de contactos' })).toBeTruthy()
    expect(await screen.findByRole('button', { name: 'Abrir ficha de +1 555 0100' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Abrir ficha de +1 555 0100' }))
    expect(await screen.findByRole('dialog', { name: '+1 555 0100' })).toBeTruthy()
    expect(screen.getByText('Consulta sintética de prueba')).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith(
      '/backend/auth/contacts?dealerId=dealer-1&limit=4&offset=0&sort=recent',
      expect.any(Object),
    )
  })

  it('shows the login screen when there is no active session', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(jsonResponse({ authenticated: false }, 401)))
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Inicia sesión' })).toBeTruthy()
    expect(screen.getByLabelText('Correo electrónico')).toBeTruthy()
    expect(screen.getByLabelText('Contraseña')).toBeTruthy()
  })

  it('shows global dealer administration to the admin, not the dealer attention board', async () => {
    stubAdminApis()
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Administración de dealers' })).toBeTruthy()
    expect(await screen.findByText('Grupo Andino Motors')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Directorio de dealers' })).toBeTruthy()
    expect(screen.getByText('Administrador global')).toBeTruthy()
    expect(screen.queryByText('Conversaciones por responder')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Nueva oportunidad' })).toBeNull()
  })

  it('separates system health from global Meta simulator configuration', async () => {
    const user = userEvent.setup()
    window.localStorage.removeItem('bdc-os:dealer-language')
    stubAdminApis()
    render(<App />)
    await screen.findByRole('heading', { name: 'Administración de dealers' })

    await user.click(screen.getByRole('button', { name: 'Salud' }))
    expect(await screen.findByRole('heading', { name: 'Estado del sistema' })).toBeTruthy()
    expect(await screen.findByText('Servicios disponibles')).toBeTruthy()

    await user.click(screen.getByRole('button', { name: 'Configuración' }))
    expect(await screen.findByRole('heading', { name: 'Configuración' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Meta API' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Meta API · Simulador' })).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'Secciones de configuración' })).toBeTruthy()
    expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).toBeNull()
    expect(screen.getByText(/no solicita ni guarda App Secret/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Guardar simulación' })).toBeTruthy()
    const settingsNav = screen.getByRole('navigation', { name: 'Secciones de configuración' })
    await user.click(within(settingsNav).getByRole('button', { name: /Dealers/ }))
    expect(screen.getByRole('heading', { name: 'Dealers' })).toBeTruthy()
    expect(screen.getByText('Grupo Andino Motors')).toBeTruthy()
    await user.click(within(settingsNav).getByRole('button', { name: /Meta API/ }))
    expect(screen.getByRole('heading', { name: 'Meta API · Simulador' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: /Atrás/ }))
    expect(await screen.findByRole('heading', { name: 'Estado del sistema' })).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeTruthy()
  })

  it('moves dealer configuration sections into the main sidebar and returns with Back', async () => {
    window.localStorage.removeItem('bdc-os:dealer-language')
    const profile = {
      dealerId: localDealer.id,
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
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((input: RequestInfo | URL) => {
        const url = String(input)
        if (url.endsWith('/auth/session'))
          return Promise.resolve(jsonResponse({ authenticated: true, user: localUser }))
        if (url.endsWith('/auth/contacts/dealers'))
          return Promise.resolve(jsonResponse({ dealers: [localDealer] }))
        if (url.includes('/auth/dealer/profile?')) return Promise.resolve(jsonResponse({ profile }))
        if (url.includes('/auth/dashboard?')) return Promise.resolve(jsonResponse(dashboardData))
        if (url.endsWith('/auth/notifications'))
          return Promise.resolve(jsonResponse({ notifications: [] }))
        return Promise.resolve(jsonResponse({}))
      }),
    )
    const user = userEvent.setup()
    const view = render(<App />)
    await screen.findByRole('heading', { name: 'Resumen de hoy' })
    await user.click(screen.getByRole('button', { name: 'Configuración' }))
    expect(await screen.findByRole('heading', { name: 'Configuración del dealer' })).toBeTruthy()
    const sections = screen.getByRole('navigation', { name: 'Secciones de configuración' })
    expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).toBeNull()
    expect(within(sections).getByRole('button', { name: 'Perfil comercial' })).toBeTruthy()
    await user.click(within(sections).getByRole('button', { name: 'Preferencias regionales' }))
    expect(screen.getByRole('heading', { name: 'Preferencias regionales' })).toBeTruthy()
    view.unmount()
    render(<App />)
    expect(await screen.findByRole('heading', { name: 'Preferencias regionales' })).toBeTruthy()
    const restoredSections = screen.getByRole('navigation', { name: 'Secciones de configuración' })
    expect(
      within(restoredSections)
        .getByRole('button', { name: 'Preferencias regionales' })
        .getAttribute('aria-current'),
    ).toBe('page')
    await user.click(screen.getByRole('button', { name: /Atrás/ }))
    expect(await screen.findByRole('heading', { name: 'Resumen de hoy' })).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'Navegación principal' })).toBeTruthy()
    await user.click(screen.getByRole('button', { name: 'Configuración' }))
    expect(await screen.findByRole('heading', { name: 'Perfil comercial' })).toBeTruthy()
    expect(
      within(screen.getByRole('navigation', { name: 'Secciones de configuración' }))
        .getByRole('button', { name: 'Perfil comercial' })
        .getAttribute('aria-current'),
    ).toBe('page')
    const policyNav = within(screen.getByRole('navigation', { name: 'Secciones de configuración' }))
    await user.click(policyNav.getByRole('button', { name: 'Políticas del dealer' }))
    expect(await screen.findByText('Valores del dealer')).toBeTruthy()
    expect(
      String(
        (window.fetch as ReturnType<typeof vi.fn>).mock.calls.find(([input]) =>
          String(input).includes('/auth/dealer/policies/'),
        )?.[0],
      ),
    ).toContain('/auth/dealer/policies/dealer-1')
  })

  it('reopens the dealer returned by a successful Meta OAuth callback', async () => {
    window.history.replaceState(null, '', '/?meta_connection=connected&dealer_id=dealer-andino')
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/admin/dealers'))
        return Promise.resolve(jsonResponse({ dealers: adminDealers }))
      if (url.endsWith('/admin/dealers/dealer-andino/configuration'))
        return Promise.resolve(
          jsonResponse({
            dealer: {
              id: 'dealer-andino',
              name: 'Grupo Andino Motors',
              status: 'active',
              timezone: 'America/Bogota',
            },
            policy: { version: 'local-v1', financialPolicyKeys: [] },
            flags: {
              sofiaEnabled: false,
              qualificationFlowEnabled: false,
              qualificationSignalEnabled: false,
              metaCapiEnabled: false,
              conversationAiShadowEnabled: false,
              conversationAiSendEnabled: false,
              facebookPageConfigured: true,
            },
            integrations: {
              metaCapi: {
                enabled: false,
                status: 'disabled',
                credentialSource: 'none',
                hasCredential: false,
                datasetId: null,
                eventName: 'LeadSubmitted',
                testEventCodeConfigured: false,
                lastEventStatus: null,
                lastEventAt: null,
              },
              metaMessaging: {
                oauthConfigured: false,
                simulatorEnabled: false,
                connectionState: 'active',
                status: 'healthy',
                pageId: 'local-page',
                instagramBusinessId: null,
                whatsappPhoneNumberId: null,
                grantedScopes: ['pages_messaging'],
                connectedAt: null,
                updatedAt: null,
              },
            },
          }),
        )
      return Promise.resolve(jsonResponse({ authenticated: true, user: localAdmin }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)

    expect(await screen.findByRole('dialog', { name: 'Grupo Andino Motors' })).toBeTruthy()
    expect(
      await screen.findByText('La conexión Meta quedó actualizada para este dealer.'),
    ).toBeTruthy()
    await waitFor(() => expect(window.location.search).toBe(''))
  })

  it('opens the admin user directory with accounts and pending invitations', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/admin/dealers'))
        return Promise.resolve(jsonResponse({ dealers: adminDealers }))
      if (url.includes('/admin/users?'))
        return Promise.resolve(
          jsonResponse({
            entries: [
              {
                record_type: 'user',
                id: 'user-1',
                display_name: 'Alex Rivera',
                email: 'alex@example.com',
                account_type: 'user',
                status: 'active',
                created_at: '2026-11-20T10:00:00.000Z',
                expires_at: null,
                dealers: [{ id: 'dealer-andino', name: 'Grupo Andino Motors' }],
              },
              {
                record_type: 'invitation',
                id: 'invite-1',
                display_name: 'Sam Lee',
                email: 'sam@example.com',
                account_type: 'user',
                status: 'pending',
                created_at: '2026-11-21T10:00:00.000Z',
                expires_at: '2026-11-24T10:00:00.000Z',
                dealers: [{ id: 'dealer-norte', name: 'Ruta Norte Autos' }],
              },
            ],
            total: 2,
            limit: 50,
            offset: 0,
          }),
        )
      return Promise.resolve(jsonResponse({ authenticated: true, user: localAdmin }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await screen.findByRole('heading', { name: 'Administración de dealers' })
    await user.click(screen.getByRole('button', { name: 'Usuarios' }))

    expect(await screen.findByRole('heading', { name: 'Usuarios y accesos' })).toBeTruthy()
    expect(await screen.findByText('Alex Rivera')).toBeTruthy()
    expect(screen.getByText('Invitación pendiente')).toBeTruthy()
    expect(
      String(fetchMock.mock.calls.find(([input]) => String(input).includes('/admin/users?'))?.[0]),
    ).toContain('/auth/admin/users?')
  })

  it('filters the admin dealer directory and opens a dealer account detail', async () => {
    const user = userEvent.setup()
    stubAdminApis()
    render(<App />)
    await screen.findByRole('heading', { name: 'Administración de dealers' })
    await user.click(screen.getByRole('button', { name: 'Dealers' }))
    await user.click(screen.getByRole('button', { name: 'Pendiente' }))
    expect(screen.getByText('Ruta Norte Autos')).toBeTruthy()
    expect(screen.queryByText('Grupo Andino Motors')).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Ver dealer Ruta Norte Autos' }))
    expect(screen.getByRole('dialog', { name: 'Ruta Norte Autos' })).toBeTruthy()
    expect(
      screen.getByText(
        /Los miembros se cuentan después de aceptar la invitación y crear su contraseña/,
      ),
    ).toBeTruthy()
    expect(screen.getByText('1', { selector: 'strong' })).toBeTruthy()
  })

  it('retries the live admin directory after a recoverable load error', async () => {
    const user = userEvent.setup()
    let directoryAttempts = 0
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/auth/notifications'))
        return Promise.resolve(jsonResponse({ notifications: [] }))
      if (url.endsWith('/admin/dealers')) {
        directoryAttempts++
        return Promise.resolve(
          directoryAttempts === 1
            ? jsonResponse({ error: 'Servicio no disponible.' }, 503)
            : jsonResponse({ dealers: adminDealers }),
        )
      }
      return Promise.resolve(jsonResponse({ authenticated: true, user: localAdmin }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await screen.findByRole('heading', { name: 'Administración de dealers' })
    expect((await screen.findByRole('alert')).textContent).toContain('Servicio no disponible.')
    await user.click(screen.getByRole('button', { name: 'Dealers' }))
    await user.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(await screen.findByText('Grupo Andino Motors')).toBeTruthy()
  })

  it('invites another dealer member through the admin invitation endpoint', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) => {
      const url = String(input)
      if (url.endsWith('/admin/dealers/dealer-andino/invitations')) {
        return Promise.resolve(
          jsonResponse(
            {
              invitation: {
                email: 'miembro@example.com',
                url: 'http://localhost:3000/auth/invitations/accept?token=member-token',
                delivery: 'manual',
                expiresInHours: 72,
              },
            },
            201,
          ),
        )
      }
      if (url.endsWith('/admin/dealers'))
        return Promise.resolve(jsonResponse({ dealers: adminDealers }))
      return Promise.resolve(jsonResponse({ authenticated: true, user: localAdmin }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await screen.findByText('Grupo Andino Motors')
    await user.click(screen.getByRole('button', { name: 'Ver dealer Grupo Andino Motors' }))
    const drawer = screen.getByRole('dialog', { name: 'Grupo Andino Motors' })
    await user.type(within(drawer).getByLabelText('Nombre del miembro'), 'Ana Pérez')
    await user.type(within(drawer).getByLabelText('Correo electrónico'), 'miembro@example.com')
    await user.click(within(drawer).getByRole('button', { name: 'Enviar invitación' }))
    expect(await within(drawer).findByText('Invitación creada')).toBeTruthy()
    expect(within(drawer).getByDisplayValue(/member-token/)).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith(
      '/backend/auth/admin/dealers/dealer-andino/invitations',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          displayName: 'Ana Pérez',
          email: 'miembro@example.com',
          role: 'manager',
        }),
      }),
    )
  })

  it('requires explicit confirmation before deleting a dealer and removes it from the directory', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/admin/dealers/dealer-norte') && init?.method === 'DELETE')
        return Promise.resolve(jsonResponse({}, 204))
      if (String(input).endsWith('/admin/dealers'))
        return Promise.resolve(jsonResponse({ dealers: adminDealers }))
      return Promise.resolve(jsonResponse({ authenticated: true, user: localAdmin }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await screen.findByRole('button', { name: 'Ver dealer Ruta Norte Autos' })
    await user.click(screen.getByRole('button', { name: 'Ver dealer Ruta Norte Autos' }))
    const drawer = screen.getByRole('dialog', { name: 'Ruta Norte Autos' })
    await user.click(within(drawer).getByRole('button', { name: 'Eliminar dealer' }))
    const confirmation = screen.getByRole('alertdialog', { name: '¿Eliminar Ruta Norte Autos?' })
    expect(within(confirmation).getByText(/no se puede deshacer/i)).toBeTruthy()
    await user.click(within(confirmation).getByRole('button', { name: 'Cancelar' }))
    expect(fetchMock).not.toHaveBeenCalledWith(
      '/backend/auth/admin/dealers/dealer-norte',
      expect.objectContaining({ method: 'DELETE' }),
    )

    await user.click(within(drawer).getByRole('button', { name: 'Eliminar dealer' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar dealer' }))
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Ruta Norte Autos' })).toBeNull(),
    )
    expect(fetchMock).toHaveBeenCalledWith(
      '/backend/auth/admin/dealers/dealer-norte',
      expect.objectContaining({ method: 'DELETE', credentials: 'include' }),
    )
    expect(screen.queryByText('Ruta Norte Autos')).toBeNull()
  })

  it('creates a dealer through the backend and shows a copyable invitation link', async () => {
    const user = userEvent.setup()
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input).endsWith('/admin/dealers') && init?.method === 'POST') {
        return Promise.resolve(
          jsonResponse(
            {
              dealer: { id: 'new-dealer', name: 'Nuevo Dealer', status: 'onboarding' },
              invitation: {
                url: 'http://localhost:3000/auth/invitations/accept?token=sample-token',
                expiresInHours: 72,
              },
            },
            201,
          ),
        )
      }
      if (String(input).endsWith('/admin/dealers'))
        return Promise.resolve(jsonResponse({ dealers: adminDealers }))
      return Promise.resolve(jsonResponse({ authenticated: true, user: localAdmin }))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<App />)
    await screen.findByRole('heading', { name: 'Administración de dealers' })
    await user.click(await screen.findByRole('button', { name: /Crear dealer/ }))
    const dialog = screen.getByRole('dialog', { name: 'Crear dealer' })
    await user.type(within(dialog).getByLabelText('Nombre del dealer'), 'Nuevo Dealer')
    await user.type(within(dialog).getByLabelText('Responsable principal'), 'Ana Pérez')
    await user.type(within(dialog).getByLabelText('Correo de invitación'), 'ana@example.com')
    await user.click(within(dialog).getByRole('button', { name: 'Crear e invitar' }))
    expect(await screen.findByRole('heading', { name: 'Dealer creado' })).toBeTruthy()
    expect(screen.getByDisplayValue(/auth\/invitations\/accept\?token=sample-token/)).toBeTruthy()
    expect(screen.getByText(/se comparte manualmente/)).toBeTruthy()
    expect(fetchMock).toHaveBeenCalledWith(
      '/backend/auth/admin/dealers',
      expect.objectContaining({ method: 'POST', credentials: 'include' }),
    )
  })
})

describe('local login form', () => {
  it('submits email and password and shows authentication errors', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<LoginScreen error="Correo o contraseña incorrectos." onSubmit={onSubmit} />)
    await user.type(screen.getByLabelText('Correo electrónico'), 'admin@bdc-os.local')
    await user.type(screen.getByLabelText('Contraseña'), 'test-password')
    expect(screen.getByRole('alert').textContent).toContain('incorrectos')
    await user.click(screen.getByRole('button', { name: 'Entrar' }))
    expect(onSubmit).toHaveBeenCalledWith('admin@bdc-os.local', 'test-password')
  })
})
