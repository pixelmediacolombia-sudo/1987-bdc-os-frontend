import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { frontendUrl } from './local-target'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })
const demoCommand = (check = false) =>
  JSON.parse(
    execFileSync(process.execPath, ['scripts/seed-apx-w01-qa.cjs', ...(check ? ['--check'] : [])], {
      encoding: 'utf8',
    }),
  ) as {
    contactName: string
    messages: number
    appointments: { id: string; day: string }[]
    ids: { advisorVisit: string; managerVisit: string }
  }
const qaCredentials = () =>
  Object.fromEntries(
    readFileSync('.env.qa.local', 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const split = line.indexOf('=')
        return [line.slice(0, split), line.slice(split + 1)]
      }),
  )

test('APX-W01 keeps the review demonstration visible in the same permanent QA profiles', async ({
  browser,
}) => {
  test.setTimeout(120_000)
  const demo = demoCommand()
  // A repeated preparation must preserve IDs, dates and manually edited states.
  expect(demoCommand()).toEqual(demo)
  const credentials = qaCredentials()
  for (const role of ['MANAGER', 'ADVISOR'] as const) {
    const context = await browser.newContext({
      viewport: { width: role === 'MANAGER' ? 1440 : 390, height: 844 },
    })
    try {
      await context.route('**/*', (route) =>
        ['localhost', '127.0.0.1', '::1'].includes(new URL(route.request().url()).hostname)
          ? route.continue()
          : route.abort('blockedbyclient'),
      )
      const page = await context.newPage()
      const navigate = async (name: string) => {
        const menu = page.getByRole('button', { name: 'Abrir navegación', exact: true })
        if (await menu.isVisible()) await menu.click()
        await page
          .getByRole('navigation', { name: 'Navegación principal' })
          .getByRole('button', { name, exact: true })
          .click()
      }
      const shot = async (name: string) => {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(1)
        await page.screenshot({
          path: `output/evidence/${process.env.BDC_EVIDENCE_PREFIX ?? ''}apx-w01-demo-permanente-${role.toLowerCase()}-${name}-2026-12-28.png`,
          fullPage: true,
          animations: 'disabled',
        })
      }
      await page.goto(frontendUrl)
      await page.getByLabel('Correo electrónico').fill(credentials[`QA_META_${role}_EMAIL`])
      await page
        .getByLabel('Contraseña', { exact: true })
        .fill(credentials[`QA_META_${role}_PASSWORD`])
      await page.getByRole('button', { name: 'Entrar', exact: true }).click()
      await page.getByRole('heading', { name: 'Resumen de hoy', exact: true }).waitFor()
      await expect(page.locator('.lead-row').filter({ hasText: demo.contactName })).toBeVisible()
      await shot('hoy')
      await navigate('Bandeja')
      await page.locator('.inbox-conversation-card').filter({ hasText: demo.contactName }).click()
      const history = page.getByRole('region', { name: 'Historial de mensajes', exact: true })
      await expect(history.locator('.inbox-message')).toHaveCount(10)
      await history.evaluate((e) => {
        e.scrollTop = e.scrollHeight
      })
      await expect(history).toContainText('Demostración permanente responsive')
      if (role === 'ADVISOR')
        await expect(page.getByRole('combobox', { name: 'Asignar conversación' })).toBeDisabled()
      await shot('bdc')
      await navigate('Visitas')
      await expect(page.locator('.calendar-layout')).toBeVisible()
      const picker = page.getByLabel('Día de visita', { exact: true })
      const visitDay = demo.appointments.find((a) => a.id === demo.ids.advisorVisit)!.day
      if (await picker.isVisible()) await picker.fill(visitDay)
      else {
        // Permanent appointments keep their original dates when QA runs on a later day.
        const viewport = page.viewportSize()!
        await page.setViewportSize({ width: 390, height: viewport.height })
        await picker.fill(visitDay)
        await expect(picker).toHaveValue(visitDay)
        await page.setViewportSize(viewport)
      }
      const advisorVisit = page
        .locator('.calendar-agenda-item')
        .filter({ hasText: 'APX-W01 QA · visita con VIN' })
      await expect(advisorVisit).toBeVisible()
      const managerVisit = page
        .locator('.calendar-agenda-item')
        .filter({ hasText: 'APX-W01 QA · cita privada del gestor' })
      if (role === 'ADVISOR') await expect(managerVisit).toHaveCount(0)
      else await expect(managerVisit).toBeVisible()
      await shot('visitas')
    } finally {
      await context.close()
    }
  }
  // No cleanup of the contact, messages, opportunities or visits: user review data.
  expect(demoCommand(true)).toEqual(demo)
})
