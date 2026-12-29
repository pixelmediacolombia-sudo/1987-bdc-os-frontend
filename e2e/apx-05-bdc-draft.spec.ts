import { expect, test } from './fixtures'

test('APX-05 keeps the QA-018 history, filters and editable SofIA draft without automatic send', async ({
  page,
}) => {
  const json = (body: object) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  })
  const dealerId = '11111111-1111-4111-8111-111111111111'
  const qaConversationId = '22222222-2222-4222-8222-222222222222'
  const otherConversationId = '33333333-3333-4333-8333-333333333333'
  const qaContactId = '44444444-4444-4444-8444-444444444444'
  const otherContactId = '55555555-5555-4555-8555-555555555555'
  const agentId = '66666666-6666-4666-8666-666666666666'
  const userId = '77777777-7777-4777-8777-777777777777'
  const now = new Date().toISOString()
  const conversations = [
    {
      id: qaConversationId,
      dealerId,
      contactId: qaContactId,
      contactName: 'Comprador QA-018',
      phone: null,
      channel: 'whatsapp',
      owner: null,
      state: 'open',
      lastActivity: now,
      lastMessage: 'Insistencia QA-018',
      lastDirection: 'inbound',
      assignedUserId: userId,
      assignedUserName: 'Ana QA',
      isRead: true,
    },
    {
      id: otherConversationId,
      dealerId,
      contactId: otherContactId,
      contactName: 'Otra conversación QA',
      phone: null,
      channel: 'messenger',
      owner: null,
      state: 'open',
      lastActivity: now,
      lastMessage: 'Consulta Messenger',
      lastDirection: 'inbound',
      assignedUserId: userId,
      assignedUserName: 'Ana QA',
      isRead: false,
    },
  ]
  const messages = (conversationId: string) =>
    conversationId === qaConversationId
      ? [
          {
            id: 'first',
            direction: 'inbound',
            senderType: 'client',
            content: 'Pregunta inicial QA-018',
            status: 'received',
            createdAt: '2026-12-26T15:00:00Z',
          },
          {
            id: 'reminder',
            direction: 'inbound',
            senderType: 'client',
            content: 'Insistencia QA-018',
            status: 'received',
            createdAt: '2026-12-26T15:40:00Z',
          },
        ]
      : [
          {
            id: 'other',
            direction: 'inbound',
            senderType: 'client',
            content: 'Consulta Messenger',
            status: 'received',
            createdAt: now,
          },
        ]
  let draftCalls = 0
  let sendCalls = 0

  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: {
          id: userId,
          email: 'ana@qa.local',
          displayName: 'Ana QA',
          accountType: 'user',
          dealerRole: 'advisor',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: dealerId, name: 'Dealer QA', role: 'advisor' }] })),
  )
  await page.route('**/backend/auth/conversations?**', (route) => {
    const params = new URL(route.request().url()).searchParams
    const filtered = conversations.filter(
      (item) =>
        (!params.get('channel') || item.channel === params.get('channel')) &&
        (!params.get('search') ||
          item.contactName.toLowerCase().includes(params.get('search')!.toLowerCase())) &&
        (params.get('unreadOnly') !== 'true' || !item.isRead),
    )
    return route.fulfill(
      json({ conversations: filtered, total: filtered.length, limit: 100, offset: 0 }),
    )
  })
  await page.route('**/backend/auth/conversations/assignees?**', (route) =>
    route.fulfill(json({ assignees: [{ id: userId, displayName: 'Ana QA' }] })),
  )
  await page.route('**/backend/auth/conversation-agents?**', (route) =>
    route.fulfill(
      json({
        agents: [
          {
            id: agentId,
            dealerId,
            name: 'SofIA QA',
            model: 'qa-model',
            enabled: true,
            instructions: '',
            knowledgeBase: '',
            createdAt: now,
            updatedAt: now,
          },
        ],
      }),
    ),
  )
  await page.route('**/backend/auth/conversation-agents/*/draft', (route) => {
    draftCalls += 1
    expect(route.request().postDataJSON()).toMatchObject({
      dealerId,
      conversationId: qaConversationId,
      confirmExternalProcessing: true,
    })
    return route.fulfill(
      json({ draft: 'Borrador QA-018 para revisión humana.', model: 'qa-model' }),
    )
  })
  await page.route('**/backend/auth/contacts/*?**', (route) => {
    const isQa = route.request().url().includes(qaContactId)
    const item = conversations[isQa ? 0 : 1]
    return route.fulfill(
      json({
        contact: {
          id: item.contactId,
          dealerId,
          displayName: item.contactName,
          phone: null,
          conversations: [
            {
              id: item.id,
              channel: item.channel,
              owner: null,
              state: 'open',
              lastActivity: now,
              messages: messages(item.id),
            },
          ],
          activities: [],
        },
      }),
    )
  })
  await page.route('**/backend/auth/conversations/*/commercial-qualification?**', (route) =>
    route.fulfill(
      json({
        qualification: null,
        history: [],
        policy: { version: 'shared_dealer_v1', requireBdcReview: false },
        contactReachable: true,
      }),
    ),
  )
  await page.route('**/backend/auth/conversations/*/messages?**', (route) => {
    sendCalls += 1
    return route.fulfill(json({ error: 'La prueba no debe enviar mensajes.' }))
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page
    .getByRole('navigation', { name: 'Navegación principal' })
    .getByRole('button', { name: 'Bandeja' })
    .click()
  await expect(page.getByRole('complementary', { name: 'Lista de conversaciones' })).toBeVisible()
  await page.getByRole('button', { name: /Comprador QA-018/ }).click()
  await expect(page.getByText('Pregunta inicial QA-018')).toBeVisible()
  await expect(page.getByText('Insistencia QA-018')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Escribe tu mensaje' })).toBeEditable()
  await page.getByRole('button', { name: 'Crear borrador con IA' }).click()
  const dialog = page.getByRole('dialog', { name: 'Crear borrador con IA' })
  await expect(dialog.getByRole('button', { name: 'Generar borrador' })).toBeDisabled()
  await dialog.getByRole('checkbox', { name: /Confirmo que quiero enviar este contexto/ }).check()
  await dialog.getByRole('button', { name: 'Generar borrador' }).click()
  const editor = page.getByRole('textbox', { name: 'Escribe tu mensaje' })
  await expect(editor).toHaveValue('Borrador QA-018 para revisión humana.')
  expect(draftCalls).toBe(1)
  expect(sendCalls).toBe(0)
  await editor.fill('Respuesta editada por Ana QA; pendiente de envío manual.')
  await expect(page.getByRole('button', { name: 'Enviar mensaje' })).toBeEnabled()
  expect(sendCalls).toBe(0)
  await page.screenshot({
    path: 'output/evidence/apx-05-qa018-borrador-escritorio-qa-2026-12-26.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await expect(editor).toHaveValue('Respuesta editada por Ana QA; pendiente de envío manual.')
  await page.screenshot({
    path: 'output/evidence/apx-05-qa018-borrador-movil-qa-2026-12-26.png',
    fullPage: true,
  })
  await page.getByRole('button', { name: 'Regresar a la bandeja' }).click()
  await page.getByRole('combobox', { name: 'Filtrar por canal' }).selectOption('messenger')
  await expect(page.getByRole('button', { name: /Otra conversación QA/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Comprador QA-018/ })).toHaveCount(0)
  await page.getByRole('button', { name: /Otra conversación QA/ }).click()
  await expect(page.getByText('Consulta Messenger', { exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Escribe tu mensaje' })).toHaveValue('')
  expect(sendCalls).toBe(0)
})
