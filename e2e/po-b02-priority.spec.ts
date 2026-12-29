import { expect, test } from './fixtures'

test('PO-B02 explains queue priority and next human action without sending', async ({
  page,
}, testInfo) => {
  const json = (value: object) => ({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(value),
  })
  const iso = (minutesFromNow: number) =>
    new Date(Date.now() + minutesFromNow * 60_000).toISOString()
  const pending = (id: string, name: string, changes: Record<string, unknown>) => ({
    id,
    contactId: `contact-${id}`,
    name,
    channel: 'whatsapp',
    lastActivity: iso(-5),
    waitingSince: iso(-50),
    lastInboundAt: iso(-5),
    dueAt: iso(25),
    assignedUserId: 'advisor',
    assignedUserName: 'Ana',
    consentState: 'unknown',
    summary: 'Consulta de un vehículo',
    ...changes,
  })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(
      json({
        authenticated: true,
        user: { id: 'advisor', email: 'ana@qa.local', displayName: 'Ana QA', accountType: 'user' },
      }),
    ),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: 'dealer-qa', name: 'Dealer QA' }] })),
  )
  await page.route('**/backend/auth/dashboard?**', (route) =>
    route.fulfill(
      json({
        metrics: {
          unreadConversations: 0,
          pendingResponses: 5,
          newContacts: 0,
          activeOpportunities: 0,
          pipelineByCurrency: [],
        },
        attention: [
          pending('normal', 'Cliente normal', {}),
          pending('absence', 'Cliente ausente', {
            appointmentStatus: 'no_show',
            appointmentTitle: 'Visita QA',
            appointmentStartsAt: iso(-1440),
          }),
          pending('unassigned', 'Cliente sin asesor', {
            assignedUserId: null,
            assignedUserName: null,
          }),
          pending('overdue', 'Cliente vencido', {
            dueAt: iso(-10),
            waitingSince: iso(-55),
            bdcEscalateAfterMinutes: 50,
          }),
          pending('blocked', 'Cliente con baja', { consentState: 'denied', dueAt: iso(-20) }),
        ],
        activities: [],
      }),
    ),
  )
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
  const rows = page.locator('.lead-row')
  await expect(rows).toHaveCount(5)
  await expect(rows.first()).toContainText('Cliente con baja')
  await expect(rows.first()).toContainText('Revisar el caso sin enviar mensajes')
  await expect(rows.nth(1)).toContainText(
    'Revisar escalación con el gestor y responder manualmente',
  )
  await expect(rows.nth(2)).toContainText('Asignar asesor y conservar la espera')
  await expect(rows.nth(3)).toContainText('Ausencia en cita')
  await page.getByRole('button', { name: 'Prioridad', exact: true }).click()
  await expect(page.locator('.lead-row')).toHaveCount(4)
  await expect(page.getByText('Cliente normal', { exact: true })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('bdc-priority-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({ path: testInfo.outputPath('bdc-priority-mobile.png'), fullPage: true })
})
