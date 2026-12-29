import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  closeContext,
  contextFor,
  isolatedDealer,
  navigate,
  qaDealer,
  signIn,
} from './apx-q01.helpers'

const qa = createRequire(import.meta.url)('../scripts/apx-g05-qa-fixture.cjs')
const api = 'http://127.0.0.1:3045'
let container = ''
type Fixture = {
  prefix: string
  label: string
  dealer: string
  contactId: string
  conversationId: string
  agentId: string
  managerId: string
  advisorId: string
  sourceId: string
  units: Array<{ vin: string; model: string }>
}
test.beforeAll(async () => {
  mkdirSync('output/evidence/apx-g05-local', { recursive: true })
  container = 'hgs-apx-g05-qa-' + randomUUID().slice(0, 8)
  execFileSync(
    'docker',
    [
      'run',
      '-d',
      '--rm',
      '--name',
      container,
      '--network',
      'hgs-crm_default',
      '-p',
      '127.0.0.1:3045:3045',
      '-e',
      'NODE_ENV=development',
      '-e',
      'DATABASE_URL=postgresql://bdc:bdc_runtime_local_only@postgres:5432/bdc_os_local',
      '--mount',
      `type=bind,source=${resolve('e2e/apx-g05-server.local.cjs')},target=/app/qa-script.cjs,readonly`,
      '1987-bdc-os-backend:local',
      'node',
      '-r',
      'module-alias/register',
      '/app/qa-script.cjs',
    ],
    { encoding: 'utf8' },
  )
  await expect
    .poll(
      async () => {
        try {
          return (await fetch(api + '/qa/health')).ok
        } catch {
          return false
        }
      },
      { timeout: 20000 },
    )
    .toBe(true)
})
test.afterAll(() => {
  if (container) execFileSync('docker', ['stop', container], { encoding: 'utf8' })
})
for (const role of ['MANAGER', 'ADVISOR'] as const)
  for (const language of ['es', 'en'] as const) {
    test(`APX-G05 ${role} ${language}: memory, reviewed draft, verified inventory and human attention`, async ({
      browser,
    }) => {
      test.setTimeout(120000)
      const fixture: Fixture = qa.create('qa-g05-' + randomUUID(), language)
      const context = await contextFor(browser, role, language, language === 'es' ? 1440 : 390)
      const assistancePath = `/backend/auth/conversations/${fixture.conversationId}/assistance?dealerId=${qaDealer}`
      await context.route('**/backend/auth/conversation-agents/*/draft', async (route) => {
        const payload = route.request().postDataJSON()
        if (payload.conversationId !== fixture.conversationId) return route.abort()
        const result = await route.fetch({
          url: api + new URL(route.request().url()).pathname.replace('/backend', ''),
        })
        await route.fulfill({ response: result })
      })
      await context.route('**/backend/auth/conversations/*/assistance?*', (route) => {
        if (
          new URL(route.request().url()).pathname !==
          `/backend/auth/conversations/${fixture.conversationId}/assistance`
        )
          return route.abort()
        return route.continue()
      })
      await context.route('**/backend/auth/inventory/demand', (route) => {
        if (route.request().postDataJSON()?.conversationId !== fixture.conversationId)
          return route.abort()
        return route.continue()
      })
      await context.route('**/backend/auth/inventory/revalidate?*', (route) => {
        if (!fixture.units.some((unit) => unit.vin === route.request().postDataJSON()?.vin))
          return route.abort()
        return route.continue()
      })
      try {
        await context.request.post(api + '/qa/config', {
          data: { vins: fixture.units.slice(1).map((unit) => unit.vin), defer: false },
        })
        const page = await signIn(context, role)
        await navigate(page, language === 'es' ? 'Bandeja' : 'Inbox')
        await page.locator('.topbar .search input').fill(fixture.label)
        await page.getByRole('button', { name: new RegExp(fixture.label) }).click()
        await page
          .getByRole('region', {
            name: language === 'es' ? 'Historial de mensajes' : 'Message history',
          })
          .waitFor()
        const reply = page.locator('#inbox-reply-draft')
        await reply.fill('My untouched draft / Mi borrador sin reemplazar')
        await page
          .getByRole('button', {
            name: language === 'es' ? 'Contexto de SofIA' : 'SofIA context',
            exact: true,
          })
          .click()
        const panel = page.locator('.sofia-assistance')
        await expect(panel).toContainText(
          language === 'es' ? 'Asistida · solo borradores' : 'Assisted · draft only',
        )
        await panel
          .locator('summary')
          .filter({ hasText: language === 'es' ? 'Memoria del comprador' : 'Buyer memory' })
          .click()
        await expect(panel).toContainText('2000')
        await expect(panel).toContainText('22000')
        await panel
          .locator('summary')
          .filter({
            hasText: language === 'es' ? 'Objetivos de conversación' : 'Conversation objectives',
          })
          .click()
        await expect(panel).toContainText(language === 'es' ? 'Horario de visita' : 'Visit time')
        await page.screenshot({
          path: `output/evidence/apx-g05-local/${role.toLowerCase()}-${language}-context.png`,
        })
        await panel
          .getByRole('button', {
            name: language === 'es' ? 'Crear borrador con SofIA' : 'Create draft with SofIA',
            exact: true,
          })
          .click()
        const dialog = page.getByRole('dialog').last()
        await dialog.locator('select').selectOption(fixture.agentId)
        await dialog.locator('input[type=checkbox]').first().check()
        await dialog
          .getByRole('button', { name: /^(Generar borrador|Generate draft)$/, exact: true })
          .click()
        const review = page.locator('#sofia-reviewed-draft')
        await expect(review).toBeVisible()
        await expect(reply).toHaveValue('My untouched draft / Mi borrador sin reemplazar')
        expect(await review.inputValue()).toContain(
          language === 'en' ? '$22,000 total budget' : 'presupuesto total de $22,000',
        )
        const use = dialog.getByRole('button', {
          name: language === 'es' ? 'Usar borrador revisado' : 'Use reviewed draft',
          exact: true,
        })
        await expect(use).toBeDisabled()
        await dialog.locator('.inbox-agent-review input[type=checkbox]').check()
        await use.click()
        await expect(dialog).toHaveCount(0)
        await expect(reply).toHaveValue(/22,000/)
        const stats = await (await context.request.get(api + '/qa/stats')).json()
        const last = stats.calls.at(-1)
        expect(last.facts.down_payment_declared).toBe('2000')
        expect(last.facts.vehicle_budget_total).toBe('22000')
        expect(last.language).toBe(language)

        await page
          .getByTitle(language === 'es' ? 'Proponer vehículos' : 'Propose vehicles', {
            exact: true,
          })
          .click()
        const inventory = page.locator('.inbox-inventory-dialog')
        await inventory.locator('input[type=checkbox]').check()
        await inventory.locator('button[type=submit]').click()
        await expect(inventory.locator('.inventory-proposal-options article')).toHaveCount(2)
        await expect(inventory.locator('.inventory-proposal-options')).not.toContainText(
          fixture.units[0].vin,
        )
        const mazda = inventory
          .locator('.inventory-proposal-options article')
          .filter({ hasText: fixture.units[1].vin })
        await expect(mazda).toContainText('20,900')
        await mazda.getByRole('button').click()
        await expect(reply).toHaveValue(
          language === 'en' ? /I found a.*Mazda CX-5/ : /Encontré.*Mazda CX-5/,
        )
        const draftBeforeHandoff = await reply.inputValue()

        await page
          .getByRole('button', {
            name: language === 'es' ? 'Contexto de SofIA' : 'SofIA context',
            exact: true,
          })
          .click()
        await panel
          .getByRole('button', {
            name: language === 'es' ? 'Tomar atención humana' : 'Take human control',
            exact: true,
          })
          .click()
        await expect(panel).toContainText(
          language === 'es'
            ? 'Atención humana · SofIA detenida'
            : 'Human attention · SofIA stopped',
        )
        await expect(
          panel.getByRole('button', {
            name: language === 'es' ? 'Crear borrador con SofIA' : 'Create draft with SofIA',
          }),
        ).toBeDisabled()
        const callsBefore = (await (await context.request.get(api + '/qa/stats')).json()).calls
          .length
        const blocked = await context.request.post(
          `${api}/auth/conversation-agents/${fixture.agentId}/draft`,
          {
            data: {
              dealerId: qaDealer,
              conversationId: fixture.conversationId,
              confirmExternalProcessing: true,
            },
          },
        )
        expect(blocked.status()).toBe(409)
        expect((await (await context.request.get(api + '/qa/stats')).json()).calls.length).toBe(
          callsBefore,
        )
        expect((await (await context.request.get(assistancePath)).json()).context.mode).toBe(
          'human',
        )
        await page.screenshot({
          path: `output/evidence/apx-g05-local/${role.toLowerCase()}-${language}-human.png`,
        })
        await page.keyboard.press('Escape')
        await expect(reply).toHaveValue(draftBeforeHandoff)
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(1)
        expect(
          (
            await context.request.get(
              `/backend/auth/conversations/${fixture.conversationId}/assistance?dealerId=${isolatedDealer}`,
            )
          ).status(),
        ).toBe(403)
        await page.reload()
        const persisted = await (await context.request.get(assistancePath)).json()
        expect(persisted.context.mode).toBe('human')
        expect((await (await context.request.get(api + '/qa/stats')).json()).sends).toHaveLength(0)
      } finally {
        await closeContext(context)
        qa.cleanup(fixture)
      }
    })
  }
for (const change of ['human', 'inventory'] as const) {
  test(`APX-G05 rejects a draft when ${change} changes during generation`, async ({ browser }) => {
    test.setTimeout(60000)
    const fixture: Fixture = qa.create('qa-g05-' + randomUUID(), 'es')
    const role = change === 'human' ? 'ADVISOR' : 'MANAGER'
    const context = await contextFor(browser, role, 'es', 1440)
    try {
      await signIn(context, role)
      await context.request.post(api + '/qa/config', {
        data: { vins: fixture.units.slice(1).map((unit) => unit.vin), defer: true },
      })
      const request = context.request.post(
        `${api}/auth/conversation-agents/${fixture.agentId}/draft`,
        {
          data: {
            dealerId: qaDealer,
            conversationId: fixture.conversationId,
            confirmExternalProcessing: true,
            ...(change === 'inventory'
              ? {
                  inventoryProposal: {
                    requested: 'Toyota RAV4',
                    alternatives: ['Mazda CX-5', 'Honda CR-V'],
                    budgetUsd: 22000,
                    condition: 'used',
                  },
                }
              : {}),
          },
        },
      )
      await expect
        .poll(async () => (await (await context.request.get(api + '/qa/stats')).json()).pending)
        .toBe(1)
      if (change === 'human') {
        const takeover = await context.request.put(
          `${api}/auth/conversations/${fixture.conversationId}/assistance?dealerId=${qaDealer}`,
          { data: { mode: 'human', revision: 0, confirm: true } },
        )
        expect(takeover.status()).toBe(200)
      } else {
        qa.database(
          `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query(
      'UPDATE public.inventory_units SET price_cents=price_cents+100,row_version=row_version+1 WHERE tenant_id=$1 AND vin=$2',
      [${JSON.stringify(qaDealer)}, ${JSON.stringify(fixture.units[1].vin)}],
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
        )
      }
      await context.request.post(api + '/qa/release')
      const response = await request
      expect(response.status()).toBe(409)
      const body = await response.json()
      expect(body.draft).toBeUndefined()
      expect(body.options).toBeUndefined()
      expect((await (await context.request.get(api + '/qa/stats')).json()).sends).toHaveLength(0)
    } finally {
      await context.request.post(api + '/qa/release')
      await closeContext(context)
      qa.cleanup(fixture)
    }
  })
}
