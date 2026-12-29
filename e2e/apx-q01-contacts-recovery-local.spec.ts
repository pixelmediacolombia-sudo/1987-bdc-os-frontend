import { test, expect } from '@playwright/test'
import { closeContext, contextFor, navigate, signIn } from './apx-q01.helpers'

test('APX-Q01 contact query failure is unavailable, never a confirmed empty directory; Retry recovers ES/EN', async ({
  browser,
}) => {
  test.setTimeout(90_000)
  for (const language of ['es', 'en'] as const) {
    const context = await contextFor(browser, 'MANAGER', language, 390)
    try {
      const page = await signIn(context, 'MANAGER')
      await context.route('**/backend/auth/contacts?**', (route) =>
        route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Controlled QA interruption' }),
        }),
      )
      await navigate(page, language === 'en' ? 'Contacts' : 'Contactos')
      await expect(page.locator('.contacts-alert')).toBeVisible()
      await expect(page.locator('.contacts-count')).toHaveText('—')
      await expect(
        page.getByText(language === 'en' ? 'No contacts yet' : 'Aún no hay contactos', {
          exact: true,
        }),
      ).toHaveCount(0)
      await expect(page.locator('.contacts-table')).toHaveCount(0)
      await page.screenshot({
        path: `output/evidence/apx-q01-state-manager-2-${language}-error-local-2026-12-28.png`,
        fullPage: true,
      })
      await context.unroute('**/backend/auth/contacts?**')
      await page
        .locator('.contacts-alert')
        .getByRole('button', { name: language === 'en' ? 'Retry' : 'Reintentar', exact: true })
        .click()
      await expect(page.locator('.contacts-alert')).toHaveCount(0)
      await expect(page.locator('.contacts-table')).toBeVisible()
      await expect(page.locator('.contacts-count')).not.toHaveText('—')
      await expect(
        page.locator('.contact-primary').filter({ hasText: 'APX-Q01 QA · idiomas' }),
      ).toBeVisible()
      await page.screenshot({
        path: `output/evidence/apx-q01-contactos-recuperados-${language}-local-2026-12-28.png`,
        fullPage: true,
      })
    } finally {
      await closeContext(context)
    }
  }
})
