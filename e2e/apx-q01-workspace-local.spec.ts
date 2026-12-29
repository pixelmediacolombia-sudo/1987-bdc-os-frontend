import { test, expect } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import {
  adminSession,
  closeContext,
  contextFor,
  measure,
  navigate,
  removeAdminSession,
  seedLanguageDemo,
  signIn,
  type QaRole,
} from './apx-q01.helpers'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

test('APX-Q01 module matrix: permanent QA roles, desktop/mobile, ES/EN and accessible controls', async ({
  browser,
}) => {
  test.setTimeout(360_000)
  seedLanguageDemo()
  const admin = adminSession()
  const results: object[] = []
  try {
    for (const role of ['MANAGER', 'ADVISOR', 'ADMIN'] as QaRole[])
      for (const language of ['es', 'en'] as const)
        for (const width of [1440, 390]) {
          const context = await contextFor(browser, role, language, width, admin)
          try {
            const page = await signIn(context, role)
            const errors: string[] = []
            page.on('pageerror', (error) => errors.push(error.message))
            await expect(page.locator('html')).toHaveAttribute('lang', language)
            const names = await page.locator('.sidebar .nav-item span').allTextContents()
            for (const [index, name] of names.entries()) {
              await navigate(page, name)
              await page.waitForTimeout(150)
              await expect(page.locator('.content h1').first()).toBeVisible()
              if (name === 'Resultados' || name === 'Results') {
                await expect(page.locator('.breadcrumb strong')).toHaveText(name)
                await expect(page.locator('.content h1').first()).toHaveText(name)
                await expect(
                  page
                    .locator('.sidebar nav')
                    .getByRole('button', { name: /^(Reportes|Reports)$/ }),
                ).toHaveCount(0)
              }
              const info = await measure(page)
              expect(info.overflow, `${role} ${language} ${width} ${name}`).toBeLessThanOrEqual(1)
              expect(info.language).toBe(language)
              expect(info.mains).toBe(1)
              expect(info.unnamed).toEqual([])
              const key = `${role.toLowerCase()}-${language}-${width}-${index}-${name.replace(/[^a-z0-9]/gi, '_')}`
              await page.screenshot({
                path: `output/evidence/apx-q01-${key}-local-2026-12-28.png`,
                fullPage: true,
                animations: 'disabled',
              })
              results.push({ role, language, width, name, ...info, errors: [...errors] })
              expect(errors).toEqual([])
            }
          } finally {
            await closeContext(context)
          }
        }
    expect(results).toHaveLength(104)
    writeFileSync(
      'output/evidence/apx-q01-matrix-local-2026-12-28.json',
      JSON.stringify(results, null, 2),
    )
  } finally {
    removeAdminSession(admin)
  }
})
