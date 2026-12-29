import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { frontendUrl } from './local-target'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })
type Fixture = {
  dealers: string[]
  users: string[]
  tokens: string[]
  contacts: string[]
  conversations: string[]
  opportunities: string[]
  appointments: string[]
  contactName: string
  day: string
}
const command = (script: string) =>
  execFileSync(
    'docker',
    [
      'compose',
      'exec',
      '-T',
      '-e',
      'DATABASE_URL=postgresql://bdc_local:bdc_local_only_not_for_production@postgres:5432/bdc_os_local',
      'backend',
      'node',
      '-r',
      'module-alias/register',
      '-e',
      script,
    ],
    { encoding: 'utf8' },
  )
const credentials = () =>
  Object.fromEntries(
    readFileSync('.env.qa.local', 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const split = line.indexOf('=')
        return [line.slice(0, split), line.slice(split + 1)]
      }),
  )

test('APX-W01 real QA sessions: Hoy → BDC, long thread, mobile visits, keyboard-sized viewport and role scope', async ({
  browser,
}) => {
  test.setTimeout(300_000)
  // Keep a stable review case in both QA profiles, independently of isolated tests.
  execFileSync(process.execPath, ['scripts/seed-apx-w01-qa.cjs'], { stdio: 'pipe' })
  const fixture: Fixture = JSON.parse(
    command(`;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const helper = require('./dist/features/reports/presentation/http/meta-signals.local.fixture')
  let f
  try {
    f = await helper.createMetaFixture(p)
    f.contactName = 'APX-W01 QA-018 · caso móvil ' + f.contacts[0].slice(0, 8)
    await p.query('UPDATE public.contacts SET display_name=$1 WHERE id=$2', [
      f.contactName,
      f.contacts[0],
    ])
    await p.query(
      "UPDATE public.messages SET created_at=now()-interval '50 minutes' WHERE conversation_id=$1",
      [f.conversations[0]],
    )
    for (let i = 1; i <= 36; i++)
      await p.query(
        "INSERT INTO public.messages (tenant_id,conversation_id,external_id,direction,sender_type,content,status,created_at) VALUES ($1,$2,$3,'inbound','client',$4,'received',now()-($5::text||' minutes')::interval)",
        [
          f.dealers[0],
          f.conversations[0],
          'apx-w01:' + f.conversations[0] + ':' + i,
          'QA-018 · mensaje ' +
            i +
            ' · Busco una unidad disponible para visitar el dealer. Texto de prueba responsive, sin envío a proveedores.',
          50 - i,
        ],
      )
    f.day = (
      await p.query("SELECT to_char(now() AT TIME ZONE 'America/Bogota','YYYY-MM-DD') AS day")
    ).rows[0].day
    await p.query(
      "UPDATE public.appointments SET starts_at=($1::date+time '16:00') AT TIME ZONE 'America/Bogota',ends_at=($1::date+time '17:00') AT TIME ZONE 'America/Bogota' WHERE id=ANY($2::uuid[])",
      [f.day, f.appointments],
    )
    process.stdout.write(JSON.stringify(f))
  } catch (e) {
    if (f) await helper.removeMetaFixture(p, f)
    throw e
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
`),
  )
  const qa = credentials()
  try {
    for (const role of ['MANAGER', 'ADVISOR'] as const) {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
      try {
        await context.route('**/*', (route) =>
          ['localhost', '127.0.0.1', '::1'].includes(new URL(route.request().url()).hostname)
            ? route.continue()
            : route.abort('blockedbyclient'),
        )
        const page = await context.newPage()
        page.setDefaultTimeout(15_000)
        const outgoing: string[] = []
        page.on('request', (request) => {
          if (request.method() === 'POST' && /messages|generate|draft/.test(request.url()))
            outgoing.push(request.url())
        })
        const navigate = async (name: string) => {
          const menu = page.getByRole('button', { name: 'Abrir navegación', exact: true })
          if (await menu.isVisible()) await menu.click()
          await page
            .getByRole('navigation', { name: 'Navegación principal' })
            .getByRole('button', { name, exact: true })
            .click()
        }
        const shot = async (name: string, fullPage = true) => {
          expect(
            await page.evaluate(
              () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
            ),
          ).toBeLessThanOrEqual(1)
          await page.screenshot({
            path: `output/evidence/${process.env.BDC_EVIDENCE_PREFIX ?? ''}apx-w01-${role.toLowerCase()}-${name}-local-2026-12-28.png`,
            fullPage,
            animations: 'disabled',
          })
        }
        await page.goto(frontendUrl)
        await page.getByLabel('Correo electrónico').fill(qa[`QA_META_${role}_EMAIL`])
        await page.getByLabel('Contraseña', { exact: true }).fill(qa[`QA_META_${role}_PASSWORD`])
        await page.getByRole('button', { name: 'Entrar', exact: true }).click()
        await page.getByRole('heading', { name: 'Resumen de hoy' }).waitFor()
        for (const width of role === 'MANAGER' ? [390, 320, 768, 1440] : [390]) {
          await page.setViewportSize({ width, height: 844 })
          await navigate('Inicio')
          await expect(page.getByRole('status')).toContainText('Consultado a las')
          const row = page.locator('.lead-row').filter({ hasText: fixture.contactName })
          await expect(row).toBeVisible()
          await expect(row).toContainText(/Sin respuesta desde hace (49|5[0-5]) min/)
          await shot(`hoy-${width}`)
          await row.click()
          await expect(page.locator('.inbox-thread-heading')).toContainText(fixture.contactName)
          const history = page.getByRole('region', { name: 'Historial de mensajes' })
          // Contact detail intentionally returns the ten most recent messages.
          await expect(history.locator('.inbox-message')).toHaveCount(10)
          expect(await history.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true)
          const textarea = page.getByRole('textbox', { name: 'Escribe tu mensaje', exact: true })
          await textarea.fill('Borrador QA local APX-W01 · no enviar')
          if (role === 'ADVISOR')
            await expect(
              page.getByRole('combobox', { name: 'Asignar conversación' }),
            ).toBeDisabled()
          else
            await expect(page.getByRole('combobox', { name: 'Asignar conversación' })).toBeEnabled()
          await history.focus()
          await page.keyboard.press('End')
          await expect.poll(() => history.evaluate((e) => e.scrollTop)).toBeGreaterThan(0)
          await expect(history).toContainText('QA-018 · mensaje 36')
          await expect(textarea).toHaveValue('Borrador QA local APX-W01 · no enviar')
          if (width <= 850) {
            const composer = await page.locator('.inbox-reply-form').boundingBox()
            expect(composer!.y + composer!.height).toBeLessThanOrEqual(844)
          }
          await shot(`bdc-hilo-${width}`, false)
          if (role === 'ADVISOR') {
            await page.setViewportSize({ width: 390, height: 560 })
            await textarea.focus()
            const send = page.getByRole('button', { name: 'Enviar mensaje', exact: true })
            await expect(send).toBeVisible()
            await expect(textarea).toBeInViewport()
            const frame = await send.boundingBox()
            expect(frame!.y + frame!.height).toBeLessThanOrEqual(560)
            await shot('bdc-viewport-teclado', false)
            await page.setViewportSize({ width: 844, height: 390 })
            await textarea.scrollIntoViewIfNeeded()
            await expect(send).toBeInViewport()
            await shot('bdc-horizontal', false)
            await page.setViewportSize({ width: 390, height: 844 })
          }
          await page.getByRole('button', { name: 'Regresar a la bandeja', exact: true }).click()
          await expect(page.locator('.inbox-list-panel')).toBeVisible()
          if (role === 'MANAGER' && width === 320) {
            await page.route(
              '**/backend/auth/appointments?**',
              (route) =>
                route.fulfill({
                  status: 503,
                  contentType: 'application/json',
                  body: JSON.stringify({ error: 'Agenda QA temporalmente no disponible.' }),
                }),
              { times: 1 },
            )
          }
          await navigate('Visitas')
          await expect(page.getByRole('heading', { name: 'Visitas', exact: true })).toBeVisible()
          if (role === 'MANAGER' && width === 320) {
            await expect(page.getByRole('alert')).toContainText(
              'Agenda QA temporalmente no disponible.',
            )
            await shot('visitas-error-320')
            await page.getByRole('button', { name: 'Reintentar', exact: true }).click()
            await expect(page.getByRole('alert')).toHaveCount(0)
          }
          const dayPicker = page.getByLabel('Día de visita', { exact: true })
          if (await dayPicker.isVisible()) await dayPicker.fill(fixture.day)
          await expect(page.locator('.calendar-loading')).toHaveCount(0)
          const appointment = page
            .locator('.calendar-agenda-item')
            .filter({ hasText: fixture.contactName })
            .filter({ hasText: 'QA-018 · visita con VIN' })
          await expect(appointment).toHaveCount(1)
          await expect(appointment).toContainText('pendiente de verificación')
          await expect(appointment).toContainText('pendiente de conciliación')
          if (role === 'ADVISOR')
            await expect(
              page.getByRole('button', { name: 'Disponibilidad', exact: true }),
            ).toHaveCount(0)
          else
            await expect(
              page.getByRole('button', { name: 'Disponibilidad', exact: true }),
            ).toBeVisible()
          if (role === 'ADVISOR') {
            await expect(
              page
                .locator('.calendar-agenda-item')
                .filter({ hasText: fixture.contactName })
                .filter({ hasText: 'Cita privada de gestor QA' }),
            ).toHaveCount(0)
            const forbidden = await page.request.patch(
              `${frontendUrl}/backend/auth/appointments/${fixture.appointments[1]}?dealerId=${fixture.dealers[0]}`,
              { data: { status: 'confirmed' } },
            )
            expect([403, 404]).toContain(forbidden.status())
          }
          await shot(`visitas-${width}`)
          if (width <= 850) {
            await page.getByRole('button', { name: 'Ver semana', exact: true }).click()
            const week = page.getByRole('region', { name: 'Calendario semanal desplazable' })
            await week.scrollIntoViewIfNeeded()
            expect(await week.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true)
            await week.focus()
            await page.keyboard.press('ArrowRight')
            await expect.poll(() => week.evaluate((e) => e.scrollLeft)).toBeGreaterThan(0)
            // Day headings and their time tracks remain aligned after horizontal scroll.
            const columnLeft = await page
              .locator('.calendar-day-track')
              .first()
              .evaluate((e) => e.getBoundingClientRect().left)
            const headingLeft = await page
              .locator('.calendar-day-heading')
              .first()
              .evaluate((e) => e.getBoundingClientRect().left)
            expect(Math.abs(columnLeft - headingLeft)).toBeLessThanOrEqual(1)
            await week.evaluate((e) => {
              e.scrollLeft = e.scrollWidth
            })
            await expect(page.locator('.calendar-day-heading').last()).toBeInViewport()
            await shot(`semana-${width}`)
            await page.getByRole('button', { name: 'Ocultar semana', exact: true }).click()
          }
          await page.getByRole('button', { name: 'Nueva cita', exact: true }).click()
          const dialog = page.getByRole('dialog', { name: 'Nueva cita', exact: true })
          await expect(dialog).toBeVisible()
          await dialog
            .getByRole('button', { name: 'Guardar cita', exact: true })
            .scrollIntoViewIfNeeded()
          await expect(
            dialog.getByRole('button', { name: 'Guardar cita', exact: true }),
          ).toBeInViewport()
          await shot(`nueva-cita-${width}`, false)
          if (role === 'ADVISOR') {
            const title = 'APX-W01 QA · cita móvil ' + fixture.contacts[0].slice(0, 8)
            await dialog.getByLabel('Nombre de la cita', { exact: true }).fill(title)
            await dialog.getByLabel('Fecha', { exact: true }).fill(fixture.day)
            await dialog.getByLabel('Hora de inicio', { exact: true }).fill('15:00')
            await dialog.getByRole('combobox', { name: /^Duración/ }).selectOption('30')
            await dialog
              .getByRole('combobox', { name: /^Responsable/ })
              .selectOption(fixture.users[1])
            await dialog
              .getByRole('combobox', { name: /^Contacto/ })
              .selectOption(fixture.contacts[0])
            await dialog
              .getByRole('combobox', { name: /^Oportunidad vinculada/ })
              .selectOption(fixture.opportunities[0])
            await dialog.getByRole('combobox', { name: /^Recordatorio/ }).selectOption('')
            const saved = page.waitForResponse(
              (response) =>
                response.request().method() === 'POST' &&
                new URL(response.url()).pathname.endsWith('/auth/appointments'),
            )
            await dialog.getByRole('button', { name: 'Guardar cita', exact: true }).click()
            const response = await saved
            expect(response.status()).toBe(201)
            fixture.appointments.push((await response.json()).appointment.id)
            await expect(dialog).toHaveCount(0)
            const created = page.locator('.calendar-agenda-item').filter({ hasText: title })
            await expect(created).toBeVisible()
            await created.getByRole('button', { name: 'Reprogramar', exact: true }).click()
            const reschedule = page.getByRole('dialog', { name: 'Reprogramar cita', exact: true })
            await reschedule.getByLabel('Hora de inicio', { exact: true }).fill('15:30')
            await reschedule
              .getByRole('button', { name: 'Guardar nueva hora', exact: true })
              .click()
            await expect(reschedule).toHaveCount(0)
            await expect(created.locator('.calendar-agenda-time')).toContainText('3:30')
            await shot('visita-creada-reprogramada')
            await created.getByLabel('Estado de ' + title).selectOption('cancelled')
            await expect(created.getByLabel('Estado de ' + title)).toHaveValue('cancelled')
          } else await dialog.getByRole('button', { name: 'Cancelar', exact: true }).click()
          if (role === 'MANAGER' && width === 320) {
            await page.getByRole('button', { name: 'Disponibilidad', exact: true }).click()
            const availability = page.getByRole('dialog', {
              name: 'Disponibilidad semanal',
              exact: true,
            })
            await availability
              .getByRole('button', { name: 'Guardar disponibilidad', exact: true })
              .scrollIntoViewIfNeeded()
            await expect(
              availability.getByRole('button', { name: 'Guardar disponibilidad', exact: true }),
            ).toBeInViewport()
            await shot('disponibilidad-320', false)
            await availability.getByRole('button', { name: 'Cancelar', exact: true }).click()
          }
          if (role === 'ADVISOR') {
            await dayPicker.fill('2028-01-06')
            await expect(page.getByText('Agenda libre', { exact: true })).toBeVisible()
            await shot('visitas-sin-citas')
            await dayPicker.fill(fixture.day)
            await expect(
              page.getByRole('combobox', {
                name: 'Estado de APX-W01 QA · cita móvil ' + fixture.contacts[0].slice(0, 8),
                exact: true,
              }),
            ).toHaveValue('cancelled')
          }
          await page.reload()
          await expect(page.locator('.app-shell')).toBeVisible()
          await expect(page.getByLabel('Correo electrónico')).toHaveCount(0)
        }
        expect(outgoing).toEqual([])
      } finally {
        await context.close()
      }
    }
  } finally {
    command(
      `;(async () => {
  const h = require('./dist/features/reports/presentation/http/meta-signals.local.fixture')
  const p = h.localMetaPool()
  try {
    await h.removeMetaFixture(p, ${JSON.stringify(fixture)})
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
`,
    )
  }
})
