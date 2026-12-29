import { expect, test, type Page } from './fixtures'

const dealerA = '11111111-1111-4111-8111-111111111111'
const dealerB = '99999999-9999-4999-8999-999999999999'
const conversationA = '22222222-2222-4222-8222-222222222222'
const conversationB = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const contactA = '33333333-3333-4333-8333-333333333333'
const contactB = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const json = (body: object) => ({
  status: 200,
  contentType: 'application/json',
  body: JSON.stringify(body),
})

async function setup(page: Page, ownedDealer = dealerA) {
  const now = Date.now()
  const wait = new Date(now - 40 * 60_000).toISOString()
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: {
          id: `qa-manager-${ownedDealer}`,
          email: `qa-${ownedDealer}@example.test`,
          displayName: 'Gestora QA',
          accountType: 'user',
          dealerRole: 'manager',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(
      json({
        dealers: [
          {
            id: ownedDealer,
            name: ownedDealer === dealerA ? 'Dealer A · QA' : 'Dealer B · QA',
            role: 'manager',
          },
        ],
      }),
    ),
  )
  await page.route('**/backend/auth/dashboard?**', (route) => {
    const selected = new URL(route.request().url()).searchParams.get('dealerId')
    const isB = selected === dealerB
    return route.fulfill(
      json({
        metrics: {
          unreadConversations: 0,
          pendingResponses: 1,
          newContacts: 1,
          activeOpportunities: 0,
          pipelineByCurrency: [],
        },
        attention: [
          {
            id: isB ? conversationB : conversationA,
            contactId: isB ? contactB : contactA,
            name: isB ? 'Compradora B' : 'Compradora A',
            channel: 'whatsapp',
            lastActivity: wait,
            waitingSince: wait,
            lastInboundAt: wait,
            dueAt: new Date(Date.parse(wait) + (isB ? 90 : 30) * 60_000).toISOString(),
            bdcAbandonedAfterMinutes: isB ? 35 : null,
            bdcEscalateAfterMinutes: isB ? null : 35,
            assignedUserId: 'qa-manager',
            assignedUserName: 'Gestora QA',
            consentState: 'unknown',
            summary: isB ? 'Consulta del dealer B' : 'Consulta del dealer A',
          },
        ],
        activities: [],
      }),
    )
  })
  await page.route('**/backend/auth/conversations?**', (route) => {
    const params = new URL(route.request().url()).searchParams
    const selected = params.get('dealerId')
    const focused = params.get('conversationId')
    const id = selected === dealerB ? conversationB : conversationA
    const contactId = selected === dealerB ? contactB : contactA
    const name = selected === dealerB ? 'Compradora B' : 'Compradora A'
    const conversations =
      !focused || focused === id
        ? [
            {
              id,
              dealerId: selected,
              contactId,
              contactName: name,
              phone: null,
              channel: 'whatsapp',
              owner: null,
              state: 'open',
              lastActivity: wait,
              lastMessage: `Consulta del ${selected === dealerB ? 'dealer B' : 'dealer A'}`,
              lastDirection: 'inbound',
              assignedUserId: 'qa-manager',
              assignedUserName: 'Gestora QA',
              isRead: true,
            },
          ]
        : []
    return route.fulfill(
      json({ conversations, total: conversations.length, limit: 100, offset: 0 }),
    )
  })
  await page.route('**/backend/auth/contacts/*?**', (route) => {
    const isB = route.request().url().includes(contactB)
    const id = isB ? conversationB : conversationA
    return route.fulfill(
      json({
        contact: {
          id: isB ? contactB : contactA,
          conversations: [
            {
              id,
              channel: 'whatsapp',
              state: 'open',
              owner: null,
              lastActivity: wait,
              messages: [
                {
                  id: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
                  direction: 'inbound',
                  senderType: 'client',
                  content: isB ? 'Consulta del dealer B' : 'Consulta del dealer A',
                  status: 'received',
                  createdAt: wait,
                },
              ],
            },
          ],
          activities: [],
        },
      }),
    )
  })
  await page.route('**/backend/auth/conversations/assignees?**', (route) =>
    route.fulfill(json({ assignees: [{ id: 'qa-manager', displayName: 'Gestora QA' }] })),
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
  { name: 'mobile', width: 390, height: 844 },
]) {
  test(`PO-B02 keeps each dealer policy and focused conversation separate on ${viewport.name}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: viewport.width, height: viewport.height })
    await setup(page)
    await page.goto('/')
    const selector = page.getByRole('combobox', { name: 'Dealer del resumen' })
    await expect(selector).toHaveCount(0)
    const queue = page.locator('.home-dashboard .queue')
    await expect(queue.getByText('Compradora A')).toBeVisible()
    await expect(queue.getByText('Compradora B')).toHaveCount(0)
    await expect(queue.getByText('Supera el umbral de escalación del dealer')).toBeVisible()
    await page.locator('.home-dashboard').screenshot({
      path: `output/evidence/po-b02-reglas-dealer-a-${viewport.name}-qa-2026-12-23.png`,
    })

    await setup(page, dealerB)
    await page.reload()
    await expect(queue.getByText('Compradora B')).toBeVisible()
    await expect(queue.getByText('Compradora A')).toHaveCount(0)
    await expect(queue.getByText('Supera el umbral de abandono del dealer')).toBeVisible()
    await page.locator('.home-dashboard').screenshot({
      path: `output/evidence/po-b02-reglas-dealer-b-${viewport.name}-qa-2026-12-23.png`,
    })

    await queue.getByRole('button', { name: /Abrir bandeja/ }).click()
    await expect(page.getByRole('combobox', { name: 'Dealer de la bandeja' })).toHaveCount(0)
    if (viewport.name === 'mobile')
      await page.getByRole('button', { name: 'Abrir navegación' }).click()
    await page
      .getByRole('navigation', { name: 'Navegación principal' })
      .getByRole('button', { name: 'Inicio' })
      .click()
    await expect(selector).toHaveCount(0)
    await expect(queue.getByText('Compradora B')).toBeVisible()

    const focusedRequest = page.waitForRequest(
      (request) =>
        request.url().includes('/auth/conversations?') &&
        request.url().includes(`dealerId=${dealerB}`) &&
        request.url().includes(`conversationId=${conversationB}`),
    )
    await queue.getByRole('button', { name: /Compradora B/ }).click()
    await focusedRequest
    await expect(page.getByRole('heading', { name: 'Compradora B' })).toBeVisible()
    await expect(page.getByText('Consulta del dealer B', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: /Regresar a la bandeja/ }).click()
    await expect(page.getByRole('combobox', { name: 'Dealer de la bandeja' })).toHaveCount(0)
    await page.locator('.inbox-view').screenshot({
      path: `output/evidence/po-b02-bandeja-dealer-b-${viewport.name}-qa-2026-12-23.png`,
    })
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(1)
  })
}

test('a failed refresh shows an error without retaining the previous queue', async ({ page }) => {
  await setup(page)
  let failed = false
  await page.route('**/backend/auth/dashboard?**', (route) =>
    failed
      ? route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Dealer B no disponible en QA' }),
        })
      : route.fallback(),
  )
  await page.goto('/')
  const queue = page.locator('.home-dashboard .queue')
  await expect(queue.getByText('Compradora A')).toBeVisible()
  failed = true
  await page.getByRole('button', { name: 'Actualizar datos' }).click()
  await expect(page.getByRole('alert').getByText('Dealer B no disponible en QA')).toBeVisible()
  await expect(queue.getByText('Compradora A')).toHaveCount(0)
  await expect(queue.getByText('Compradora B')).toHaveCount(0)
  await expect(queue.getByText('Cargando conversaciones…')).toHaveCount(0)
})
