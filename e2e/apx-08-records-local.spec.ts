import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { frontendUrl } from './local-target'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })

type Fixture = {
  dealers: string[]
  users: string[]
  contacts: string[]
  opportunities: string[]
  opportunityTitles: string[]
  tasks: string[]
  taskTitles: string[]
  contactName: string
}

function fixtureCommand(script: string): string {
  return execFileSync(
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
}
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

test('APX08 real local records, persistent QA logins, CRUD, navigation, roles and responsive states', async ({
  browser,
}) => {
  test.setTimeout(240_000)
  const fixture: Fixture = JSON.parse(
    fixtureCommand(
      "(async()=>{const f=require('./dist/features/tasks/presentation/http/apx08-records.local.fixture');const p=require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool();try{process.stdout.write(JSON.stringify(await f.createRecordsFixture(p)))}finally{await p.end()}})().catch(e=>{console.error(e);process.exit(1)})",
    ),
  )
  const qa = credentials()
  try {
    for (const [role, viewport] of [
      ['MANAGER', { width: 1440, height: 900 }],
      ['ADVISOR', { width: 390, height: 844 }],
    ] as const) {
      const context = await browser.newContext({ viewport })
      try {
        await context.route('**/*', (route) =>
          ['localhost', '127.0.0.1', '::1'].includes(new URL(route.request().url()).hostname)
            ? route.continue()
            : route.abort('blockedbyclient'),
        )
        const page = await context.newPage()
        page.setDefaultTimeout(15_000)
        const navigate = async (name: string) => {
          await page.locator('.app-shell').waitFor()
          const toggle = page.getByRole('button', { name: 'Abrir navegación' })
          if (viewport.width < 761) {
            await toggle.waitFor({ state: 'visible' })
            await toggle.click()
          }
          await page
            .getByRole('navigation', { name: 'Navegación principal' })
            .getByRole('button', { name, exact: true })
            .click()
        }
        const shot = async (name: string) => {
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
          ).toBeLessThanOrEqual(1)
          await page.screenshot({
            path: `output/evidence/${process.env.BDC_EVIDENCE_PREFIX ?? ''}apx-08-${name}-local-2026-12-28.png`,
            fullPage: true,
            animations: 'disabled',
          })
        }
        await page.goto(frontendUrl)
        await page.getByLabel('Correo electrónico').fill(qa[`QA_META_${role}_EMAIL`])
        await page.getByLabel('Contraseña', { exact: true }).fill(qa[`QA_META_${role}_PASSWORD`])
        await page.getByRole('button', { name: 'Entrar' }).click()
        await page.getByRole('heading', { name: 'Resumen de hoy' }).waitFor()
        await navigate('Contactos')
        await page
          .getByRole('textbox', { name: 'Buscar contactos', exact: true })
          .fill(fixture.contactName)
        await page.getByRole('button', { name: `Abrir ficha de ${fixture.contactName}` }).click()
        const drawer = page.getByRole('dialog', { name: fixture.contactName })
        await expect(
          drawer.getByRole('button', {
            name: `Abrir oportunidad: ${fixture.opportunityTitles[0]}`,
            exact: true,
          }),
        ).toBeVisible()
        if (role === 'ADVISOR')
          await expect(drawer.getByText(fixture.opportunityTitles[1], { exact: true })).toHaveCount(
            0,
          )
        await shot(role === 'MANAGER' ? 'contacto-escritorio' : 'contacto-asesor-movil')
        if (role === 'MANAGER') {
          await drawer.getByRole('button', { name: 'Editar', exact: true }).click()
          const editor = page.getByRole('dialog', { name: 'Editar contacto' })
          await editor.getByLabel('Teléfono', { exact: true }).fill('+15550180808')
          await editor.getByRole('button', { name: 'Guardar cambios' }).click()
          await expect(drawer).toContainText('+15550180808')
        }
        await drawer.getByRole('button', { name: 'Ver oportunidades', exact: true }).click()
        await expect(page.getByLabel('Contexto del registro')).toContainText(fixture.contactName)
        await expect(
          page.locator('.opportunity-card').filter({ hasText: fixture.opportunityTitles[0] }),
        ).toBeVisible()
        await expect(page.getByRole('combobox', { name: /Dealer/ })).toHaveCount(0)
        const board = page.getByRole('region', { name: 'Tablero de oportunidades por etapa' })
        expect(await board.evaluate((element) => element.scrollWidth > element.clientWidth)).toBe(
          true,
        )
        expect(
          await page
            .locator('.opportunity-lane')
            .first()
            .evaluate((element) => element.getBoundingClientRect().width),
        ).toBeGreaterThanOrEqual(320)
        const initialLeft = await board.evaluate((element) => element.scrollLeft)
        await expect(
          page.getByRole('button', { name: /Ver etapas anteriores|Ver etapas siguientes/ }),
        ).toHaveCount(0)
        await board.focus()
        await page.keyboard.press('ArrowRight')
        await expect
          .poll(() => board.evaluate((element) => element.scrollLeft))
          .toBeGreaterThan(initialLeft)
        const afterRight = await board.evaluate((element) => element.scrollLeft)
        await page.keyboard.press('ArrowLeft')
        await expect
          .poll(() => board.evaluate((element) => element.scrollLeft))
          .toBeLessThan(afterRight)
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
        ).toBeLessThanOrEqual(1)
        const boardFrame = await board.boundingBox()
        expect(boardFrame!.y + boardFrame!.height).toBeLessThanOrEqual(viewport.height - 12)
        expect(await board.evaluate((element) => getComputedStyle(element).overflowX)).toBe(
          'scroll',
        )
        if (role === 'MANAGER') {
          await page.setViewportSize({ width: viewport.width, height: 720 })
          await expect
            .poll(async () => {
              const frame = await board.boundingBox()
              return frame!.y + frame!.height
            })
            .toBeLessThanOrEqual(708)
          await page.setViewportSize(viewport)
          await expect
            .poll(async () => {
              const frame = await board.boundingBox()
              return frame!.y + frame!.height
            })
            .toBeLessThanOrEqual(viewport.height - 12)
        }
        if (role === 'MANAGER') {
          await page.getByRole('button', { name: 'Nueva oportunidad' }).click()
          const create = page.getByRole('dialog', { name: 'Nueva oportunidad' })
          await expect(create.getByText(/Se asociará al contacto seleccionado/)).toBeVisible()
          const newTitle = 'APX08 · oportunidad creada ' + fixture.contacts[0].slice(0, 8)
          await create.getByLabel('Nombre de la oportunidad').fill(newTitle)
          const saved = page.waitForResponse(
            (response) =>
              response.request().method() === 'POST' &&
              response.url().endsWith('/auth/opportunities'),
          )
          await create.getByRole('button', { name: 'Crear oportunidad' }).click()
          const createdResponse = await saved
          expect(createdResponse.status()).toBe(201)
          const created = (await createdResponse.json()).opportunity
          fixture.opportunities.push(created.id)
          expect(created.contactId).toBe(fixture.contacts[0])
          const card = page.locator('.opportunity-card').filter({ hasText: newTitle })
          await expect(card.locator('select,input,textarea')).toHaveCount(0)
          await card
            .getByRole('button', { name: 'Abrir oportunidad: ' + newTitle, exact: true })
            .click()
          const detail = page.getByRole('dialog', { name: newTitle, exact: true })
          await detail.getByLabel('Etapa de ' + newTitle).selectOption('working')
          await detail
            .getByLabel('Próxima acción', { exact: true })
            .fill('Confirmar disponibilidad QA')
          await detail
            .getByRole('textbox', { name: 'Notas', exact: true })
            .fill('Notas compactas APX08')
          await page.route('**/backend/auth/opportunities/' + created.id + '?**', (route) =>
            route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({ error: 'Guardado QA interrumpido.' }),
            }),
          )
          await detail.getByRole('button', { name: 'Guardar cambios' }).click()
          await expect(detail.getByRole('alert')).toContainText('Guardado QA interrumpido.')
          await expect(detail.getByRole('textbox', { name: 'Notas', exact: true })).toHaveValue(
            'Notas compactas APX08',
          )
          await page.unroute('**/backend/auth/opportunities/' + created.id + '?**')
          await detail.getByRole('button', { name: 'Guardar cambios' }).click()
          await expect(detail.getByText('Cambios guardados.', { exact: true })).toBeVisible()
          await expect(detail.getByLabel('Historial de ' + newTitle)).toContainText(
            'etapa, próxima acción, notas',
          )
          await shot('compacto-panel-gestor')
          await detail.getByRole('button', { name: 'Archivar oportunidad', exact: true }).click()
          await expect(card).toHaveCount(0)
          await detail.getByRole('button', { name: 'Restaurar oportunidad' }).click()
          await expect(
            detail.getByRole('button', { name: 'Archivar oportunidad', exact: true }),
          ).toBeEnabled()
          await detail.getByRole('button', { name: 'Cerrar oportunidad' }).click()
          await expect(card).toBeVisible()
          for (let index = 0; index < 6; index++) {
            const response = await page.request.post(frontendUrl + '/backend/auth/opportunities', {
              data: {
                dealerId: fixture.dealers[0],
                title: 'APX08 volumen QA ' + index,
                contactId: fixture.contacts[0],
                contactName: fixture.contactName,
                stage: 'working',
                nextAction: 'Seguimiento de prueba ' + index,
              },
            })
            expect(response.status()).toBe(201)
            fixture.opportunities.push((await response.json()).opportunity.id)
          }
          await page.getByRole('button', { name: 'Actualizar oportunidades' }).click()
          const lane = page.locator('.opportunity-lane.lane-working')
          const laneList = lane.locator('.opportunity-cards')
          await expect(laneList.locator('.opportunity-card')).toHaveCount(10)
          const headerTop = await lane
            .locator('header')
            .evaluate((e) => e.getBoundingClientRect().top)
          expect(await laneList.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true)
          await laneList.evaluate((e) => {
            e.scrollTop = e.scrollHeight
          })
          expect(await lane.locator('header').evaluate((e) => e.getBoundingClientRect().top)).toBe(
            headerTop,
          )
          expect(await board.evaluate((e) => e.scrollTop)).toBe(0)
          await laneList.evaluate((e) => {
            e.scrollTop = 0
          })
          await shot('compacto-tablero-volumen')
          await shot('oportunidades-escritorio')
        } else {
          await expect(page.getByRole('button', { name: 'Configurar etapas' })).toHaveCount(0)
          await expect(page.getByRole('combobox', { name: /^Responsable de/ })).toHaveCount(0)
          await shot('oportunidades-asesor-movil')
        }
        const ownCard = page
          .locator('.opportunity-card')
          .filter({ hasText: fixture.opportunityTitles[0] })
        await ownCard
          .getByRole('button', {
            name: 'Abrir oportunidad: ' + fixture.opportunityTitles[0],
            exact: true,
          })
          .click()
        const ownDetail = page.getByRole('dialog', {
          name: fixture.opportunityTitles[0],
          exact: true,
        })
        if (role === 'ADVISOR') {
          await expect(ownDetail.getByRole('combobox', { name: /^Responsable de/ })).toHaveCount(0)
          await ownDetail
            .getByRole('textbox', { name: 'Notas', exact: true })
            .fill('Seguimiento del asesor QA APX08')
          await ownDetail.getByRole('button', { name: 'Guardar cambios' }).click()
          await expect(ownDetail.getByText('Cambios guardados.', { exact: true })).toBeVisible()
          await shot('compacto-panel-asesor-movil')
        }
        await ownDetail.getByRole('button', { name: 'Ver tareas', exact: true }).click()
        await expect(page.getByLabel('Contexto del registro')).toContainText(
          fixture.opportunityTitles[0],
        )
        await expect(page.getByText(fixture.taskTitles[0], { exact: true })).toBeVisible()
        await expect(page.getByText(fixture.taskTitles[1], { exact: true })).toHaveCount(0)
        await shot(role === 'MANAGER' ? 'tareas-escritorio' : 'tareas-asesor-movil')
        await page.getByRole('button', { name: 'Abrir oportunidad', exact: true }).click()
        await expect(page.locator('.opportunity-card')).toHaveCount(1)
        await page.getByRole('button', { name: 'Abrir contacto', exact: true }).click()
        await expect(page.getByRole('dialog', { name: fixture.contactName })).toBeVisible()
        await page.getByRole('button', { name: 'Ver tareas del contacto' }).click()
        await expect(page.getByText(fixture.taskTitles[2], { exact: true })).toBeVisible()
        await expect(page.getByText(fixture.taskTitles[1], { exact: true })).toHaveCount(
          role === 'MANAGER' ? 1 : 0,
        )
        if (role === 'ADVISOR') {
          const taskRow = page.locator('.task-card').filter({ hasText: fixture.taskTitles[0] })
          await taskRow.getByLabel(`Estado de ${fixture.taskTitles[0]}`).selectOption('completed')
          await expect(taskRow).toHaveCount(0)
          await page.getByRole('button', { name: 'Completadas', exact: true }).click()
          await expect(page.getByText(fixture.taskTitles[0], { exact: true })).toBeVisible()
          await page.reload()
          await navigate('Tareas')
          await page.getByRole('button', { name: 'Completadas', exact: true }).click()
          const completed = page.locator('.task-card').filter({ hasText: fixture.taskTitles[0] })
          await expect(completed).toBeVisible()
          await completed.getByRole('button', { name: 'Abrir oportunidad' }).click()
          await page.getByRole('button', { name: 'Ver tareas', exact: true }).click()
          await expect(page.getByText('No hay tareas pendientes')).toBeVisible()
          await shot('tareas-vacio-movil')
          const denied = await page.request.patch(
            `${frontendUrl}/backend/auth/tasks/${fixture.tasks[1]}?dealerId=${fixture.dealers[0]}`,
            { data: { status: 'completed' } },
          )
          expect(denied.status()).toBe(404)
          expect(
            (
              await page.request.get(
                `${frontendUrl}/backend/auth/tasks?dealerId=${fixture.dealers[1]}`,
              )
            ).status(),
          ).toBe(403)
        } else {
          await page.route('**/backend/auth/tasks?**', (route) =>
            route.fulfill({
              status: 503,
              contentType: 'application/json',
              body: JSON.stringify({ error: 'Consulta QA interrumpida.' }),
            }),
          )
          await page.getByRole('button', { name: 'Actualizar', exact: true }).click()
          await expect(page.getByRole('alert')).toContainText('Consulta QA interrumpida.')
          await expect(page.locator('.task-card')).toHaveCount(0)
          await shot('tareas-error-escritorio')
          await page.unroute('**/backend/auth/tasks?**')
          await page.getByRole('button', { name: 'Reintentar', exact: true }).click()
          await expect(page.getByText(fixture.taskTitles[0], { exact: true })).toBeVisible()
        }
        await page.getByRole('button', { name: 'Quitar filtro del registro' }).click()
        await expect(page.getByLabel('Contexto del registro')).toHaveCount(0)
      } finally {
        await context.close()
      }
    }
  } finally {
    fixtureCommand(
      `;(async () => {
  const f = require('./dist/features/tasks/presentation/http/apx08-records.local.fixture')
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await f.removeRecordsFixture(p, ${JSON.stringify(fixture)})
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
