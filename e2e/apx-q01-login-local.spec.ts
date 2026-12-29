import { test, expect } from '@playwright/test'
import { closeContext, contextFor, credentials, signIn } from './apx-q01.helpers'
import { frontendUrl } from './local-target'

test('APX-Q01 sign-in ES/EN, narrow viewport, native validation and service recovery', async ({
  browser,
}) => {
  test.setTimeout(120_000)
  for (const language of ['es', 'en'] as const)
    for (const width of [1440, 320]) {
      const context = await contextFor(browser, 'MANAGER', language, width)
      try {
        const page = await context.newPage()
        await page.goto(frontendUrl)
        await expect(
          page.getByRole('heading', { name: language === 'en' ? 'Sign in' : 'Inicia sesión' }),
        ).toBeVisible()
        const email = page.getByLabel(/^(Correo electrónico|Email address)$/)
        const password = page.getByLabel(/^(Contraseña|Password)$/)
        let requests = 0
        page.on('request', (request) => {
          if (request.url().endsWith('/auth/login')) requests++
        })
        await page.getByRole('button', { name: /^(Entrar|Sign in)$/ }).click()
        expect(
          await email.evaluate((element: HTMLInputElement) => element.validity.valueMissing),
        ).toBe(true)
        await email.fill(credentials().QA_META_MANAGER_EMAIL)
        await expect(password).toHaveAttribute('autocomplete', 'current-password')
        expect(requests).toBe(0)
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(1)
        await page.screenshot({
          path: `output/evidence/apx-q01-login-${language}-${width}-local-2026-12-28.png`,
          fullPage: true,
        })
        await context.route('**/backend/auth/session', (route) =>
          route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }),
        )
        await page.reload()
        await expect(page.getByRole('alert')).toContainText(
          language === 'en' ? 'Could not connect' : 'No pudimos conectar',
        )
        await page.screenshot({
          path: `output/evidence/apx-q01-login-error-${language}-${width}-local-2026-12-28.png`,
          fullPage: true,
        })
        await context.unroute('**/backend/auth/session')
        const workspace = await signIn(context, 'MANAGER')
        await expect(workspace.locator('html')).toHaveAttribute('lang', language)
      } finally {
        await closeContext(context)
      }
    }
})
