import { expect, test } from '@playwright/test'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { closeContext, contextFor, navigate, qaDealer, signIn } from './apx-q01.helpers'

const qa = createRequire(import.meta.url)('../scripts/apx-g09-qa-fixture.cjs')
for (const role of ['ADMIN', 'MANAGER'] as const) {
  test(`APX-G09 ${role}: permanent QA inventory and capture evidence remain visible`, async ({
    browser,
  }) => {
    const fixture = qa.create(`qa-g09-${randomUUID()}`)
    const session = fixture.sessions[role === 'ADMIN' ? 'admin' : 'manager']
    const context = await contextFor(browser, 'ADMIN', 'es', role === 'ADMIN' ? 1440 : 390, {
      id: session.userId,
      token: session.token,
      hash: session.hash,
    })
    try {
      const page = await signIn(context, 'ADMIN')
      if (role === 'ADMIN') {
        await navigate(page, 'Dealers')
        await page
          .getByRole('textbox', { name: 'Buscar dealer o ID', exact: true })
          .fill('HGS Apex · DEMO QA permanente')
        await page.getByRole('button', { name: 'Ver dealer HGS Apex · DEMO QA permanente' }).click()
        await page.getByRole('tab', { name: 'Formularios y páginas', exact: true }).click()
      } else {
        await navigate(page, 'Configuración')
        await navigate(page, 'Respaldo GHL')
      }
      const panel = page.locator('.capture-migration')
      await panel.getByRole('button', { name: 'Ver inventario', exact: true }).click()
      const base = `/backend/auth/dealer/capture-migrations`
      const list = await (await context.request.get(`${base}?dealerId=${qaDealer}`)).json()
      const item = list.items.find(
        (row: { locationId: string }) => row.locationId === 'qa-g09-permanent',
      )
      expect(item).toBeTruthy()
      const before = await (
        await context.request.get(`${base}/${item.id}?dealerId=${qaDealer}`)
      ).json()
      expect(before.captures).toHaveLength(2)
      expect(before.history).toHaveLength(2)
      expect(before.owner).toBe('ghl')
      expect(before.deliveryEnabled).toBe(false)
      expect(before.missingAssets).toEqual([])
      const declined = before.captures.find(
        (row: { normalized: { consent: { marketingAccepted: boolean } } }) =>
          !row.normalized.consent.marketingAccepted,
      )
      expect(declined).toBeTruthy()
      await panel
        .locator('.capture-record')
        .filter({ hasText: declined.requestId })
        .locator('summary')
        .click()
      await expect(panel).toContainText('No aceptado')
      await panel
        .locator('.capture-record')
        .filter({ hasText: declined.requestId })
        .scrollIntoViewIfNeeded()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1)
      mkdirSync('output/evidence/apx-g09-local', { recursive: true })
      await page.screenshot({ path: `output/evidence/apx-g09-local/${role}-permanent-capture.png` })
      await panel.locator('.capture-history').scrollIntoViewIfNeeded()
      await page.screenshot({ path: `output/evidence/apx-g09-local/${role}-permanent-history.png` })
      const after = await (
        await context.request.get(`${base}/${item.id}?dealerId=${qaDealer}`)
      ).json()
      expect(after).toEqual(before)
    } finally {
      await closeContext(context)
      qa.cleanup(fixture)
    }
  })
}
