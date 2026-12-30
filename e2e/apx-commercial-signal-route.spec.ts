import { expect, test } from './fixtures'

test('PO-M04 previews a staged emitter on desktop and mobile without delivery', async ({
  page,
}, testInfo) => {
  const dealerId = '11111111-1111-4111-8111-111111111111'
  const json = (body: object) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  })
  let route: {
    channel: string
    eventName: string
    selectedEmitter: string
    deliveryEnabled: false
    version: number
    changedAt: string
  } | null = null
  await page.route('**/backend/auth/**', (request) => request.fulfill(json({})))
  await page.route('**/backend/auth/dashboard**', (request) =>
    request.fulfill(json({ metrics: {}, attention: [], activities: [] })),
  )
  await page.route('**/backend/auth/session', (request) =>
    request.fulfill(
      json({
        authenticated: true,
        user: {
          id: '22222222-2222-4222-8222-222222222222',
          email: 'manager@qa.test',
          displayName: 'Gestor QA',
          accountType: 'user',
          dealerRole: 'manager',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (request) =>
    request.fulfill(json({ dealers: [{ id: dealerId, name: 'Dealer QA', role: 'manager' }] })),
  )
  await page.route('**/backend/auth/dealer/profile?**', (request) =>
    request.fulfill(
      json({
        profile: {
          dealerId,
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
        },
      }),
    ),
  )
  await page.route('**/backend/auth/commercial-signal-routes**', (request) => {
    const method = request.request().method()
    if (method === 'POST')
      return request.fulfill(
        json({
          currentVersion: route?.version ?? 0,
          currentEmitter: route?.selectedEmitter ?? null,
          requestedEmitter: 'ghl',
          comparedSignals: 0,
          unresolvedLegacy: 0,
          sentLegacy: 0,
          blockers: [],
          deliveryEnabled: false,
          contractStatus: 'D-04 pendiente',
          requiresApproval: true,
        }),
      )
    if (method === 'PUT') {
      route = {
        channel: 'whatsapp',
        eventName: 'LeadSubmitted',
        selectedEmitter: 'ghl',
        deliveryEnabled: false,
        version: 1,
        changedAt: '2026-12-22T12:00:00Z',
      }
      return request.fulfill(json({ route, replayed: false }))
    }
    return request.fulfill(json({ routes: route ? [route] : [], deliveryEnabled: false }))
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Configuración' }).click()
  await page.getByRole('button', { name: 'Conexión con Meta' }).click()
  await expect(page.getByRole('heading', { name: 'Emisor de señal comercial' })).toBeVisible()
  await page.getByRole('button', { name: 'Vista previa del cambio' }).click()
  await expect(
    page.getByText('Contrato del proveedor pendiente. Sin entrega a Meta ni GHL.'),
  ).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('emitter-preview-desktop.png') })
  await page.getByRole('button', { name: 'Preparar selección' }).click()
  await expect(page.getByText('Selección preparada. Los envíos siguen desactivados.')).toBeVisible()
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({ path: testInfo.outputPath('emitter-staged-mobile.png') })
  expect(route).toMatchObject({ selectedEmitter: 'ghl', deliveryEnabled: false, version: 1 })
})
