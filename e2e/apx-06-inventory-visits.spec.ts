import { expect, test } from './fixtures'

const json = (body: object, status = 200) => ({
  status,
  contentType: 'application/json',
  body: JSON.stringify(body),
})

test('APX-06 blocks stale or unavailable stock and separates appointment from arrival and sale', async ({
  page,
}) => {
  const dealerId = '11111111-1111-4111-8111-111111111111'
  const user = {
    id: '55555555-5555-4555-8555-555555555555',
    email: 'apx06@qa.local',
    displayName: 'Ana QA',
    accountType: 'user',
    dealerRole: 'advisor',
  }
  const confirmed = new Date().toISOString()
  const day = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Bogota',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
  const vin = '1HGCM82633A004352'
  const unit = {
    vin,
    branchCode: 'QA',
    stockNumber: 'QA-014',
    year: 2024,
    make: 'Mazda',
    model: 'CX-5',
    trim: 'Touring',
    condition: 'used',
    priceCents: 2090000,
    currency: 'USD',
    mileage: 18000,
    promotionalTerms: null,
    listingUrl: null,
    photoUrls: [],
    sourceUpdatedAt: confirmed,
    lastConfirmedAt: confirmed,
    proof: { vin, sourceId: 'dms-qa', priceCents: 2090000, currency: 'USD', rowVersion: 3 },
  }
  let feed: 'active' | 'stale' | 'mismatch' | 'changed' | 'removed' | 'error' = 'active'
  let completed = {
    id: '33333333-3333-4333-8333-333333333333',
    dealerId,
    contactId: '22222222-2222-4222-8222-222222222222',
    opportunityId: null,
    assignedUserId: user.id,
    assignedUserName: user.displayName,
    title: 'Visita Mazda QA',
    startsAt: `${day}T15:00:00-05:00`,
    endsAt: `${day}T16:00:00-05:00`,
    status: 'completed',
    vehicleVin: vin,
    arrivalAt: null as string | null,
    arrivalSource: null as string | null,
    arrivalReference: null as string | null,
    saleAt: null as string | null,
    saleSource: null as string | null,
    saleFolio: null as string | null,
    location: 'Sala QA',
    notes: null,
    reminderMinutes: null,
    reminderAt: null,
    createdAt: confirmed,
    updatedAt: confirmed,
  }
  let scheduled = {
    ...completed,
    id: '44444444-4444-4444-8444-444444444444',
    title: 'Prueba Honda QA',
    status: 'confirmed',
    vehicleVin: null as string | null,
    startsAt: `${day}T16:00:00-05:00`,
    endsAt: `${day}T17:00:00-05:00`,
  }
  let rescheduleBody: Record<string, unknown> | undefined
  let rescheduleBlocked = true

  await page.route('**/backend/auth/session', (route) =>
    route.fulfill(json({ authenticated: true, user })),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill(json({ dealers: [{ id: dealerId, name: 'Dealer QA', role: 'advisor' }] })),
  )
  await page.route('**/backend/auth/dealer/policies/**', (route) =>
    route.fulfill(json({ canEdit: false })),
  )
  await page.route('**/backend/auth/inventory/available?**', (route) =>
    route.fulfill(
      feed === 'error'
        ? json({ error: 'Fuente no disponible.' }, 503)
        : json({
            items:
              feed === 'removed'
                ? []
                : [
                    {
                      ...unit,
                      priceCents: feed === 'changed' ? unit.priceCents + 10000 : unit.priceCents,
                      proof: {
                        ...unit.proof,
                        priceCents:
                          feed === 'mismatch'
                            ? unit.priceCents - 100
                            : feed === 'changed'
                              ? unit.priceCents + 10000
                              : unit.priceCents,
                      },
                    },
                  ],
            sources: [
              {
                sourceId: 'dms-qa',
                status: 'active',
                lastConfirmedAt:
                  feed === 'stale' ? new Date(Date.now() - 60 * 60_000).toISOString() : confirmed,
              },
            ],
            confirmationLimitMinutes: 30,
          }),
    ),
  )
  await page.route('**/backend/auth/inventory/demand?**', (route) =>
    route.fulfill(json({ items: [], summary: [] })),
  )
  await page.route('**/backend/auth/calendar/availability?**', (route) =>
    route.fulfill(json({ availability: [], timeZone: 'America/Bogota' })),
  )
  await page.route('**/backend/auth/contacts?**', (route) =>
    route.fulfill(
      json({
        contacts: [
          {
            id: '22222222-2222-4222-8222-222222222222',
            dealerId,
            providerContactId: 'qa',
            displayName: 'Mateo QA',
            source: 'manual',
            phone: null,
            email: null,
            preferredLanguage: 'es',
            consentState: 'unknown',
            createdAt: confirmed,
            updatedAt: confirmed,
            conversationCount: 0,
            lastActivity: null,
            channels: [],
          },
        ],
        total: 1,
        limit: 100,
        offset: 0,
      }),
    ),
  )
  await page.route('**/backend/auth/opportunities?**', (route) =>
    route.fulfill(json({ opportunities: [] })),
  )
  await page.route('**/backend/auth/conversations/assignees?**', (route) =>
    route.fulfill(json({ assignees: [{ id: user.id, displayName: user.displayName }] })),
  )
  await page.route('**/backend/auth/appointments?**', (route) =>
    route.fulfill(json({ timeZone: 'America/Bogota', appointments: [completed, scheduled] })),
  )
  await page.route('**/backend/auth/appointments/*?**', (route) => {
    rescheduleBody = route.request().postDataJSON() as Record<string, unknown>
    if (rescheduleBody.vehicleVin) {
      scheduled = { ...scheduled, vehicleVin: String(rescheduleBody.vehicleVin) }
      return route.fulfill(json({ appointment: scheduled }))
    }
    if (rescheduleBlocked)
      return route.fulfill(
        json({ error: 'Ese responsable ya tiene una cita en ese horario.' }, 409),
      )
    scheduled = { ...scheduled, startsAt: `${day}T17:00:00-05:00`, endsAt: `${day}T17:45:00-05:00` }
    return route.fulfill(json({ appointment: scheduled }))
  })
  await page.route('**/backend/auth/appointments/*/arrival?**', (route) => {
    completed = {
      ...completed,
      arrivalAt: confirmed,
      arrivalSource: 'manual',
      arrivalReference: route.request().postDataJSON().reference,
    }
    return route.fulfill(json({ appointment: completed }, 201))
  })
  await page.route('**/backend/auth/appointments/*/sale?**', (route) => {
    completed = {
      ...completed,
      saleAt: confirmed,
      saleSource: 'manual',
      saleFolio: route.request().postDataJSON().reference,
    }
    return route.fulfill(json({ appointment: completed }, 201))
  })

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Inventario', exact: true }).click()
  await expect(page.getByRole('heading', { name: '2024 Mazda CX-5' })).toBeVisible()
  await expect(page.getByLabel('Fuentes de inventario')).toContainText('Vigente')
  await page.screenshot({
    path: 'output/evidence/apx-06-inventario-vigente-qa-2026-12-26.png',
    fullPage: true,
  })

  feed = 'stale'
  await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
  await expect(page.getByRole('heading', { name: '2024 Mazda CX-5' })).toHaveCount(0)
  await expect(page.getByLabel('Fuentes de inventario')).toContainText('Sin confirmación vigente')
  await page.setViewportSize({ width: 390, height: 844 })
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({
    path: 'output/evidence/apx-06-inventario-fuente-vencida-movil-qa-2026-12-26.png',
    fullPage: true,
  })

  feed = 'error'
  await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
  await expect(
    page.getByText(
      'Inventario temporalmente no disponible. Actualiza para volver a consultar la fuente.',
    ),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: '2024 Mazda CX-5' })).toHaveCount(0)
  await page.screenshot({
    path: 'output/evidence/apx-06-inventario-error-movil-qa-2026-12-26.png',
    fullPage: true,
  })
  feed = 'mismatch'
  await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
  await expect(page.getByRole('heading', { name: '2024 Mazda CX-5' })).toHaveCount(0)
  feed = 'active'
  await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
  await expect(page.getByRole('heading', { name: '2024 Mazda CX-5' })).toBeVisible()
  feed = 'changed'
  await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
  await expect(
    page.getByRole('region', { name: 'Cambios de inventario detectados' }),
  ).toContainText('Precio actualizado:')
  await page.screenshot({
    path: 'output/evidence/apx-06-inventario-cambio-precio-movil-qa-2026-12-26.png',
    fullPage: true,
  })
  feed = 'removed'
  await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
  await expect(
    page.getByRole('region', { name: 'Cambios de inventario detectados' }),
  ).toContainText('Dejó de figurar')
  await expect(page.getByRole('heading', { name: '2024 Mazda CX-5' })).toHaveCount(0)
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.screenshot({
    path: 'output/evidence/apx-06-inventario-sin-unidades-escritorio-qa-2026-12-26.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Marcar revisados' }).click()
  await expect(page.getByRole('region', { name: 'Cambios de inventario detectados' })).toHaveCount(
    0,
  )

  await page.getByRole('button', { name: 'Abrir navegación' }).click()
  await page.getByRole('button', { name: 'Visitas', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Visitas' })).toBeVisible()
  await expect(page.getByRole('note')).toContainText(
    'Su verificación con check-in y DMS reales se hará en producción',
  )
  await expect(page.getByText('Llegada sin fuente de check-in').first()).toBeVisible()
  await expect(page.getByText('Venta sin folio DMS').first()).toBeVisible()
  await expect(page.getByLabel('Estado de Visita Mazda QA')).toHaveValue('completed')
  const mazda = page.locator('.calendar-agenda-item').filter({ hasText: 'Visita Mazda QA' })
  await mazda.getByLabel('Referencia de llegada (opcional)').fill('Recepción QA')
  await mazda.getByRole('button', { name: 'Registrar llegada manual' }).click()
  await expect(mazda).toContainText('Llegada manual registrada · pendiente de verificación')
  await mazda.getByLabel('Folio DMS').fill('DMS-QA-123')
  await mazda.getByRole('button', { name: 'Registrar folio pendiente' }).click()
  await expect(mazda).toContainText('Folio DMS DMS-QA-123 · pendiente de conciliación')
  feed = 'active'
  const honda = page.locator('.calendar-agenda-item').filter({ hasText: 'Prueba Honda QA' })
  await honda.getByRole('button', { name: 'Vincular vehículo' }).click()
  await honda.getByLabel('Vehículo confirmado').selectOption(vin)
  await page.screenshot({
    path: 'output/evidence/apx-06-vincular-vin-movil-qa-2026-12-26.png',
    fullPage: true,
  })
  await honda.getByRole('button', { name: 'Guardar VIN' }).click()
  await expect(honda).toContainText('Cita registrada · VIN ' + vin)
  await page.getByRole('button', { name: 'Nueva cita' }).click()
  const newVisit = page.getByRole('dialog', { name: 'Nueva cita' })
  await expect(newVisit.getByLabel('Vehículo confirmado (opcional)')).toContainText(vin)
  await newVisit.getByLabel('Vehículo confirmado (opcional)').selectOption(vin)
  await newVisit.getByLabel('Vehículo confirmado (opcional)').scrollIntoViewIfNeeded()
  await page.screenshot({
    path: 'output/evidence/apx-06-nueva-cita-vin-movil-qa-2026-12-26.png',
    fullPage: true,
  })
  await newVisit.getByRole('button', { name: 'Cerrar' }).click()
  const nextDay = new Date(`${day}T12:00:00Z`)
  nextDay.setUTCDate(nextDay.getUTCDate() + 1)
  await page.getByLabel('Día de visita').fill(nextDay.toISOString().slice(0, 10))
  await expect(page.getByText('Agenda libre')).toBeVisible()
  await page.getByLabel('Día de visita').fill(day)
  await expect(page.getByLabel('Estado de Visita Mazda QA')).toBeVisible()
  await expect(page.getByLabel('Agenda semanal')).toBeHidden()
  await page.getByRole('button', { name: 'Ver semana' }).click()
  await expect(page.getByLabel('Agenda semanal')).toBeVisible()
  await page.getByRole('button', { name: 'Ocultar semana' }).click()
  await expect(page.getByLabel('Agenda semanal')).toBeHidden()
  await page.getByRole('button', { name: 'Reprogramar' }).click()
  const dialog = page.getByRole('dialog', { name: 'Reprogramar cita' })
  const bounds = await dialog.boundingBox()
  expect(bounds).not.toBeNull()
  expect(bounds!.y).toBeGreaterThanOrEqual(0)
  expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(844)
  await expect(dialog).toContainText('Prueba Honda QA · Ana QA')
  await dialog.getByLabel('Hora de inicio').fill('17:00')
  await dialog.getByLabel('Duración en minutos').fill('45')
  await page.screenshot({
    path: 'output/evidence/apx-06-reprogramar-movil-qa-2026-12-26.png',
    fullPage: true,
  })
  await dialog.getByRole('button', { name: 'Guardar nueva hora' }).click()
  await expect(dialog.getByRole('alert')).toContainText('Ese responsable ya tiene una cita')
  rescheduleBlocked = false
  await dialog.getByRole('button', { name: 'Guardar nueva hora' }).click()
  await expect(dialog).toHaveCount(0)
  expect(rescheduleBody).toMatchObject({
    startsAtLocal: `${day}T17:00`,
    endsAtLocal: `${day}T17:45`,
  })
  expect(rescheduleBody).not.toHaveProperty('assignedUserId')
  expect(rescheduleBody).not.toHaveProperty('status')
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(1)
  await page.screenshot({
    path: 'output/evidence/apx-06-visitas-movil-qa-2026-12-26.png',
    fullPage: true,
  })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.screenshot({
    path: 'output/evidence/apx-06-visitas-escritorio-qa-2026-12-26.png',
    fullPage: true,
  })
})
