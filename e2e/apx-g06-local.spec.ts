import { test, expect } from '@playwright/test'
import { createRequire } from 'node:module'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { closeContext, contextFor, navigate, qaDealer, signIn } from './apx-q01.helpers'

const qa = createRequire(import.meta.url)('../scripts/apx-g06-qa-fixture.cjs')
const base = '/backend/auth/dealer/workflow-migrations'
for (const role of ['ADMIN', 'MANAGER'] as const)
  for (const language of ['es', 'en'] as const)
    test(`APX-G06 ${role} ${language}: reviewed source, ownership and history`, async ({
      browser,
    }) => {
      test.setTimeout(120000)
      mkdirSync('output/evidence/apx-g06-local', { recursive: true })
      const fixture = qa.create('qa-g06-' + randomUUID()),
        session = fixture.sessions[role === 'ADMIN' ? 'admin' : 'manager']
      const context = await contextFor(browser, 'ADMIN', language, language === 'es' ? 1440 : 390, {
        id: session.userId,
        token: session.token,
        hash: session.hash,
      })
      const allowed = new Set<string>()
      await context.route('**/backend/auth/dealer/workflow-migrations**', (route) => {
        const url = new URL(route.request().url())
        if (url.searchParams.get('dealerId') !== qaDealer) return route.abort()
        if (route.request().method() === 'GET') return route.continue()
        if (role !== 'ADMIN') return route.abort()
        const payload = route.request().postDataJSON()
        if (url.pathname.endsWith('/inventory'))
          return payload.bundle?.locationId === fixture.prefix ? route.continue() : route.abort()
        const id = /workflow-migrations\/([^/]+)\//.exec(url.pathname)?.[1]
        return id && allowed.has(id) ? route.continue() : route.abort()
      })
      const asAdmin = { cookie: 'bdc_os_session=' + fixture.sessions.admin.token }
      try {
        if (role === 'MANAGER') {
          expect(
            (
              await context.request.post(`${base}/inventory?dealerId=${qaDealer}`, {
                headers: asAdmin,
                data: { confirm: true, bundle: fixture.bundle },
              })
            ).status(),
          ).toBe(200)
          const sources = (
            await (await context.request.get(`${base}?dealerId=${qaDealer}`)).json()
          ).items.filter((i: { name: string }) => i.name === fixture.bundle.workflows[0].name)
          expect(sources).toHaveLength(1)
          let item = sources[0]
          for (const action of ['rebuild', 'validate']) {
            expect(
              (
                await context.request.post(`${base}/${item.id}/${action}?dealerId=${qaDealer}`, {
                  headers: asAdmin,
                  data: {
                    confirm: true,
                    expectedRevision: item.revision,
                    requestKey: randomUUID(),
                  },
                })
              ).status(),
            ).toBe(200)
            item = (
              await (await context.request.get(`${base}/${item.id}?dealerId=${qaDealer}`)).json()
            ).item
          }
        }
        const page = await signIn(context, 'ADMIN')
        if (role === 'ADMIN') {
          await navigate(page, 'Dealers')
          await page
            .getByRole('textbox', {
              name: language === 'en' ? 'Search dealers or ID' : 'Buscar dealer o ID',
              exact: true,
            })
            .fill('HGS Apex · DEMO QA permanente')
          await page
            .getByRole('button', { name: /^(Ver|View) dealer HGS Apex · DEMO QA permanente$/ })
            .click()
          await page.getByRole('tab', { name: 'Workflows GHL', exact: true }).click()
        } else {
          await navigate(page, language === 'es' ? 'Automatizaciones' : 'Automations')
          await page.getByRole('button', { name: 'Workflows GHL', exact: true }).click()
        }
        const panel = page.locator('.workflow-migration')
        await expect(panel).toBeVisible()
        if (role === 'ADMIN') {
          const tools = panel.locator('.workflow-migration-tools'),
            load = tools.getByRole('button', {
              name: language === 'es' ? 'Cargar inventario QA' : 'Load QA inventory',
              exact: true,
            })
          const prepareBox = await tools.locator(':scope>button').boundingBox(),
            loadBox = await load.boundingBox()
          if (language === 'es') {
            expect(Math.abs(prepareBox!.y - loadBox!.y)).toBeLessThanOrEqual(1)
            expect(Math.abs(prepareBox!.height - loadBox!.height)).toBeLessThanOrEqual(1)
          }
          const chooserPromise = page.waitForEvent('filechooser')
          await load.focus()
          await page.keyboard.press('Enter')
          const chooser = await chooserPromise
          await chooser.setFiles({
            name: 'inventario-QA.json',
            mimeType: 'application/json',
            buffer: Buffer.from(JSON.stringify(fixture.bundle)),
          })
          await expect(panel).toContainText(language === 'es' ? '3 agregados' : '3 added')
          await expect(tools.locator('.workflow-migration-file-info')).toContainText(
            'inventario-QA.json',
          )
          await tools.screenshot({
            path: `output/evidence/apx-g06-local/admin-${language}-upload.png`,
          })
          const list = (await (await context.request.get(`${base}?dealerId=${qaDealer}`)).json())
            .items
          for (const i of list)
            if (fixture.bundle.workflows.some((w: { name: string }) => w.name === i.name))
              allowed.add(i.id)
        }
        await panel
          .getByRole('button', { name: new RegExp(fixture.bundle.workflows[0].name) })
          .click()
        const detail = panel.locator('.workflow-migration-detail')
        if (role === 'ADMIN') {
          await detail
            .getByRole('button', {
              name: language === 'es' ? 'Reconstruir borrador' : 'Reconstruct draft',
              exact: true,
            })
            .click()
          await expect(
            detail.getByRole('button', {
              name: language === 'es' ? 'Comparar casos QA' : 'Compare QA cases',
            }),
          ).toBeEnabled()
          await detail
            .getByRole('button', {
              name: language === 'es' ? 'Comparar casos QA' : 'Compare QA cases',
            })
            .click()
          await expect(detail.locator('.workflow-migration-validation h4')).toHaveText(
            language === 'es' ? 'Comparación QA aprobada' : 'QA comparison passed',
          )
          const activate = detail.getByRole('button', {
            name: language === 'es' ? 'Activar HGS QA' : 'Activate HGS QA',
          })
          await expect(activate).toBeDisabled()
          await detail.locator('.workflow-migration-control input').check()
          await activate.click()
          await expect(detail).toContainText(
            language === 'es'
              ? 'HGS · solo ejecuciones QA explícitas'
              : 'HGS · explicit QA runs only',
          )
          await page.screenshot({
            path: `output/evidence/apx-g06-local/admin-${language}-controlled.png`,
            fullPage: true,
          })
          const id =
            [...allowed].find((id) => id) &&
            (await (await context.request.get(`${base}?dealerId=${qaDealer}`)).json()).items.find(
              (i: { name: string }) => i.name === fixture.bundle.workflows[0].name,
            ).id
          const data = await (
            await context.request.get(`${base}/${id}?dealerId=${qaDealer}`)
          ).json()
          await detail
            .getByRole('combobox', {
              name: language === 'es' ? 'Versión a restaurar' : 'Version to restore',
            })
            .selectOption(data.history.find((h: { action: string }) => h.action === 'rebuild').id)
          await detail.locator('.workflow-migration-rollback input[type=checkbox]').check()
          await detail
            .getByRole('button', {
              name: language === 'es' ? 'Restaurar versión revisada' : 'Restore reviewed version',
            })
            .click()
          await expect(detail).toContainText(
            language === 'es' ? 'Pausado · requiere revisión' : 'Paused · review required',
          )
        } else {
          await expect(
            detail.getByRole('button', {
              name: language === 'es' ? 'Reconstruir borrador' : 'Reconstruct draft',
            }),
          ).toHaveCount(0)
          await expect(panel.locator('input[type=file]')).toHaveCount(0)
          await page.screenshot({
            path: `output/evidence/apx-g06-local/manager-${language}-review.png`,
            fullPage: true,
          })
          await detail
            .getByRole('button', {
              name: language === 'es' ? 'Abrir en Flow Builder' : 'Open in Flow Builder',
            })
            .click()
          await expect(page.locator('.automation-editor')).toBeVisible()
          expect(await page.locator('.automation-node').count()).toBeGreaterThan(3)
        }
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
          ),
        ).toBeLessThanOrEqual(1)
      } finally {
        await closeContext(context)
        qa.cleanup(fixture)
      }
    })
