import { expect, test, type Page } from './fixtures'

const dealerId = '11111111-1111-4111-8111-111111111111'
const conversationId = '22222222-2222-4222-8222-222222222222'
const contactId = '33333333-3333-4333-8333-333333333333'
const json = (body: object) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
})

async function setup(page: Page) {
  const now = Date.now()
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: {
          id: 'qa-manager',
          email: 'qa@example.test',
          displayName: 'Gestora QA',
          accountType: 'user',
          dealerRole: 'manager',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: dealerId, name: 'Dealer QA' }] })),
  )
  await page.route('**/backend/auth/dashboard?**', (route) =>
    route.fulfill(
      json({
        metrics: {
          unreadConversations: 0,
          pendingResponses: 3,
          newContacts: 1,
          activeOpportunities: 1,
          pipelineValueCents: '0',
        },
        attention: [
          {
            id: conversationId,
            contactId,
            name: 'Laura Méndez',
            channel: 'whatsapp',
            lastActivity: new Date(now - 8 * 60_000).toISOString(),
            waitingSince: new Date(now - 55 * 60_000).toISOString(),
            lastInboundAt: new Date(now - 8 * 60_000).toISOString(),
            dueAt: new Date(now - 10 * 60_000).toISOString(),
            assignedUserId: 'qa-advisor',
            assignedUserName: 'Ana BDC',
            consentState: 'granted',
            summary: 'Sigo buscando una SUV',
            appointmentStatus: 'no_show',
            appointmentTitle: 'Visita SUV',
          },
          {
            id: '44444444-4444-4444-8444-444444444444',
            contactId: '55555555-5555-4555-8555-555555555555',
            name: 'Mateo Rivera',
            channel: 'messenger',
            lastActivity: new Date(now - 10 * 60_000).toISOString(),
            waitingSince: new Date(now - 20 * 60_000).toISOString(),
            lastInboundAt: new Date(now - 10 * 60_000).toISOString(),
            dueAt: new Date(now + 20 * 60_000).toISOString(),
            assignedUserId: null,
            assignedUserName: null,
            consentState: 'unknown',
            summary: 'Quiero una cita',
          },
          {
            id: '77777777-7777-4777-8777-777777777777',
            contactId: '88888888-8888-4888-8888-888888888888',
            name: 'Daniela Soto',
            channel: 'whatsapp',
            lastActivity: new Date(now - 5 * 60_000).toISOString(),
            waitingSince: new Date(now - 15 * 60_000).toISOString(),
            lastInboundAt: new Date(now - 5 * 60_000).toISOString(),
            dueAt: new Date(now + 30 * 60_000).toISOString(),
            assignedUserId: 'qa-advisor',
            assignedUserName: 'Ana BDC',
            consentState: 'granted',
            summary: 'Confirmo la nueva cita',
            appointmentStatus: 'scheduled',
            appointmentStartsAt: new Date(now + 24 * 60 * 60_000).toISOString(),
            priorNoShowAt: new Date(now - 24 * 60 * 60_000).toISOString(),
            appointmentTitle: 'Nueva visita SUV',
          },
        ],
        activities: [],
      }),
    ),
  )
  await page.route('**/backend/auth/conversations?**', (route) => {
    const focused =
      new URL(route.request().url()).searchParams.get('conversationId') === conversationId
    return route.fulfill(
      json({
        conversations: focused
          ? [
              {
                id: conversationId,
                dealerId,
                contactId,
                contactName: 'Laura Méndez',
                phone: null,
                channel: 'whatsapp',
                owner: null,
                state: 'open',
                lastActivity: new Date(now - 8 * 60_000).toISOString(),
                lastMessage: 'Sigo buscando una SUV',
                lastDirection: 'inbound',
                assignedUserId: 'qa-advisor',
                assignedUserName: 'Ana BDC',
                isRead: true,
              },
            ]
          : [],
        total: focused ? 1 : 0,
        limit: focused ? 1 : 100,
        offset: 0,
      }),
    )
  })
  await page.route('**/backend/auth/contacts/*?**', (route) =>
    route.fulfill(
      json({
        contact: {
          id: contactId,
          conversations: [
            {
              id: conversationId,
              channel: 'whatsapp',
              state: 'open',
              owner: null,
              lastActivity: new Date(now).toISOString(),
              messages: [
                {
                  id: '66666666-6666-4666-8666-666666666666',
                  direction: 'inbound',
                  senderType: 'client',
                  content: 'Sigo buscando una SUV',
                  status: 'received',
                  createdAt: new Date(now - 8 * 60_000).toISOString(),
                },
              ],
            },
          ],
          activities: [],
        },
      }),
    ),
  )
  await page.route('**/backend/auth/conversations/assignees?**', (route) =>
    route.fulfill(json({ assignees: [{ id: 'qa-advisor', displayName: 'Ana BDC' }] })),
  )
  await page.route('**/backend/auth/conversations/*/commercial-qualification?**', (route) =>
    route.fulfill(
      json({
        qualification: null,
        history: [],
        policy: { version: 'v1', requireBdcReview: false },
        contactReachable: true,
      }),
    ),
  )
  await page.route('**/backend/auth/conversation-agents?**', (route) =>
    route.fulfill(json({ agents: [] })),
  )
  await page.route('**/backend/auth/dealer/policies/**', (route) =>
    route.fulfill(json({ canEdit: true })),
  )
}

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'compact-desktop', width: 1545, height: 677 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  test(`PO-B02 opens the selected queue conversation on ${viewport.name}`, async ({ page }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await setup(page)
    await page.goto('/')
    const queue = page.locator('.home-dashboard .queue')
    await expect(queue.getByText('Laura Méndez')).toBeVisible()
    await expect(queue.getByText('Respuesta fuera del plazo del dealer')).toBeVisible()
    await expect(queue.getByText('Nueva cita tras ausencia registrada')).toBeVisible()
    if (viewport.name !== 'compact-desktop')
      await queue.screenshot({
        path: `output/evidence/po-b02-cola-nueva-cita-${viewport.name}-qa-2026-12-23.png`,
      })
    const request = page.waitForRequest(
      (value) =>
        value.url().includes('/auth/conversations?') &&
        value.url().includes(`conversationId=${conversationId}`),
    )
    await queue.getByRole('button', { name: /Laura Méndez/ }).click()
    await request
    await expect(page.getByRole('heading', { name: 'Laura Méndez' })).toBeVisible()
    await expect(page.getByText('Sigo buscando una SUV', { exact: true })).toBeVisible()
    const commercialBar = page.locator('.inbox-commercial-launch')
    await expect(commercialBar).toBeVisible()
    const barBox = await commercialBar.boundingBox()
    expect(barBox?.height).toBeLessThan(90)
    const paddingTop = await commercialBar.evaluate((element) =>
      Number.parseFloat(getComputedStyle(element).paddingTop),
    )
    expect(paddingTop).toBeGreaterThanOrEqual(8)
    await page.locator('.inbox-thread-panel').screenshot({
      path: `output/evidence/po-b02-conversacion-compacta-${viewport.name}-qa-2026-12-23.png`,
    })
    await commercialBar.getByRole('button', { name: 'Revisar caso' }).click()
    await expect(page.getByRole('dialog', { name: 'Calificación comercial' })).toBeVisible()
    await page.getByRole('button', { name: 'Cerrar calificación comercial' }).click()
    const allConversations = page.waitForRequest(
      (value) =>
        value.url().includes('/auth/conversations?') &&
        !new URL(value.url()).searchParams.has('conversationId'),
    )
    await page.getByRole('button', { name: /Regresar a la bandeja/ }).click()
    await allConversations
    await expect(page.getByRole('heading', { name: 'Laura Méndez' })).toHaveCount(0)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(1)
  })
}
