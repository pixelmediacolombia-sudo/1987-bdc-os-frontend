import { expect, test } from './fixtures'

test('QA-018 SofIA proposes verified alternatives, advisor reviews and sends with current proof', async ({
  page,
}, testInfo) => {
  const json = (body: object, status = 200) => ({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  })
  const dealerId = '11111111-1111-4111-8111-111111111111'
  const conversationId = '22222222-2222-4222-8222-222222222222'
  const contactId = '33333333-3333-4333-8333-333333333333'
  const userId = '55555555-5555-4555-8555-555555555555'
  const now = new Date().toISOString()
  const makeUnit = (vin: string, make: string, model: string, priceCents: number) => ({
    vin,
    branchCode: 'QA',
    stockNumber: vin,
    year: 2024,
    make,
    model,
    trim: null,
    condition: 'used',
    priceCents,
    currency: 'USD',
    mileage: 15000,
    promotionalTerms: null,
    listingUrl: null,
    photoUrls: [],
    sourceUpdatedAt: now,
    lastConfirmedAt: now,
    proof: { vin, sourceId: 'qa', priceCents, currency: 'USD', rowVersion: 1 },
  })
  const cx5 = makeUnit('1HGCM82633A004352', 'Mazda', 'CX-5', 2100000)
  const crv = makeUnit('5FNYF4H91CB041770', 'Honda', 'CR-V', 2150000)
  let stale = false
  const sent: Array<Record<string, unknown>> = []
  const recordedDemand: Array<Record<string, unknown>> = []
  const messages = [
    {
      id: '44444444-4444-4444-8444-444444444444',
      direction: 'inbound',
      senderType: 'contact',
      content:
        'Busco una RAV4. Inicial: 1500. También acepto Mazda CX-5 o Honda CR-V. Mi presupuesto total es de 22,000 USD.',
      status: 'received',
      createdAt: now,
    },
  ]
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
  await page.route('**/backend/auth/conversations/assignees?**', (route) =>
    route.fulfill(json({ assignees: [{ id: userId, displayName: 'Ana QA' }] })),
  )
  await page.route('**/backend/auth/conversation-agents?**', (route) =>
    route.fulfill(
      json({
        agents: [
          {
            id: '77777777-7777-4777-8777-777777777777',
            name: 'SofIA QA',
            model: 'gpt-6-luna',
            instructions: '',
            knowledgeBase: '',
            enabled: true,
            createdAt: now,
            updatedAt: now,
          },
        ],
      }),
    ),
  )
  await page.route('**/backend/auth/conversation-agents/*/draft', (route) => {
    const request = route.request().postDataJSON() as Record<string, unknown>
    expect(request.confirmExternalProcessing).toBe(true)
    expect(request.inventoryProposal).toMatchObject({
      requested: 'RAV4',
      alternatives: ['Mazda CX-5', 'Honda CR-V'],
      budgetUsd: 22000,
    })
    return route.fulfill(
      json({
        options: [
          { unit: cx5, reason: 'alternativa' },
          { unit: crv, reason: 'alternativa' },
        ],
        model: 'gpt-6-luna',
      }),
    )
  })
  await page.route('**/backend/auth/conversations?**', (route) =>
    route.fulfill(
      json({
        conversations: [
          {
            id: conversationId,
            dealerId,
            contactId,
            contactName: 'Comprador QA',
            phone: '+1 555 0123',
            channel: 'whatsapp',
            owner: null,
            state: 'open',
            lastActivity: now,
            lastMessage: messages[0].content,
            lastDirection: 'inbound',
            assignedUserId: userId,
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
  await page.route(`**/backend/auth/contacts/${contactId}?**`, (route) =>
    route.fulfill(
      json({
        contact: {
          id: contactId,
          dealerId,
          displayName: 'Comprador QA',
          phone: '+1 555 0123',
          email: null,
          conversations: [
            {
              id: conversationId,
              channel: 'whatsapp',
              owner: null,
              state: 'open',
              lastActivity: now,
              messages,
            },
          ],
          activities: [],
        },
      }),
    ),
  )
  await page.route('**/backend/auth/inventory/available?**', (route) =>
    route.fulfill(
      json({
        items: [cx5, crv],
        sources: [{ sourceId: 'qa', status: 'active', lastConfirmedAt: now }],
        confirmationLimitMinutes: 30,
      }),
    ),
  )
  await page.route('**/backend/auth/inventory/revalidate?**', (route) =>
    route.fulfill(json({ check: { valid: true, reasonCode: 'verified' } })),
  )
  await page.route('**/backend/auth/inventory/demand', (route) => {
    recordedDemand.push(route.request().postDataJSON() as Record<string, unknown>)
    return route.fulfill(json({ kind: 'recorded', id: 'demand-qa' }))
  })
  await page.route(`**/backend/auth/conversations/${conversationId}/messages?**`, (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>
    sent.push(body)
    if (stale)
      return route.fulfill(
        json(
          {
            error: 'La unidad cambió o no tiene disponibilidad verificada.',
            reasonCode: 'price_changed',
          },
          409,
        ),
      )
    const message = {
      id: '66666666-6666-4666-8666-666666666666',
      direction: 'outbound',
      senderType: 'agent',
      senderName: 'Ana QA',
      content: body.content,
      status: 'sent',
      createdAt: now,
    }
    return route.fulfill(json({ message, replayed: false }, 201))
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Bandeja' }).click()
  await page.getByRole('button', { name: /Comprador QA/ }).click()
  await page.getByRole('button', { name: 'Proponer vehículos' }).click()
  await expect(
    page.getByRole('dialog', { name: 'Buscar opciones para el comprador' }),
  ).toBeVisible()
  await expect(page.getByRole('spinbutton', { name: 'Presupuesto total en USD' })).toHaveValue(
    '22000',
  )
  await page.screenshot({
    path: testInfo.outputPath('proposal-criteria-desktop.png'),
    fullPage: true,
  })
  await page.getByRole('checkbox', { name: /Confirmo enviar el contexto/ }).check()
  await page.screenshot({ path: testInfo.outputPath('proposal-consent-desktop.png') })
  await page.getByRole('button', { name: 'Generar propuesta con SofIA' }).click()
  await expect(page.getByRole('button', { name: 'Preparar respuesta' })).toHaveCount(2)
  await expect(page.getByRole('dialog', { name: 'Opciones para revisar' })).toBeVisible()
  expect(recordedDemand).toMatchObject([
    { dealerId, conversationId, requested: 'RAV4', optionVins: [cx5.vin, crv.vin] },
  ])
  await expect(page.getByText(/Busco una RAV4/)).toBeVisible()
  const optionButtons = page.getByRole('button', { name: 'Preparar respuesta' })
  await optionButtons.first().hover()
  const buttonColors = await optionButtons.evaluateAll((buttons) =>
    buttons.map((button) => getComputedStyle(button).backgroundColor),
  )
  expect(buttonColors[0]).toBe(buttonColors[1])
  await page.screenshot({ path: testInfo.outputPath('proposal-options-desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  const mobileDialog = await page
    .getByRole('dialog', { name: 'Opciones para revisar' })
    .boundingBox()
  expect(mobileDialog).not.toBeNull()
  expect(mobileDialog!.x).toBeGreaterThanOrEqual(0)
  expect(mobileDialog!.x + mobileDialog!.width).toBeLessThanOrEqual(390)
  await page.screenshot({ path: testInfo.outputPath('proposal-options-mobile.png') })
  await page.setViewportSize({ width: 1440, height: 900 })
  expect(sent).toHaveLength(0)
  await expect(page.locator('.inventory-proposal article').filter({ hasText: 'RAV4' })).toHaveCount(
    0,
  )
  await page.getByRole('button', { name: 'Preparar respuesta' }).first().click()
  await expect(page.getByText(/Propuesta vinculada al VIN/)).toContainText(cx5.vin)
  await expect(page.getByRole('button', { name: 'Enviar mensaje' })).toBeInViewport()
  await page.screenshot({
    path: testInfo.outputPath('proposal-review-desktop.png'),
    fullPage: true,
  })
  stale = true
  await page.getByRole('button', { name: 'Enviar mensaje' }).click()
  await expect(page.getByRole('alert')).toContainText('La unidad cambió')
  expect(sent[0]).toMatchObject({ inventoryProof: cx5.proof })
  await expect(page.getByText('Propuesta vinculada al VIN', { exact: false })).toBeVisible()
  stale = false
  await page.getByRole('button', { name: 'Reintentar envío' }).click()
  await expect(page.getByText('Mensaje enviado.')).toBeVisible()
  expect(sent[1]).toMatchObject({
    inventoryProof: cx5.proof,
    clientMessageId: sent[0].clientMessageId,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({ path: testInfo.outputPath('proposal-review-mobile.png'), fullPage: true })
})
