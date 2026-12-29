import { backendUrl, frontendUrl, postgresDb, composeArgs } from './local-target'
import { createHash, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { expect, test } from './fixtures'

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
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sql,
    ],
    { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )
const sessionToken = randomBytes(32).toString('base64url')
const sessionHash = createHash('sha256').update(sessionToken).digest('hex')
const createdVersions: number[] = []

test.afterEach(() => {
  if (createdVersions.length)
    psql(
      `DELETE FROM public.platform_alert_rule_versions WHERE version IN (${createdVersions.join(',')})`,
    )
  createdVersions.length = 0
  psql(`DELETE FROM public.app_sessions WHERE token_hash='${sessionHash}'`)
})

test('Admin reads aggregate controls and previews rules against Docker without changing them', async ({
  page,
}) => {
  expect((await fetch(`${backendUrl}/auth/admin/platform/controls`)).status).toBe(401)
  expect(
    psql(
      `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) SELECT id,'${sessionHash}',now()+interval '30 minutes' FROM public.app_users WHERE account_type='admin' AND status='active' LIMIT 1`,
    ),
  ).toContain('INSERT 0 1')
  await page
    .context()
    .addCookies([{ name: 'bdc_os_session', value: sessionToken, url: frontendUrl }])
  await page.goto('/')
  const load = page.waitForResponse((response) =>
    response.url().endsWith('/backend/auth/admin/platform/controls'),
  )
  await page.getByRole('button', { name: 'Controles', exact: true }).click()
  const response = await load
  expect(response.status()).toBe(200)
  const payload = (await response.json()) as {
    rules: unknown
    metrics: Record<string, unknown>
    alerts: unknown[]
  }
  expect(payload.rules).toBeTruthy()
  expect(payload.metrics).toHaveProperty('redisAvailable')
  expect(Array.isArray(payload.alerts)).toBe(true)
  expect(JSON.stringify(payload)).not.toMatch(
    /token_hash|encrypted_meta_access_token|provider_payload/i,
  )
  await expect(page.getByRole('heading', { name: 'Controles y alertas' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar reglas' })).toBeDisabled()

  const preview = page.waitForResponse((item) =>
    item.url().endsWith('/backend/auth/admin/platform/controls/preview'),
  )
  await page.getByRole('button', { name: 'Previsualizar cambios' }).click()
  expect((await preview).status()).toBe(200)
  await expect(page.getByText('Vista previa', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar reglas' })).toBeEnabled()
  const invalid = await fetch(`${backendUrl}/auth/admin/platform/controls/preview`, {
    method: 'POST',
    headers: { cookie: `bdc_os_session=${sessionToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ rules: { health: { warning: -1, critical: 0 } } }),
  })
  expect(invalid.status).toBe(400)
})

test('Admin saves and rolls back a rule version, leaving the original rules active', async ({
  page,
}) => {
  expect(
    psql(
      `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) SELECT id,'${sessionHash}',now()+interval '30 minutes' FROM public.app_users WHERE account_type='admin' AND status='active' LIMIT 1`,
    ),
  ).toContain('INSERT 0 1')
  const headers = { cookie: `bdc_os_session=${sessionToken}` }
  const original = await fetch(`${backendUrl}/auth/admin/platform/controls`, { headers })
  expect(original.status).toBe(200)
  const originalRules = (
    (await original.json()) as {
      rules: { webhookPending: { warningSeconds: number; criticalSeconds: number } }
    }
  ).rules
  const current = originalRules.webhookPending.warningSeconds
  const next =
    current < originalRules.webhookPending.criticalSeconds - 1 ? current + 1 : current - 1
  expect(next).toBeGreaterThanOrEqual(15)

  await page
    .context()
    .addCookies([{ name: 'bdc_os_session', value: sessionToken, url: frontendUrl }])
  await page.goto('/')
  await page.getByRole('button', { name: 'Controles', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Controles y alertas' })).toBeVisible()
  await page
    .getByRole('group', { name: 'Cola de webhooks' })
    .getByLabel('Advertencia (segundos)')
    .fill(String(next))
  const preview = page.waitForResponse((response) =>
    response.url().endsWith('/backend/auth/admin/platform/controls/preview'),
  )
  await page.getByRole('button', { name: 'Previsualizar cambios' }).click()
  expect((await preview).status()).toBe(200)
  await expect(page.getByRole('button', { name: 'Guardar reglas' })).toBeEnabled()
  const savedResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/backend/auth/admin/platform/controls/rules') &&
      response.request().method() === 'PUT',
  )
  await page.getByRole('button', { name: 'Guardar reglas' }).click()
  const saved = await savedResponse
  expect(saved.status()).toBe(200)
  const savedVersion = ((await saved.json()) as { version: number }).version
  createdVersions.push(savedVersion)
  await expect(
    page.getByText(`Versión activa ${savedVersion} · editar requiere previsualizar.`),
  ).toBeVisible()

  const rollbackResponse = page.waitForResponse((response) =>
    response.url().endsWith('/backend/auth/admin/platform/controls/rollback'),
  )
  await page.getByRole('button', { name: 'Restaurar versión anterior' }).click()
  const rolled = await rollbackResponse
  expect(rolled.status()).toBe(200)
  createdVersions.push(((await rolled.json()) as { version: number }).version)
  const restored = await fetch(`${backendUrl}/auth/admin/platform/controls`, { headers })
  expect(restored.status).toBe(200)
  expect(((await restored.json()) as { rules: unknown }).rules).toEqual(originalRules)
})
