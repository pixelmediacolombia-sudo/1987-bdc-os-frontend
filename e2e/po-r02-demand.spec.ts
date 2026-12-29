import { expect, test } from './fixtures'

test('PO-R02 shows unique demand and requires a human action for the stock task', async ({
  page,
}, testInfo) => {
  const json = (value: object) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(value),
  })
  const dealerId = '11111111-1111-4111-8111-111111111111'
  let tasks = 0
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: {
          id: 'advisor',
          email: 'advisor@qa.local',
          displayName: 'Advisor QA',
          accountType: 'user',
          dealerRole: 'advisor',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: dealerId, name: 'Dealer QA' }] })),
  )
  await page.route('**/backend/auth/inventory/available?**', (route) =>
    route.fulfill(json({ items: [], sources: [], confirmationLimitMinutes: 30 })),
  )
  await page.route('**/backend/auth/inventory/demand?**', (route) =>
    route.fulfill(
      json({
        summary: [
          { model: 'RAV4', uniqueContacts: 2, noMatch: 1, withAlternative: 1, soldAtSearch: 2 },
        ],
        items: [
          {
            id: 'demand-1',
            contactId: 'contact-1',
            contactName: 'Mateo QA',
            requestedModel: 'RAV4',
            outcome: 'alternative_proposed',
            soldAtSearch: true,
            lastSeenAt: new Date().toISOString(),
            stockMatch: { vin: 'VIN-RAV4-QA', priceCents: 2150000, currency: 'USD' },
            canCreateTask: true,
          },
          {
            id: 'demand-2',
            contactId: 'contact-2',
            contactName: 'Lucía QA',
            requestedModel: 'RAV4',
            outcome: 'no_match',
            soldAtSearch: true,
            lastSeenAt: new Date().toISOString(),
            stockMatch: null,
            canCreateTask: false,
          },
        ],
      }),
    ),
  )
  await page.route('**/backend/auth/inventory/demand/demand-1/task?**', (route) => {
    tasks += 1
    return route.fulfill(json({ taskId: 'task-qa' }))
  })
  await page.goto('/')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Inventario' }).click()
  const panel = page.getByRole('region', { name: 'Demanda no cubierta' })
  await expect(panel).toContainText('2 contacto(s) único(s)')
  await expect(panel).toContainText('1 sin opción · 1 con alternativa')
  await expect(panel).toContainText('VIN VIN-RAV4-QA')
  expect(tasks).toBe(0)
  await page.screenshot({ path: testInfo.outputPath('demand-desktop.png'), fullPage: true })
  await panel.getByRole('button', { name: 'Crear tarea para asesor' }).click()
  await expect(panel).toContainText('Tarea creada para el asesor')
  await expect(panel.getByRole('button', { name: 'Tarea registrada' })).toBeDisabled()
  expect(tasks).toBe(1)
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({ path: testInfo.outputPath('demand-mobile.png'), fullPage: true })
})
