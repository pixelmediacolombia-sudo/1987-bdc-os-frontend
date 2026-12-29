import { expect, test } from './fixtures'

test('CRM-07 requires consent, keeps provider failures in the modal, and prepares an unsent draft', async ({
  page,
}) => {
  const dealerId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const contactId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
  const conversationId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
  const agentId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  const agent = {
    id: agentId,
    dealerId,
    name: 'Agente CRM-07 E2E',
    instructions: 'Responde breve y pregunta si falta información.',
    model: 'gpt-6-luna',
    knowledgeBase: 'Horario de prueba: lunes a viernes de 9:00 a 17:00.',
    enabled: true,
    createdAt: '2026-12-03T12:00:00.000Z',
    updatedAt: '2026-12-03T12:00:00.000Z',
  }
  let draftRequests = 0
  let messageSends = 0

  await page.route('**/backend/auth/notifications', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ notifications: [] }),
    }),
  )
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'dealer-user-crm07-e2e',
          email: 'qa@dealer.example',
          displayName: 'Asesor E2E',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer CRM-07 E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/dashboard**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        metrics: {
          unreadConversations: 1,
          newContacts: 1,
          activeOpportunities: 0,
          pipelineValueCents: '0',
        },
        attention: [],
        activities: [],
      }),
    }),
  )
  await page.route('**/backend/auth/conversation-agents/models**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ models: ['gpt-6-luna'], providerConfigured: true }),
    }),
  )
  await page.route('**/backend/auth/conversation-agents?**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ agents: [agent] }),
    }),
  )
  await page.route(`**/backend/auth/conversation-agents/${agentId}/draft`, async (route) => {
    draftRequests += 1
    if (draftRequests === 1)
      return route.fulfill({
        status: 502,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'OpenAI no pudo generar el borrador. Inténtalo de nuevo.' }),
      })
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        draft:
          'El horario de prueba es de lunes a viernes, de 9:00 a 17:00. ¿Qué día te gustaría venir?',
        model: 'gpt-6-luna',
      }),
    })
  })
  await page.route('**/backend/auth/conversations**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.pathname.endsWith('/assignees'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ assignees: [] }),
      })
    if (request.method() === 'POST') {
      messageSends += 1
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ message: {}, replayed: false }),
      })
    }
    if (request.method() === 'GET' && url.pathname.endsWith('/conversations'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          conversations: [
            {
              id: conversationId,
              dealerId,
              contactId,
              contactName: 'Contacto sintético CRM-07',
              phone: null,
              channel: 'whatsapp',
              owner: null,
              state: 'open',
              lastActivity: '2026-12-03T12:00:00.000Z',
              lastMessage: '¿Cuál es el horario de prueba?',
              lastDirection: 'inbound',
              assignedUserId: null,
              assignedUserName: null,
              isRead: false,
            },
          ],
          total: 1,
          limit: 100,
          offset: 0,
        }),
      })
    return route.fallback()
  })
  await page.route(`**/backend/auth/contacts/${contactId}?*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        contact: {
          id: contactId,
          dealerId,
          providerContactId: 'manual:crm07-e2e',
          displayName: 'Contacto sintético CRM-07',
          source: 'manual',
          phone: null,
          email: null,
          preferredLanguage: 'es',
          consentState: 'unknown',
          createdAt: '2026-12-03T12:00:00.000Z',
          updatedAt: '2026-12-03T12:00:00.000Z',
          activities: [],
          conversations: [
            {
              id: conversationId,
              channel: 'whatsapp',
              owner: null,
              state: 'open',
              lastActivity: '2026-12-03T12:00:00.000Z',
              messages: [
                {
                  id: 'message-crm07-e2e',
                  direction: 'inbound',
                  senderType: 'contact',
                  content: '¿Cuál es el horario de prueba?',
                  status: 'received',
                  createdAt: '2026-12-03T12:00:00.000Z',
                },
              ],
            },
          ],
        },
      }),
    }),
  )

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
  await page.getByRole('button', { name: 'Bandeja', exact: true }).click()
  await page.getByRole('button', { name: /Contacto sintético CRM-07/ }).click()
  await page.getByRole('button', { name: 'Crear borrador con IA' }).click()

  const dialog = page.getByRole('dialog', { name: 'Crear borrador con IA' })
  const consent = dialog.getByRole('checkbox')
  await expect(consent).not.toBeChecked()
  await expect(dialog.getByRole('button', { name: 'Generar borrador' })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Cancelar' }).click()
  await expect.poll(() => draftRequests).toBe(0)

  await page.getByRole('button', { name: 'Crear borrador con IA' }).click()
  const retryDialog = page.getByRole('dialog', { name: 'Crear borrador con IA' })
  await retryDialog.getByRole('checkbox').check()
  await retryDialog.getByRole('button', { name: 'Generar borrador' }).click()
  await expect(retryDialog.getByRole('alert')).toContainText('OpenAI no pudo generar el borrador')
  await expect(retryDialog).toBeVisible()
  await expect(page.getByLabel('Escribe tu mensaje')).toHaveValue('')
  await expect(page.getByRole('button', { name: 'Enviar mensaje' })).toBeDisabled()

  await retryDialog.getByRole('button', { name: 'Generar borrador' }).click()
  await expect(retryDialog).toHaveCount(0)
  await expect(page.getByLabel('Escribe tu mensaje')).toHaveValue(/El horario de prueba/)
  await expect(page.locator('.inbox-reply-success')).toContainText(
    'Agente CRM-07 E2E preparó un borrador',
  )
  expect(draftRequests).toBe(2)
  expect(messageSends).toBe(0)
})
