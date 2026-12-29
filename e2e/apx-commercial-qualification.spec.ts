import { expect, test } from './fixtures'

test('PO-M02 reviews commercial evidence in the local desktop and mobile inbox', async ({
  page,
}, testInfo) => {
  const json = (body: object) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  })
  const dealerId = '11111111-1111-4111-8111-111111111111'
  const conversationId = '22222222-2222-4222-8222-222222222222'
  const contactId = '33333333-3333-4333-8333-333333333333'
  const sourceId = '44444444-4444-4444-8444-444444444444'
  const user = {
    id: '55555555-5555-4555-8555-555555555555',
    email: 'ana@qa.local',
    displayName: 'Ana QA',
    accountType: 'user',
    dealerRole: 'advisor',
  }
  let qualification: Record<string, unknown> | null = null
  let saved: Record<string, unknown> | null = null
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(json({ authenticated: true, user })),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: dealerId, name: 'Dealer QA', role: 'advisor' }] })),
  )
  await page.route('**/backend/auth/conversations/assignees?**', (route) =>
    route.fulfill(json({ assignees: [{ id: user.id, displayName: 'Ana QA' }] })),
  )
  await page.route('**/backend/auth/conversation-agents?**', (route) =>
    route.fulfill(
      json({
        agents: [
          {
            id: '66666666-6666-4666-8666-666666666666',
            dealerId,
            name: 'Asistente QA',
            instructions: 'Preparar borradores',
            model: 'gpt-6-luna',
            knowledgeBase: '',
            enabled: true,
            createdAt: '2026-12-22T12:00:00Z',
            updatedAt: '2026-12-22T12:00:00Z',
          },
        ],
      }),
    ),
  )
  await page.route('**/backend/auth/conversations?**', (route) =>
    route.fulfill(
      json({
        conversations: [
          {
            id: conversationId,
            dealerId,
            contactId,
            contactName: 'Comprador QA',
            phone: '+1 555 0134',
            channel: 'whatsapp',
            owner: null,
            state: 'open',
            lastActivity: '2026-12-22T14:40:00Z',
            lastMessage: 'Insisto a las 10:40',
            lastDirection: 'inbound',
            assignedUserId: user.id,
            assignedUserName: 'Ana QA',
            isRead: true,
          },
        ],
        total: 1,
        limit: 100,
        offset: 0,
      }),
    ),
  )
  await page.route('**/backend/auth/opportunities?**', (route) =>
    route.fulfill(
      json({
        opportunities: [
          {
            id: '77777777-7777-4777-8777-777777777777',
            dealerId,
            contactId,
            title: 'Mazda CX-5 QA',
            archivedAt: null,
          },
        ],
      }),
    ),
  )
  await page.route(
    `**/backend/auth/conversations/${conversationId}/commercial-signals?**`,
    (route) => route.fulfill(json({ signals: [] })),
  )
  await page.route(
    `**/backend/auth/conversations/${conversationId}/commercial-signals/compare?**`,
    (route) =>
      route.fulfill(
        json({
          signal: {
            id: '88888888-8888-4888-8888-888888888888',
            opportunityId: '77777777-7777-4777-8777-777777777777',
            status: 'pending',
            reasonCode: 'consent_unconfirmed',
            ruleVersion: 'commercial_signal_v1',
            sourceMessageId: sourceId,
            touchpointId: null,
            qualificationRevision: 1,
            comparedAt: '2026-12-22T14:43:00Z',
          },
          replayed: false,
          deliveryEnabled: false,
        }),
      ),
  )
  await page.route(`**/backend/auth/contacts/${contactId}?**`, (route) =>
    route.fulfill(
      json({
        contact: {
          id: contactId,
          dealerId,
          displayName: 'Comprador QA',
          phone: '+1 555 0134',
          email: null,
          conversations: [
            {
              id: conversationId,
              channel: 'whatsapp',
              owner: null,
              state: 'open',
              lastActivity: '2026-12-22T14:40:00Z',
              messages: [
                {
                  id: sourceId,
                  direction: 'inbound',
                  senderType: 'client',
                  content: 'Insisto a las 10:40',
                  status: 'received',
                  createdAt: '2026-12-22T14:40:00Z',
                },
              ],
            },
          ],
          activities: [],
        },
      }),
    ),
  )
  await page.route(
    `**/backend/auth/conversations/${conversationId}/commercial-qualification?**`,
    (route) => {
      if (route.request().method() === 'PATCH') {
        saved = route.request().postDataJSON() as Record<string, unknown>
        qualification = {
          ...saved,
          status: 'high_potential',
          reasonCode: 'awaiting_bdc_review',
          ruleVersion: 'commercial_qualification_v1',
          policyVersion: 'shared_dealer_v1',
          contactReachable: true,
          bdcReviewedBy: null,
          revision: 1,
          updatedAt: '2026-12-22T14:42:00Z',
        }
        return route.fulfill(json({ qualification, replayed: false }))
      }
      return route.fulfill(
        json({
          qualification,
          policy: { version: 'shared_dealer_v1', requireBdcReview: true },
          contactReachable: true,
          history: [],
        }),
      )
    },
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Bandeja' }).click()
  await expect(page.getByRole('complementary', { name: 'Lista de conversaciones' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Detalle de conversación' })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('inbox-full-list-desktop.png') })
  await page.getByRole('button', { name: /Comprador QA/ }).click()
  await expect(page.getByRole('complementary', { name: 'Lista de conversaciones' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Regresar a la bandeja' })).toBeVisible()
  const detailWidth = await page
    .getByRole('region', { name: 'Detalle de conversación' })
    .evaluate((element) => element.getBoundingClientRect().width)
  const workspaceWidth = await page
    .locator('.inbox-workspace')
    .evaluate((element) => element.getBoundingClientRect().width)
  expect(workspaceWidth - detailWidth).toBeLessThan(4)
  const composer = await page.getByRole('textbox', { name: 'Escribe tu mensaje' }).boundingBox()
  const workspace = await page.locator('.inbox-workspace').boundingBox()
  expect(composer).not.toBeNull()
  expect(workspace).not.toBeNull()
  expect(composer!.width).toBeLessThanOrEqual(962)
  expect(
    Math.abs(composer!.x + composer!.width / 2 - (workspace!.x + workspace!.width / 2)),
  ).toBeLessThan(2)
  await page.screenshot({ path: testInfo.outputPath('conversation-full-desktop.png') })
  await page.setViewportSize({ width: 1900, height: 870 })
  const replyBounds = await page.locator('.inbox-reply-area').boundingBox()
  const compactWorkspace = await page.locator('.inbox-workspace').boundingBox()
  expect(replyBounds).not.toBeNull()
  expect(compactWorkspace).not.toBeNull()
  expect(replyBounds!.y + replyBounds!.height).toBeLessThanOrEqual(
    compactWorkspace!.y + compactWorkspace!.height - 1,
  )
  await page.screenshot({ path: testInfo.outputPath('conversation-compact-desktop.png') })
  await page.setViewportSize({ width: 1520, height: 696 })
  await expect(page.getByRole('button', { name: 'Crear borrador con IA' })).toBeVisible()
  const shorterWorkspace = await page.locator('.inbox-workspace').boundingBox()
  const sendButton = await page.getByRole('button', { name: 'Enviar mensaje' }).boundingBox()
  const messageArea = await page.locator('.inbox-thread-messages').boundingBox()
  const firstMessage = await page
    .locator('.inbox-thread-messages .inbox-message')
    .first()
    .boundingBox()
  expect(shorterWorkspace).not.toBeNull()
  expect(sendButton).not.toBeNull()
  expect(messageArea).not.toBeNull()
  expect(firstMessage).not.toBeNull()
  expect(sendButton!.y + sendButton!.height).toBeLessThanOrEqual(
    shorterWorkspace!.y + shorterWorkspace!.height - 8,
  )
  expect(firstMessage!.y + firstMessage!.height).toBeLessThanOrEqual(
    messageArea!.y + messageArea!.height - 8,
  )
  await page.screenshot({ path: testInfo.outputPath('conversation-short-desktop.png') })
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(page.getByText('Aún sin clasificar')).toBeVisible()
  await page.getByRole('button', { name: 'Revisar caso' }).click()
  const panel = page.getByRole('dialog', { name: 'Calificación comercial' })
  const modalCenter = await panel.evaluate((element) => {
    const bounds = element.getBoundingClientRect()
    return bounds.left + bounds.width / 2
  })
  expect(Math.abs(modalCenter - 720)).toBeLessThan(2)
  const modalCenterY = await panel.evaluate((element) => {
    const bounds = element.getBoundingClientRect()
    return bounds.top + bounds.height / 2
  })
  expect(Math.abs(modalCenterY - 450)).toBeLessThan(2)
  await panel.getByLabel('Petición concreta').fill('Busca Mazda CX-5')
  await panel.getByLabel('Plazo de compra').selectOption('this_month')
  await panel.getByLabel('Intención de compra confirmada').check()
  await panel.getByRole('button', { name: 'Guardar calificación' }).click()
  await expect(panel.getByText('Alto potencial')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Guardar calificación' })).toBeEnabled()
  expect(saved).toMatchObject({
    sourceMessageId: sourceId,
    specificRequest: 'Busca Mazda CX-5',
    purchaseWindow: 'this_month',
    intentConfirmed: true,
    bdcReviewed: false,
  })
  await panel.getByText('Revisar señal comercial por oportunidad').click()
  await expect(panel.getByText('Mazda CX-5 QA')).toBeVisible()
  await panel.getByRole('button', { name: 'Comparar', exact: true }).click()
  await expect(panel.getByText('Pendiente · Falta confirmar el consentimiento')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('commercial-signal-comparison-desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({ path: testInfo.outputPath('commercial-signal-comparison-mobile.png') })
  await page.setViewportSize({ width: 1440, height: 900 })
  await panel.getByText('Revisar señal comercial por oportunidad').click()
  await page.screenshot({
    path: testInfo.outputPath('commercial-qualification-desktop.png'),
    fullPage: true,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(panel).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({ path: testInfo.outputPath('commercial-qualification-mobile.png') })
  await panel.getByRole('button', { name: 'Cerrar calificación comercial' }).click()
  await page.screenshot({ path: testInfo.outputPath('conversation-full-mobile.png') })
  await page.getByRole('button', { name: 'Regresar a la bandeja' }).click()
  await expect(page.getByRole('complementary', { name: 'Lista de conversaciones' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Detalle de conversación' })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('inbox-full-list-mobile.png') })
  await page.route(
    `**/backend/auth/conversations/${conversationId}/commercial-signals?**`,
    (route) =>
      route.fulfill(
        json({
          signals: [
            {
              id: '88888888-8888-4888-8888-888888888888',
              opportunityId: '77777777-7777-4777-8777-777777777777',
              status: 'sent',
              reasonCode: 'eligible_for_comparison',
              ruleVersion: 'commercial_signal_v1',
              sourceMessageId: sourceId,
              touchpointId: null,
              qualificationRevision: 1,
              comparedAt: '2026-12-22T14:43:00Z',
              emitter: 'hgs_direct',
              routeVersion: 1,
              deliveryError: null,
              providerAckId: 'qa-meta-ack',
            },
          ],
        }),
      ),
  )
  await page.getByRole('button', { name: /Comprador QA/ }).click()
  await page.getByRole('button', { name: 'Revisar caso' }).click()
  const reopened = page.getByRole('dialog', { name: 'Calificación comercial' })
  await reopened.getByText('Revisar señal comercial por oportunidad').click()
  await expect(
    reopened.getByText('Acuse técnico de Meta · Condiciones verificadas para comparación'),
  ).toBeVisible()
  await expect(reopened.getByText('Acuse técnico recibido · ID qa-meta-ack')).toBeVisible()
  await expect(reopened.getByText('Emisor: HGS directo · v1')).toBeVisible()
})
