import { expect, test } from './fixtures'

test('dealer manager reviews click B in settings on desktop and mobile', async ({
  page,
}, testInfo) => {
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
          id: 'm01-manager',
          email: 'manager@qa.local',
          displayName: 'Gestor QA',
          accountType: 'user',
          dealerRole: 'manager',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: 'm01-dealer', name: 'Dealer QA', role: 'manager' }] })),
  )
  await page.route('**/backend/auth/dealer/profile?**', (route) =>
    route.fulfill(
      json({
        profile: {
          dealerId: 'm01-dealer',
          email: '',
          phone: '',
          address: '',
          countryCode: '',
          website: '',
          timezone: 'America/Bogota',
          currency: 'USD',
          language: 'es',
          metaOauthConfigured: false,
          metaConnected: false,
          metaConnectionStatus: 'disabled',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/commercial-signal-routes?**', (route) =>
    route.fulfill(json({ routes: [], deliveryEnabled: false })),
  )
  let resolved: Record<string, unknown> | undefined
  await page.route('**/backend/auth/dealers/m01-dealer/attribution/reviews**', (route) => {
    if (route.request().method() === 'POST') {
      resolved = route.request().postDataJSON() as Record<string, unknown>
      return route.fulfill(json({ status: 'pending' }))
    }
    return route.fulfill(
      json({
        reviews: resolved
          ? []
          : [
              {
                id: 'review-m01',
                eventId: 'event-qa-018',
                contactId: 'contact-qa-018',
                contactName: 'Comprador QA-018',
                reason: 'source_ambiguous',
                createdAt: '2026-12-22T15:00:00Z',
                candidates: [
                  {
                    id: 'touchpoint-B',
                    contactId: 'contact-qa-018',
                    providerMessageId: 'message-B',
                    adId: 'ad-B',
                    campaignId: 'campaign-B',
                    occurredAt: '2026-12-22T14:00:00Z',
                    recordedAt: '2026-12-22T14:00:00Z',
                  },
                ],
                messages: [
                  {
                    id: 'message-organic',
                    contactId: 'contact-qa-018',
                    externalId: 'organic-message',
                    createdAt: '2026-12-22T14:30:00Z',
                    hasAttribution: false,
                  },
                ],
              },
            ],
      }),
    )
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Perfil de Gestor QA' }).click()
  await page
    .getByRole('navigation', { name: 'Secciones de configuración' })
    .getByRole('button', { name: 'Conexión con Meta' })
    .click()
  const panel = page.getByRole('region', { name: 'Revisiones de origen' })
  await expect(panel).toBeVisible()
  await expect(panel.getByText('Comprador QA-018')).toBeVisible()
  await expect(panel.getByText('Más de un mensaje coincide')).toBeVisible()
  await page.screenshot({
    path: testInfo.outputPath('attribution-review-desktop.png'),
    fullPage: true,
  })

  await page.setViewportSize({ width: 390, height: 844 })
  await expect(panel).toBeVisible()
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({
    path: testInfo.outputPath('attribution-review-mobile.png'),
    fullPage: true,
  })

  await panel.getByLabel('Interacción de origen').selectOption('click:touchpoint-B')
  await panel.getByLabel('Motivo de la decisión').fill('Verifiqué el mensaje B y el anuncio B.')
  await panel.getByRole('button', { name: 'Confirmar origen' }).click()
  await expect(panel.getByText('No hay señales pendientes de revisión.')).toBeVisible()
  expect(resolved).toEqual({
    decision: 'click',
    touchpointId: 'touchpoint-B',
    note: 'Verifiqué el mensaje B y el anuncio B.',
  })
})
