import { expect, test } from './fixtures'

test('Raster keeps dealer modules navigable without horizontal overflow', async ({
  page,
}, testInfo) => {
  const pageErrors: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'raster-dealer',
          email: 'raster@dealer.test',
          displayName: 'Asesor Raster',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: 'raster-dealer-id', name: 'Dealer Raster' }] }),
    }),
  )
  const json = (body: object) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  })
  await page.route('**/backend/auth/tasks?**', (route) => route.fulfill(json({ tasks: [] })))
  await page.route('**/backend/auth/inventory/available?**', (route) =>
    route.fulfill(json({ items: [], sources: [], confirmationLimitMinutes: 30 })),
  )
  await page.route('**/backend/auth/conversation-agents/models?**', (route) =>
    route.fulfill(json({ models: [], providerConfigured: false })),
  )
  await page.route('**/backend/auth/dealer/policies/**', (route) =>
    route.fulfill(
      json({
        basePolicyVersion: 'shared_dealer_v1',
        currentVersion: 0,
        currentOverrides: {},
        canEdit: true,
        history: [],
        baseline: {
          downPayment: { min: null, max: null, currency: 'USD' },
          vehicleDownPayments: {
            sedan: { min: null, target: null },
            suv: { min: null, target: null },
            truck: { min: null, target: null },
            other: [],
          },
          quietHours: { enabled: false, start: null, end: null },
        },
        effective: {
          downPayment: { min: null, max: null, currency: 'USD' },
          vehicleDownPayments: {
            sedan: { min: null, target: null },
            suv: { min: null, target: null },
            truck: { min: null, target: null },
            other: [],
          },
          quietHours: { enabled: false, start: null, end: null },
        },
      }),
    ),
  )
  await page.route('**/backend/auth/calendar/availability?**', (route) =>
    route.fulfill(json({ availability: [], timeZone: 'America/Bogota' })),
  )
  await page.route('**/backend/auth/appointments?**', (route) =>
    route.fulfill(json({ appointments: [], timeZone: 'America/Bogota' })),
  )
  await page.route('**/backend/auth/reports/contacts?**', (route) =>
    route.fulfill(
      json({
        period: {
          from: '2026-11-25',
          to: '2026-12-24',
          timeZone: 'America/Bogota',
          previousFrom: '2026-10-26',
          previousTo: '2026-11-24',
        },
        filters: { dealerId: 'raster-dealer-id', channel: '', assignedUserId: '' },
        summary: {
          newContacts: 2,
          previousPeriodContacts: 0,
          withConversation: 2,
          reachable: 2,
          consentGranted: 1,
          consentDenied: 0,
          consentUnknown: 1,
        },
        daily: Array.from({ length: 30 }, (_, index) => ({
          date: new Date(Date.UTC(2026, 10, 25 + index)).toISOString().slice(0, 10),
          contacts: index === 0 || index === 6 ? 1 : 0,
        })),
        channels: [
          { channel: 'messenger', contacts: 1 },
          { channel: 'whatsapp', contacts: 1 },
        ],
        sources: [
          { source: 'manual', contacts: 1 },
          { source: 'meta', contacts: 1 },
        ],
        consent: [
          { state: 'granted', contacts: 1 },
          { state: 'unknown', contacts: 1 },
          { state: 'denied', contacts: 0 },
        ],
        assignees: [],
        recentContacts: [],
      }),
    ),
  )
  await page.route('**/backend/auth/reports/cohorts?**', (route) =>
    route.fulfill(
      json({
        cutoffAt: '2026-12-23T15:00:00.000Z',
        period: { from: '2026-12-01', to: '2026-12-23', timeZone: 'America/Bogota' },
        filters: { dealerId: 'raster-dealer-id', channel: '', assignedUserId: '' },
        summary: { messages: 2, uniqueChats: 2, qualifiedContacts: 0, linkedAppointments: 0 },
        cohorts: [
          {
            weekStart: '2026-11-30',
            campaignId: null,
            adId: null,
            messages: 1,
            uniqueChats: 1,
            qualifiedContacts: 0,
            linkedAppointments: 0,
          },
          {
            weekStart: '2026-11-23',
            campaignId: null,
            adId: null,
            messages: 1,
            uniqueChats: 1,
            qualifiedContacts: 0,
            linkedAppointments: 0,
          },
        ],
        truncated: false,
        evidence: { visits: 'pending_source', sales: 'pending_dms', adSpend: 'not_connected' },
      }),
    ),
  )
  await page.route('**/backend/auth/dealer/profile?**', (route) =>
    route.fulfill(
      json({
        profile: {
          dealerId: 'raster-dealer-id',
          email: '',
          phone: '',
          address: '',
          countryCode: 'CO',
          website: '',
          timezone: 'America/Bogota',
          currency: 'COP',
          language: 'es',
          metaOauthConfigured: false,
          metaConnected: false,
          metaConnectionStatus: 'disabled',
        },
      }),
    ),
  )
  await page.goto('/')
  await expect(page.locator('.sidebar .brand img')).toHaveAttribute('src', '/hgs-apex-light.svg')
  await expect
    .poll(() =>
      page.locator('.sidebar').evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe('rgb(17, 18, 20)')
  await expect
    .poll(() =>
      page.locator('.content').evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe('rgb(255, 255, 255)')
  expect(
    await page
      .locator('.sidebar .profile > i')
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe('rgb(255, 107, 36)')
  expect(
    await page
      .locator('.topbar .top-avatar')
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe('rgb(255, 107, 36)')
  expect(
    await page.locator('.sidebar').evaluate((element) => getComputedStyle(element).scrollbarWidth),
  ).toBe('thin')
  expect(
    await page.locator('.sidebar').evaluate((element) => getComputedStyle(element).scrollbarColor),
  ).toBe('rgb(255, 255, 255) rgb(17, 18, 20)')
  expect(
    await page.locator('.content').evaluate((element) => getComputedStyle(element).scrollbarColor),
  ).toBe('rgb(17, 18, 20) rgb(255, 255, 255)')
  expect(
    await page
      .getByRole('heading', { name: 'Resumen de hoy' })
      .evaluate((element) => getComputedStyle(element).fontStyle),
  ).toBe('italic')
  expect(
    await page
      .locator('.queue .title-count > b')
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe('rgb(17, 18, 20)')
  expect(
    await page
      .locator('.queue .title-count > b')
      .evaluate((element) => getComputedStyle(element).color),
  ).toBe('rgb(255, 255, 255)')
  const homeAction = page.getByRole('button', { name: 'Nueva oportunidad' })
  expect(await homeAction.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
    'rgb(17, 18, 20)',
  )
  await homeAction.hover()
  await expect
    .poll(() => homeAction.evaluate((element) => getComputedStyle(element).backgroundColor))
    .toBe('rgb(255, 255, 255)')
  await expect
    .poll(() => homeAction.evaluate((element) => getComputedStyle(element).color))
    .toBe('rgb(17, 18, 20)')
  const allFilter = page.locator('.filters button.selected')
  expect(await allFilter.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
    'rgb(17, 18, 20)',
  )
  await allFilter.hover()
  await expect
    .poll(() => allFilter.evaluate((element) => getComputedStyle(element).backgroundColor))
    .toBe('rgb(255, 255, 255)')
  for (const section of [
    'Inicio',
    'Bandeja',
    'Contactos',
    'Oportunidades',
    'Tareas',
    'Automatizaciones',
    'SofIA',
    'Visitas',
    'Resultados',
    'Configuración',
  ]) {
    await page.locator('.sidebar .nav-item').filter({ hasText: section }).click()
    await expect(page.locator('.breadcrumb strong')).toHaveText(section)
    await expect(page.locator('.main-column > .content')).toBeVisible()
    const horizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(horizontalOverflow, `${section} overflows the browser horizontally`).toBeLessThanOrEqual(
      1,
    )
    if (section === 'Contactos') {
      const dealerLabel = page.locator('.contacts-panel-heading .title-count > b')
      await expect(dealerLabel).toBeVisible()
      expect(
        await dealerLabel.evaluate((element) => getComputedStyle(element).backgroundColor),
      ).toBe('rgb(17, 18, 20)')
      expect(await dealerLabel.evaluate((element) => getComputedStyle(element).color)).toBe(
        'rgb(255, 255, 255)',
      )
      await page.screenshot({ path: testInfo.outputPath('apex-contacts-dealer-label.png') })
    }
    if (section === 'Resultados') {
      await expect(page.getByRole('combobox', { name: 'Dealer del reporte' })).toHaveCount(0)
      await expect(page.locator('.reports-filters > label')).toHaveCount(4)
      await expect(page.locator('.reports-summary article')).toHaveCount(4)
      const backgrounds = await page
        .locator('.reports-summary article')
        .evaluateAll((cards) => cards.map((card) => getComputedStyle(card).backgroundColor))
      expect(new Set(backgrounds).size).toBe(1)
      await expect(page.locator('.reports-chart-bar:not(.is-empty)')).toHaveCount(2)
      expect(
        await page
          .locator('.reports-chart-bar:not(.is-empty)')
          .first()
          .evaluate((bar) => getComputedStyle(bar).backgroundColor),
      ).toBe('rgb(17, 18, 20)')
      expect(
        await page
          .locator('.reports-breakdown-row > i > b')
          .first()
          .evaluate((bar) => getComputedStyle(bar).backgroundColor),
      ).toBe('rgb(17, 18, 20)')
      await page
        .locator('.reports-grid')
        .screenshot({ path: testInfo.outputPath('apex-reports-black-bars.png') })
      const whiteReports = page.locator(
        '.reports-summary .reports-hero, .reports-cohort-metrics article, .reports-cohort-table th, .reports-evidence-gate',
      )
      await expect(page.locator('.reports-cohort-table th').first()).toBeVisible()
      expect(
        new Set(
          await whiteReports.evaluateAll((elements) =>
            elements.map((element) => getComputedStyle(element).backgroundColor),
          ),
        ),
      ).toEqual(new Set(['rgb(255, 255, 255)']))
      await page
        .locator('.reports-cohorts')
        .screenshot({ path: testInfo.outputPath('apex-reports-white-cohorts.png') })
    }
    if (section === 'SofIA') {
      await expect(page.getByRole('combobox', { name: 'Dealer de SofIA' })).toHaveCount(0)
      await page.getByRole('tab', { name: 'Política de SofIA' }).click()
      await expect(page.getByText('Valores del dealer')).toBeVisible()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBeLessThanOrEqual(1)
      await page.screenshot({ path: testInfo.outputPath('raster-sofia-policy.png') })
      const deadlineInput = page.getByRole('spinbutton', {
        name: 'Vencimiento de respuesta en minutos',
      })
      await deadlineInput.scrollIntoViewIfNeeded()
      const deadlineBox = await deadlineInput.boundingBox()
      expect(deadlineBox?.width).toBeGreaterThanOrEqual(250)
      await page.screenshot({ path: testInfo.outputPath('raster-sofia-deadline.png') })
      await page.getByRole('tab', { name: 'Agentes de borrador' }).click()
    }
    if (section === 'Automatizaciones') {
      const aiButton = page.getByRole('button', { name: 'Crear con IA' })
      await expect(aiButton).toBeEnabled()
      await expect
        .poll(() => aiButton.evaluate((button) => getComputedStyle(button).backgroundColor))
        .toBe('rgb(255, 255, 255)')
      await aiButton.hover()
      await expect
        .poll(() => aiButton.evaluate((button) => getComputedStyle(button).backgroundColor))
        .toBe('rgb(17, 18, 20)')
      await expect
        .poll(() => aiButton.evaluate((button) => getComputedStyle(button).color))
        .toBe('rgb(255, 255, 255)')
      const createButton = page.getByRole('button', { name: 'Nueva automatización' })
      await expect(createButton).toBeEnabled()
      await expect
        .poll(() => createButton.evaluate((button) => getComputedStyle(button).backgroundColor))
        .toBe('rgb(17, 18, 20)')
      await createButton.hover()
      await expect
        .poll(() => createButton.evaluate((button) => getComputedStyle(button).backgroundColor))
        .toBe('rgb(255, 255, 255)')
      await expect
        .poll(() => createButton.evaluate((button) => getComputedStyle(button).color))
        .toBe('rgb(17, 18, 20)')
    }
    if (section === 'Visitas') {
      expect(
        await page
          .locator('.calendar-scroll')
          .evaluate((element) => getComputedStyle(element).scrollbarColor),
      ).toBe('rgb(17, 18, 20) rgb(255, 255, 255)')
      await page.screenshot({
        path: testInfo.outputPath('apex-calendar-white.png'),
        fullPage: true,
      })
      await page.getByRole('button', { name: 'Nueva cita' }).click()
      const dialog = page.getByRole('dialog', { name: 'Nueva cita' })
      await expect(dialog).toBeVisible()
      expect(await dialog.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
        'rgb(255, 255, 255)',
      )
      expect(
        await dialog
          .getByRole('button', { name: 'Guardar cita' })
          .evaluate((element) => getComputedStyle(element).backgroundColor),
      ).toBe('rgb(17, 18, 20)')
      await dialog.getByRole('button', { name: 'Guardar cita' }).hover()
      await expect
        .poll(() =>
          dialog
            .getByRole('button', { name: 'Guardar cita' })
            .evaluate((element) => getComputedStyle(element).backgroundColor),
        )
        .toBe('rgb(255, 255, 255)')
      await page.screenshot({
        path: testInfo.outputPath('apex-calendar-dialog.png'),
        fullPage: true,
      })
      await dialog.getByRole('button', { name: 'Cerrar' }).click()
    }
    if (
      ['Inicio', 'Bandeja', 'Automatizaciones', 'Resultados', 'Configuración'].includes(section)
    ) {
      await page.screenshot({ path: testInfo.outputPath(`raster-${section.toLowerCase()}.png`) })
    }
  }
  await page.setViewportSize({ width: 1440, height: 680 })
  await page.locator('.configuration-back').click()
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Visitas' }).click()
  await expect(page.getByRole('heading', { name: 'Visitas' })).toBeVisible()
  expect(
    await page
      .locator('.sidebar')
      .evaluate((element) => element.scrollHeight > element.clientHeight),
  ).toBe(true)
  expect(
    await page
      .locator('.content')
      .evaluate((element) => element.scrollHeight > element.clientHeight),
  ).toBe(true)
  expect(pageErrors).toEqual([])
})

test('Raster grid can be inspected with G without hijacking text input', async ({
  page,
}, testInfo) => {
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated: false }),
    }),
  )
  await page.goto('/')
  await expect(page.locator('.login-brand img')).toHaveAttribute('src', '/hgs-apex-dark.svg')
  await expect(page.locator('.login-side-mark')).toHaveAttribute('src', '/hgs-apex-light.svg')
  expect(
    await page
      .getByRole('button', { name: 'Entrar' })
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe('rgb(17, 18, 20)')
  await page.screenshot({ path: testInfo.outputPath('apex-login-desktop.png'), fullPage: true })
  await expect(page.locator('.raster-grid-overlay')).not.toHaveClass(/is-visible/)
  await page.keyboard.press('g')
  await expect(page.locator('.raster-grid-overlay')).toHaveClass(/is-visible/)
  await page.getByRole('textbox', { name: 'Correo electrónico' }).fill('g@dealer.test')
  await page.getByRole('textbox', { name: 'Correo electrónico' }).press('g')
  await expect(page.locator('.raster-grid-overlay')).toHaveClass(/is-visible/)
})

test('Apex shows its new logo while verifying access', async ({ page }, testInfo) => {
  let releaseSession!: () => void
  const sessionGate = new Promise<void>((resolve) => {
    releaseSession = resolve
  })
  await page.route('**/backend/auth/session', async (route) => {
    await sessionGate
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ authenticated: false }),
    })
  })
  await page.goto('/')
  const loadingLogo = page.locator('.auth-loading .auth-logo')
  await expect(loadingLogo).toHaveAttribute('src', '/hgs-apex-dark.svg')
  await loadingLogo.evaluate(async (element) => {
    await (element as HTMLImageElement).decode()
  })
  await expect(loadingLogo).toBeVisible()
  await page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())))
  await page.screenshot({ path: testInfo.outputPath('apex-loading-desktop.png'), fullPage: true })
  releaseSession()
  await expect(page.locator('.login-brand img')).toHaveAttribute('src', '/hgs-apex-dark.svg')
})

test('Raster details keep the dashboard, pipeline and settings readable', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 })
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
          id: 'raster-details-user',
          email: 'details@dealer.test',
          displayName: 'Asesor Local',
          accountType: 'user',
        },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: 'raster-dealer-id', name: 'Dealer Raster' }] })),
  )
  await page.route('**/backend/auth/dashboard?**', (route) =>
    route.fulfill(
      json({
        metrics: {
          unreadConversations: 3,
          newContacts: 8,
          activeOpportunities: 5,
          pipelineValueCents: '195760000',
        },
        attention: [
          {
            id: 'conversation-1',
            contactId: 'contact-1',
            name: 'Diego Valencia',
            channel: 'whatsapp',
            lastActivity: new Date().toISOString(),
            summary: 'Estoy comparando modelos híbridos.',
          },
        ],
        activities: Array.from({ length: 9 }, (_, index) => ({
          id: `activity-${index}`,
          category: 'contacts',
          action: 'updated',
          summary: `Contacto actualizado ${index + 1}`,
          createdAt: new Date().toISOString(),
        })),
      }),
    ),
  )
  await page.route('**/backend/auth/opportunities/stages?**', (route) =>
    route.fulfill(
      json({
        stages: [
          { stageKey: 'new', label: 'Nuevo', position: 0 },
          { stageKey: 'working', label: 'En proceso', position: 1 },
          { stageKey: 'closing', label: 'Cierre', position: 2 },
          { stageKey: 'won', label: 'Ganada', position: 3 },
          { stageKey: 'lost', label: 'Perdida', position: 4 },
        ],
      }),
    ),
  )
  await page.route('**/backend/auth/opportunities?**', (route) =>
    route.fulfill(
      json({
        opportunities: [
          {
            id: 'raster-opportunity',
            dealerId: 'raster-dealer-id',
            title: 'SUV familiar',
            contactId: null,
            contactName: 'Diego Valencia',
            contactPhone: null,
            amountCents: '39100000',
            stage: 'new',
            assignedUserId: null,
            assignedUserName: null,
            expectedCloseDate: null,
            notes: null,
            nextAction: null,
            nextActionAt: null,
            archivedAt: null,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      }),
    ),
  )
  await page.route('**/backend/auth/conversations/assignees?**', (route) =>
    route.fulfill(json({ assignees: [] })),
  )
  await page.route('**/backend/auth/dealer/profile?**', (route) =>
    route.fulfill(
      json({
        profile: {
          dealerId: 'raster-dealer-id',
          email: '',
          phone: '',
          address: '',
          countryCode: 'CO',
          website: '',
          timezone: 'America/Bogota',
          currency: 'COP',
          language: 'es',
          metaOauthConfigured: false,
          metaConnected: false,
          metaConnectionStatus: 'disabled',
        },
      }),
    ),
  )
  let policyCalls = 0
  await page.route(/\/auth\/dealer\/policies\/[^/?]+/, (route) => {
    policyCalls += 1
    return route.fulfill(
      json({
        basePolicyVersion: 'shared_v1',
        currentVersion: 0,
        currentOverrides: {},
        history: [],
        canEdit: true,
        baseline: {
          downPayment: { min: null, max: null, currency: 'USD' },
          vehicleDownPayments: {
            sedan: { min: null, target: null },
            suv: { min: null, target: null },
            truck: { min: null, target: null },
            other: [],
          },
          quietHours: { enabled: false, start: null, end: null },
        },
        effective: {
          downPayment: { min: null, max: null, currency: 'USD' },
          vehicleDownPayments: {
            sedan: { min: null, target: null },
            suv: { min: null, target: null },
            truck: { min: null, target: null },
            other: [],
          },
          quietHours: { enabled: false, start: null, end: null },
        },
      }),
    )
  })
  await page.route('**/backend/auth/api-tokens?**', (route) => route.fulfill(json({ tokens: [] })))
  await page.route('**/backend/auth/commercial-signal-routes?**', (route) =>
    route.fulfill(json({ routes: [], deliveryEnabled: false })),
  )
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
  const logo = await page.locator('.sidebar .brand').boundingBox()
  const image = await page.locator('.sidebar .brand img').boundingBox()
  expect(
    logo && image && Math.abs(logo.x + logo.width / 2 - (image.x + image.width / 2)),
  ).toBeLessThan(3)
  const activity = await page
    .locator('.activity-list')
    .evaluate((element) => ({ client: element.clientHeight, scroll: element.scrollHeight }))
  expect(activity.scroll).toBeGreaterThan(activity.client)
  const homePanels = await page
    .locator('.home-dashboard .metric, .home-dashboard .queue, .home-dashboard .activity')
    .evaluateAll((elements) =>
      elements.map((element) => ({
        border: getComputedStyle(element).borderTopWidth,
        background: getComputedStyle(element).backgroundColor,
      })),
    )
  expect(homePanels).toHaveLength(6)
  expect(
    homePanels.every((panel) => panel.border === '1px' && panel.background !== 'rgba(0, 0, 0, 0)'),
  ).toBe(true)
  expect(new Set(homePanels.map((panel) => panel.background)).size).toBe(1)
  const contentOverflow = await page
    .locator('.content--home')
    .evaluate((element) => element.scrollHeight - element.clientHeight)
  expect(contentOverflow).toBe(0)
  const headingInset = await page
    .locator('.home-dashboard .page-heading')
    .evaluate(
      (element) =>
        element.getBoundingClientRect().top - element.parentElement!.getBoundingClientRect().top,
    )
  expect(headingInset).toBeGreaterThanOrEqual(18)
  await page.locator('.activity-list').evaluate((element) => {
    element.scrollTop = element.scrollHeight
  })
  await page.screenshot({ path: testInfo.outputPath('home-refined.png') })

  await page.locator('.sidebar .nav-item').filter({ hasText: 'Oportunidades' }).click()
  await expect(page.locator('.opportunity-card')).toHaveCount(1)
  expect(
    await page
      .locator('.opportunity-lane')
      .first()
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe('rgb(250, 250, 249)')
  expect(
    await page
      .locator('.opportunity-card')
      .first()
      .evaluate((element) => getComputedStyle(element).backgroundColor),
  ).toBe('rgb(255, 255, 255)')
  await page.screenshot({ path: testInfo.outputPath('opportunities-refined.png') })

  await page.locator('.sidebar .nav-item').filter({ hasText: 'Configuración' }).click()
  await expect(page.getByRole('heading', { name: 'Perfil comercial' })).toBeVisible()
  const profileSpacing = await page
    .locator('.dealer-settings-card')
    .first()
    .evaluate((element) => {
      const heading = element
        .querySelector('.dealer-settings-section-heading')!
        .getBoundingClientRect()
      return heading.top - element.getBoundingClientRect().top
    })
  expect(profileSpacing).toBeGreaterThanOrEqual(20)
  await page.screenshot({ path: testInfo.outputPath('profile-refined.png') })
  await page.getByRole('button', { name: 'Conexión con Meta' }).click()
  await expect(page.getByRole('heading', { name: 'Conexión con Meta' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('meta-refined.png') })
  await page.getByRole('button', { name: 'Políticas del dealer' }).click()
  await expect.poll(() => policyCalls).toBeGreaterThan(0)
  const vehicleSection = page.getByRole('region', { name: 'Enganche por vehículo' })
  await expect(vehicleSection).toBeVisible()
  await expect(
    vehicleSection.getByRole('button', { name: 'Agregar otro tipo de vehículo' }),
  ).toBeVisible()
  await vehicleSection.getByRole('button', { name: 'Agregar otro tipo de vehículo' }).click()
  await expect(vehicleSection.getByText('Otra categoría 2')).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('policy-refined.png') })
  await page.getByRole('button', { name: 'Integración API' }).click()
  await expect(page.getByRole('heading', { name: 'Integración API' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Crear token' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('api-refined.png') })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Integración API' })).toBeVisible()
  await page.getByRole('button', { name: /Atrás/ }).click()
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Configuración' }).click()
  await expect(page.getByRole('heading', { name: 'Perfil comercial' })).toBeVisible()
})

test('Raster keeps mobile navigation and core screens within the viewport', async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'raster-mobile',
          email: 'mobile@dealer.test',
          displayName: 'Asesor Móvil',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [] }),
    }),
  )
  await page.goto('/')
  for (const section of ['Inicio', 'Bandeja', 'Contactos', 'Resultados']) {
    await page.getByRole('button', { name: 'Abrir navegación' }).click()
    await page.locator('.sidebar .nav-item').filter({ hasText: section }).click()
    await expect(page.locator('.sidebar')).not.toBeInViewport()
    await expect(page.locator('.breadcrumb strong')).toHaveText(section)
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow, `${section} overflows mobile`).toBeLessThanOrEqual(1)
    await page.screenshot({ path: testInfo.outputPath(`mobile-${section.toLowerCase()}.png`) })
  }
})
