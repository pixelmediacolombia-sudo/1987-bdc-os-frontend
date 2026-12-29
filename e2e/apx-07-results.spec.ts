import { expect, test } from './fixtures'

const json = (body: object, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
})
const dealerA = '11111111-1111-4111-8111-111111111111'

test('APX-07 Resultados shows provenance, pending evidence and recovers and filters within its single dealer', async ({
  page,
}) => {
  let state: 'ready' | 'error' | 'empty' = 'ready'
  let delayB = false
  let finishB!: () => void
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: {
          id: 'apx07-qa-user',
          email: 'apx07@example.test',
          displayName: 'Gestor APX07 QA',
          accountType: 'user',
          dealerRole: 'manager',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(
      json({ dealers: [{ id: dealerA, name: 'Dealer A · datos QA', role: 'manager' }] }),
    ),
  )
  await page.route('**/backend/auth/reports/*?**', async (route) => {
    const url = new URL(route.request().url())
    const dealerId = url.searchParams.get('dealerId')!
    const empty = state === 'empty'
    const period = {
      from: url.searchParams.get('from'),
      to: url.searchParams.get('to'),
      timeZone: 'America/Bogota',
      previousFrom: '2026-11-01',
      previousTo: '2026-11-30',
    }
    const filters = { dealerId, channel: '', assignedUserId: '' }
    if (empty && delayB && url.pathname.endsWith('/contacts'))
      await new Promise<void>((resolve) => {
        finishB = resolve
      })
    if (state === 'error')
      return route.fulfill(json({ error: 'Fuente QA temporalmente no disponible.' }, 503))
    if (url.pathname.endsWith('/contacts'))
      return route.fulfill(
        json({
          generatedAt: '2026-12-28T16:00:00Z',
          period,
          filters,
          summary: {
            newContacts: empty ? 0 : 1,
            previousPeriodContacts: 0,
            withConversation: empty ? 0 : 1,
            reachable: empty ? 0 : 1,
            consentGranted: 0,
            consentDenied: 0,
            consentUnknown: empty ? 0 : 1,
          },
          daily: empty ? [] : [{ date: period.to, contacts: 1 }],
          channels: empty ? [] : [{ channel: 'whatsapp', contacts: 1 }],
          sources: [
            { source: 'manual', contacts: 0 },
            { source: 'meta', contacts: empty ? 0 : 1 },
          ],
          consent: [
            { state: 'granted', contacts: 0 },
            { state: 'unknown', contacts: empty ? 0 : 1 },
            { state: 'denied', contacts: 0 },
          ],
          assignees: [],
          recentContacts: empty
            ? []
            : [
                {
                  id: 'qa018',
                  name: 'QA-018 · contacto sintético',
                  source: 'meta',
                  consentState: 'unknown',
                  createdAt: '2026-12-28T15:00:00Z',
                  channels: ['whatsapp'],
                },
              ],
        }),
      )
    return route.fulfill(
      json({
        cutoffAt: '2026-12-28T15:00:00Z',
        period,
        filters,
        summary: {
          messages: empty ? 0 : 3,
          uniqueChats: empty ? 0 : 1,
          qualifiedContacts: empty ? 0 : 1,
          linkedAppointments: empty ? 0 : 1,
        },
        cohorts: empty
          ? []
          : [
              {
                weekStart: '2026-12-28',
                campaignId: 'Campaña QA',
                adId: 'Anuncio A QA',
                messages: 1,
                uniqueChats: 1,
                qualifiedContacts: 0,
                linkedAppointments: 0,
              },
              {
                weekStart: '2026-12-28',
                campaignId: 'Campaña QA',
                adId: 'Anuncio B QA',
                messages: 2,
                uniqueChats: 1,
                qualifiedContacts: 1,
                linkedAppointments: 1,
              },
            ],
        truncated: false,
        evidence: { visits: 'pending_source', sales: 'pending_dms', adSpend: 'not_connected' },
      }),
    )
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Reportes', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Resultados', exact: true })).toBeVisible()
  await expect(page.getByText('QA-018 · contacto sintético')).toBeVisible()
  await expect(page.locator('.reports-cohort-metrics strong')).toHaveText(['3', '1', '1', '1'])
  await expect(page.getByLabel('Procedencia de contactos')).toContainText('Consulta generada:')
  await expect(page.getByLabel('Resultados pendientes de fuente')).toContainText(
    'no equivalen a cero',
  )
  expect(
    await page
      .getByRole('heading', { name: 'Resultados', exact: true })
      .evaluate((el) => getComputedStyle(el).fontStyle),
  ).toBe('italic')
  await page.screenshot({
    path: 'output/evidence/apx-07-resultados-escritorio-qa-2026-12-28.png',
    fullPage: true,
  })
  await page.getByLabel('Procedencia de contactos').scrollIntoViewIfNeeded()
  await page.screenshot({
    path: 'output/evidence/apx-07-resultados-captacion-escritorio-qa-2026-12-28.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.getByRole('heading', { name: 'Resultados', exact: true }).scrollIntoViewIfNeeded()
  expect(
    await page
      .getByRole('heading', { name: 'Resultados', exact: true })
      .evaluate((el) => Math.round(el.getBoundingClientRect().left)),
  ).toBe(16)
  await page.screenshot({
    path: 'output/evidence/apx-07-resultados-movil-qa-2026-12-28.png',
    fullPage: true,
  })

  state = 'error'
  await page.getByRole('button', { name: 'Actualizar resultados' }).click()
  await expect(page.getByRole('alert')).toHaveCount(2)
  await expect(page.getByText('QA-018 · contacto sintético')).toHaveCount(0)
  await expect(page.getByText('Anuncio B QA', { exact: true })).toHaveCount(0)
  await expect(page.getByText(/Corte de entradas:/)).toHaveCount(0)
  await page.screenshot({
    path: 'output/evidence/apx-07-resultados-error-movil-qa-2026-12-28.png',
    fullPage: true,
  })
  state = 'ready'
  await page.getByLabel('Cohortes comerciales').getByRole('button', { name: 'Reintentar' }).click()
  await expect(page.getByText('Anuncio B QA', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Actualizar resultados' }).click()
  await expect(page.getByText('QA-018 · contacto sintético')).toBeVisible()

  delayB = true
  state = 'empty'
  await expect(page.getByRole('combobox', { name: 'Dealer del reporte' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Actualizar resultados' }).click()
  await expect(page.getByText('QA-018 · contacto sintético')).toHaveCount(0)
  await expect(page.getByText('Anuncio B QA', { exact: true })).toHaveCount(0)
  await expect(
    page.getByText('No hay mensajes entrantes en el período seleccionado.'),
  ).toBeVisible()
  await expect.poll(() => Boolean(finishB)).toBe(true)
  finishB()
  await expect(page.getByText('No hay contactos nuevos en este período.').first()).toBeVisible()
  await expect(page.locator('.reports-cohort-metrics strong')).toHaveText(['0', '0', '0', '0'])
  await page.screenshot({
    path: 'output/evidence/apx-07-resultados-vacio-movil-qa-2026-12-28.png',
    fullPage: true,
  })
})

test('APX-07 retries a failed dealer list and keeps an empty period from querying', async ({
  page,
}) => {
  let failed = true
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: {
          id: 'apx07-retry',
          email: 'apx07-retry@example.test',
          displayName: 'QA',
          accountType: 'user',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(
      failed ? json({ error: 'No pudimos cargar tus dealers QA.' }, 503) : json({ dealers: [] }),
    ),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Reportes', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Reintentar dealers' })).toBeVisible()
  failed = false
  await page.getByRole('button', { name: 'Reintentar dealers' }).click()
  await expect(page.getByRole('heading', { name: 'No hay dealers disponibles' })).toBeVisible()
  await page.getByLabel('Desde', { exact: true }).fill('')
  await expect(page.getByRole('alert')).toContainText('1 a 366 días')
  await expect(page.getByRole('button', { name: 'Actualizar resultados' })).toBeDisabled()
})
