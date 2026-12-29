import { backendUrl, frontendUrl, postgresDb, composeArgs } from './local-target'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'

const base = `${backendUrl}`
const stamp = Date.now()
const makeDealer = (label: 'A' | 'B') => {
  const session = randomBytes(32).toString('base64url')
  return {
    label,
    id: randomUUID(),
    userId: randomUUID(),
    contactId: randomUUID(),
    conversationId: randomUUID(),
    opportunityId: randomUUID(),
    taskId: randomUUID(),
    appointmentId: randomUUID(),
    session,
    hash: createHash('sha256').update(session).digest('hex'),
    name: `QA Aislamiento ${label} ${stamp}`,
    contactName: `QA Contacto ${label} ${stamp}`,
    opportunityTitle: `QA Oportunidad ${label} ${stamp}`,
    taskTitle: `QA Tarea ${label} ${stamp}`,
    appointmentTitle: `QA Cita ${label} ${stamp}`,
  }
}
const a = makeDealer('A')
const b = makeDealer('B')
const expiredSession = randomBytes(32).toString('base64url')
const expiredHash = createHash('sha256').update(expiredSession).digest('hex')
let seeded = false

function psql(sql: string): string {
  return execFileSync(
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
      '-v',
      'ON_ERROR_STOP=1',
      '-At',
      '-c',
      sql,
    ],
    { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )
}

function sessionRequest(dealer: typeof a, path: string, init: RequestInit = {}): Promise<Response> {
  return fetch(`${base}${path}`, {
    ...init,
    headers: { cookie: `bdc_os_session=${dealer.session}`, ...(init.headers ?? {}) },
  })
}

const json = (method: string, body: object): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})
const from = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10)
const to = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10)
const appointmentFrom = new Date(Date.now() - 86_400_000).toISOString()
const appointmentTo = new Date(Date.now() + 4 * 86_400_000).toISOString()

test.beforeAll(() => {
  const statements = [a, b].flatMap((dealer) => [
    `INSERT INTO public.tenants (dealer_id,dealer_name,timezone,policy_version,status,sofia_enabled,qualification_flow_enabled,qualification_signal_enabled) VALUES ('${dealer.id}','${dealer.name}','America/Bogota','qa-isolation','active',false,false,false)`,
    `INSERT INTO public.dealer_profile_settings (tenant_id) VALUES ('${dealer.id}')`,
    `INSERT INTO public.app_users (id,email,display_name,account_type,status) VALUES ('${dealer.userId}','qa-isolation-${dealer.label.toLowerCase()}-${stamp}@example.test','QA Asesor ${dealer.label}','user','active')`,
    `INSERT INTO public.user_tenant_memberships (user_id,tenant_id,role) VALUES ('${dealer.userId}','${dealer.id}','manager')`,
    `INSERT INTO public.contacts (id,tenant_id,provider_contact_id,display_name,phone,preferred_language,consent_state) VALUES ('${dealer.contactId}','${dealer.id}','qa:${dealer.contactId}','${dealer.contactName}','+1555${String(stamp).slice(-7)}${dealer.label === 'A' ? '1' : '2'}','es','unknown')`,
    `INSERT INTO public.conversations (id,tenant_id,contact_id,provider_conversation_id,channel,state,last_activity) VALUES ('${dealer.conversationId}','${dealer.id}','${dealer.contactId}','qa:${dealer.conversationId}','messenger','open',now())`,
    `INSERT INTO public.crm_tasks (id,tenant_id,contact_id,source_entity_type,source_entity_id,title,status) VALUES ('${dealer.taskId}','${dealer.id}','${dealer.contactId}','contact','${dealer.contactId}','${dealer.taskTitle}','open')`,
    `INSERT INTO public.opportunities (id,tenant_id,contact_id,title,contact_name,amount_cents,stage,assigned_user_id,created_by_user_id) VALUES ('${dealer.opportunityId}','${dealer.id}','${dealer.contactId}','${dealer.opportunityTitle}','${dealer.contactName}',10000,'new','${dealer.userId}','${dealer.userId}')`,
    `INSERT INTO public.appointments (id,tenant_id,contact_id,assigned_user_id,title,starts_at,ends_at,created_by_user_id) VALUES ('${dealer.appointmentId}','${dealer.id}','${dealer.contactId}','${dealer.userId}','${dealer.appointmentTitle}',now()+interval '1 day',now()+interval '1 day 1 hour','${dealer.userId}')`,
    `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ('${dealer.userId}','${dealer.hash}',now()+interval '30 minutes')`,
  ])
  statements.push(
    `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ('${a.userId}','${expiredHash}',now()-interval '1 minute')`,
  )
  psql(`BEGIN; ${statements.join('; ')}; COMMIT;`)
  seeded = true
})

test.afterAll(() => {
  if (!seeded) return
  // Both tenants are synthetic; their CRM records and tokens cascade with the tenant.
  psql(
    `BEGIN; DELETE FROM public.app_sessions WHERE token_hash IN ('${a.hash}','${b.hash}','${expiredHash}'); DELETE FROM public.user_tenant_memberships WHERE tenant_id IN ('${a.id}','${b.id}'); DELETE FROM public.tenants WHERE dealer_id IN ('${a.id}','${b.id}'); DELETE FROM public.app_users WHERE id IN ('${a.userId}','${b.userId}'); COMMIT;`,
  )
})

test('sessions expose only their dealer in lists and reject foreign dealer queries', async () => {
  const paths = [
    '/auth/contacts',
    '/auth/conversations',
    '/auth/opportunities',
    '/auth/tasks',
    `/auth/appointments?from=${encodeURIComponent(appointmentFrom)}&to=${encodeURIComponent(appointmentTo)}`,
    `/auth/reports/contacts?from=${from}&to=${to}`,
    '/auth/dashboard',
  ]
  for (const dealer of [a, b]) {
    const other = dealer === a ? b : a
    const available = await sessionRequest(dealer, '/auth/contacts/dealers')
    expect(available.status).toBe(200)
    const dealerList = JSON.stringify(await available.json())
    expect(dealerList).toContain(dealer.id)
    expect(dealerList).not.toContain(other.id)
    for (const path of paths) {
      const separator = path.includes('?') ? '&' : '?'
      const own = await sessionRequest(dealer, `${path}${separator}dealerId=${dealer.id}`)
      expect(own.status, `own ${path}`).toBe(200)
      const data = JSON.stringify(await own.json())
      expect(data, `foreign record in ${path}`).not.toContain(other.contactName)
      expect(data, `foreign opportunity in ${path}`).not.toContain(other.opportunityTitle)
      expect(data, `foreign task in ${path}`).not.toContain(other.taskTitle)
      expect(data, `foreign appointment in ${path}`).not.toContain(other.appointmentTitle)
      const foreign = await sessionRequest(dealer, `${path}${separator}dealerId=${other.id}`)
      expect(foreign.status, `foreign ${path}`).toBe(403)
    }
  }
})

test('foreign record IDs cannot be read or changed through another dealer', async () => {
  const foreignContact = await sessionRequest(a, `/auth/contacts/${b.contactId}?dealerId=${a.id}`)
  expect(foreignContact.status).toBe(404)
  const attempts: Array<[string, RequestInit]> = [
    [
      `/auth/contacts/${b.contactId}?dealerId=${a.id}`,
      json('PATCH', { displayName: 'QA Intrusion' }),
    ],
    [`/auth/conversations/${b.conversationId}?dealerId=${a.id}`, json('PATCH', { isRead: true })],
    [
      `/auth/opportunities/${b.opportunityId}?dealerId=${a.id}`,
      json('PATCH', { stage: 'working' }),
    ],
    [`/auth/tasks/${b.taskId}?dealerId=${a.id}`, json('PATCH', { status: 'completed' })],
    [
      `/auth/appointments/${b.appointmentId}?dealerId=${a.id}`,
      json('PATCH', { status: 'cancelled' }),
    ],
  ]
  for (const [path, init] of attempts) {
    const response = await sessionRequest(a, path, init)
    expect(response.status, path).toBe(404)
  }
  const assignForeignUser = await sessionRequest(
    a,
    `/auth/conversations/${a.conversationId}?dealerId=${a.id}`,
    json('PATCH', { assignedUserId: b.userId }),
  )
  expect(assignForeignUser.status).toBe(400)
  const createWithForeignContact = await sessionRequest(
    a,
    '/auth/opportunities',
    json('POST', {
      dealerId: a.id,
      title: 'QA Cruce denegado',
      contactId: b.contactId,
      contactName: b.contactName,
      amountCents: 10000,
      stage: 'new',
    }),
  )
  expect(createWithForeignContact.status).toBe(400)
  const unchanged = psql(
    `SELECT (SELECT display_name FROM public.contacts WHERE id='${b.contactId}'),(SELECT status FROM public.crm_tasks WHERE id='${b.taskId}'),(SELECT status FROM public.appointments WHERE id='${b.appointmentId}'),(SELECT assigned_user_id IS NULL FROM public.conversations WHERE id='${a.conversationId}')`,
  )
  expect(unchanged.trim()).toBe(`${b.contactName}|open|scheduled|t`)
})

test('a scoped token, expired session and Admin boundary preserve isolation', async () => {
  const created = await sessionRequest(
    a,
    '/auth/api-tokens',
    json('POST', {
      dealerId: a.id,
      name: `QA aislamiento ${stamp}`,
      scopes: ['contacts:read'],
      expiresInDays: 30,
    }),
  )
  expect(created.status).toBe(201)
  const token = (await created.json()) as { token: { id: string }; secret: string }
  try {
    const own = await fetch(`${base}/api/v1/contacts`, {
      headers: { authorization: `Bearer ${token.secret}` },
    })
    expect(own.status).toBe(200)
    const data = JSON.stringify(await own.json())
    expect(data).toContain(a.contactName)
    expect(data).not.toContain(b.contactName)
    const foreign = await fetch(`${base}/api/v1/contacts?dealerId=${b.id}`, {
      headers: { authorization: `Bearer ${token.secret}` },
    })
    expect(foreign.status).toBe(200)
    const foreignQueryData = JSON.stringify(await foreign.json())
    expect(foreignQueryData).toContain(a.contactName)
    expect(foreignQueryData).not.toContain(b.contactName)
    expect(
      (
        await fetch(`${base}/api/v1/conversations`, {
          headers: { authorization: `Bearer ${token.secret}` },
        })
      ).status,
    ).toBe(403)
  } finally {
    expect(
      (
        await sessionRequest(a, `/auth/api-tokens/${token.token.id}?dealerId=${a.id}`, {
          method: 'DELETE',
        })
      ).status,
    ).toBe(204)
  }
  expect(
    (
      await fetch(`${base}/auth/contacts?dealerId=${a.id}`, {
        headers: { cookie: `bdc_os_session=${expiredSession}` },
      })
    ).status,
  ).toBe(401)
  expect((await fetch(`${base}/auth/contacts?dealerId=${a.id}`)).status).toBe(401)
  expect((await sessionRequest(a, '/auth/admin/platform/controls')).status).toBe(403)
})

test('two real browser sessions show only their own CRM records', async ({ browser }) => {
  for (const dealer of [a, b]) {
    const other = dealer === a ? b : a
    const context = await browser.newContext()
    try {
      await context.route('**/*', (route) => {
        const url = new URL(route.request().url())
        return ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
          ? route.continue()
          : route.abort('blockedbyclient')
      })
      await context.addCookies([
        { name: 'bdc_os_session', value: dealer.session, url: frontendUrl },
      ])
      const page = await context.newPage()
      await page.goto(frontendUrl)
      await page.getByRole('button', { name: 'Contactos', exact: true }).click()
      await expect(
        page.getByRole('button', { name: `Abrir ficha de ${dealer.contactName}` }),
      ).toBeVisible()
      await expect(
        page.getByRole('button', { name: `Abrir ficha de ${other.contactName}` }),
      ).toHaveCount(0)
      await page.getByRole('button', { name: 'Bandeja', exact: true }).click()
      await expect(
        page.locator('.inbox-conversation-card').filter({ hasText: dealer.contactName }),
      ).toBeVisible()
      await expect(
        page.locator('.inbox-conversation-card').filter({ hasText: other.contactName }),
      ).toHaveCount(0)
      await page.getByRole('button', { name: 'Oportunidades', exact: true }).click()
      await expect(page.getByText(dealer.opportunityTitle)).toBeVisible()
      await expect(page.getByText(other.opportunityTitle)).toHaveCount(0)
      await page.getByRole('button', { name: 'Tareas', exact: true }).click()
      await expect(page.getByText(dealer.taskTitle)).toBeVisible()
      await expect(page.getByText(other.taskTitle)).toHaveCount(0)
      await page.getByRole('button', { name: 'Reportes', exact: true }).click()
      await expect(page.getByRole('heading', { name: 'Resultados' })).toBeVisible()
      await expect(
        page
          .getByRole('region', { name: 'Resumen de contactos' })
          .getByText('1', { exact: true })
          .first(),
      ).toBeVisible()
    } finally {
      await context.close()
    }
  }
})
