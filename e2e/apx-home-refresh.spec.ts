import { expect, test } from './fixtures'

test('Apex Hoy keeps pending responses distinct from unread and refreshes the dealer view', async ({
  page,
}) => {
  const json = (value: object) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(value),
  })
  const now = Date.now()
  const caseItem = (id: string, name: string, minutesWaiting: number) => ({
    id,
    contactId: `contact-${id}`,
    name,
    channel: 'whatsapp',
    lastActivity: new Date(now - 4 * 60_000).toISOString(),
    waitingSince: new Date(now - minutesWaiting * 60_000).toISOString(),
    lastInboundAt: new Date(now - 4 * 60_000).toISOString(),
    dueAt: new Date(now + (30 - minutesWaiting) * 60_000).toISOString(),
    assignedUserId: 'advisor-qa',
    assignedUserName: 'Ana QA',
    summary: 'Consulta de inventario QA',
  })
  let reads = 0
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: {
          id: 'advisor-qa',
          email: 'advisor@qa.local',
          displayName: 'Ana QA',
          accountType: 'user',
          dealerRole: 'advisor',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(
      json({
        dealers: [{ id: 'dealer-qa', name: 'Dealer QA', role: 'advisor' }],
      }),
    ),
  )
  await page.route('**/backend/auth/dashboard?**', (route) => {
    reads += 1
    return route.fulfill(
      json({
        metrics: {
          unreadConversations: reads === 1 ? 1 : 0,
          pendingResponses: reads === 1 ? 3 : 1,
          newContacts: 2,
          activeOpportunities: 1,
          pipelineByCurrency: [{ currency: 'USD', amountCents: '2500000' }],
        },
        attention:
          reads === 1
            ? [
                caseItem('one', 'Cliente QA uno', 55),
                caseItem('two', 'Cliente QA dos', 20),
                caseItem('three', 'Cliente QA tres', 10),
              ]
            : [caseItem('one', 'Cliente QA uno', 55)],
        activities: [],
      }),
    )
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const responseMetric = page.locator('.metric-feature')
  await expect(responseMetric).toContainText('Pendientes de respuesta')
  await expect(responseMetric.locator('.small-number')).toHaveText('3')
  await expect(responseMetric).toContainText('1 sin leer')
  await expect(page.locator('.lead-row')).toHaveCount(3)
  await expect(page.getByRole('status')).toContainText('Consultado a las')
  await expect(page.locator('.topbar .search kbd')).toHaveText('Ctrl K')
  await page.keyboard.press('Control+k')
  await expect(page.getByRole('textbox', { name: 'Buscar en el CRM' })).toBeFocused()
  await page.getByRole('heading', { name: 'Resumen de hoy' }).click()
  await page.screenshot({
    path: 'output/evidence/apx-hoy-pendientes-escritorio-qa-2026-12-26.png',
    fullPage: true,
  })

  await page.getByRole('button', { name: 'Actualizar datos' }).click()
  await expect(responseMetric.locator('.small-number')).toHaveText('1')
  await expect(responseMetric).toContainText('0 sin leer')
  await expect(page.locator('.lead-row')).toHaveCount(1)
  expect(reads).toBe(2)
  await page.screenshot({
    path: 'output/evidence/apx-hoy-actualizado-escritorio-qa-2026-12-26.png',
    fullPage: true,
  })

  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await expect(page.getByRole('button', { name: 'Actualizar datos' })).toBeVisible()
  await page.screenshot({
    path: 'output/evidence/apx-hoy-actualizado-movil-qa-2026-12-26.png',
    fullPage: true,
  })
})

test('Hoy explains the eight-case preview and carries a search into the full dealer inbox', async ({
  page,
}) => {
  const json = (value: object) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(value),
  })
  const dealerB = '22222222-2222-4222-8222-222222222222'
  const now = new Date().toISOString()
  const searchedRequests: URL[] = []
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: {
          id: 'manager-qa',
          email: 'manager@qa.local',
          displayName: 'Gestor QA',
          accountType: 'user',
          dealerRole: 'manager',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: dealerB, name: 'Dealer B', role: 'manager' }] })),
  )
  await page.route('**/backend/auth/dashboard?**', (route) => {
    const isB = new URL(route.request().url()).searchParams.get('dealerId') === dealerB
    return route.fulfill(
      json({
        metrics: {
          unreadConversations: 0,
          pendingResponses: isB ? 10 : 0,
          newContacts: 0,
          activeOpportunities: 0,
          pipelineByCurrency: [],
        },
        attention: isB
          ? Array.from({ length: 8 }, (_, index) => ({
              id: `preview-${index}`,
              contactId: `contact-${index}`,
              name: `Prioridad QA ${index + 1}`,
              channel: 'whatsapp',
              lastActivity: now,
              waitingSince: now,
              lastInboundAt: now,
              assignedUserId: 'advisor-qa',
              assignedUserName: 'Asesor QA',
              summary: 'Caso de prueba',
            }))
          : [],
        activities: [],
      }),
    )
  })
  await page.route('**/backend/auth/conversations?**', (route) => {
    const url = new URL(route.request().url())
    searchedRequests.push(url)
    return route.fulfill(
      json({
        conversations:
          url.searchParams.get('dealerId') === dealerB && url.searchParams.get('search') === 'Zoe'
            ? [
                {
                  id: 'outside-preview',
                  dealerId: dealerB,
                  contactId: 'contact-zoe',
                  contactName: 'Zoe QA',
                  phone: null,
                  channel: 'whatsapp',
                  owner: null,
                  state: 'open',
                  lastActivity: now,
                  lastMessage: 'Consulta QA',
                  lastDirection: 'inbound',
                  assignedUserId: 'advisor-qa',
                  assignedUserName: 'Asesor QA',
                  isRead: true,
                },
              ]
            : [],
        total:
          url.searchParams.get('dealerId') === dealerB && url.searchParams.get('search') === 'Zoe'
            ? 1
            : 0,
        limit: 100,
        offset: 0,
      }),
    )
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('combobox', { name: 'Dealer del resumen' })).toHaveCount(0)
  await expect(page.locator('.lead-row')).toHaveCount(8)
  await expect(page.locator('.home-queue-scope')).toContainText('primeras 8 de 10')
  await page.screenshot({
    path: 'output/evidence/apx-hoy-ocho-pendientes-corregido-qa-2026-12-26.png',
    fullPage: true,
  })
  const rowLayout = await page.locator('.lead-row').evaluateAll((rows) =>
    rows.map((row) => {
      const bounds = row.getBoundingClientRect()
      const copy = row.querySelector('.lead-copy')?.getBoundingClientRect()
      return { top: bounds.top, bottom: bounds.bottom, copyBottom: copy?.bottom ?? bounds.bottom }
    }),
  )
  expect(
    rowLayout.every(
      (row, index) =>
        row.copyBottom <= row.bottom + 1 &&
        (index === rowLayout.length - 1 || row.bottom <= rowLayout[index + 1].top + 1),
    ),
  ).toBe(true)
  await page.locator('.lead-row').last().scrollIntoViewIfNeeded()
  await expect(page.locator('.lead-row').last()).toBeInViewport()
  await page.screenshot({
    path: 'output/evidence/apx-hoy-ocho-pendientes-desplazado-qa-2026-12-26.png',
    fullPage: true,
  })
  await page.getByRole('textbox', { name: 'Buscar en el CRM' }).fill('Zoe')
  await expect(page.getByRole('heading', { name: 'Coincidencias en este resumen' })).toBeVisible()
  await expect(page.getByText('Sin coincidencias en este resumen')).toBeVisible()
  await expect(page.locator('.lead-list')).toContainText('Busca en Bandeja')
  await page.screenshot({
    path: 'output/evidence/apx-hoy-busqueda-acotada-escritorio-qa-2026-12-26.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  expect(
    await page.locator('.sidebar').evaluate((element) => getComputedStyle(element).boxShadow),
  ).toBe('none')
  await page.screenshot({
    path: 'output/evidence/apx-hoy-busqueda-acotada-movil-qa-2026-12-26.png',
    fullPage: true,
  })
  await page.locator('.lead-list').getByRole('button', { name: 'Buscar en Bandeja' }).click()
  await expect(page.getByRole('heading', { name: 'Bandeja' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Buscar conversaciones' })).toHaveValue('Zoe')
  await expect(page.getByRole('combobox', { name: 'Dealer de la bandeja' })).toHaveCount(0)
  await expect(page.getByText('Zoe QA')).toBeVisible()
  expect(
    searchedRequests.some(
      (url) =>
        url.searchParams.get('dealerId') === dealerB && url.searchParams.get('search') === 'Zoe',
    ),
  ).toBe(true)
  await page.screenshot({
    path: 'output/evidence/apx-bandeja-busqueda-completa-movil-qa-2026-12-26.png',
    fullPage: true,
  })
})
