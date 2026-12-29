import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { closeContext, contextFor, navigate, qaDealer, signIn } from './apx-q01.helpers'

const qa = createRequire(import.meta.url)('../scripts/apx-g07-qa-fixture.cjs')
const base = '/backend/auth/dealer/operation-migrations'
for (const role of ['ADMIN', 'MANAGER'] as const)
  for (const language of ['es', 'en'] as const)
    test(`APX-G07 ${role} ${language}: operation reconciliation and calendar history`, async ({
      browser,
    }) => {
      test.setTimeout(150000)
      mkdirSync('output/evidence/apx-g07-local', { recursive: true })
      const fixture = qa.create('qa-g07-' + randomUUID()),
        session = fixture.sessions[role === 'ADMIN' ? 'admin' : 'manager']
      const context = await contextFor(browser, 'ADMIN', language, language === 'es' ? 1440 : 390, {
        id: session.userId,
        token: session.token,
        hash: session.hash,
      })
      let batchId = ''
      await context.route('**/backend/auth/dealer/operation-migrations**', (route) => {
        const request = route.request(),
          url = new URL(request.url())
        if (url.searchParams.get('dealerId') !== qaDealer) return route.abort()
        if (request.method() === 'GET') return route.continue()
        if (role !== 'ADMIN') return route.abort()
        const body = request.postDataJSON()
        if (url.pathname.endsWith('/preview') || url.pathname.endsWith('/import'))
          return body.bundle?.locationId === fixture.prefix ? route.continue() : route.abort()
        return batchId && url.pathname.endsWith(`/${batchId}/rollback`)
          ? route.continue()
          : route.abort()
      })
      try {
        const admin = { cookie: 'bdc_os_session=' + fixture.sessions.admin.token }
        if (role === 'MANAGER') {
          const p = await context.request.post(`${base}/preview?dealerId=${qaDealer}`, {
            headers: admin,
            data: { bundle: fixture.bundle },
          })
          expect(p.status()).toBe(200)
          const preview = await p.json()
          expect(preview.canImport).toBe(true)
          const imported = await context.request.post(`${base}/import?dealerId=${qaDealer}`, {
            headers: admin,
            data: { bundle: fixture.bundle, checksum: preview.checksum, confirm: true },
          })
          expect(imported.status()).toBe(200)
          batchId = (await imported.json()).id
        }
        const page = await signIn(context, 'ADMIN')
        if (role === 'ADMIN') {
          await navigate(page, 'Dealers')
          await page
            .getByRole('textbox', {
              name: language === 'en' ? 'Search dealers or ID' : 'Buscar dealer o ID',
              exact: true,
            })
            .fill('HGS Apex · DEMO QA permanente')
          await page
            .getByRole('button', { name: /^(Ver|View) dealer HGS Apex · DEMO QA permanente$/ })
            .click()
          await page
            .getByRole('tab', {
              name: language === 'es' ? 'Embudo y agenda' : 'Pipeline and calendar',
              exact: true,
            })
            .click()
        } else {
          await navigate(page, language === 'es' ? 'Configuración' : 'Settings')
          await navigate(page, language === 'es' ? 'Respaldo GHL' : 'GHL backups')
        }
        const panel = page.locator('.operation-migration')
        await expect(panel).toBeVisible()
        if (role === 'ADMIN') {
          const load = panel.getByRole('button', {
              name: language === 'es' ? 'Cargar inventario QA' : 'Load QA inventory',
            }),
            chooserPromise = page.waitForEvent('filechooser')
          await load.focus()
          await page.keyboard.press('Enter')
          await (
            await chooserPromise
          ).setFiles({
            name: 'embudo-agenda-QA.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(fixture.bundle)),
          })
          await panel
            .getByRole('button', {
              name: language === 'es' ? 'Validar vista previa' : 'Validate preview',
            })
            .click()
          await expect(panel.locator('.operation-preview')).toContainText(
            language === 'es' ? 'Lista para revisar' : 'Ready for review',
          )
          await panel
            .getByRole('button', {
              name: language === 'es' ? 'Revisar y confirmar lote' : 'Review and confirm batch',
            })
            .click()
          await expect(page.getByRole('alertdialog')).toBeVisible()
          await page.keyboard.press('Escape')
          await expect(page.getByRole('alertdialog')).toHaveCount(0)
          await panel
            .getByRole('button', {
              name: language === 'es' ? 'Revisar y confirmar lote' : 'Review and confirm batch',
            })
            .click()
          await page
            .getByRole('button', {
              name: language === 'es' ? 'Importar lote QA' : 'Import QA batch',
              exact: true,
            })
            .click()
          await expect(panel.locator('.operation-detail')).toBeVisible()
          const list = (await (await context.request.get(`${base}?dealerId=${qaDealer}`)).json())
            .items
          batchId = list.find((b: { locationId: string }) => b.locationId === fixture.prefix).id
        } else {
          await expect(
            panel.getByRole('button', {
              name: language === 'es' ? 'Cargar inventario QA' : 'Load QA inventory',
            }),
          ).toHaveCount(0)
          await panel
            .locator('.operation-batches article')
            .filter({ hasText: fixture.bundle.locationName })
            .getByRole('button', {
              name: language === 'es' ? 'Ver conciliación' : 'View reconciliation',
            })
            .click()
        }
        const detail = panel.locator('.operation-detail')
        await expect(detail).toContainText(
          language === 'es' ? 'Coincidentes: 17 · Diferencias: 0' : 'Matching: 17 · Differences: 0',
        )
        await expect(detail).toContainText(language === 'es' ? 'Solo llegada' : 'Arrival only')
        await expect(detail).toContainText(
          language === 'es' ? 'Venta QA verificada' : 'Verified QA sale',
        )
        const history = detail
          .locator('details')
          .filter({ hasText: fixture.bundle.records.appointments[0].data.title })
        await history.locator('summary').click()
        await expect(history).toContainText(language === 'es' ? 'Reprogramada' : 'Rescheduled')
        await page.screenshot({
          path: `output/evidence/apx-g07-local/${role.toLowerCase()}-${language}-history.png`,
        })
        await detail.locator('header').scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g07-local/${role.toLowerCase()}-${language}-detail.png`,
        })
        await panel.locator(':scope > header').scrollIntoViewIfNeeded()
        await page.screenshot({
          path: `output/evidence/apx-g07-local/${role.toLowerCase()}-${language}.png`,
        })
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(1)
        if (role === 'ADMIN') {
          await panel
            .locator('.operation-batches article')
            .filter({ hasText: fixture.bundle.locationName })
            .getByRole('button', {
              name: language === 'es' ? 'Revertir lote' : 'Roll back batch',
              exact: true,
            })
            .click()
          await page
            .getByRole('button', {
              name: language === 'es' ? 'Revertir lote QA' : 'Roll back QA batch',
              exact: true,
            })
            .click()
          await expect(panel.locator('.operation-detail')).toContainText(
            language === 'es' ? 'fueron retirados' : 'were removed',
          )
        }
      } finally {
        await closeContext(context)
        qa.cleanup(fixture)
      }
    })
