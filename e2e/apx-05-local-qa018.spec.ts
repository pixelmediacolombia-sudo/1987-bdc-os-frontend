import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'
import { backendUrl, composeArgs, frontendUrl, postgresDb } from './local-target'

const dealerId = randomUUID()
const managerId = randomUUID()
const advisorId = randomUUID()
const otherAdvisorId = randomUUID()
const contactId = randomUUID()
const conversationId = randomUUID()
const firstMessageId = randomUUID()
const reminderId = randomUUID()
const automationId = randomUUID()
const policyId = randomUUID()
const stamp = Date.now()
const sessions = [managerId, advisorId, otherAdvisorId].map((userId) => {
  const token = randomBytes(32).toString('base64url')
  return { userId, token, hash: createHash('sha256').update(token).digest('hex') }
})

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
  ).trim()
}

async function api(token: string, path: string, init: RequestInit = {}) {
  return fetch(`${backendUrl}/auth${path}`, {
    ...init,
    headers: { cookie: `bdc_os_session=${token}`, ...(init.headers ?? {}) },
  })
}

test('APX-05 uses the stored first unanswered message and keeps QA-018 scoped through BDC', async ({
  browser,
}) => {
  test.setTimeout(90_000)
  let seeded = false
  const manager = sessions[0]
  const advisor = sessions[1]
  const otherAdvisor = sessions[2]
  try {
    const statements = [
      `INSERT INTO public.tenants (dealer_id,dealer_name,timezone,policy_version,status,sofia_enabled,qualification_flow_enabled,qualification_signal_enabled) VALUES ('${dealerId}','QA-018 APX-05 ${stamp}','America/Bogota','shared_dealer_v1','active',false,false,false)`,
      `INSERT INTO public.dealer_profile_settings (tenant_id) VALUES ('${dealerId}')`,
      ...sessions.map(
        ({ userId }, index) =>
          `INSERT INTO public.app_users (id,email,display_name,account_type,status) VALUES ('${userId}','apx05-${index}-${stamp}@example.test','${index === 0 ? 'Gestora QA-018' : index === 1 ? 'Ana QA-018' : 'Otro asesor QA-018'}','user','active')`,
      ),
      ...sessions.map(
        ({ userId }, index) =>
          `INSERT INTO public.user_tenant_memberships (user_id,tenant_id,role) VALUES ('${userId}','${dealerId}','${index === 0 ? 'manager' : 'advisor'}')`,
      ),
      ...sessions.map(
        ({ userId, hash }) =>
          `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ('${userId}','${hash}',now()+interval '30 minutes')`,
      ),
      `INSERT INTO public.dealer_policy_versions (id,tenant_id,version,base_policy_version,overrides,created_by) VALUES ('${policyId}','${dealerId}',1,'shared_dealer_v1','{"responseSlaMinutes":45}'::jsonb,'${managerId}')`,
      `INSERT INTO public.dealer_policy_active (tenant_id,version_id) VALUES ('${dealerId}','${policyId}')`,
      `INSERT INTO public.contacts (id,tenant_id,provider_contact_id,display_name,preferred_language,consent_state) VALUES ('${contactId}','${dealerId}','apx05:${contactId}','Comprador QA-018','es','unknown')`,
      `INSERT INTO public.conversations (id,tenant_id,contact_id,provider_conversation_id,channel,state,read_at) VALUES ('${conversationId}','${dealerId}','${contactId}','apx05:${conversationId}','whatsapp','open',now())`,
      `INSERT INTO public.messages (id,tenant_id,conversation_id,direction,sender_type,content,status,created_at) VALUES ('${firstMessageId}','${dealerId}','${conversationId}','inbound','client','Pregunta inicial QA-018','received',now()-interval '50 minutes 5 seconds')`,
      `INSERT INTO public.messages (id,tenant_id,conversation_id,direction,sender_type,content,status,created_at) VALUES ('${automationId}','${dealerId}','${conversationId}','outbound','automation','Acuse automático QA-018','sent',now()-interval '40 minutes 5 seconds')`,
      `INSERT INTO public.messages (id,tenant_id,conversation_id,direction,sender_type,content,status,created_at) VALUES ('${reminderId}','${dealerId}','${conversationId}','inbound','client','Insistencia QA-018','received',now()-interval '10 minutes 5 seconds')`,
    ]
    psql(`BEGIN; ${statements.join('; ')}; COMMIT;`)
    seeded = true

    const firstAt = Number(
      psql(
        `SELECT floor(extract(epoch from created_at)*1000)::bigint FROM public.messages WHERE id='${firstMessageId}'`,
      ),
    )
    const reminderAt = Number(
      psql(
        `SELECT floor(extract(epoch from created_at)*1000)::bigint FROM public.messages WHERE id='${reminderId}'`,
      ),
    )
    const dashboard = async (token: string) => {
      const response = await api(token, `/dashboard?dealerId=${dealerId}`)
      expect(response.status, await response.clone().text()).toBe(200)
      return response.json() as Promise<{
        metrics: { pendingResponses: number; unreadConversations: number }
        attention: Array<{ id: string; waitingSince: string; lastInboundAt: string; dueAt: string }>
      }>
    }
    const initial = await dashboard(manager.token)
    expect(initial.metrics).toMatchObject({ pendingResponses: 1, unreadConversations: 0 })
    expect(initial.attention[0]?.id).toBe(conversationId)
    expect(Date.parse(initial.attention[0].waitingSince)).toBe(firstAt)
    expect(Date.parse(initial.attention[0].lastInboundAt)).toBe(reminderAt)
    expect(Date.parse(initial.attention[0].dueAt) - firstAt).toBe(45 * 60_000)
    expect(Date.now() - firstAt).toBeGreaterThanOrEqual(50 * 60_000)

    const focusedPath = `/conversations?dealerId=${dealerId}&conversationId=${conversationId}`
    const otherFocused = await api(otherAdvisor.token, focusedPath)
    expect(otherFocused.status).toBe(200)
    expect(((await otherFocused.json()) as { total: number }).total).toBe(0)
    expect((await dashboard(otherAdvisor.token)).metrics.pendingResponses).toBe(0)
    expect(
      (await api(otherAdvisor.token, `/contacts/${contactId}?dealerId=${dealerId}`)).status,
    ).toBe(404)

    const update = async (body: object) => {
      const response = await api(
        manager.token,
        `/conversations/${conversationId}?dealerId=${dealerId}`,
        {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(body),
        },
      )
      expect(response.status, await response.clone().text()).toBe(200)
    }
    await update({ isRead: false })
    expect(Date.parse((await dashboard(manager.token)).attention[0].waitingSince)).toBe(firstAt)

    const managerContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    try {
      await managerContext.route('**/*', (route) => {
        const url = new URL(route.request().url())
        return ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
          ? route.continue()
          : route.abort('blockedbyclient')
      })
      await managerContext.addCookies([
        { name: 'bdc_os_session', value: manager.token, url: frontendUrl },
      ])
      const page = await managerContext.newPage()
      await page.goto(frontendUrl)
      const managerRow = page.getByRole('button', { name: /Comprador QA-018/ })
      await expect(managerRow).toContainText(/Sin respuesta desde hace (50|51) min/)
      await page.screenshot({
        path: 'output/evidence/apx-05-qa018-hoy-gestor-local-2026-12-26.png',
        fullPage: true,
      })
      await page.setViewportSize({ width: 390, height: 844 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1)
      await expect(managerRow).toBeVisible()
      await page.screenshot({
        path: 'output/evidence/apx-05-qa018-hoy-gestor-movil-local-2026-12-26.png',
        fullPage: true,
      })
      await managerRow.click()
      const assignment = page.getByRole('combobox', { name: 'Asignar conversación' })
      await expect(assignment).toBeEnabled()
      await page.screenshot({
        path: 'output/evidence/apx-05-qa018-bdc-gestor-movil-local-2026-12-26.png',
        fullPage: true,
      })
      const sendButton = page.getByRole('button', { name: 'Enviar mensaje' })
      await sendButton.scrollIntoViewIfNeeded()
      await expect(sendButton).toBeInViewport()
      await page.screenshot({
        path: 'output/evidence/apx-05-qa018-bdc-gestor-editor-movil-local-2026-12-26.png',
        fullPage: true,
      })
      await assignment.selectOption(advisorId)
      await expect(assignment).toHaveValue(advisorId)
    } finally {
      await managerContext.close()
    }

    expect(Date.parse((await dashboard(advisor.token)).attention[0].waitingSince)).toBe(firstAt)
    expect((await dashboard(otherAdvisor.token)).metrics.pendingResponses).toBe(0)

    const otherContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    try {
      await otherContext.route('**/*', (route) => {
        const url = new URL(route.request().url())
        return ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
          ? route.continue()
          : route.abort('blockedbyclient')
      })
      await otherContext.addCookies([
        { name: 'bdc_os_session', value: otherAdvisor.token, url: frontendUrl },
      ])
      const page = await otherContext.newPage()
      await page.goto(frontendUrl)
      await expect(page.getByRole('heading', { name: 'Resumen de hoy' })).toBeVisible()
      await expect(page.getByRole('button', { name: /Comprador QA-018/ })).toHaveCount(0)
      await page
        .getByRole('navigation', { name: 'Navegación principal' })
        .getByRole('button', { name: 'Bandeja' })
        .click()
      await expect(
        page.getByRole('complementary', { name: 'Lista de conversaciones' }),
      ).toBeVisible()
      await expect(page.getByRole('button', { name: /Comprador QA-018/ })).toHaveCount(0)
    } finally {
      await otherContext.close()
    }

    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    try {
      await context.route('**/*', (route) => {
        const url = new URL(route.request().url())
        return ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
          ? route.continue()
          : route.abort('blockedbyclient')
      })
      await context.addCookies([{ name: 'bdc_os_session', value: advisor.token, url: frontendUrl }])
      const page = await context.newPage()
      await page.goto(frontendUrl)
      const row = page.getByRole('button', { name: /Comprador QA-018/ })
      await expect(row).toContainText(/Sin respuesta desde hace (50|51) min/)
      await expect(row).toContainText(/Último entrante hace (10|11) min/)
      await expect(row).toContainText(/Venció hace (5|6) min/)
      await page.screenshot({
        path: 'output/evidence/apx-05-qa018-hoy-asesor-local-2026-12-26.png',
        fullPage: true,
      })
      await row.click()
      await expect(page.getByRole('heading', { name: 'Comprador QA-018' })).toBeVisible()
      await expect(page.getByText('Pregunta inicial QA-018')).toBeVisible()
      await expect(page.getByText('Insistencia QA-018')).toBeVisible()
      await expect(page.getByRole('textbox', { name: 'Escribe tu mensaje' })).toBeEditable()
      await page.screenshot({
        path: 'output/evidence/apx-05-qa018-bdc-asesor-local-2026-12-26.png',
        fullPage: true,
      })
      await page.setViewportSize({ width: 390, height: 844 })
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      ).toBeLessThanOrEqual(1)
      await expect(page.getByRole('textbox', { name: 'Escribe tu mensaje' })).toBeVisible()
      await page.screenshot({
        path: 'output/evidence/apx-05-qa018-bdc-asesor-movil-local-2026-12-26.png',
        fullPage: true,
      })
    } finally {
      await context.close()
    }
  } finally {
    if (seeded)
      psql(
        `BEGIN; DELETE FROM public.app_sessions WHERE token_hash IN (${sessions.map(({ hash }) => `'${hash}'`).join(',')}); DELETE FROM public.messages WHERE id IN ('${firstMessageId}','${automationId}','${reminderId}'); DELETE FROM public.conversations WHERE id='${conversationId}'; DELETE FROM public.contacts WHERE id='${contactId}'; DELETE FROM public.user_tenant_memberships WHERE tenant_id='${dealerId}'; DELETE FROM public.tenants WHERE dealer_id='${dealerId}'; DELETE FROM public.app_users WHERE id IN ('${managerId}','${advisorId}','${otherAdvisorId}'); COMMIT;`,
      )
  }
})
