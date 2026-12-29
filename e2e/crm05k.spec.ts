import { mkdirSync } from 'node:fs'
import { expect, test } from './fixtures'
import { complexAiWorkflowProposal } from '../src/presentation/features/automations/workflow-ai-complex.fixture'

const dealerId = '50000000-0000-4000-8000-000000000051'
const workflowId = '50000000-0000-4000-8000-000000000052'
const proposalName = 'Seguimiento ramificado por origen'
const prompt = 'Clasifica el origen de cada lead y asigna el seguimiento correspondiente'

test('CRM-05-K muestra una propuesta IF/Switch validada y solo la persiste tras guardar', async ({
  page,
}, testInfo) => {
  let generatedRequest: Record<string, unknown> | null = null
  let savedDefinition: typeof complexAiWorkflowProposal | null = null
  let publishCalls = 0
  let testRunCalls = 0

  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.route('**/backend/auth/session', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        authenticated: true,
        user: {
          id: 'crm05k-e2e',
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
      body: JSON.stringify({ dealers: [{ id: dealerId, name: 'Dealer CRM-05-K E2E' }] }),
    }),
  )
  await page.route('**/backend/auth/automation/workflows**', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname

    if (request.method() === 'POST' && path.endsWith('/workflows/generate')) {
      generatedRequest = request.postDataJSON() as Record<string, unknown>
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ definition: complexAiWorkflowProposal }),
      })
    }
    if (request.method() === 'GET' && path.endsWith('/workflows')) {
      const workflows = savedDefinition
        ? [
            {
              id: workflowId,
              name: proposalName,
              draftRevision: 1,
              publishedRevision: null,
              updatedAt: '2026-12-07T12:00:00.000Z',
            },
          ]
        : []
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ workflows }),
      })
    }
    if (request.method() === 'POST' && path.endsWith('/workflows')) {
      const body = request.postDataJSON() as {
        dealerId: string
        name: string
        definition: typeof complexAiWorkflowProposal
      }
      expect(body.dealerId).toBe(dealerId)
      expect(body.name).toBe(proposalName)
      savedDefinition = body.definition
      const workflow = {
        id: workflowId,
        name: proposalName,
        draft: { revision: 1, definition: savedDefinition, updatedAt: '2026-12-07T12:00:00.000Z' },
        published: null,
      }
      return route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ workflow, validationIssues: [] }),
      })
    }
    if (
      request.method() === 'GET' &&
      path.endsWith(`/workflows/${workflowId}`) &&
      savedDefinition
    ) {
      const workflow = {
        id: workflowId,
        name: proposalName,
        draft: { revision: 1, definition: savedDefinition, updatedAt: '2026-12-07T12:00:00.000Z' },
        published: null,
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ workflow, validationIssues: [] }),
      })
    }
    if (path.endsWith('/publish')) publishCalls += 1
    if (path.endsWith('/test-runs')) testRunCalls += 1
    return route.fallback()
  })

  await page.goto('/')
  await page.getByRole('button', { name: 'Automatizaciones', exact: true }).click()
  await page.getByRole('button', { name: 'Crear con IA' }).click()
  await page.getByRole('textbox', { name: 'Describe el flujo' }).fill(prompt)
  const generateButton = page.getByRole('button', { name: 'Generar propuesta' })
  await expect(generateButton).toBeDisabled()
  await page.getByRole('checkbox').check()
  await generateButton.click()

  await expect(page.getByRole('heading', { name: 'Workflow generado correctamente' })).toBeVisible()
  await expect(
    page.getByText(/“Seguimiento ramificado por origen” está listo para revisar/),
  ).toBeVisible()
  expect(generatedRequest).toEqual({ dealerId, prompt, confirmExternalProcessing: true })
  expect(savedDefinition).toBeNull()
  expect(publishCalls).toBe(0)
  expect(testRunCalls).toBe(0)

  await page.getByRole('button', { name: 'Ver en canvas' }).click()
  await expect(page.getByRole('textbox', { name: 'Nombre del borrador' })).toHaveValue(proposalName)
  await expect(page.locator('.automation-node')).toHaveCount(10)
  await expect(page.locator('.automation-canvas-toolbar')).toContainText('Borrador sin publicar')
  await expect(page.locator('.automation-alert')).toHaveCount(0)
  await expect(page.locator('.automation-node--condition-if')).toHaveCount(1)
  await expect(page.locator('.automation-node--condition-switch')).toHaveCount(1)
  await expect(page.locator('.automation-edge-branch-label').first()).toHaveText('Sí')
  await expect(page.locator('.automation-edge-branch-label').nth(1)).toHaveText('No')
  await page.screenshot({ path: testInfo.outputPath('workflow-branches.png') })

  await page.getByRole('button', { name: 'Seleccionar Condición IF' }).click()
  const inspector = page.getByRole('complementary', { name: 'Configuración del nodo' })
  await inspector.getByRole('button', { name: '+ Añadir condición' }).click()
  await inspector
    .getByRole('combobox', { name: 'Campo de la condición 2' })
    .selectOption('message.channel')
  await inspector.getByRole('textbox', { name: 'Valor de la condición 2' }).fill('messenger')
  await inspector.getByRole('combobox', { name: 'Combinar condiciones' }).selectOption('and')
  await page.getByRole('button', { name: 'Simular borrador' }).click()
  const simulation = page.getByRole('dialog', { name: 'Simular borrador' })
  await simulation.getByRole('button', { name: 'Iniciar recorrido' }).click()
  await simulation.getByRole('button', { name: 'Siguiente paso' }).click()
  await expect(simulation.getByText('Ruta · Falso')).toBeVisible()
  await simulation.getByRole('button', { name: 'Cerrar simulación' }).click()

  await inspector.getByRole('combobox', { name: 'Combinar condiciones' }).selectOption('or')
  await page.getByRole('button', { name: 'Simular borrador' }).click()
  await page
    .getByRole('dialog', { name: 'Simular borrador' })
    .getByRole('button', { name: 'Iniciar recorrido' })
    .click()
  const orSimulation = page.getByRole('dialog', { name: 'Simular borrador' })
  await orSimulation.getByRole('button', { name: 'Siguiente paso' }).click()
  await expect(orSimulation.getByText('Ruta · Verdadero')).toBeVisible()
  await expect(orSimulation.getByText(/2 condiciones combinadas con O/)).toBeVisible()
  await orSimulation.getByRole('button', { name: 'Cerrar simulación' }).click()

  mkdirSync('output/evidence', { recursive: true })
  await page.screenshot({
    path: 'output/evidence/crm-05-k-grafo-complejo-local-2026-12-07.png',
    fullPage: true,
  })

  await page.getByRole('button', { name: 'Guardar borrador' }).click()
  await expect(page.getByText('Borrador guardado')).toBeVisible()
  expect(savedDefinition?.nodes).toHaveLength(10)
  expect(savedDefinition?.edges).toHaveLength(9)
  expect(savedDefinition?.nodes.find((node) => node.type === 'condition.if')?.config).toMatchObject(
    { combinator: 'or' },
  )
  expect(publishCalls).toBe(0)
  expect(testRunCalls).toBe(0)

  await page.getByRole('button', { name: 'Volver a automatizaciones' }).click()
  const row = page.locator('.automation-list-row-open').filter({ hasText: proposalName })
  await expect(row).toBeVisible()
  await row.click()
  await expect(page.getByRole('textbox', { name: 'Nombre del borrador' })).toHaveValue(proposalName)
  await expect(page.locator('.automation-node')).toHaveCount(10)
  await expect(page.locator('.automation-node--condition-if')).toHaveCount(1)
  await expect(page.locator('.automation-node--condition-switch')).toHaveCount(1)
  await expect(page.locator('.automation-draft-badge')).toHaveText('Borrador · v1')
  await expect(page.locator('.automation-canvas-toolbar')).toContainText('Borrador sin publicar')
  await page.getByRole('button', { name: 'Seleccionar Condición IF' }).click()
  const reopenedInspector = page.getByRole('complementary', { name: 'Configuración del nodo' })
  await expect(
    reopenedInspector.getByRole('combobox', { name: 'Combinar condiciones' }),
  ).toHaveValue('or')
  expect(savedDefinition?.edges.map((edge) => edge.sourcePort)).toContain('true')
  expect(savedDefinition?.edges.map((edge) => edge.sourcePort)).toContain('false')
  expect(savedDefinition?.edges.map((edge) => edge.sourcePort)).toContain('default')
  expect(publishCalls).toBe(0)
  expect(testRunCalls).toBe(0)
})
