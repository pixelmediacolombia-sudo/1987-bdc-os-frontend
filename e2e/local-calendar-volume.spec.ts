import { backendUrl, frontendUrl, postgresDb, composeArgs } from './local-target'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'

const stamp = Date.now()
const dealerId = randomUUID(),
  userId = randomUUID(),
  contactId = randomUUID()
const session = randomBytes(32).toString('base64url')
const sessionHash = createHash('sha256').update(session).digest('hex')
const parts = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
}).formatToParts(new Date())
const datePart = (type: string) => Number(parts.find((part) => part.type === type)?.value)
const today = Date.UTC(datePart('year'), datePart('month') - 1, datePart('day'))
const monday = today - ((new Date(today).getUTCDay() + 6) % 7) * 86_400_000
const mondayAtNine = new Date(monday + 14 * 3_600_000) // Bogotá 09:00 = UTC 14:00.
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

test.beforeAll(() => {
  psql(`BEGIN;
    INSERT INTO public.tenants (dealer_id,dealer_name,timezone,policy_version,status,sofia_enabled,qualification_flow_enabled,qualification_signal_enabled) VALUES ('${dealerId}','QA Calendario Volumen ${stamp}','America/Bogota','qa-calendar','active',false,false,false);
    INSERT INTO public.dealer_profile_settings (tenant_id) VALUES ('${dealerId}');
    INSERT INTO public.app_users (id,email,display_name,account_type,status) VALUES ('${userId}','qa-calendar-volume-${stamp}@example.test','QA Calendario Volumen','user','active');
    INSERT INTO public.user_tenant_memberships (user_id,tenant_id) VALUES ('${userId}','${dealerId}');
    INSERT INTO public.contacts (id,tenant_id,provider_contact_id,display_name,phone,preferred_language,consent_state) VALUES ('${contactId}','${dealerId}','qa:${contactId}','QA Contacto Volumen ${stamp}','+1555${String(stamp).slice(-7)}','es','unknown');
    INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ('${userId}','${sessionHash}',now()+interval '30 minutes');
    INSERT INTO public.appointments (tenant_id,contact_id,assigned_user_id,title,starts_at,ends_at,created_by_user_id)
      SELECT '${dealerId}'::uuid,'${contactId}'::uuid,'${userId}'::uuid,
        'QA Volumen ' || lpad(n::text,2,'0') || ' ${stamp}',
        '${mondayAtNine.toISOString()}'::timestamptz + ((n/5)*7 + n%5) * interval '1 day',
        '${mondayAtNine.toISOString()}'::timestamptz + ((n/5)*7 + n%5) * interval '1 day' + interval '45 minutes',
        '${userId}'::uuid
      FROM generate_series(0,59) AS n;
    COMMIT;`)
  seeded = true
})

test.afterAll(() => {
  if (!seeded) return
  psql(
    `BEGIN; DELETE FROM public.app_sessions WHERE token_hash='${sessionHash}'; DELETE FROM public.user_tenant_memberships WHERE tenant_id='${dealerId}'; DELETE FROM public.tenants WHERE dealer_id='${dealerId}'; DELETE FROM public.app_users WHERE id='${userId}'; COMMIT;`,
  )
})

test('calendar returns 60 ordered appointments and Chrome navigates weeks without losing them', async ({
  browser,
}) => {
  const from = new Date(mondayAtNine.getTime() - 86_400_000).toISOString()
  const to = new Date(mondayAtNine.getTime() + 12 * 7 * 86_400_000).toISOString()
  const response = await fetch(
    `${backendUrl}/auth/appointments?${new URLSearchParams({ dealerId, from, to })}`,
    {
      headers: { cookie: `bdc_os_session=${session}`, connection: 'close' },
    },
  )
  expect(response.status).toBe(200)
  const body = (await response.json()) as {
    appointments: Array<{ title: string; startsAt: string }>
    timeZone: string
  }
  expect(body.timeZone).toBe('America/Bogota')
  expect(body.appointments).toHaveLength(60)
  expect(new Set(body.appointments.map((item) => item.title)).size).toBe(60)
  expect(body.appointments.map((item) => item.startsAt)).toEqual(
    [...body.appointments.map((item) => item.startsAt)].sort(),
  )
  expect(
    Number(psql(`SELECT count(*) FROM public.appointments WHERE tenant_id='${dealerId}'`).trim()),
  ).toBe(60)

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
    await page.getByRole('button', { name: 'Visitas', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Visitas' })).toBeVisible()
    await expect(page.getByText(`QA Volumen 00 ${stamp}`).first()).toBeVisible()
    await expect(page.getByText(`QA Volumen 04 ${stamp}`).first()).toBeVisible()
    await page.getByRole('button', { name: 'Semana siguiente' }).click()
    await expect(page.getByText(`QA Volumen 05 ${stamp}`).first()).toBeVisible()
    await expect(page.getByText(`QA Volumen 09 ${stamp}`).first()).toBeVisible()
  } finally {
    await context.close()
  }
})
