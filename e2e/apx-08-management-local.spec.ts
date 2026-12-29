import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { frontendUrl } from './local-target'
import type { WorkflowDefinition } from '../src/domain/automation/workflow'

test.use({ launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })
const dealerId = '240cfecd-e850-47e6-b426-c15910375bb9'
const foreignId = '72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77'
const qa = () =>
  Object.fromEntries(
    readFileSync('.env.qa.local', 'utf8')
      .split(/\r?\n/)
      .filter(Boolean)
      .map((line) => {
        const i = line.indexOf('=')
        return [line.slice(0, i), line.slice(i + 1)]
      }),
  )

function cleanup(agents: string[], workflows: string[], folders: string[]) {
  const script = `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query(
      'DELETE FROM public.conversation_agents WHERE id=ANY($1::uuid[]) AND tenant_id=$2',
      [${JSON.stringify(agents)}, '${dealerId}'],
    )
    await p.query(
      'DELETE FROM public.automation_workflows WHERE id=ANY($1::uuid[]) AND tenant_id=$2',
      [${JSON.stringify(workflows)}, '${dealerId}'],
    )
    await p.query(
      'DELETE FROM public.automation_workflow_folders WHERE id=ANY($1::uuid[]) AND tenant_id=$2',
      [${JSON.stringify(folders)}, '${dealerId}'],
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`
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
}

function definition(name: string): WorkflowDefinition {
  const [trigger, condition, action, end, stop] = Array.from({ length: 5 }, () => randomUUID()) as [
    string,
    string,
    string,
    string,
    string,
  ]
  return {
    schemaVersion: 1,
    name,
    nodes: [
      {
        id: trigger,
        type: 'trigger.event',
        position: { x: 40, y: 80 },
        config: { eventType: 'contact.updated' },
      },
      {
        id: condition,
        type: 'condition.if',
        position: { x: 380, y: 80 },
        config: {
          field: 'contact.source',
          operator: 'equals',
          value: 'apx08-isolated-' + randomUUID(),
        },
      },
      {
        id: action,
        type: 'task.create',
        position: { x: 720, y: 80 },
        config: { title: 'APX08 QA temporal', assignedUserId: null, dueInHours: 24 },
      },
      { id: end, type: 'flow.end', position: { x: 1060, y: 80 }, config: { outcome: 'complete' } },
      { id: stop, type: 'flow.end', position: { x: 720, y: 350 }, config: { outcome: 'stop' } },
    ],
    edges: [
      [trigger, 'next', condition],
      [condition, 'true', action],
      [condition, 'false', stop],
      [action, 'next', end],
    ].map(([source, sourcePort, target]) => ({
      id: randomUUID(),
      source: source!,
      sourcePort: sourcePort as 'next' | 'true' | 'false',
      target: target!,
      targetPort: 'in',
    })),
  }
}

test('APX08 management uses permanent QA: CRUD, policy navigation, dirty guards, errors, roles and responsive Chrome', async ({
  browser,
}) => {
  test.setTimeout(240_000)
  const accounts = qa(),
    agents: string[] = [],
    workflows: string[] = [],
    folders: string[] = []
  try {
    for (const width of [1440, 390]) {
      const context = await browser.newContext({
        viewport: { width, height: width === 390 ? 844 : 900 },
      })
      const errors: string[] = []
      let baseline: Record<string, unknown> | null = null
      try {
        await context.route('**/*', (route) =>
          ['localhost', '127.0.0.1', '::1'].includes(new URL(route.request().url()).hostname)
            ? route.continue()
            : route.abort('blockedbyclient'),
        )
        const page = await context.newPage()
        page.setDefaultTimeout(15_000)
        page.on('pageerror', (error) => errors.push(error.message))
        await page.goto(frontendUrl)
        await page.getByLabel('Correo electrónico').fill(accounts.QA_META_MANAGER_EMAIL!)
        await page
          .getByLabel('Contraseña', { exact: true })
          .fill(accounts.QA_META_MANAGER_PASSWORD!)
        await page.getByRole('button', { name: 'Entrar' }).click()
        await page.getByRole('heading', { name: 'Resumen de hoy' }).waitFor()
        baseline = (
          await (
            await page.request.get(
              `${frontendUrl}/backend/auth/dealer/profile?dealerId=${dealerId}`,
            )
          ).json()
        ).profile
        const navigate = async (name: string) => {
          if (width < 761) await page.getByRole('button', { name: 'Abrir navegación' }).click()
          await page
            .getByRole('navigation', { name: 'Navegación principal' })
            .getByRole('button', { name, exact: true })
            .click()
        }
        const shot = async (name: string) => {
          await expect(
            page.getByText('Cargando política e historial…', { exact: true }),
          ).toHaveCount(0)
          await page.locator('.content').evaluate((element) => {
            element.scrollTop = 0
          })
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
          ).toBeLessThanOrEqual(1)
          await page.screenshot({
            path: `output/evidence/${process.env.BDC_EVIDENCE_PREFIX ?? ''}apx-08-gestion-${name}-${width}-local-2026-12-28.png`,
            fullPage: true,
            animations: 'disabled',
          })
        }
        await navigate('SofIA')
        const name = 'APX08 QA temporal ' + randomUUID().slice(0, 8)
        await page.getByLabel('Nombre', { exact: true }).fill(name)
        await page
          .getByRole('textbox', { name: 'Instrucciones esenciales' })
          .fill('Preparar un borrador revisado por el asesor. Nunca enviar automáticamente.')
        const createdPromise = page.waitForResponse(
          (response) =>
            response.url().endsWith('/auth/conversation-agents') &&
            response.request().method() === 'POST',
        )
        await page.getByRole('button', { name: 'Crear agente', exact: true }).click()
        const created = await createdPromise
        expect(created.status()).toBe(201)
        const agent = (await created.json()).agent
        agents.push(agent.id)
        expect(agent.enabled).toBe(false)
        const card = page.locator('.conversation-agent-card').filter({ hasText: name })
        await card.getByRole('button', { name: 'Activar', exact: true }).click()
        await expect(card.getByRole('button', { name: 'Apagar', exact: true })).toBeVisible()
        await card.getByRole('button', { name: 'Apagar', exact: true }).click()
        await card.getByRole('button', { name: 'Editar', exact: true }).click()
        const instructions = page.getByRole('textbox', { name: 'Instrucciones esenciales' })
        await instructions.fill('Cambio QA conservado al cancelar la salida.')
        await page
          .getByRole('navigation', { name: 'Herramientas del dealer' })
          .getByRole('button', { name: 'Automatizaciones', exact: true })
          .click()
        await expect(page.getByRole('alertdialog', { name: 'Cambios sin guardar' })).toBeVisible()
        await page.getByRole('button', { name: 'Permanecer aquí' }).click()
        await expect(instructions).toHaveValue('Cambio QA conservado al cancelar la salida.')
        await page.route('**/backend/auth/conversation-agents/' + agent.id, (route) =>
          route.fulfill({
            status: 503,
            contentType: 'application/json',
            body: JSON.stringify({ error: 'Guardado SofIA QA interrumpido.' }),
          }),
        )
        await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
        await expect(page.getByRole('alert')).toContainText('Guardado SofIA QA interrumpido.')
        await expect(instructions).toHaveValue('Cambio QA conservado al cancelar la salida.')
        await page.unroute('**/backend/auth/conversation-agents/' + agent.id)
        await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
        await expect(page.getByText('Agente actualizado.', { exact: true })).toBeVisible()
        await shot('sofia')
        await page
          .getByRole('navigation', { name: 'Herramientas del dealer' })
          .getByRole('button', { name: 'Políticas del dealer', exact: true })
          .click()
        await expect(page.getByText('Valores del dealer', { exact: true })).toBeVisible()
        await page.getByLabel('Vencimiento de respuesta en minutos').fill('31')
        await page
          .getByRole('navigation', { name: 'Herramientas del dealer' })
          .getByRole('button', { name: 'SofIA', exact: true })
          .click()
        await page.getByRole('button', { name: 'Descartar y continuar' }).click()
        await expect(page.getByRole('heading', { name: 'SofIA', exact: true })).toBeVisible()
        await page.getByRole('tab', { name: 'Política de SofIA' }).click()
        await expect(page.getByText('Valores del dealer', { exact: true })).toBeVisible()
        await shot('politicas')
        await page
          .getByRole('navigation', { name: 'Herramientas del dealer' })
          .getByRole('button', { name: 'Automatizaciones', exact: true })
          .click()
        const workflowName = 'APX08 QA flujo temporal ' + randomUUID().slice(0, 8)
        const createdWorkflow = await page.request.post(
          `${frontendUrl}/backend/auth/automation/workflows`,
          { data: { dealerId, name: workflowName, definition: definition(workflowName) } },
        )
        const workflowResponse = await createdWorkflow.json()
        expect(createdWorkflow.status(), JSON.stringify(workflowResponse)).toBe(201)
        const workflow = workflowResponse.workflow
        workflows.push(workflow.id)
        await page.reload()
        await page.getByLabel('Buscar automatizaciones', { exact: true }).fill(workflowName)
        await page.locator('.automation-list-row-open').filter({ hasText: workflowName }).click()
        const editor = page.locator('.automation-editor')
        const persisted = (
          await (
            await page.request.get(
              `${frontendUrl}/backend/auth/automation/workflows/${workflow.id}?dealerId=${dealerId}`,
            )
          ).json()
        ).workflow
        const writes: string[] = []
        const recordWrite = (request: import('@playwright/test').Request) => {
          if (
            request.url().includes('/auth/automation/workflows/' + workflow.id) &&
            ['PUT', 'POST', 'PATCH'].includes(request.method())
          )
            writes.push(request.method())
        }
        page.on('request', recordWrite)
        await expect(
          editor.getByRole('button', { name: 'Guardar borrador', exact: true }),
        ).toBeDisabled()
        for (let step = 0; step < 4; step++)
          await editor.getByRole('button', { name: 'Alejar', exact: true }).click()
        await expect(editor.locator('.automation-canvas-tools')).toContainText('55%')
        await expect(editor.getByText('Sin cambios pendientes', { exact: true })).toBeVisible()
        await shot('zoom-sin-cambios')
        await editor.getByRole('button', { name: 'Acercar', exact: true }).click()
        await editor.getByRole('button', { name: 'Ajustar', exact: true }).click()
        const frame = await editor.locator('.automation-canvas-shell').boundingBox()
        await page.mouse.move(frame!.x + 25, frame!.y + frame!.height - 25)
        await page.mouse.down()
        await page.mouse.move(frame!.x + 65, frame!.y + frame!.height - 55)
        await page.mouse.up()
        await expect(
          editor.getByRole('button', { name: 'Guardar borrador', exact: true }),
        ).toBeDisabled()
        await editor.getByRole('button', { name: 'Configurar SofIA', exact: true }).click()
        await expect(page.getByRole('heading', { name: 'SofIA', exact: true })).toBeVisible()
        await expect(page.getByRole('alertdialog')).toHaveCount(0)
        await page
          .getByRole('navigation', { name: 'Herramientas del dealer' })
          .getByRole('button', { name: 'Automatizaciones', exact: true })
          .click()
        await editor.getByLabel('Nombre del borrador').waitFor()
        const unchanged = (
          await (
            await page.request.get(
              `${frontendUrl}/backend/auth/automation/workflows/${workflow.id}?dealerId=${dealerId}`,
            )
          ).json()
        ).workflow
        expect(unchanged.draft).toEqual(persisted.draft)
        expect(unchanged.published).toEqual(persisted.published)
        expect(writes).toEqual([])
        page.off('request', recordWrite)
        await editor.getByLabel('Nombre del borrador').fill(workflowName + ' editado')
        await expect(
          editor.getByRole('button', { name: 'Guardar borrador', exact: true }),
        ).toBeEnabled()
        if (width > 760) {
          const save = editor.getByRole('button', { name: 'Guardar borrador', exact: true })
          await save.hover()
          await expect
            .poll(() => save.evaluate((element) => getComputedStyle(element).backgroundColor))
            .toBe('rgb(255, 255, 255)')
          await shot('hover-guardar-modificado')
        }
        await editor.getByRole('button', { name: 'Configurar SofIA', exact: true }).click()
        await page.getByRole('button', { name: 'Permanecer aquí' }).click()
        await expect(editor.getByLabel('Nombre del borrador')).toHaveValue(
          workflowName + ' editado',
        )
        await editor.getByRole('button', { name: 'Guardar borrador', exact: true }).click()
        await expect(editor.getByText('Borrador guardado', { exact: true })).toBeVisible()
        await expect(
          editor.getByRole('button', { name: 'Guardar borrador', exact: true }),
        ).toBeDisabled()
        await editor.getByRole('button', { name: 'Publicar', exact: true }).click()
        await expect(
          editor.getByRole('button', { name: 'Publicado · v2', exact: true }),
        ).toBeVisible()
        if (width > 760) {
          for (const name of [
            'Volver a automatizaciones',
            'Ejecuciones',
            'Ejecutar con QA',
            'Simular borrador',
            'Configurar SofIA',
            'Políticas del dealer',
            'Acercar',
            'Alejar',
          ]) {
            const button = editor.getByRole('button', { name, exact: true })
            await button.hover()
            await expect
              .poll(() => button.evaluate((element) => getComputedStyle(element).backgroundColor))
              .toBe('rgb(17, 18, 20)')
            expect(await button.evaluate((element) => getComputedStyle(element).color)).toBe(
              'rgb(255, 255, 255)',
            )
          }
          const save = editor.getByRole('button', { name: 'Guardar borrador', exact: true })
          await save.hover()
          await expect(save).toBeDisabled()
          await expect
            .poll(() => save.evaluate((element) => getComputedStyle(element).backgroundColor))
            .toBe('rgb(247, 247, 245)')
          const disabled = editor.getByRole('button', { name: 'Publicado · v2', exact: true })
          const background = await disabled.evaluate(
            (element) => getComputedStyle(element).backgroundColor,
          )
          await disabled.hover()
          expect(
            await disabled.evaluate((element) => getComputedStyle(element).backgroundColor),
          ).toBe(background)
          await editor.getByRole('button', { name: 'Ejecuciones', exact: true }).hover()
          await shot('hover-botones')
        }
        if (width < 761) {
          const panes = editor.getByRole('navigation', { name: 'Paneles del editor' })
          await panes.getByRole('button', { name: 'Nodos', exact: true }).click()
          await expect(editor.getByLabel('Buscar nodo', { exact: true })).toBeVisible()
          await panes.getByRole('button', { name: 'Canvas', exact: true }).click()
          expect(
            await editor
              .locator('.automation-canvas-shell')
              .evaluate((element) => element.getBoundingClientRect().width),
          ).toBeGreaterThanOrEqual(width - 2)
          const zoom = await editor
            .getByRole('button', { name: 'Acercar', exact: true })
            .boundingBox()
          expect(zoom!.x + zoom!.width).toBeLessThanOrEqual(width)
          await editor
            .getByRole('button', { name: 'Seleccionar Evento de CRM', exact: true })
            .click()
          await expect(editor.locator('.automation-inspector')).toBeVisible()
          await expect(editor.locator('.automation-workspace')).toBeHidden()
          await shot('flow-configuracion-nodo')
          await panes.getByRole('button', { name: 'Canvas', exact: true }).click()
        }
        await shot('flow-builder')
        await editor.getByRole('button', { name: 'Ejecuciones', exact: true }).click()
        await expect(page.getByText('Aún no hay ejecuciones', { exact: true })).toBeVisible()
        await editor.getByRole('button', { name: 'Políticas del dealer', exact: true }).click()
        const settingsNav = page.getByRole('navigation', { name: 'Secciones de configuración' })
        if (width < 761) await page.getByRole('button', { name: 'Abrir navegación' }).click()
        await settingsNav.getByRole('button', { name: 'Perfil comercial', exact: true }).click()
        const phone = page.getByLabel('Teléfono de contacto', { exact: true })
        await phone.fill('+15550180801')
        if (width < 761) await page.getByRole('button', { name: 'Abrir navegación' }).click()
        await settingsNav
          .getByRole('button', { name: 'Preferencias regionales', exact: true })
          .click()
        await page.getByRole('button', { name: 'Permanecer aquí' }).click()
        await expect(phone).toHaveValue('+15550180801')
        await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
        await expect(page.getByText('Cambios guardados.', { exact: true })).toBeVisible()
        await shot('configuracion')
        await page.reload()
        await expect(page.getByLabel('Teléfono de contacto', { exact: true })).toHaveValue(
          '+15550180801',
        )
        expect(
          (
            await page.request.get(
              `${frontendUrl}/backend/auth/conversation-agents?dealerId=${foreignId}`,
            )
          ).status(),
        ).toBe(403)
        expect(
          (
            await page.request.get(
              `${frontendUrl}/backend/auth/automation/workflows?dealerId=${foreignId}`,
            )
          ).status(),
        ).toBe(403)
        expect(errors).toEqual([])
      } finally {
        if (baseline)
          expect(
            (
              await context.request.put(
                `${frontendUrl}/backend/auth/dealer/profile?dealerId=${dealerId}`,
                { data: baseline },
              )
            ).ok(),
          ).toBe(true)
        await context.close()
      }
    }
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    try {
      const page = await context.newPage()
      await page.goto(frontendUrl)
      await page.getByLabel('Correo electrónico').fill(accounts.QA_META_ADVISOR_EMAIL!)
      await page.getByLabel('Contraseña', { exact: true }).fill(accounts.QA_META_ADVISOR_PASSWORD!)
      await page.getByRole('button', { name: 'Entrar' }).click()
      await page.getByRole('heading', { name: 'Resumen de hoy' }).waitFor()
      await page.getByRole('button', { name: 'Abrir navegación' }).click()
      const nav = page.getByRole('navigation', { name: 'Navegación principal' })
      for (const name of ['SofIA', 'Automatizaciones', 'Configuración'])
        await expect(nav.getByRole('button', { name, exact: true })).toHaveCount(0)
      for (const path of [
        '/conversation-agents/models',
        '/automation/workflows',
        '/dealer/profile',
      ])
        expect(
          (
            await page.request.get(`${frontendUrl}/backend/auth${path}?dealerId=${dealerId}`)
          ).status(),
        ).toBe(403)
      const availableAgents = await page.request.get(
        `${frontendUrl}/backend/auth/conversation-agents?dealerId=${dealerId}`,
      )
      expect(availableAgents.status()).toBe(200)
      expect(
        (await availableAgents.json()).agents.every(
          (agent: { enabled: boolean; instructions: string; knowledgeBase: string }) =>
            agent.enabled && !agent.instructions && !agent.knowledgeBase,
        ),
      ).toBe(true)
      expect(
        (
          await page.request.post(`${frontendUrl}/backend/auth/conversation-agents`, {
            data: {
              dealerId,
              name: 'No autorizado',
              instructions: 'QA',
              model: 'gpt-6-luna',
              enabled: false,
            },
          })
        ).status(),
      ).toBe(403)
      await page.screenshot({
        path: `output/evidence/${process.env.BDC_EVIDENCE_PREFIX ?? ''}apx-08-gestion-permisos-asesor-movil-local-2026-12-28.png`,
        fullPage: true,
      })
    } finally {
      await context.close()
    }
  } finally {
    cleanup(agents, workflows, folders)
  }
})
