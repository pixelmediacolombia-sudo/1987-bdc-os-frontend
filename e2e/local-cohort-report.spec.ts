import { expect, test } from './fixtures'

test('PO-R01 explains A/B cohorts on desktop and mobile', async ({ page }) => {
  const json = (body: object) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: {
          id: 'qa-user',
          email: 'qa@example.test',
          displayName: 'QA local',
          accountType: 'user',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: 'qa-dealer', name: 'Dealer de prueba' }] })),
  )
  await page.route('**/backend/auth/reports/contacts?**', (route) =>
    route.fulfill(
      json({
        period: {
          from: '2026-12-01',
          to: '2026-12-23',
          timeZone: 'America/Bogota',
          previousFrom: '2026-11-08',
          previousTo: '2026-11-30',
        },
        filters: { dealerId: 'qa-dealer', channel: '', assignedUserId: '' },
        summary: {
          newContacts: 1,
          previousPeriodContacts: 0,
          withConversation: 1,
          reachable: 1,
          consentGranted: 1,
          consentDenied: 0,
          consentUnknown: 0,
        },
        daily: [],
        channels: [{ channel: 'whatsapp', contacts: 1 }],
        sources: [{ source: 'meta', contacts: 1 }],
        consent: [{ state: 'granted', contacts: 1 }],
        assignees: [],
        recentContacts: [],
      }),
    ),
  )
  await page.route('**/backend/auth/reports/cohorts?**', (route) =>
    route.fulfill(
      json({
        cutoffAt: '2026-12-23T15:00:00.000Z',
        period: { from: '2026-12-01', to: '2026-12-23', timeZone: 'America/Bogota' },
        filters: { dealerId: 'qa-dealer', channel: '', assignedUserId: '' },
        summary: { messages: 3, uniqueChats: 1, qualifiedContacts: 1, linkedAppointments: 1 },
        cohorts: [
          {
            weekStart: '2026-12-21',
            campaignId: 'Campaña SUV',
            adId: 'Anuncio A',
            messages: 1,
            uniqueChats: 1,
            qualifiedContacts: 0,
            linkedAppointments: 0,
          },
          {
            weekStart: '2026-12-21',
            campaignId: 'Campaña SUV',
            adId: 'Anuncio B',
            messages: 1,
            uniqueChats: 1,
            qualifiedContacts: 1,
            linkedAppointments: 1,
          },
          {
            weekStart: '2026-12-21',
            campaignId: null,
            adId: null,
            messages: 1,
            uniqueChats: 1,
            qualifiedContacts: 0,
            linkedAppointments: 0,
          },
        ],
        truncated: false,
        evidence: { visits: 'pending_source', sales: 'pending_dms', adSpend: 'not_connected' },
      }),
    ),
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Reportes' }).click()
  await expect(page.getByRole('heading', { name: 'Cohortes comerciales' })).toBeVisible()
  await expect(page.locator('.reports-cohort-metrics strong')).toHaveText(['3', '1', '1', '1'])
  await expect(page.locator('.reports-cohort-table tbody tr')).toHaveCount(3)
  await expect(page.getByText('Visitas y ventas pendientes de verificación')).toBeVisible()
  await page
    .locator('.reports-cohorts')
    .screenshot({ path: 'output/evidence/po-r01-cohortes-desktop-qa-2026-12-23.png' })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('.reports-cohorts')).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await page
    .locator('.reports-cohorts')
    .screenshot({ path: 'output/evidence/po-r01-cohortes-mobile-qa-2026-12-23.png' })
})
