import { expect, test } from '@playwright/test'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { closeContext, contextFor, navigate, qaDealer, signIn } from './apx-q01.helpers'

const qa = createRequire(import.meta.url)('../scripts/apx-g09-qa-fixture.cjs')
const base = '/backend/auth/dealer/capture-migrations'

for (const role of ['ADMIN', 'MANAGER'] as const) {
  for (const language of ['es', 'en'] as const) {
    test(`APX-G09 ${role} ${language}: inventory, consent and local return through the real API`, async ({
      browser,
    }) => {
      test.setTimeout(180000)
      const fixture = qa.create(`qa-g09-${randomUUID()}`)
      const session = fixture.sessions[role === 'ADMIN' ? 'admin' : 'manager']
      const context = await contextFor(browser, 'ADMIN', language, language === 'es' ? 1440 : 390, {
        id: session.userId,
        token: session.token,
        hash: session.hash,
      })
      const en = language === 'en'
      const text = (es: string, english: string) => (en ? english : es)
      let batchId = ''
      const admin = { cookie: `bdc_os_session=${fixture.sessions.admin.token}` }
      const request = async (path: string, body: unknown) => {
        const response = await context.request.post(`${base}${path}?dealerId=${qaDealer}`, {
          headers: admin,
          data: body,
        })
        expect(response.status()).toBe(200)
        return response.json()
      }
      await context.route('**/backend/auth/dealer/capture-migrations**', (route) => {
        const request = route.request()
        const url = new URL(request.url())
        if (url.searchParams.get('dealerId') !== qaDealer) return route.abort()
        if (request.method() === 'GET') return route.continue()
        if (role !== 'ADMIN') return route.abort()
        if (/\/(preview|register)$/.test(url.pathname))
          return request.postDataJSON().bundle?.locationId === fixture.prefix
            ? route.continue()
            : route.abort()
        return batchId && url.pathname.includes(`/${batchId}/`) ? route.continue() : route.abort()
      })
      try {
        if (role === 'MANAGER') {
          const preview = await request('/preview', { bundle: fixture.bundle })
          batchId = (
            await request('/register', {
              bundle: fixture.bundle,
              checksum: preview.checksum,
              confirm: true,
            })
          ).id
          await request(`/${batchId}/rehearse`, {
            capture: qa.command('form-vehicle', 'qa-manager-vehicle', 'page-vehicle', false),
            expectedVersion: 0,
            confirm: true,
          })
        }
        const page = await signIn(context, 'ADMIN')
        if (role === 'ADMIN') {
          await navigate(page, 'Dealers')
          await page
            .getByRole('textbox', { name: /^(Buscar dealer o ID|Search dealers or ID)$/ })
            .fill('HGS Apex · DEMO QA permanente')
          await page
            .getByRole('button', { name: /^(Ver|View) dealer HGS Apex · DEMO QA permanente$/ })
            .click()
          await page
            .getByRole('tab', {
              name: text('Formularios y páginas', 'Forms and pages'),
              exact: true,
            })
            .click()
        } else {
          await navigate(page, text('Configuración', 'Settings'))
          await navigate(page, text('Respaldo GHL', 'GHL backups'))
        }
        const panel = page.locator('.capture-migration')
        await expect(panel).toBeVisible()
        if (role === 'ADMIN') {
          await panel.locator('input[type="file"]').setInputFiles({
            name: 'inventario-QA.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(fixture.bundle)),
          })
          await panel
            .getByRole('button', {
              name: text('Validar inventario', 'Validate inventory'),
              exact: true,
            })
            .click()
          await expect(panel.locator('.capture-preview')).toContainText(
            text('Mapeo y consentimiento conservados', 'Mapping and consent preserved'),
          )
          const register = panel.getByRole('button', {
            name: text('Revisar registro QA', 'Review QA registration'),
          })
          await register.click()
          await page.keyboard.press('Escape')
          await expect(page.locator('.capture-dialog')).toHaveCount(0)
          await expect(register).toBeFocused()
          await register.click()
          const dialog = page.locator('.capture-dialog')
          await dialog.getByRole('checkbox').check()
          await dialog
            .getByRole('button', { name: text('Confirmar operación QA', 'Confirm QA operation') })
            .click()
          await expect(dialog).toHaveCount(0)
          const batches = await (await context.request.get(`${base}?dealerId=${qaDealer}`)).json()
          batchId = batches.items.find(
            (batch: { locationId: string }) => batch.locationId === fixture.prefix,
          ).id
          const form = panel.getByRole('form', {
            name: text('Ensayo de captura QA', 'QA capture rehearsal'),
          })
          const prepare = panel.getByRole('button', {
            name: text('Preparar alternativa QA', 'Prepare QA alternative'),
          })
          await expect(prepare).toBeDisabled()
          async function fill(
            formId: string,
            requestId: string,
            pageId: string,
            marketing: boolean,
          ) {
            await form
              .getByRole('button', {
                name: text('Limpiar borrador de captura', 'Clear capture draft'),
              })
              .click()
            await form
              .getByRole('combobox', { name: text('Formulario QA', 'QA form') })
              .selectOption(formId)
            if (pageId)
              await form
                .getByRole('combobox', { name: text('Página de origen QA', 'QA source page') })
                .selectOption(pageId)
            await form.getByLabel(text('ID de captura QA', 'QA capture ID')).fill(requestId)
            await form.getByLabel('Nombre QA').fill('Comprador sintético APX-G09')
            await form.getByLabel('Correo QA').fill(`${requestId}@example.test`)
            await form.getByLabel('Vehículo de interés QA').fill('Alternativa QA · conservar texto')
            await form.getByRole('checkbox').nth(0).check()
            if (marketing) await form.getByRole('checkbox').nth(1).check()
            await form
              .getByRole('button', { name: text('Registrar ensayo QA', 'Record QA rehearsal') })
              .click()
            await expect(panel.locator('.capture-notice')).toContainText(
              text('Captura QA conciliada', 'QA capture reconciled'),
            )
          }
          await fill('form-vehicle', 'qa-ui-vehicle', 'page-vehicle', false)
          await form
            .getByRole('button', { name: text('Registrar ensayo QA', 'Record QA rehearsal') })
            .click()
          await expect(panel.locator('.capture-notice')).toContainText(
            text('Captura repetida', 'Repeated capture'),
          )
          await fill('form-visit', 'qa-ui-visit', '', true)
          await expect(prepare).toBeEnabled()
          for (const action of ['prepare', 'return'] as const) {
            await panel
              .getByRole('button', {
                name:
                  action === 'prepare'
                    ? text('Preparar alternativa QA', 'Prepare QA alternative')
                    : text('Restaurar selección GHL', 'Restore GHL selection'),
                exact: true,
              })
              .click()
            const confirm = page.locator('.capture-dialog')
            await confirm
              .getByLabel(text('Motivo del cambio', 'Reason for the change'))
              .fill('Ensayo QA temporal sin redirecciones ni envíos externos.')
            await confirm.getByRole('checkbox').check()
            const alignment = await confirm.locator('.capture-check').evaluate((label) => {
              const box = label.querySelector('input')!.getBoundingClientRect()
              const text = label.querySelector('span')!.getBoundingClientRect()
              return { height: box.height, offset: box.top - text.top }
            })
            expect(alignment.height).toBe(16)
            expect(Math.abs(alignment.offset)).toBeLessThanOrEqual(3)
            await confirm
              .getByRole('button', { name: text('Confirmar operación QA', 'Confirm QA operation') })
              .focus()
            await page.keyboard.press('Enter')
            await expect(confirm).toHaveCount(0)
          }
        } else {
          await expect(
            panel.getByRole('button', { name: text('Preparar ejemplo QA', 'Prepare QA sample') }),
          ).toHaveCount(0)
          await panel
            .locator('.capture-batches article')
            .filter({ hasText: fixture.bundle.locationName })
            .filter({ hasText: 'v0' })
            .last()
            .getByRole('button', { name: text('Ver inventario', 'View inventory') })
            .click()
        }
        const response = await context.request.get(`${base}/${batchId}?dealerId=${qaDealer}`)
        expect(response.status()).toBe(200)
        const data = await response.json()
        expect(data.deliveryEnabled).toBe(false)
        expect(data.captures).toHaveLength(role === 'ADMIN' ? 2 : 1)
        expect(data.owner).toBe('ghl')
        expect(data.version).toBe(role === 'ADMIN' ? 2 : 0)
        const vehicle = data.captures.find(
          (capture: { formId: string }) => capture.formId === 'form-vehicle',
        )
        expect(vehicle.normalized.sourcePageId).toBe('page-vehicle')
        expect(vehicle.normalized.consent.marketingAccepted).toBe(false)
        expect(vehicle.comparison).toEqual({
          fieldsMatch: true,
          consentMatch: true,
          originMatch: true,
        })
        if (role === 'ADMIN')
          expect(data.history.map((entry: { action: string }) => entry.action)).toEqual([
            'return',
            'prepare',
          ])
        await panel
          .locator('.capture-record')
          .filter({ hasText: vehicle.requestId })
          .locator('summary')
          .click()
        await expect(panel).toContainText(text('No aceptado', 'Not accepted'))
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        ).toBeLessThanOrEqual(1)
        mkdirSync('output/evidence/apx-g09-local', { recursive: true })
        await panel
          .getByRole('heading', {
            name: text('Formularios y páginas', 'Forms and pages'),
            exact: true,
          })
          .scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g09-local/${role}-${language}-inventory.png`,
        })
        await panel.locator('.capture-record').first().scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g09-local/${role}-${language}-capture.png`,
        })
        const foreign = await context.request.get(
          `${base}/${batchId}?dealerId=72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77`,
        )
        expect(foreign.status()).toBe(role === 'ADMIN' ? 404 : 403)
      } finally {
        await closeContext(context)
        qa.cleanup(fixture)
      }
    })
  }
}

test('APX-G09 advisor keeps daily operations and cannot read or mutate capture migration', async ({
  browser,
}) => {
  const fixture = qa.create(`qa-g09-${randomUUID()}`)
  const session = fixture.sessions.advisor
  const context = await contextFor(browser, 'ADMIN', 'es', 390, {
    id: session.userId,
    token: session.token,
    hash: session.hash,
  })
  try {
    const page = await signIn(context, 'ADMIN')
    await expect(page.locator('.app-shell')).toBeVisible()
    await expect(page.getByRole('tab', { name: 'Formularios y páginas' })).toHaveCount(0)
    const get = await context.request.get(`${base}?dealerId=${qaDealer}`)
    expect(get.status()).toBe(403)
    for (const path of [
      '/preview',
      '/register',
      `/${randomUUID()}/rehearse`,
      `/${randomUUID()}/prepare`,
      `/${randomUUID()}/return`,
    ]) {
      const post = await context.request.post(`${base}${path}?dealerId=${qaDealer}`, {
        data: { confirm: true },
      })
      expect(post.status()).toBe(403)
    }
  } finally {
    await closeContext(context)
    qa.cleanup(fixture)
  }
})
