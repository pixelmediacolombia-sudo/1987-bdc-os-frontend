import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import {
  adminSession,
  closeContext,
  contextFor,
  navigate,
  qaDealer,
  removeAdminSession,
  signIn,
} from './apx-q01.helpers'

for (const role of ['ADMIN', 'MANAGER'] as const) {
  test(`APX-G08 ${role}: permanent operations evidence through the real local API`, async ({
    browser,
  }) => {
    test.setTimeout(120000)
    const session = role === 'ADMIN' ? adminSession() : undefined
    const context = await contextFor(browser, role, 'es', role === 'ADMIN' ? 1440 : 390, session)
    try {
      const page = await signIn(context, role)
      if (role === 'ADMIN') {
        await navigate(page, 'Dealers')
        await page
          .getByRole('textbox', { name: 'Buscar dealer o ID' })
          .fill('HGS Apex · DEMO QA permanente')
        await page.getByRole('button', { name: 'Ver dealer HGS Apex · DEMO QA permanente' }).click()
        await page.getByRole('tab', { name: 'Meta', exact: true }).click()
      } else {
        await navigate(page, 'Meta')
      }
      const panel = page.locator('.commercial-routes-card')
      await panel.getByRole('combobox', { name: /^Canal/ }).selectOption('instagram')
      await panel.getByRole('button', { name: 'Consultar pendientes' }).click()
      await expect(panel).toContainText('APX-G08 QA · resultado incierto revisado')
      const response = await context.request.get(
        `/backend/auth/commercial-signal-routes/reconciliation?dealerId=${qaDealer}&channel=instagram`,
      )
      expect(response.status()).toBe(200)
      const data = await response.json()
      const owned = data.items.filter((item: { recordId: string }) =>
        item.recordId.startsWith('30900000-0000-4000-8000-'),
      )
      expect(owned).toHaveLength(2)
      for (const item of owned) {
        expect(item.isQa).toBe(true)
        expect(item.frozen).toBe(true)
        expect(item.reconciled).toBe(true)
        expect(item.attempts).toBe(0)
        expect(item.ackId).toBeNull()
        expect(item.review.reference).toMatch(/^qa:/)
      }
      await panel.getByRole('button', { name: 'Consultar historial de selección' }).click()
      const historyResponse = await context.request.get(
        `/backend/auth/commercial-signal-routes/history?dealerId=${qaDealer}&channel=instagram`,
      )
      expect(historyResponse.status()).toBe(200)
      const history = await historyResponse.json()
      expect(history.route).toBeNull()
      expect(history.items[0].action).toBe('rollback')
      expect(history.items[1].action).toBe('stage')
      expect(history.items[0].revertsHistoryId).toBe(history.items[1].id)
      await expect(panel.getByRole('button', { name: 'Restaurar selección anterior' })).toHaveCount(
        0,
      )
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1)
      mkdirSync('output/evidence/apx-g08-operations-local', { recursive: true })
      await panel.getByRole('heading', { name: 'Conciliación operativa' }).scrollIntoViewIfNeeded()
      await page.screenshot({
        path: `output/evidence/apx-g08-operations-local/${role}-permanent-reviews.png`,
      })
      await panel.getByRole('heading', { name: 'Historial de selección' }).scrollIntoViewIfNeeded()
      await page.screenshot({
        path: `output/evidence/apx-g08-operations-local/${role}-permanent-history.png`,
      })
    } finally {
      await closeContext(context, role)
      if (session) removeAdminSession(session)
    }
  })
}
