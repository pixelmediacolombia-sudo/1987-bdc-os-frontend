import { backendUrl } from './local-target'
import { mkdirSync } from 'node:fs'
import { expect, test } from './fixtures'

const dealerId = '30000000-0000-4000-8000-000000000001'
const workflowId = '20000000-0000-4000-8000-000000000001'

test('dealer configures an opportunity stage action and saves the draft', async ({
  page,
}, testInfo) => {
  let savedWorkflow: { name: string; definition: unknown } | null = null
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'stage-e2e',
          email: 'qa@dealer.local',
          displayName: 'QA Dealer',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/automation/workflows**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.pathname.endsWith('/workflows')) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ workflows: [] }),
      })
    }
    if (
      request.method() === 'GET' &&
      url.pathname.endsWith(`/workflows/${workflowId}`) &&
      savedWorkflow
    ) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: savedWorkflow.name,
            draft: {
              revision: 2,
              definition: savedWorkflow.definition,
              updatedAt: '2026-11-27T12:05:00.000Z',
            },
            published: null,
          },
          validationIssues: [],
        }),
      })
    }
    if (request.method() === 'POST') {
      const body = request.postDataJSON() as { name: string }
      const definition = { schemaVersion: 1, name: body.name, nodes: [], edges: [] }
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: body.name,
            draft: { revision: 1, definition, updatedAt: '2026-11-27T12:00:00.000Z' },
            published: null,
          },
          validationIssues: [{ code: 'missing_trigger' }],
        }),
      })
    }
    if (request.method() === 'PUT') {
      const body = request.postDataJSON() as { name: string; definition: unknown }
      savedWorkflow = { name: body.name, definition: body.definition }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: body.name,
            draft: {
              revision: 2,
              definition: body.definition,
              updatedAt: '2026-11-27T12:05:00.000Z',
            },
            published: null,
          },
          validationIssues: [],
        }),
      })
    }
    return route.fallback()
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Automatizaciones', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Automatizaciones' })).toBeVisible()
  await page.getByRole('button', { name: 'Nueva automatización' }).click()
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Oportunidad calificada → Ganada')
  await page.getByRole('button', { name: 'Crear borrador' }).click()

  await page.setViewportSize({ width: 1536, height: 864 })
  const headerBottoms = await page
    .locator(
      '.automation-editor-header .automation-back, .automation-editor-header .automation-title-group input, .automation-editor-header .automation-view-toggle, .automation-editor-header .automation-save-actions button',
    )
    .evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().bottom))
  expect(Math.max(...headerBottoms) - Math.min(...headerBottoms)).toBeLessThanOrEqual(2)
  await page.screenshot({ path: testInfo.outputPath('workflow-header-aligned.png') })
  await page.setViewportSize({ width: 1600, height: 1000 })

  await page.getByRole('button', { name: 'Añadir trigger' }).click()
  await page.getByRole('button', { name: 'Seleccionar Evento de CRM' }).click()
  await page
    .getByRole('combobox', { name: /Evento que inicia el workflow/ })
    .selectOption('opportunity.stage_changed')
  await page
    .getByRole('button', { name: /Cambiar etapa Actualizar oportunidad del evento/ })
    .dragTo(page.locator('.automation-canvas-shell'), { targetPosition: { x: 560, y: 360 } })
  await page.getByRole('button', { name: /Fin Cierra una ruta/ }).click()
  await page.getByRole('button', { name: 'Seleccionar Cambiar etapa de oportunidad' }).click()
  await page.getByRole('combobox', { name: 'Nueva etapa de la oportunidad' }).selectOption('won')
  await page.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }).first().click()
  await page.getByRole('button', { name: 'Entrada de Cambiar etapa de oportunidad' }).click()
  await page
    .getByRole('button', { name: 'Salida siguiente de Cambiar etapa de oportunidad' })
    .click()
  await page.getByRole('button', { name: 'Entrada de Fin de ruta' }).click()

  await expect(
    page
      .getByRole('complementary', { name: 'Configuración del nodo' })
      .getByText('Conexión creada.'),
  ).toBeVisible()
  await page.getByRole('button', { name: /Crear tarea/ }).click()
  await expect(page.getByRole('article')).toHaveCount(4)
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('article')).toHaveCount(3)
  await page.getByRole('button', { name: /Crear tarea/ }).click()
  await page.keyboard.press('Delete')
  await expect(page.getByRole('article')).toHaveCount(3)
  await page.keyboard.press('Control+z')
  await expect(page.getByRole('article')).toHaveCount(4)
  await page.keyboard.press('Delete')
  await expect(page.getByRole('article')).toHaveCount(3)

  await expect(
    page
      .getByRole('article')
      .filter({ hasText: 'Cambiar etapa' })
      .getByText('Ganada', { exact: true }),
  ).toBeVisible()
  await page.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(page.getByText('Borrador guardado')).toBeVisible()
  const stageNode = page
    .locator('.automation-node')
    .filter({ hasText: 'Cambiar etapa de oportunidad' })
  const initialNodePosition = await stageNode.evaluate((element) => ({
    left: Number.parseFloat((element as HTMLElement).style.left),
    top: Number.parseFloat((element as HTMLElement).style.top),
  }))
  const stageNodeBounds = await stageNode.boundingBox()
  if (!stageNodeBounds) throw new Error('Stage action node is not visible')
  await page.mouse.move(
    stageNodeBounds.x + stageNodeBounds.width / 2,
    stageNodeBounds.y + stageNodeBounds.height / 2,
  )
  await page.mouse.down()
  await page.mouse.move(
    stageNodeBounds.x + stageNodeBounds.width / 2 + 100,
    stageNodeBounds.y + stageNodeBounds.height / 2 + 60,
    { steps: 8 },
  )
  await page.mouse.up()
  await expect
    .poll(() =>
      stageNode.evaluate((element) => Number.parseFloat((element as HTMLElement).style.left)),
    )
    .toBeGreaterThan(initialNodePosition.left)
  await expect
    .poll(() =>
      stageNode.evaluate((element) => Number.parseFloat((element as HTMLElement).style.top)),
    )
    .toBeGreaterThan(initialNodePosition.top)
  await page.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(page.getByText('Borrador guardado')).toBeVisible()
  const minimapViewport = page.getByRole('img', { name: /^Minimapa del workflow/ }).locator('span')
  const minimap = page.getByRole('img', { name: /^Minimapa del workflow/ })
  const canvasShell = page.locator('.automation-canvas-shell')
  const canvasBounds = await canvasShell.boundingBox()
  const minimapBounds = await minimap.boundingBox()
  if (!canvasBounds) throw new Error('Canvas shell is not visible')
  if (!minimapBounds) throw new Error('Canvas minimap is not visible')
  const panStart = { x: canvasBounds.x + 80, y: canvasBounds.y + 220 }
  await page.mouse.move(panStart.x, panStart.y)
  await page.mouse.down()
  await page.mouse.move(panStart.x - 160, panStart.y - 130, { steps: 12 })
  await page.mouse.up()
  await expect
    .poll(() => canvasShell.evaluate((shell: HTMLElement) => shell.scrollLeft))
    .toBeGreaterThan(0)
  await expect
    .poll(() => canvasShell.evaluate((shell: HTMLElement) => shell.scrollTop))
    .toBeGreaterThan(0)
  await expect
    .poll(() =>
      minimapViewport.evaluate((element) => Number.parseFloat((element as HTMLElement).style.top)),
    )
    .toBeGreaterThan(12)
  await expect
    .poll(() =>
      minimapViewport.evaluate((element) => Number.parseFloat((element as HTMLElement).style.left)),
    )
    .toBeGreaterThan(12)
  await expect
    .poll(async () => {
      const bounds = await minimap.boundingBox()
      return bounds ? { x: bounds.x, y: bounds.y } : null
    })
    .toEqual({ x: minimapBounds.x, y: minimapBounds.y })
  const viewportWidthBeforeZoom = await minimapViewport.evaluate((element) =>
    Number.parseFloat((element as HTMLElement).style.width),
  )
  await page.getByRole('button', { name: 'Acercar' }).click()
  await expect
    .poll(() =>
      minimapViewport.evaluate((element) =>
        Number.parseFloat((element as HTMLElement).style.width),
      ),
    )
    .toBeLessThan(viewportWidthBeforeZoom)
  const backBounds = await page
    .getByRole('button', { name: 'Volver a automatizaciones' })
    .boundingBox()
  const nameBounds = await page.getByRole('textbox', { name: 'Nombre del borrador' }).boundingBox()
  if (!backBounds || !nameBounds) throw new Error('Editor header controls are not visible')
  expect(
    Math.abs(backBounds.y + backBounds.height / 2 - (nameBounds.y + nameBounds.height / 2)),
  ).toBeLessThanOrEqual(2)
  mkdirSync('output/evidence', { recursive: true })
  await page.screenshot({ path: 'output/evidence/crm-05-f-cambiar-etapa.png', fullPage: true })
  await page.reload()
  await expect(page.getByRole('button', { name: 'Volver a automatizaciones' })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Nombre del borrador' })).toHaveValue(
    'Oportunidad calificada → Ganada',
  )
})

test('dealer reviews a failed automation run and confirms a replay', async ({ page }) => {
  const runId = '40000000-0000-4000-8000-000000000001'
  let replayCount = 0
  let deliveryRetryCount = 0
  const runs = [
    {
      id: runId,
      status: 'failed',
      generation: 1,
      eventType: 'opportunity.stage_changed',
      workflowRevision: 3,
      currentNodeId: null,
      attempts: 4,
      availableAt: '2026-11-27T15:00:00.000Z',
      lastError: 'La actualización de la etapa falló.',
      createdAt: '2026-11-27T14:00:00.000Z',
      startedAt: '2026-11-27T14:01:00.000Z',
      finishedAt: '2026-11-27T14:02:00.000Z',
      steps: [
        {
          nodeId: 'node-stage',
          nodeType: 'opportunity.update_stage',
          status: 'failed',
          attempts: 4,
          output: { stage: 'working' },
          error: 'No se pudo actualizar la oportunidad.',
          startedAt: '2026-11-27T14:01:00.000Z',
          finishedAt: '2026-11-27T14:02:00.000Z',
        },
        {
          nodeId: 'node-message',
          nodeType: 'message.send',
          status: 'succeeded',
          attempts: 1,
          output: { status: 'pending', deliveryId: 'delivery-e2e' },
          delivery: {
            id: 'delivery-e2e',
            status: 'uncertain',
            channel: 'messenger',
            attempts: 3,
            providerStatus: null,
            providerStatusAt: null,
            lastError: 'No se recibió confirmación de entrega.',
            updatedAt: '2026-11-27T14:02:30.000Z',
            canResolveLocally: true,
          },
          error: null,
          startedAt: '2026-11-27T14:01:30.000Z',
          finishedAt: '2026-11-27T14:02:30.000Z',
        },
      ],
    },
  ]
  let historyRefreshes = 0
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'history-e2e',
          email: 'qa@dealer.local',
          displayName: 'QA Dealer',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/automation/workflows**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.pathname.endsWith('/workflows'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ workflows: [] }),
      })
    if (request.method() === 'POST')
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: 'Workflow con ejecuciones',
            draft: {
              revision: 1,
              definition: {
                schemaVersion: 1,
                name: 'Workflow con ejecuciones',
                nodes: [],
                edges: [],
              },
              updatedAt: '2026-11-27T12:00:00.000Z',
            },
            published: null,
          },
          validationIssues: [],
        }),
      })
    return route.fallback()
  })
  await page.route(`**/backend/auth/automation/workflows/${workflowId}/runs**`, (route) => {
    historyRefreshes++
    if (historyRefreshes > 1) {
      const delivery = runs[0]!.steps[1]!.delivery as {
        status: string
        providerStatus: string | null
      }
      delivery.status = 'sent'
      delivery.providerStatus = 'local_recorded'
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ runs }),
    })
  })
  await page.route('**/backend/auth/automation/runs/*/replay', async (route) => {
    replayCount++
    expect(route.request().postDataJSON()).toMatchObject({ dealerId })
    return route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({
        run: { id: '40000000-0000-4000-8000-000000000002', status: 'queued', generation: 2 },
      }),
    })
  })
  await page.route('**/backend/auth/automation/deliveries/*/retry', async (route) => {
    deliveryRetryCount++
    expect(route.request().postDataJSON()).toMatchObject({ dealerId })
    return route.fulfill({
      status: 202,
      contentType: 'application/json',
      body: JSON.stringify({ delivery: { id: 'delivery-e2e', status: 'pending', attempts: 3 } }),
    })
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Automatizaciones', exact: true }).click()
  await page.getByRole('button', { name: 'Nueva automatización' }).click()
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Workflow con ejecuciones')
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  await page.getByRole('button', { name: 'Ejecuciones' }).click()
  await expect(page.getByRole('heading', { name: 'opportunity.stage_changed' })).toBeVisible()
  await expect(page.getByText('La actualización de la etapa falló.')).toBeVisible()
  await expect(page.getByText('No se pudo actualizar la oportunidad.')).toBeVisible()
  await expect(page.getByText('Entrega sin confirmar')).toBeVisible()
  await expect(
    page.getByText('Messenger · 3 intentos · Actualizada', { exact: false }),
  ).toBeVisible()
  await expect(page.getByText('No se recibió confirmación de entrega.')).toBeVisible()
  await page.getByRole('button', { name: 'Reintentar localmente' }).click()
  await expect(page.getByRole('dialog', { name: '¿Reintentar la entrega local?' })).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('No se contactará a Meta.')
  expect(deliveryRetryCount).toBe(0)
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect.poll(() => deliveryRetryCount).toBe(1)
  await expect(page.getByText('Registrado localmente', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Actualizar historial' }).click()
  await expect(page.getByText('Registrado localmente', { exact: true })).toBeVisible()
  await expect(page.getByText('Registro local guardado', { exact: true })).toBeVisible()
  await expect.poll(() => historyRefreshes).toBe(3)
  mkdirSync('output/evidence', { recursive: true })
  await page.screenshot({
    path: 'output/evidence/crm-05-i-historial-ejecuciones.png',
    fullPage: true,
  })
  await page.getByRole('button', { name: 'Reproducir desde el inicio' }).click()
  await expect(page.getByRole('dialog', { name: '¿Reproducir esta ejecución?' })).toBeVisible()
  await expect(page.getByText('puede volver a ejecutar acciones CRM.')).toBeVisible()
  expect(replayCount).toBe(0)
  await page.getByRole('button', { name: 'Confirmar' }).click()
  await expect.poll(() => replayCount).toBe(1)
})

test('dealer builds and publishes the supported opportunity workflow', async ({ page }) => {
  const draft = { schemaVersion: 1, name: 'Oportunidad nueva → en proceso', nodes: [], edges: [] }
  let savedDefinition: unknown = draft
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'workflow-e2e',
          email: 'qa@dealer.local',
          displayName: 'QA Dealer',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/automation/workflows**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.pathname.endsWith('/workflows'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ workflows: [] }),
      })
    if (request.method() === 'POST' && url.pathname.endsWith('/publish'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: 'Oportunidad nueva → en proceso',
            draft: {
              revision: 2,
              definition: savedDefinition,
              updatedAt: '2026-11-27T12:00:00.000Z',
            },
            published: {
              revision: 2,
              definition: savedDefinition,
              publishedAt: '2026-11-27T12:01:00.000Z',
            },
          },
          validationIssues: [],
        }),
      })
    if (request.method() === 'POST')
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: draft.name,
            draft: { revision: 1, definition: draft, updatedAt: '2026-11-27T12:00:00.000Z' },
            published: null,
          },
          validationIssues: [],
        }),
      })
    if (request.method() === 'PUT') {
      const body = request.postDataJSON() as { name: string; definition: unknown }
      savedDefinition = body.definition
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: body.name,
            draft: {
              revision: 2,
              definition: body.definition,
              updatedAt: '2026-11-27T12:00:00.000Z',
            },
            published: null,
          },
          validationIssues: [],
        }),
      })
    }
    return route.fallback()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Automatizaciones', exact: true }).click()
  await page.getByRole('button', { name: 'Nueva automatización' }).click()
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Oportunidad nueva → en proceso')
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  await page.getByRole('button', { name: 'Añadir trigger' }).click()
  await page.getByRole('button', { name: 'Seleccionar Evento de CRM' }).click()
  await page
    .getByRole('combobox', { name: /^Evento que inicia el workflow/ })
    .selectOption('opportunity.created')
  await page.getByRole('button', { name: /Cambiar etapa.*Actualizar oportunidad/ }).click()
  await page
    .getByRole('combobox', { name: 'Nueva etapa de la oportunidad' })
    .selectOption('working')
  await page.getByRole('button', { name: /Fin.*Cierra una ruta/ }).click()
  await page.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }).click()
  await page.getByRole('button', { name: 'Entrada de Cambiar etapa de oportunidad' }).click()
  await page
    .getByRole('button', { name: 'Salida siguiente de Cambiar etapa de oportunidad' })
    .click()
  await page.getByRole('button', { name: 'Entrada de Fin de ruta' }).click()
  await page.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(page.getByRole('button', { name: 'Publicar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Publicar' }).click()
  await expect(page.getByText('Workflow publicado · v2')).toBeVisible()
  await expect(page.locator('.automation-canvas-toolbar')).toContainText('Publicado · v2')
  mkdirSync('output/evidence', { recursive: true })
  await page.screenshot({
    path: 'output/evidence/crm-05f-workflow-oportunidad-publicado.png',
    fullPage: true,
  })
})

test('dealer sees trigger explanations and can search canvas nodes', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'workflow-help-e2e',
          email: 'qa@dealer.local',
          displayName: 'QA Dealer',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/conversations/assignees?**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        assignees: [{ id: '30000000-0000-4000-8000-000000000002', displayName: 'Ana Asesora' }],
      }),
    }),
  )
  await page.route('**/backend/auth/automation/workflows**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.pathname.endsWith('/workflows'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ workflows: [] }),
      })
    if (request.method() === 'POST') {
      const body = request.postDataJSON() as { name: string }
      const definition = { schemaVersion: 1, name: body.name, nodes: [], edges: [] }
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: body.name,
            draft: { revision: 1, definition, updatedAt: '2026-11-27T12:00:00.000Z' },
            published: null,
          },
          validationIssues: [],
        }),
      })
    }
    if (request.method() === 'PUT') {
      const body = request.postDataJSON() as { name: string; definition: unknown }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: body.name,
            draft: {
              revision: 2,
              definition: body.definition,
              updatedAt: '2026-11-27T12:05:00.000Z',
            },
            published: null,
          },
          validationIssues: [],
        }),
      })
    }
    return route.fallback()
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Automatizaciones', exact: true }).click()
  await page.getByRole('button', { name: 'Nueva automatización' }).click()
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Ayuda de workflows')
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  const nameBox = await page.locator('#workflow-name').boundingBox()
  const backBox = await page
    .getByRole('button', { name: 'Volver a automatizaciones' })
    .boundingBox()
  const runsBox = await page.getByRole('button', { name: 'Ejecuciones' }).boundingBox()
  expect(nameBox && backBox && runsBox).toBeTruthy()
  const nameCenterY = nameBox!.y + nameBox!.height / 2
  const backCenterY = backBox!.y + backBox!.height / 2
  const runsCenterY = runsBox!.y + runsBox!.height / 2
  expect(Math.abs(backCenterY - nameCenterY)).toBeLessThanOrEqual(2)
  expect(Math.abs(runsCenterY - nameCenterY)).toBeLessThanOrEqual(2)
  await page.getByRole('button', { name: 'Añadir trigger' }).click()
  await page
    .getByRole('combobox', { name: /Evento que inicia el workflow/ })
    .selectOption('opportunity.stage_changed')
  await expect(
    page.getByText('Se activa cuando una oportunidad cambia de etapa en el pipeline.'),
  ).toBeVisible()
  await page.getByRole('textbox', { name: 'Buscar nodo' }).fill('asesor')
  await expect(page.getByRole('button', { name: /Asignar conversación/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /Condición IF/ })).toHaveCount(0)
  mkdirSync('output/evidence', { recursive: true })
  await page.screenshot({
    path: 'output/evidence/crm-05-f-eventos-y-busqueda-nodos.png',
    fullPage: true,
  })
  await page.getByRole('button', { name: /Asignar conversación/ }).click()
  const assigneeSelect = page.getByRole('combobox', {
    name: 'Asesor responsable de la conversación',
  })
  await expect(assigneeSelect).toBeVisible()
  await expect(assigneeSelect.getByRole('option', { name: 'Ana Asesora' })).toBeAttached()
  await assigneeSelect.selectOption('30000000-0000-4000-8000-000000000002')
  await expect(
    page.getByRole('article').filter({ hasText: 'Asignar conversación' }).getByText('Ana Asesora'),
  ).toBeVisible()
  await page.screenshot({
    path: 'output/evidence/crm-05-f-asignar-conversacion.png',
    fullPage: true,
  })

  await page.getByRole('button', { name: 'Seleccionar Asignar conversación' }).click()
  await page.getByRole('button', { name: 'Eliminar nodo' }).click()
  await page.getByRole('textbox', { name: 'Buscar nodo' }).fill('oportunidad')
  await page.getByRole('button', { name: /Asignar oportunidad/ }).click()
  const opportunityAssignee = page.getByRole('combobox', {
    name: 'Asesor responsable de la oportunidad',
  })
  await expect(opportunityAssignee).toBeVisible()
  await opportunityAssignee.selectOption('30000000-0000-4000-8000-000000000002')
  await expect(
    page.getByRole('article').filter({ hasText: 'Asignar oportunidad' }).getByText('Ana Asesora'),
  ).toBeVisible()
  await page.getByRole('textbox', { name: 'Buscar nodo' }).fill('Fin')
  await page.getByRole('button', { name: /Fin Cierra una ruta/ }).click()
  await page.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }).click()
  await page.getByRole('button', { name: 'Entrada de Asignar oportunidad' }).click()
  await page.getByRole('button', { name: 'Salida siguiente de Asignar oportunidad' }).click()
  await page.getByRole('button', { name: 'Entrada de Fin de ruta' }).click()
  await page.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(page.getByRole('button', { name: 'Publicar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Seleccionar Asignar oportunidad' }).click()
  await expect(
    page.getByRole('combobox', { name: 'Asesor responsable de la oportunidad' }),
  ).toHaveValue('30000000-0000-4000-8000-000000000002')
  await page.getByRole('textbox', { name: 'Buscar nodo' }).fill('oportunidad')
  await page.screenshot({
    path: 'output/evidence/crm-05-f-asignar-oportunidad.png',
    fullPage: true,
  })
})

test('dealer configures and publishes a contact tag action', async ({ page }) => {
  const draft = { schemaVersion: 1, name: 'Etiquetar contactos nuevos', nodes: [], edges: [] }
  let savedDefinition: unknown = draft
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'tag-e2e',
          email: 'qa@dealer.local',
          displayName: 'QA Dealer',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/automation/workflows**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.pathname.endsWith('/workflows'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ workflows: [] }),
      })
    if (request.method() === 'POST' && url.pathname.endsWith('/publish'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: draft.name,
            draft: {
              revision: 2,
              definition: savedDefinition,
              updatedAt: '2026-11-27T12:00:00.000Z',
            },
            published: {
              revision: 2,
              definition: savedDefinition,
              publishedAt: '2026-11-27T12:01:00.000Z',
            },
          },
          validationIssues: [],
        }),
      })
    if (request.method() === 'POST')
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: draft.name,
            draft: { revision: 1, definition: draft, updatedAt: '2026-11-27T12:00:00.000Z' },
            published: null,
          },
          validationIssues: [],
        }),
      })
    if (request.method() === 'PUT') {
      const body = request.postDataJSON() as { definition: unknown }
      savedDefinition = body.definition
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: draft.name,
            draft: {
              revision: 2,
              definition: body.definition,
              updatedAt: '2026-11-27T12:00:00.000Z',
            },
            published: null,
          },
          validationIssues: [],
        }),
      })
    }
    return route.fallback()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Automatizaciones', exact: true }).click()
  await page.getByRole('button', { name: 'Nueva automatización' }).click()
  await page.getByRole('textbox', { name: 'Nombre' }).fill(draft.name)
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  await page.getByRole('button', { name: 'Añadir trigger' }).click()
  await page.getByRole('button', { name: 'Seleccionar Evento de CRM' }).click()
  await page
    .getByRole('combobox', { name: /^Evento que inicia el workflow/ })
    .selectOption('contact.created')
  await page.getByRole('button', { name: /Gestionar etiqueta/ }).click()
  await page.getByRole('textbox', { name: 'Nombre de la etiqueta' }).fill('seguimiento')
  await page.getByRole('button', { name: /Fin.*Cierra una ruta/ }).click()
  await page.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }).click()
  await page.getByRole('button', { name: /Entrada de Añadir etiqueta al contacto/ }).click()
  await page
    .getByRole('button', { name: /Salida siguiente de Añadir etiqueta al contacto/ })
    .click()
  await page.getByRole('button', { name: 'Entrada de Fin de ruta' }).click()
  await expect(
    page.getByRole('article').filter({ hasText: 'Añadir etiqueta al contacto' }),
  ).toContainText('seguimiento')
  await page.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(page.getByRole('button', { name: 'Publicar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Publicar' }).click()
  await expect(page.getByText('Workflow publicado · v2')).toBeVisible()
  await expect(page.locator('.automation-canvas-toolbar')).toContainText('Publicado · v2')
  mkdirSync('output/evidence', { recursive: true })
  await page.screenshot({
    path: 'output/evidence/crm-05f-workflow-etiquetar-contacto.png',
    fullPage: true,
  })
})

test('dealer configures and publishes an allowlisted contact field action', async ({ page }) => {
  const draft = {
    schemaVersion: 1,
    name: 'Definir idioma al actualizar contacto',
    nodes: [],
    edges: [],
  }
  let savedDefinition: unknown = draft
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'field-e2e',
          email: 'qa@dealer.local',
          displayName: 'QA Dealer',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/automation/workflows**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.pathname.endsWith('/workflows'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ workflows: [] }),
      })
    if (request.method() === 'POST' && url.pathname.endsWith('/publish'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: draft.name,
            draft: {
              revision: 2,
              definition: savedDefinition,
              updatedAt: '2026-11-27T12:00:00.000Z',
            },
            published: {
              revision: 2,
              definition: savedDefinition,
              publishedAt: '2026-11-27T12:01:00.000Z',
            },
          },
          validationIssues: [],
        }),
      })
    if (request.method() === 'POST')
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: draft.name,
            draft: { revision: 1, definition: draft, updatedAt: '2026-11-27T12:00:00.000Z' },
            published: null,
          },
          validationIssues: [],
        }),
      })
    if (request.method() === 'PUT') {
      const body = request.postDataJSON() as { definition: unknown }
      savedDefinition = body.definition
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: draft.name,
            draft: {
              revision: 2,
              definition: body.definition,
              updatedAt: '2026-11-27T12:00:00.000Z',
            },
            published: null,
          },
          validationIssues: [],
        }),
      })
    }
    return route.fallback()
  })
  await page.goto('/')
  await page.getByRole('button', { name: 'Automatizaciones', exact: true }).click()
  await page.getByRole('button', { name: 'Nueva automatización' }).click()
  await page.getByRole('textbox', { name: 'Nombre' }).fill(draft.name)
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  await page.getByRole('button', { name: 'Añadir trigger' }).click()
  await page.getByRole('button', { name: 'Seleccionar Evento de CRM' }).click()
  await page
    .getByRole('combobox', { name: /^Evento que inicia el workflow/ })
    .selectOption('contact.updated')
  await page.getByRole('button', { name: /Actualizar campo/ }).click()
  await page.getByRole('combobox', { name: 'Campo del contacto' }).selectOption('preferredLanguage')
  await page.getByRole('textbox', { name: 'Nuevo valor del contacto' }).fill('es')
  await page.getByRole('button', { name: /Fin.*Cierra una ruta/ }).click()
  await page.getByRole('button', { name: 'Salida siguiente de Evento de CRM' }).click()
  await page.getByRole('button', { name: 'Entrada de Actualizar campo del contacto' }).click()
  await page
    .getByRole('button', { name: 'Salida siguiente de Actualizar campo del contacto' })
    .click()
  await page.getByRole('button', { name: 'Entrada de Fin de ruta' }).click()
  await expect(
    page.getByRole('article').filter({ hasText: 'Actualizar campo del contacto' }),
  ).toContainText('es')
  await page.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(page.getByRole('button', { name: 'Publicar' })).toBeEnabled()
  await page.getByRole('button', { name: 'Publicar' }).click()
  await expect(page.getByText('Workflow publicado · v2')).toBeVisible()
  await expect(page.locator('.automation-canvas-toolbar')).toContainText('Publicado · v2')
  mkdirSync('output/evidence', { recursive: true })
  await page.screenshot({
    path: 'output/evidence/crm-05f-workflow-actualizar-campo.png',
    fullPage: true,
  })
})

test('dealer runs a saved draft with the local QA fixture and inspects its real execution history', async ({
  page,
}) => {
  const triggerId = '00000000-0000-4000-8000-000000000201'
  const actionId = '00000000-0000-4000-8000-000000000202'
  const endId = '00000000-0000-4000-8000-000000000203'
  const testRunId = '50000000-0000-4000-8000-000000000201'
  const definition = {
    schemaVersion: 1,
    name: 'Prueba local E2E',
    nodes: [
      {
        id: triggerId,
        type: 'trigger.event',
        position: { x: 80, y: 80 },
        config: { eventType: 'message.received' },
      },
      {
        id: actionId,
        type: 'message.send',
        position: { x: 360, y: 80 },
        config: { body: 'Respuesta QA local' },
      },
      { id: endId, type: 'flow.end', position: { x: 640, y: 80 }, config: { outcome: 'complete' } },
    ],
    edges: [
      {
        id: '10000000-0000-4000-8000-000000000201',
        source: triggerId,
        sourcePort: 'next',
        target: actionId,
        targetPort: 'in',
      },
      {
        id: '10000000-0000-4000-8000-000000000202',
        source: actionId,
        sourcePort: 'next',
        target: endId,
        targetPort: 'in',
      },
    ],
  }
  let testRequest: { dealerId: string; eventType: string; requestKey: string } | null = null
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'local-test-e2e',
          email: 'qa@dealer.local',
          displayName: 'QA Dealer',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/automation/workflows**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (request.method() === 'GET' && url.pathname.endsWith('/workflows'))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ workflows: [] }),
      })
    if (request.method() === 'POST' && url.pathname.endsWith('/test-runs')) {
      testRequest = request.postDataJSON() as {
        dealerId: string
        eventType: string
        requestKey: string
      }
      return route.fulfill({
        status: 202,
        contentType: 'application/json',
        body: JSON.stringify({
          run: { id: testRunId, status: 'queued', generation: 1 },
          fixture: { contactName: 'QA Automatizaciones local' },
        }),
      })
    }
    if (request.method() === 'GET' && url.pathname.endsWith(`/workflows/${workflowId}/runs`))
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          runs: [
            {
              id: testRunId,
              status: 'succeeded',
              generation: 1,
              eventType: 'message.received',
              workflowRevision: 1,
              currentNodeId: null,
              attempts: 0,
              availableAt: new Date().toISOString(),
              lastError: null,
              createdAt: new Date().toISOString(),
              startedAt: new Date().toISOString(),
              finishedAt: new Date().toISOString(),
              steps: [
                {
                  nodeId: actionId,
                  nodeType: 'message.send',
                  status: 'succeeded',
                  attempts: 1,
                  output: { status: 'pending', deliveryId: '70000000-0000-4000-8000-000000000201' },
                  delivery: {
                    id: '70000000-0000-4000-8000-000000000201',
                    status: 'sent',
                    channel: 'messenger',
                    attempts: 1,
                    providerStatus: 'local_recorded',
                    providerStatusAt: new Date().toISOString(),
                    lastError: null,
                    updatedAt: new Date().toISOString(),
                    canResolveLocally: true,
                  },
                  error: null,
                  startedAt: new Date().toISOString(),
                  finishedAt: new Date().toISOString(),
                },
              ],
            },
          ],
        }),
      })
    if (request.method() === 'POST')
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: workflowId,
            name: 'Prueba local E2E',
            draft: { revision: 1, definition, updatedAt: '2026-12-01T12:00:00.000Z' },
            published: null,
          },
          validationIssues: [],
        }),
      })
    return route.fallback()
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Automatizaciones', exact: true }).click()
  await page.getByRole('button', { name: 'Nueva automatización' }).click()
  await page.getByRole('textbox', { name: 'Nombre' }).fill('Prueba local E2E')
  await page.getByRole('button', { name: 'Crear borrador' }).click()
  await expect(page.getByRole('button', { name: 'Ejecutar con QA' })).toBeEnabled()
  await page.getByRole('button', { name: 'Ejecutar con QA' }).click()
  await expect(page.getByRole('dialog', { name: 'Ejecutar con contacto sintético' })).toBeVisible()
  await expect(page.getByRole('dialog')).toContainText('no llama a Meta ni a proveedores externos')
  await page.getByRole('button', { name: 'Crear ejecución QA' }).click()

  await expect.poll(() => testRequest).toMatchObject({ dealerId, eventType: 'message.received' })
  expect(testRequest?.requestKey).toMatch(/^[0-9a-f-]{36}$/i)
  await expect(page.getByRole('heading', { name: 'message.received' })).toBeVisible()
  await expect(page.getByRole('button', { name: /message\.received.*Generación 1/ })).toBeVisible()
  await expect(page.getByText('Registrado localmente', { exact: true })).toBeVisible()
  await expect(page.getByText(/Messenger · 1 intentos/)).toBeVisible()
})

test('dealer reviews webhook delivery status and HTTP details in automation history', async ({
  page,
}) => {
  const historyDealerId = '30000000-0000-4000-8000-000000000011'
  const historyWorkflowId = '20000000-0000-4000-8000-000000000011'
  await page.setViewportSize({ width: 1500, height: 950 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'webhook-e2e',
          email: 'qa@dealer.local',
          displayName: 'QA Dealer',
          accountType: 'user',
        },
      }),
    }),
  )
  await page.route('**/backend/auth/contacts/dealers', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ dealers: [{ id: historyDealerId, name: 'Dealer E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/conversations/assignees**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ assignees: [] }),
    }),
  )
  await page.route('**/backend/auth/automation/workflow-folders**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ folders: [] }),
    }),
  )
  await page.route('**/backend/auth/automation/workflows**', async (route) => {
    const url = new URL(route.request().url())
    if (
      route.request().method() === 'GET' &&
      url.pathname === '/backend/auth/automation/workflows'
    ) {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflows: [
            {
              id: historyWorkflowId,
              name: 'QA webhook history',
              folderId: null,
              draftRevision: 1,
              publishedRevision: 1,
              updatedAt: '2026-12-01T12:00:00.000Z',
            },
          ],
        }),
      })
    }
    if (
      route.request().method() === 'GET' &&
      url.pathname === `/backend/auth/automation/workflows/${historyWorkflowId}`
    ) {
      const definition = {
        schemaVersion: 1,
        name: 'QA webhook history',
        nodes: [
          {
            id: 'trigger',
            type: 'trigger.event',
            position: { x: 0, y: 0 },
            config: { eventType: 'contact.created' },
          },
          {
            id: 'end',
            type: 'flow.end',
            position: { x: 320, y: 0 },
            config: { outcome: 'complete' },
          },
        ],
        edges: [
          { id: 'edge', source: 'trigger', sourcePort: 'next', target: 'end', targetPort: 'in' },
        ],
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          workflow: {
            id: historyWorkflowId,
            name: 'QA webhook history',
            draft: { revision: 1, definition, updatedAt: '2026-12-01T12:00:00.000Z' },
            published: { revision: 1, definition, publishedAt: '2026-12-01T12:00:00.000Z' },
          },
          validationIssues: [],
        }),
      })
    }
    return route.fallback()
  })
  await page.route('**/backend/auth/automation/workflows/*/runs**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ runs: [] }),
    }),
  )
  await page.route('**/backend/auth/automation/webhook-deliveries**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        deliveries: [
          {
            id: 'webhook-delivery-1',
            eventId: 'event-1',
            eventType: 'contact.created',
            status: 'sent',
            attempts: 1,
            responseStatus: 202,
            lastError: null,
            createdAt: '2026-12-01T12:00:00.000Z',
            updatedAt: '2026-12-01T12:01:00.000Z',
            deliveredAt: '2026-12-01T12:01:00.000Z',
            origin: 'crm',
            entityType: 'contact',
          },
        ],
      }),
    }),
  )
  await page.route('**/backend/auth/automation/webhook-settings**', async (route) => {
    const defaults = {
      enabled: false,
      receiverUrl: 'http://webhook-receiver:3031/events',
      eventTypes: ['contact.created'],
      secretConfigured: false,
      updatedAt: null,
      localOnly: true,
    }
    if (route.request().method() === 'GET')
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          settings: defaults,
          availableEventTypes: ['contact.created', 'contact.updated', 'message.received'],
        }),
      })
    const input = route.request().postDataJSON() as {
      enabled: boolean
      receiverUrl: string
      eventTypes: string[]
      signingSecret: string
    }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        settings: {
          ...defaults,
          enabled: input.enabled,
          receiverUrl: input.receiverUrl,
          eventTypes: input.eventTypes,
          secretConfigured: Boolean(input.signingSecret),
          updatedAt: '2026-12-01T12:02:00.000Z',
        },
        availableEventTypes: ['contact.created', 'contact.updated', 'message.received'],
      }),
    })
  })
  const inboundEndpoint = `${backendUrl}/webhooks/inbound/${historyDealerId}/contacts`
  await page.route('**/backend/auth/automation/inbound-webhook-settings**', async (route) => {
    const defaults = {
      enabled: false,
      endpointUrl: inboundEndpoint,
      tokenConfigured: false,
      updatedAt: null,
      localOnly: true,
    }
    if (route.request().method() === 'GET')
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ settings: defaults }),
      })
    const input = route.request().postDataJSON() as { enabled: boolean; token: string }
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        settings: {
          ...defaults,
          enabled: input.enabled,
          tokenConfigured: Boolean(input.token),
          updatedAt: '2026-12-01T12:03:00.000Z',
        },
      }),
    })
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Automatizaciones' }).click()
  await page.locator('.automation-list-row-open').filter({ hasText: 'QA webhook history' }).click()
  await page.getByRole('button', { name: 'Ejecuciones' }).click()
  await page.getByRole('button', { name: 'Webhooks salientes' }).click()
  await expect(page.getByRole('heading', { name: 'Webhooks salientes' })).toBeVisible()
  await expect(page.getByText('contact.created')).toBeVisible()
  await expect(page.getByText('Entregado')).toBeVisible()
  await expect(page.getByText('202', { exact: true })).toBeVisible()
  await expect(page.getByText('1', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Configuración local' }).click()
  await expect(page.getByRole('heading', { name: 'Configuración de webhooks' })).toBeVisible()
  await expect(page.getByLabel('Destino local')).toHaveValue('http://webhook-receiver:3031/events')
  await page.getByLabel(/Activar entregas locales/).check()
  await page
    .getByLabel('Secreto de firma HMAC-SHA256')
    .fill('synthetic-e2e-signing-key-with-more-than-32-bytes')
  await page.getByRole('button', { name: 'Guardar configuración' }).click()
  await expect(page.getByText('Configuración local guardada.')).toBeVisible()
  await expect(page.getByText('Secreto guardado cifrado. No se vuelve a mostrar.')).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Recibir contactos por webhook' })).toBeVisible()
  await expect(page.getByLabel('URL de entrada')).toHaveValue(inboundEndpoint)
  await page.getByLabel('Activar webhook de entrada local').check()
  await page.getByRole('button', { name: 'Generar token' }).click()
  await expect(page.locator('#crm-inbound-webhook-token')).toHaveValue(/^[a-f0-9]{64}$/)
  await page.getByRole('button', { name: 'Guardar entrada' }).click()
  await expect(
    page.getByText(
      'Webhook guardado. Copia el token; por seguridad no se puede recuperar después.',
    ),
  ).toBeVisible()
  await expect(page.getByText('Token configurado')).toBeVisible()
})
