import { test, expect } from '@playwright/test'
import type { Route } from '@playwright/test'
import { writeFileSync } from 'node:fs'
import {
  adminSession,
  contextFor,
  measure,
  navigate,
  removeAdminSession,
  signIn,
  type QaRole,
} from './apx-q01.helpers'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })
const cases = [
  { role: 'MANAGER', es: 'Inicio', en: 'Home', paths: ['/auth/dashboard'] },
  { role: 'MANAGER', es: 'Bandeja', en: 'Inbox', paths: ['/auth/conversations'] },
  { role: 'MANAGER', es: 'Contactos', en: 'Contacts', paths: ['/auth/contacts'] },
  { role: 'MANAGER', es: 'Oportunidades', en: 'Opportunities', paths: ['/auth/opportunities'] },
  { role: 'MANAGER', es: 'Inventario', en: 'Inventory', paths: ['/auth/inventory/available'] },
  { role: 'MANAGER', es: 'Tareas', en: 'Tasks', paths: ['/auth/tasks'] },
  {
    role: 'MANAGER',
    es: 'Automatizaciones',
    en: 'Automations',
    paths: ['/auth/automation/workflows', '/auth/automation/workflow-folders'],
  },
  { role: 'MANAGER', es: 'SofIA', en: 'SofIA', paths: ['/auth/conversation-agents'] },
  { role: 'MANAGER', es: 'Visitas', en: 'Visits', paths: ['/auth/appointments'] },
  {
    role: 'MANAGER',
    es: 'Resultados',
    en: 'Results',
    paths: ['/auth/reports/contacts', '/auth/reports/cohorts'],
  },
  { role: 'MANAGER', es: 'Meta', en: 'Meta', paths: ['/auth/reports/meta-signals'] },
  {
    role: 'MANAGER',
    es: 'Configuración',
    en: 'Settings',
    paths: ['/auth/dealer/profile'],
    noEmptyProfile: true,
  },
  { role: 'ADMIN', es: 'Dealers', en: 'Dealers', paths: ['/auth/admin/dealers'] },
  { role: 'ADMIN', es: 'Usuarios', en: 'Users', paths: ['/auth/admin/users'] },
] as const

function empty(value: unknown): unknown {
  if (Array.isArray(value)) return []
  if (typeof value === 'number') return 0
  if (value && typeof value === 'object')
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        /^(limit|offset|version|schemaVersion|freshnessMinutes)$/.test(key) ? item : empty(item),
      ]),
    )
  return value
}

test('APX-Q01 controlled loading, empty and recoverable error states in ES/EN without changing QA records', async ({
  browser,
}) => {
  test.setTimeout(600_000)
  const results: object[] = []
  const selectedLanguage = process.env.BDC_QA_STATE_LANGUAGE
  if (selectedLanguage && !['es', 'en'].includes(selectedLanguage))
    throw new Error('BDC_QA_STATE_LANGUAGE must be es or en')
  const languages = selectedLanguage ? [selectedLanguage as 'es' | 'en'] : (['es', 'en'] as const)
  const admin = adminSession()
  try {
    for (const language of languages)
      for (const [index, module] of cases.entries())
        for (const state of ['loading', 'empty', 'error'] as const) {
          const context = await contextFor(browser, module.role as QaRole, language, 390, admin)
          let release = () => {}
          const gate = new Promise<void>((resolve) => {
            release = resolve
          })
          let matched = 0
          let completed = 0
          const message =
            language === 'en'
              ? 'Temporary QA query interruption.'
              : 'Consulta QA temporalmente interrumpida.'
          const handler = async (route: Route) => {
            const request = route.request(),
              pathname = new URL(request.url()).pathname.replace(/^\/backend/, '')
            if (
              request.method() !== 'GET' ||
              !(module.paths as readonly string[]).includes(pathname)
            )
              return route.fallback()
            matched++
            if (state === 'error' || (state === 'empty' && 'noEmptyProfile' in module)) {
              return route.fulfill({
                status: state === 'error' ? 503 : 404,
                contentType: 'application/json',
                body: JSON.stringify({ error: message }),
              })
            }
            const response = await route.fetch()
            if (state === 'loading') {
              await gate
              try {
                await route.fulfill({ response })
              } catch {
                /* Context was closed after the controlled state. */
              }
              return
            }
            await route.fulfill({ response, json: empty(await response.json()) })
            completed++
          }
          await context.route('**/backend/auth/**', handler)
          try {
            const page = await signIn(context, module.role as QaRole)
            await expect(page.locator('html')).toHaveAttribute('lang', language)
            await navigate(page, module[language])
            await expect
              .poll(() => matched, { message: `${module.es} primary route` })
              .toBeGreaterThan(0)
            if (state === 'error' || (state === 'empty' && 'noEmptyProfile' in module)) {
              if ('noEmptyProfile' in module) {
                await expect(page.locator('.dealer-settings-recovery')).toBeVisible()
                await expect(page.locator('.dealer-settings-form')).toHaveCount(0)
              } else {
                const alert = page
                  .locator('.content [role="alert"]')
                  .filter({ hasText: /\S/ })
                  .first()
                await expect(alert).toBeVisible()
                if (language === 'en')
                  await expect(alert).not.toContainText(/No pudimos|Reintentar|Intenta de nuevo/)
              }
            } else if (state === 'loading') {
              await expect(
                page
                  .locator('.content')
                  .getByText(/Cargando|Loading|Consultando|Consulting/)
                  .first(),
              ).toBeVisible()
            } else {
              await expect.poll(() => completed).toBeGreaterThan(0)
              await expect(
                page
                  .locator('.content')
                  .getByText(/^(Cargando|Loading|Consultando|Consulting)/)
                  .first(),
              ).toHaveCount(0)
              await expect(
                page.locator(
                  '.content .inbox-conversation-card,.content .opportunity-card,.content .task-card',
                ),
              ).toHaveCount(0)
            }
            const info = await measure(page)
            expect(info.overflow, `${module.es} ${language} ${state}`).toBeLessThanOrEqual(1)
            expect(info.unnamed).toEqual([])
            await page.screenshot({
              path: `output/evidence/apx-q01-state-${module.role.toLowerCase()}-${index}-${language}-${state}-local-2026-12-28.png`,
              fullPage: true,
              animations: 'disabled',
            })
            results.push({ module: module.es, role: module.role, language, state, ...info })
            release()
            if (state === 'error') {
              await context.unroute('**/backend/auth/**', handler)
              await page.reload()
              await page.locator('.app-shell').waitFor()
              await expect.poll(async () => (await measure(page)).headings).toEqual(info.headings)
              await expect(
                page
                  .locator('.content')
                  .getByText(/^(Cargando|Loading|Consultando|Consulting)/)
                  .first(),
              ).toHaveCount(0)
              await expect(page.locator('.content [role="alert"]')).toHaveCount(0)
            }
          } finally {
            release()
            await context.unrouteAll({ behavior: 'wait' })
            await context.close()
          }
        }
    expect(results).toHaveLength(languages.length * cases.length * 3)
    writeFileSync(
      `output/evidence/apx-q01-states${selectedLanguage ? '-' + selectedLanguage : ''}-local-2026-12-28.json`,
      JSON.stringify(results, null, 2),
    )
  } finally {
    removeAdminSession(admin)
  }
})
