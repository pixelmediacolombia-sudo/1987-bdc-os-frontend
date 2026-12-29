import { backendUrl, frontendUrl, postgresDb, composeArgs } from './local-target'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'

const stamp = Date.now()
const dealerId = randomUUID()
const userId = randomUUID()
const contactIds = Array.from({ length: 4 }, () => randomUUID())
const session = randomBytes(32).toString('base64url')
const sessionHash = createHash('sha256').update(session).digest('hex')
const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).formatToParts(new Date())
const datePart = (type: string) => Number(parts.find((part) => part.type === type)?.value)
const year = datePart('year'),
  month = datePart('month'),
  day = datePart('day')
const today = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
const midnightUtc = Date.UTC(year, month - 1, day, 5) // Bogotá is UTC-5 without DST.
const instants = [-30, 30, 23 * 60 + 30, 24 * 60 + 30].map((minutes) =>
  new Date(midnightUtc + minutes * 60_000).toISOString(),
)
const names = ['Anterior', 'Messenger', 'Instagram', 'Siguiente'].map(
  (name) => `QA Reporte ${name} ${stamp}`,
)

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

let seeded = false
test.beforeAll(() => {
  const rows = contactIds.map(
    (id, index) =>
      `INSERT INTO public.contacts (id,tenant_id,provider_contact_id,display_name,phone,preferred_language,consent_state,created_at) VALUES ('${id}','${dealerId}','${index === 1 ? `manual:${id}` : `qa:${id}`}','${names[index]}','+1555${String(stamp).slice(-7)}${index}','es','unknown','${instants[index]}')`,
  )
  psql(`BEGIN;
    INSERT INTO public.tenants (dealer_id,dealer_name,timezone,policy_version,status,sofia_enabled,qualification_flow_enabled,qualification_signal_enabled) VALUES ('${dealerId}','QA Reporte ${stamp}','America/Bogota','qa-report','active',false,false,false);
    INSERT INTO public.dealer_profile_settings (tenant_id) VALUES ('${dealerId}');
    INSERT INTO public.app_users (id,email,display_name,account_type,status) VALUES ('${userId}','qa-report-${stamp}@example.test','QA Reportero','user','active');
    INSERT INTO public.user_tenant_memberships (user_id,tenant_id,role) VALUES ('${userId}','${dealerId}','manager');
    ${rows.join('; ')};
    INSERT INTO public.conversations (tenant_id,contact_id,provider_conversation_id,channel,state,last_activity,assigned_user_id) VALUES ('${dealerId}','${contactIds[1]}','qa:${contactIds[1]}','messenger','open',now(),'${userId}');
    INSERT INTO public.conversations (tenant_id,contact_id,provider_conversation_id,channel,state,last_activity) VALUES ('${dealerId}','${contactIds[2]}','qa:${contactIds[2]}','instagram','open',now());
    INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ('${userId}','${sessionHash}',now()+interval '30 minutes'); COMMIT;`)
  seeded = true
})

test.afterAll(() => {
  if (!seeded) return
  psql(
    `BEGIN; DELETE FROM public.app_sessions WHERE token_hash='${sessionHash}'; DELETE FROM public.user_tenant_memberships WHERE tenant_id='${dealerId}'; DELETE FROM public.tenants WHERE dealer_id='${dealerId}'; DELETE FROM public.app_users WHERE id='${userId}'; COMMIT;`,
  )
})

test('contact report matches PostgreSQL around Bogotá midnight and across filters', async ({
  browser,
}) => {
  const report = async (params: Record<string, string> = {}) => {
    const query = new URLSearchParams({ dealerId, from: today, to: today, ...params })
    const response = await fetch(`${backendUrl}/auth/reports/contacts?${query}`, {
      headers: { cookie: `bdc_os_session=${session}`, connection: 'close' },
    })
    expect(response.status).toBe(200)
    return response.json() as Promise<{
      period: { timeZone: string }
      summary: { newContacts: number; previousPeriodContacts: number; withConversation: number }
      daily: Array<{ date: string; contacts: number }>
      recentContacts: Array<{ name: string }>
    }>
  }
  const sqlCount = Number(
    psql(
      `SELECT count(*) FROM public.contacts WHERE tenant_id='${dealerId}' AND (created_at AT TIME ZONE 'America/Bogota')::date='${today}'::date`,
    ).trim(),
  )
  const all = await report()
  expect(sqlCount).toBe(2)
  expect(all.period.timeZone).toBe('America/Bogota')
  expect(all.summary).toMatchObject({
    newContacts: sqlCount,
    previousPeriodContacts: 1,
    withConversation: 2,
  })
  expect(all.daily).toEqual([{ date: today, contacts: sqlCount }])
  expect(all.recentContacts.map((contact) => contact.name).sort()).toEqual(
    [names[1], names[2]].sort(),
  )
  expect((await report({ channel: 'messenger' })).summary.newContacts).toBe(1)
  expect((await report({ channel: 'instagram' })).summary.newContacts).toBe(1)
  expect((await report({ channel: 'whatsapp' })).summary.newContacts).toBe(0)
  expect((await report({ assignedUserId: userId })).summary.newContacts).toBe(1)

  const dateOffset = (days: number) =>
    new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10)
  const from = dateOffset(-29),
    to = dateOffset(1)
  const longRange = await report({ from, to })
  const longSqlCount = Number(
    psql(
      `SELECT count(*) FROM public.contacts WHERE tenant_id='${dealerId}' AND (created_at AT TIME ZONE 'America/Bogota')::date BETWEEN '${from}'::date AND '${to}'::date`,
    ).trim(),
  )
  expect(longSqlCount).toBe(4)
  expect(longRange.summary.newContacts).toBe(longSqlCount)
  expect(longRange.daily).toHaveLength(31)
  expect(longRange.daily[0]?.date).toBe(from)
  expect(longRange.daily.at(-1)?.date).toBe(to)
  expect(longRange.daily.reduce((sum, row) => sum + row.contacts, 0)).toBe(longSqlCount)
  const empty = await report({ from: '2020-01-01', to: '2020-01-03' })
  expect(empty.summary.newContacts).toBe(0)
  expect(empty.daily).toEqual(
    ['2020-01-01', '2020-01-02', '2020-01-03'].map((date) => ({ date, contacts: 0 })),
  )

  const context = await browser.newContext()
  try {
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url())
      return ['localhost', '127.0.0.1', '::1'].includes(url.hostname)
        ? route.continue()
        : route.abort('blockedbyclient')
    })
    await context.addCookies([{ name: 'bdc_os_session', value: session, url: frontendUrl }])
    const page = await context.newPage()
    await page.goto(frontendUrl)
    await page.getByRole('button', { name: 'Reportes', exact: true }).click()
    await page.getByLabel('Desde').fill(today)
    await expect(page.locator('.reports-hero strong')).toHaveText('2')
    await page.getByLabel('Filtrar por canal').selectOption('instagram')
    await expect(page.locator('.reports-hero strong')).toHaveText('1')
    await page.getByLabel('Filtrar por responsable').selectOption(userId)
    await expect(page.locator('.reports-hero strong')).toHaveText('0')
  } finally {
    await context.close()
  }
})
