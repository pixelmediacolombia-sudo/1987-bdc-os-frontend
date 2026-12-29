import { expect, test } from './fixtures'

test('inbox finds unread conversation beyond the first hundred and resets pagination', async ({
  page,
}) => {
  const dealerId = '11111111-1111-4111-8111-111111111111'
  const rows = Array.from({ length: 101 }, (_, index) => ({
    id: `conversation-${index + 1}`,
    dealerId,
    contactId: `contact-${index + 1}`,
    contactName: `Cliente ${index + 1}`,
    phone: null,
    channel: 'whatsapp',
    owner: null,
    state: 'open',
    lastActivity: new Date(2026, 11, 18, 12, 0, 101 - index).toISOString(),
    lastMessage: 'Consulta de prueba',
    lastDirection: 'inbound',
    assignedUserId: null,
    assignedUserName: null,
    isRead: index !== 100,
  }))
  const queries: Array<{ offset: number; unreadOnly: boolean }> = []
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'advisor-qa',
          email: 'advisor@example.test',
          displayName: 'QA',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer QA' }] }),
    }),
  )
  await page.route('**/backend/auth/conversations?*', (route) => {
    const url = new URL(route.request().url())
    const offset = Number(url.searchParams.get('offset') ?? 0)
    const unreadOnly = url.searchParams.get('unreadOnly') === 'true'
    queries.push({ offset, unreadOnly })
    const filtered = rows.filter((row) => !unreadOnly || !row.isRead)
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        conversations: filtered.slice(offset, offset + 100),
        total: filtered.length,
        limit: 100,
        offset,
      }),
    })
  })
  await page.route('**/backend/auth/conversations/*?*', (route) => {
    const id = new URL(route.request().url()).pathname.split('/').at(-1)
    const row = rows.find((item) => item.id === id)
    if (route.request().method() !== 'PATCH' || !row) return route.fallback()
    const input = route.request().postDataJSON() as { isRead?: boolean }
    if (input.isRead !== undefined) row.isRead = input.isRead
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ conversation: row }),
    })
  })
  await page.goto('/')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Bandeja' }).click()
  await expect(page.locator('.inbox-conversation-card')).toHaveCount(100)
  await expect(page.getByText('100 mostradas · 101 conversaciones')).toBeVisible()
  await page.getByRole('button', { name: 'Cargar más conversaciones' }).click()
  await expect(page.locator('.inbox-conversation-card')).toHaveCount(101)
  await expect(page.getByText('Cliente 101', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'No leídas' }).click()
  await expect(page.locator('.inbox-conversation-card')).toHaveCount(1)
  await expect(page.getByText('Cliente 101', { exact: true })).toBeVisible()
  await expect(page.getByText('1 mostradas · 1 sin leer')).toBeVisible()
  await page.locator('.inbox-conversation-card').click()
  await page.getByRole('button', { name: 'Marcar leída' }).click()
  await expect(page.getByText('No hay conversaciones sin leer')).toBeVisible()
  await expect(page.getByText('0 mostradas · 0 sin leer')).toBeVisible()
  expect(queries.some((query) => query.offset === 100 && !query.unreadOnly)).toBe(true)
  expect(queries.some((query) => query.offset === 0 && query.unreadOnly)).toBe(true)
})
