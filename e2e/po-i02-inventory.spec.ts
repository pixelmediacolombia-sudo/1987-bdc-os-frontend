import { expect, test } from './fixtures'

test('PO-I02 shows approved photos only while the source and unit are verified', async ({ page }, testInfo) => {
  const json = (body: object) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  const dealerId = '11111111-1111-4111-8111-111111111111'
  const user = { id: '55555555-5555-4555-8555-555555555555', email: 'ana@qa.local', displayName: 'Ana QA', accountType: 'user', dealerRole: 'advisor' }
  const confirmed = new Date().toISOString()
  let interrupted = false
  const unit = { vin: '1HGCM82633A004352', branchCode: 'QA', stockNumber: 'QA-014', year: 2024,
    make: 'Mazda', model: 'CX-5', trim: 'Touring', condition: 'used', priceCents: 2090000,
    currency: 'USD', mileage: 18000, promotionalTerms: null, listingUrl: 'https://example.test/car',
    photoUrls: ['https://example.test/photo.svg'], sourceUpdatedAt: confirmed, lastConfirmedAt: confirmed,
    proof: { vin: '1HGCM82633A004352', sourceId: 'qa-file', priceCents: 2090000, currency: 'USD', rowVersion: 1 } }
  const withoutPhoto = { ...unit, vin: '5FNYF4H91CB041770', stockNumber: 'QA-027', make: 'Honda', model: 'CR-V',
    priceCents: 2170000, photoUrls: [], proof: { ...unit.proof, vin: '5FNYF4H91CB041770', priceCents: 2170000 } }
  await page.route('**/backend/auth/session', (route) => route.fulfill(json({ authenticated: true, user })))
  await page.route('**/backend/auth/contacts/dealers', (route) => route.fulfill(json({ dealers: [{ id: dealerId, name: 'Dealer QA' }] })))
  await page.route('**/backend/auth/inventory/available?**', (route) => route.fulfill(json({
    items: interrupted ? [] : [unit, withoutPhoto], sources: [{ sourceId: 'qa-file', status: interrupted ? 'interrupted' : 'active', lastConfirmedAt: confirmed }],
    confirmationLimitMinutes: 30,
  })))
  await page.route('**/backend/auth/inventory/revalidate?**', (route) => route.fulfill(json({ check: { valid: !interrupted, reasonCode: interrupted ? 'source_interrupted' : 'verified' } })))
  await page.route('**/backend/auth/inventory/demand?**', route => route.fulfill(json({ items: [], summary: [] })))
  await page.route('https://example.test/photo.svg', (route) => route.fulfill({ status: 200, contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#d6d9d4"/><text x="50%" y="50%" text-anchor="middle" fill="#363a35" font-size="30">FOTO QA</text></svg>' }))
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Inventario' }).click()
  await expect(page.getByRole('heading', { name: '2024 Mazda CX-5' })).toBeVisible()
  await expect(page.getByRole('img', { name: '2024 Mazda CX-5' })).toBeVisible()
  await expect(page.getByText('Sin foto verificada')).toBeVisible()
  await page.getByRole('button', { name: 'Comprobar disponibilidad' }).first().click()
  await expect(page.getByText(/Disponibilidad y precio comprobados ahora/)).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('inventory-verified-desktop.png') })
  await page.setViewportSize({ width: 390, height: 844 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(1)
  await page.screenshot({ path: testInfo.outputPath('inventory-verified-mobile.png'), fullPage: true })
  await page.getByLabel('Modelo solicitado', { exact: true }).fill('RAV4')
  await page.getByLabel(/Modelos alternativos/).fill('CX-5, CR-V')
  await page.getByLabel(/Presupuesto total/).fill('22000')
  await page.getByRole('button', { name: 'Generar borrador' }).click()
  await expect(page.getByRole('radio')).toHaveCount(2)
  await page.getByRole('radio', { name: /Mazda/ }).check()
  await page.getByRole('button', { name: /simular envío/ }).click()
  await expect(page.getByText(/Envío simulado de/)).toBeVisible()
  interrupted = true
  await page.getByRole('button', { name: /simular envío/ }).click()
  await expect(page.getByText(/Oferta bloqueada/)).toBeVisible()
  await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
  await expect(page.getByText('Sin unidades verificadas para mostrar')).toBeVisible()
  await expect(page.getByRole('img', { name: '2024 Mazda CX-5' })).toHaveCount(0)
  await expect(page.getByText(/Una fuente perdió su confirmación/)).toBeVisible()
})

test('PO-I02 lets the dealer manager review and import a complete file', async ({ page }, testInfo) => {
  const json = (body: object) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  const dealerId = '11111111-1111-4111-8111-111111111111'
  const user = { id: '55555555-5555-4555-8555-555555555555', email: 'gestor@qa.local', displayName: 'Gestor QA', accountType: 'user', dealerRole: 'manager' }
  let imported: Record<string, unknown> | undefined
  let interrupted = false
  await page.route('**/backend/auth/session', (route) => route.fulfill(json({ authenticated: true, user })))
  await page.route('**/backend/auth/contacts/dealers', (route) => route.fulfill(json({ dealers: [{ id: dealerId, name: 'Dealer QA' }] })))
  await page.route('**/backend/auth/dealer/policies/**', (route) => route.fulfill(json({ canEdit: true })))
  await page.route('**/backend/auth/inventory/available?**', (route) => route.fulfill(json({ items: [],
    sources: imported ? [{ sourceId: 'qa-file', status: interrupted ? 'interrupted' : 'active', lastConfirmedAt: new Date().toISOString() }] : [], confirmationLimitMinutes: 30 })))
  await page.route('**/backend/auth/inventory/demand?**', route => route.fulfill(json({ items: [], summary: [] })))
  await page.route('**/backend/auth/inventory/import?**', (route) => {
    imported = route.request().postDataJSON() as Record<string, unknown>
    return route.fulfill(json({ result: { batchId: 'qa-batch', totalRows: 1, inserted: 1, updated: 0,
      unchanged: 0, rejected: 0, confirmationStatus: 'confirmed', errors: [] } }))
  })
  await page.route('**/backend/auth/inventory/sources/qa-file/interrupt?**', (route) => {
    interrupted = true
    return route.fulfill(json({ result: { batchId: 'qa-interrupt', totalRows: 0, inserted: 0,
      updated: 0, unchanged: 0, rejected: 0, confirmationStatus: 'interrupted', errors: [] } }))
  })
  await page.goto('/')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Inventario' }).click()
  await expect(page.getByRole('region', { name: 'Administrar inventario del dealer' })).toBeVisible()
  const feed = { dealerId, sourceId: 'qa-file', units: [{ vin: '1HGCM82633A004352', branchCode: 'QA',
    stockNumber: 'QA-014', year: 2024, make: 'Mazda', model: 'CX-5', condition: 'used',
    priceCents: 2090000, currency: 'USD', mileage: 18000, status: 'available',
    sourceUpdatedAt: new Date().toISOString(), photoUrls: [], photosApproved: false }] }
  await page.locator('.inventory-file input').setInputFiles({ name: 'inventario-qa.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(feed)) })
  await expect(page.getByText('Fuente qa-file · 1 filas')).toBeVisible()
  await page.getByLabel('Confirmo que el archivo representa un lote completo').check()
  await page.getByRole('button', { name: 'Importar archivo' }).click()
  await expect(page.getByText(/Lote confirmado: 1 nuevas/)).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('inventory-dealer-manager.png'), fullPage: true })
  expect(imported).toMatchObject({ dealerId, sourceId: 'qa-file', snapshotComplete: true })
  await page.getByRole('button', { name: 'Interrumpir fuente' }).click()
  await expect(page.getByText(/Fuente qa-file interrumpida/)).toBeVisible()
})

test('PO-A01 uses the selected dealer permission and discards a late inventory response', async ({ page }, testInfo) => {
  test.setTimeout(60_000)
  const json = (body: object) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) })
  const dealerA = '11111111-1111-4111-8111-111111111111'
  const dealerB = '22222222-2222-4222-8222-222222222222'
  const user = { id: '55555555-5555-4555-8555-555555555555', email: 'multi@qa.local', displayName: 'Usuario QA', accountType: 'user', dealerRole: 'manager' }
  const unit = (isA: boolean) => ({ vin: isA ? '1HGCM82633A004352' : '5FNYF4H91CB041770', branchCode: 'QA', stockNumber: isA ? 'A-01' : 'B-01',
    year: 2024, make: isA ? 'Mazda' : 'Honda', model: isA ? 'CX-5' : 'CR-V', trim: null, condition: 'used',
    priceCents: 2100000, currency: 'USD', mileage: 18000, promotionalTerms: null, listingUrl: null, photoUrls: [],
    sourceUpdatedAt: new Date().toISOString(), lastConfirmedAt: new Date().toISOString(),
    proof: { vin: isA ? '1HGCM82633A004352' : '5FNYF4H91CB041770', sourceId: isA ? 'private-A' : 'source-B', priceCents: 2100000, currency: 'USD', rowVersion: 1 } })
  let releaseA: (() => void) | undefined
  const waitForA = new Promise<void>(resolve => { releaseA = resolve })
  let releaseImport: (() => void) | undefined
  const waitForImport = new Promise<void>(resolve => { releaseImport = resolve })
  await page.route('**/backend/auth/session', route => route.fulfill(json({ authenticated: true, user })))
  await page.route('**/backend/auth/contacts/dealers', route => route.fulfill(json({ dealers: [{ id: dealerA, name: 'Dealer A' }, { id: dealerB, name: 'Dealer B' }] })))
  await page.route('**/backend/auth/dealer/policies/**', route => route.fulfill(json({ canEdit: route.request().url().includes(dealerA) })))
  await page.route('**/backend/auth/inventory/available?**', async route => {
    const isA = route.request().url().includes(dealerA)
    if (isA) await waitForA
    await route.fulfill(json({ items: [unit(isA)], sources: [{ sourceId: isA ? 'private-A' : 'source-B', status: 'active', lastConfirmedAt: new Date().toISOString() }], confirmationLimitMinutes: 30 }))
  })
  await page.route('**/backend/auth/inventory/demand?**', route => route.fulfill(json({ items: [], summary: [] })))
  await page.route('**/backend/auth/inventory/import?**', async route => {
    await waitForImport
    await route.fulfill(json({ result: { batchId: 'late-A', totalRows: 0, inserted: 0, updated: 0,
      unchanged: 0, rejected: 0, confirmationStatus: 'confirmed', errors: [] } }))
  })
  await page.goto('/')
  await page.locator('.sidebar .nav-item').filter({ hasText: 'Inventario' }).click()
  await expect(page.getByRole('region', { name: 'Administrar inventario del dealer' })).toBeVisible()
  await page.getByRole('combobox', { name: 'Dealer' }).selectOption(dealerB)
  await expect(page.getByRole('region', { name: 'Administrar inventario del dealer' })).toHaveCount(0)
  await expect(page.getByRole('heading', { name: '2024 Honda CR-V' })).toBeVisible()
  const lateA = page.waitForResponse(response => response.url().includes('/inventory/available') && response.url().includes(dealerA))
  releaseA?.()
  await lateA
  await expect(page.getByRole('heading', { name: '2024 Mazda CX-5' })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('advisor-dealer-b-desktop.png'), fullPage: true })
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.getByRole('region', { name: 'Administrar inventario del dealer' })).toHaveCount(0)
  await page.screenshot({ path: testInfo.outputPath('advisor-dealer-b-mobile.png'), fullPage: true })
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.getByRole('combobox', { name: 'Dealer' }).selectOption(dealerA)
  await expect(page.getByRole('region', { name: 'Administrar inventario del dealer' })).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('manager-dealer-a-desktop.png'), fullPage: true })
  await page.locator('.inventory-file input').setInputFiles({ name: 'a.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ dealerId: dealerA, sourceId: 'qa-A', units: [] })) })
  await page.getByRole('button', { name: 'Importar archivo' }).click()
  await page.getByRole('combobox', { name: 'Dealer' }).selectOption(dealerB)
  const lateImport = page.waitForResponse(response => response.url().includes('/inventory/import') && response.url().includes(dealerA))
  releaseImport?.()
  await lateImport
  await expect(page.getByRole('heading', { name: '2024 Honda CR-V' })).toBeVisible()
  await expect(page.getByText(/Lote confirmado:/)).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Administrar inventario del dealer' })).toHaveCount(0)
})
