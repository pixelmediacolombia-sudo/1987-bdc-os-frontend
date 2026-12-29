import { expect, test } from './fixtures'

test('Hoy separates the first unanswered message from the latest inbound on desktop and mobile', async ({
  page,
}, testInfo) => {
  const now = Date.now()
  const isoMinutesAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString()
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
          id: 'apx-sla-advisor',
          email: 'sla@qa.local',
          displayName: 'Ana QA',
          accountType: 'user',
          dealerRole: 'advisor',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: 'apx-sla-dealer', name: 'Dealer QA' }] })),
  )
  await page.route('**/backend/auth/dashboard**', (route) =>
    route.fulfill(
      json({
        metrics: {
          unreadConversations: 0,
          pendingResponses: 1,
          newContacts: 0,
          activeOpportunities: 0,
          pipelineByCurrency: [],
        },
        attention: [
          {
            id: 'qa-018',
            contactId: 'buyer-qa-018',
            name: 'Comprador QA-018',
            channel: 'whatsapp',
            lastActivity: isoMinutesAgo(10),
            waitingSince: isoMinutesAgo(50),
            lastInboundAt: isoMinutesAgo(10),
            dueAt: isoMinutesAgo(5),
            summary: '¿Sigues teniendo opciones?',
            assignedUserName: 'Ana QA',
            consentState: 'unknown',
          },
        ],
        activities: [],
      }),
    ),
  )

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const row = page.getByRole('button', { name: /Comprador QA-018/ })
  await expect(row).toContainText('Sin respuesta desde hace 50 min')
  await expect(row).toContainText('Último entrante hace 10 min')
  await expect(row).toContainText('Venció hace 5 min')
  await page.screenshot({ path: testInfo.outputPath('apx-pending-desktop.png'), fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(row).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({ path: testInfo.outputPath('apx-pending-mobile.png'), fullPage: true })
})
