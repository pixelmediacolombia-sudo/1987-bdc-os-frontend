import { expect, test } from './fixtures'

test('PO-A01 shows manager controls only for the dealer where the user is manager', async ({ page }, testInfo) => {
  const dealerA = '11111111-1111-4111-8111-111111111111'
  const dealerB = '22222222-2222-4222-8222-222222222222'
  const json = (body: object) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  const managerRequests: string[] = []
  const profileRequests: string[] = []
  await page.route('**/backend/auth/session', route => route.fulfill(json({ authenticated: true, user: {
    id: '55555555-5555-4555-8555-555555555555', email: 'mixed@qa.local', displayName: 'Usuario QA',
    accountType: 'user', dealerRole: 'manager',
  } })))
  await page.route('**/backend/auth/contacts/dealers', route => route.fulfill(json({ dealers: [
    { id: dealerB, name: 'Dealer B', role: 'advisor' },
    { id: dealerA, name: 'Dealer A', role: 'manager' },
  ] })))
  await page.route('**/backend/auth/dealer/policies/**', route => route.fulfill(json({
    canEdit: route.request().url().includes(dealerA),
  })))
  await page.route('**/backend/auth/dealer/profile?**', route => {
    profileRequests.push(route.request().url())
    return route.fulfill(json({ profile: {
    dealerId: new URL(route.request().url()).searchParams.get('dealerId'), email: '', phone: '', address: '',
    countryCode: '', website: '', timezone: 'America/Bogota', currency: 'USD', language: 'es',
    metaOauthConfigured: false, metaConnected: false, metaConnectionStatus: 'disabled',
    } }))
  })
  await page.route('**/backend/auth/opportunities/stages?**', route => route.fulfill(json({ stages: [
    { stageKey: 'new', label: 'Nuevo', position: 0 },
  ] })))
  await page.route('**/backend/auth/calendar/availability?**', route => route.fulfill(json({
    availability: [], timeZone: 'America/Bogota',
  })))
  await page.route('**/backend/auth/appointments?**', route => route.fulfill(json({
    appointments: [], timeZone: 'America/Bogota',
  })))
  await page.route('**/backend/auth/automation/workflows?**', route => {
    managerRequests.push(route.request().url())
    return route.fulfill(json({ workflows: [] }))
  })
  await page.route('**/backend/auth/automation/workflow-folders?**', route => {
    managerRequests.push(route.request().url())
    return route.fulfill(json({ folders: [] }))
  })
  await page.route('**/backend/auth/conversation-agents/models?**', route => {
    managerRequests.push(route.request().url())
    return route.fulfill(json({ models: ['gpt-6-luna'], providerConfigured: false }))
  })
  await page.route('**/backend/auth/conversation-agents?**', route => {
    managerRequests.push(route.request().url())
    return route.fulfill(json({ agents: [] }))
  })

  await page.goto('/')
  await expect(page.locator('.sidebar .profile small')).toHaveText('Gestor y asesor según dealer')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Oportunidades' }).click()
  await expect(page.getByRole('heading', { name: 'Oportunidades' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Configurar etapas' })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Dealer de Oportunidades' }).selectOption(dealerA)
  await expect(page.getByRole('button', { name: 'Configurar etapas' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Dealer de Oportunidades' }).selectOption(dealerB)
  await expect(page.getByRole('button', { name: 'Configurar etapas' })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('advisor-dealer-b-desktop.png'), fullPage: true })

  await page.locator('.sidebar .nav-item').filter({ hasText: 'Calendario' }).click()
  await expect(page.getByRole('heading', { name: 'Calendario' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Disponibilidad' })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Dealer de Calendario' }).selectOption(dealerA)
  await expect(page.getByRole('button', { name: 'Disponibilidad' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Dealer de Calendario' }).selectOption(dealerB)
  await expect(page.getByRole('button', { name: 'Disponibilidad' })).toHaveCount(0)

  await page.locator('.sidebar .nav-item').filter({ hasText: 'Automatizaciones' }).click()
  await expect(page.getByRole('heading', { name: 'Automatizaciones' })).toBeVisible()
  await expect.poll(() => managerRequests.length).toBeGreaterThanOrEqual(2)
  expect(managerRequests.every(url => new URL(url).searchParams.get('dealerId') === dealerA)).toBe(true)
  await expect(page.getByRole('combobox', { name: 'Dealer' })).toHaveCount(0)

  await page.locator('.sidebar .nav-item').filter({ hasText: 'SofIA' }).click()
  await expect(page.getByRole('heading', { name: 'SofIA' })).toBeVisible()
  await expect.poll(() => managerRequests.length).toBeGreaterThanOrEqual(4)
  expect(managerRequests.every(url => new URL(url).searchParams.get('dealerId') === dealerA)).toBe(true)
  await expect(page.getByRole('combobox', { name: 'Dealer de SofIA' })).toHaveCount(0)

  await page.locator('.sidebar .nav-item').filter({ hasText: 'Configuración' }).click()
  await expect(page.getByRole('heading', { name: 'Configuración del dealer' })).toBeVisible()
  await expect.poll(() => new URL(profileRequests.at(-1)!).searchParams.get('dealerId')).toBe(dealerA)
  await expect(page.getByRole('button', { name: 'Invitar asesor' })).toBeVisible()

  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Abrir navegación' }).click()
  await expect(page.locator('.sidebar .profile small')).toHaveText('Gestor y asesor según dealer')
  await expect(page.locator('.workspace strong')).toHaveText('Varios dealers')
  await page.screenshot({ path: testInfo.outputPath('manager-dealer-a-mobile.png'), fullPage: true })
})
