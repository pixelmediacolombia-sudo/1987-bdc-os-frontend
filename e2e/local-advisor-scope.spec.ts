import { expect, test } from './fixtures'
import { backendUrl, composeArgs, inviteOrigin, postgresDb } from './local-target'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const dealerId = process.env.LOCAL_DEALER_ID ?? ''
const advisorEmail = process.env.LOCAL_ADVISOR_EMAIL ?? ''
const advisorPassword = process.env.LOCAL_ADVISOR_PASSWORD ?? ''
const managerEmail = process.env.LOCAL_MANAGER_EMAIL ?? ''
const managerPassword = process.env.LOCAL_MANAGER_PASSWORD ?? ''
const workflowId = process.env.LOCAL_WORKFLOW_ID ?? ''
const enabled = Boolean(
  dealerId && advisorEmail && advisorPassword && managerEmail && managerPassword && workflowId,
)
const psql = (sql: string) =>
  execFileSync(
    'docker',
    [
      ...composeArgs,
      'exec',
      '-T',
      'postgres',
      'psql',
      '-U',
      'bdc_local',
      '-d',
      postgresDb,
      '-q',
      '-t',
      '-A',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sql,
    ],
    { cwd: process.cwd(), encoding: 'utf8' },
  ).trim()

test('advisor sees only assigned local conversations and manager retains workflow access', async ({
  page,
  browser,
}) => {
  test.setTimeout(90_000)
  test.skip(!enabled, 'Set local demo credentials to verify advisor scope')
  await page.unroute('**/backend/auth/**')
  await page.goto(inviteOrigin)
  await page.getByLabel('Correo electrónico').fill(advisorEmail)
  await page.getByLabel('Contraseña', { exact: true }).fill(advisorPassword)
  const advisorLogin = page.waitForResponse(
    (response) => response.url().endsWith('/auth/login') && response.request().method() === 'POST',
  )
  await page.getByRole('button', { name: 'Entrar' }).click()
  const advisorLoginResponse = await advisorLogin
  expect(advisorLoginResponse.status(), await advisorLoginResponse.text()).toBe(200)
  const advisorLoginPayload = (await advisorLoginResponse.json()) as { user?: unknown }
  expect(advisorLoginPayload.user, JSON.stringify(advisorLoginPayload)).toBeTruthy()
  await expect(page.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toContainText('Asesor')
  for (const section of ['Automatizaciones', 'SofIA', 'Configuración']) {
    await expect(page.getByRole('button', { name: section, exact: true })).toHaveCount(0)
  }
  const advisorCookie = (await page.context().cookies()).find(
    (cookie) => cookie.name === 'bdc_os_session',
  )?.value
  expect(advisorCookie).toBeTruthy()
  const getAdvisor = async (path: string) => {
    try {
      return await fetch(`${backendUrl}/auth${path}`, {
        headers: { cookie: `bdc_os_session=${advisorCookie}`, connection: 'close' },
      })
    } catch (error) {
      throw new Error(`Advisor GET ${path} failed`, { cause: error })
    }
  }
  const query = `dealerId=${dealerId}&search=QA%20ronda`
  const conversationsResponse = await getAdvisor(`/conversations?${query}`)
  expect(conversationsResponse.status).toBe(200)
  const conversations = (await conversationsResponse.json()) as {
    total: number
    conversations: Array<{ contactName: string }>
  }
  expect(conversations.total).toBe(2)
  expect(conversations.conversations.map((item) => item.contactName).sort()).toEqual([
    'QA ronda 1',
    'QA ronda 5',
  ])
  const contactsResponse = await getAdvisor(`/contacts?${query}`)
  expect(contactsResponse.status).toBe(200)
  const contacts = (await contactsResponse.json()) as {
    total: number
    contacts: Array<{ displayName: string }>
  }
  expect(contacts.total).toBe(2)
  expect(contacts.contacts.map((item) => item.displayName).sort()).toEqual([
    'QA ronda 1',
    'QA ronda 5',
  ])
  const ownId = psql(`SELECT id FROM public.app_users WHERE email='${advisorEmail}'`)
  const otherId = psql(
    `SELECT node->'config'->'advisorIds'->>1 FROM public.automation_workflows w CROSS JOIN LATERAL jsonb_array_elements(w.published_definition->'nodes') node WHERE w.id='${workflowId}' AND node->>'type'='conversation.assign_round_robin'`,
  )
  const ownContactId = psql(
    `SELECT id FROM public.contacts WHERE tenant_id='${dealerId}' AND display_name='QA ronda 1' ORDER BY created_at DESC LIMIT 1`,
  )
  const otherContactId = psql(
    `SELECT id FROM public.contacts WHERE tenant_id='${dealerId}' AND display_name='QA ronda 2' ORDER BY created_at DESC LIMIT 1`,
  )
  expect((await getAdvisor(`/contacts/${otherContactId}?dealerId=${dealerId}`)).status).toBe(404)
  const stamp = randomUUID()
  const tomorrow = new Date(Date.now() + 86_400_000)
  const later = new Date(tomorrow.getTime() + 3_600_000)
  const appointmentFrom = new Date(Date.now() + 80_000_000).toISOString()
  const appointmentTo = new Date(Date.now() + 100_000_000).toISOString()
  const created: { opportunities: string[]; tasks: string[]; appointments: string[] } = {
    opportunities: [],
    tasks: [],
    appointments: [],
  }
  try {
    for (const [index, [userId, contactId]] of [
      [ownId, ownContactId],
      [otherId, otherContactId],
    ].entries()) {
      created.opportunities.push(
        psql(
          `INSERT INTO public.opportunities (tenant_id,contact_id,title,contact_name,amount_cents,currency_code,stage,assigned_user_id) VALUES ('${dealerId}','${contactId}','QA scope ${stamp} ${index}','QA ronda ${index + 1}',10000,'USD','new','${userId}') RETURNING id`,
        ),
      )
      created.tasks.push(
        psql(
          `INSERT INTO public.crm_tasks (tenant_id,contact_id,source_entity_type,source_entity_id,title,assigned_user_id) VALUES ('${dealerId}','${contactId}','contact','${contactId}','QA scope ${stamp} ${index}','${userId}') RETURNING id`,
        ),
      )
      created.appointments.push(
        psql(
          `INSERT INTO public.appointments (tenant_id,contact_id,title,starts_at,ends_at,assigned_user_id) VALUES ('${dealerId}','${contactId}','QA scope ${stamp} ${index}','${tomorrow.toISOString()}','${later.toISOString()}','${userId}') RETURNING id`,
        ),
      )
    }
    for (const [path, key, ids] of [
      [`/opportunities?dealerId=${dealerId}`, 'opportunities', created.opportunities],
      [`/tasks?dealerId=${dealerId}`, 'tasks', created.tasks],
      [
        `/appointments?dealerId=${dealerId}&from=${encodeURIComponent(appointmentFrom)}&to=${encodeURIComponent(appointmentTo)}`,
        'appointments',
        created.appointments,
      ],
    ] as const) {
      const response = await getAdvisor(path)
      expect(response.status, await response.clone().text()).toBe(200)
      const data = (await response.json()) as Record<string, Array<{ id: string }>>
      expect(data[key]?.some((item) => item.id === ids[0])).toBe(true)
      expect(data[key]?.some((item) => item.id === ids[1])).toBe(false)
    }
    const day = new Date().toISOString().slice(0, 10)
    expect(
      (
        await getAdvisor(
          `/reports/contacts?dealerId=${dealerId}&from=${day}&to=${day}&assignedUserId=${otherId}`,
        )
      ).status,
    ).toBe(403)
  } finally {
    if (created.appointments.length)
      psql(
        `DELETE FROM public.appointments WHERE id IN (${created.appointments.map((id) => `'${id}'`).join(',')})`,
      )
    if (created.tasks.length)
      psql(
        `DELETE FROM public.crm_tasks WHERE id IN (${created.tasks.map((id) => `'${id}'`).join(',')})`,
      )
    if (created.opportunities.length)
      psql(
        `DELETE FROM public.opportunities WHERE id IN (${created.opportunities.map((id) => `'${id}'`).join(',')})`,
      )
  }
  for (const path of [
    `/automation/workflows?dealerId=${dealerId}`,
    `/conversation-agents?dealerId=${dealerId}`,
    `/dealer/profile?dealerId=${dealerId}`,
  ])
    expect((await getAdvisor(path)).status).toBe(403)

  const managerContext = await browser.newContext()
  try {
    const managerPage = await managerContext.newPage()
    await managerPage.goto(inviteOrigin)
    await managerPage.getByLabel('Correo electrónico').fill(managerEmail)
    await managerPage.getByLabel('Contraseña', { exact: true }).fill(managerPassword)
    await managerPage.getByRole('button', { name: 'Entrar' }).click()
    await expect(managerPage.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
    await expect(managerPage.getByRole('button', { name: 'Cerrar sesión' })).toContainText(
      'Gestor del dealer',
    )
    await expect(
      managerPage.getByRole('button', { name: 'Automatizaciones', exact: true }),
    ).toBeVisible()
    const managerCookie = (await managerContext.cookies()).find(
      (cookie) => cookie.name === 'bdc_os_session',
    )?.value
    expect(managerCookie).toBeTruthy()
    const response = await fetch(`${backendUrl}/auth/automation/workflows?dealerId=${dealerId}`, {
      headers: { cookie: `bdc_os_session=${managerCookie}`, connection: 'close' },
    })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain('Asignación rotativa de mensajes')
  } finally {
    await managerContext.close()
  }
})
