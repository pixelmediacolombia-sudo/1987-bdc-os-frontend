import { backendUrl, mailpitUrl, inviteOrigin, postgresDb, composeArgs } from './local-target'
import { createHash, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { expect, test } from './fixtures'

const root = process.cwd()
const psql = (sql: string) => execFileSync('docker', [
  ...composeArgs, 'exec', '-T', 'postgres', 'psql', '-U', 'bdc_local', '-d', postgresDb, '-v', 'ON_ERROR_STOP=1', '-c', sql,
], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })

const stamp = `${Date.now()}${Math.floor(Math.random() * 1000)}`
const email = `qa-mailpit-${stamp}@example.test`
const dealerName = `QA Mailpit ${stamp}`
const sessionToken = randomBytes(32).toString('base64url')
const sessionHash = createHash('sha256').update(sessionToken).digest('hex')
let dealerId = ''

test.afterEach(async () => {
  try {
    if (dealerId) {
      const response = await fetch(`${backendUrl}/auth/admin/dealers/${dealerId}`, {
        method: 'DELETE', headers: { cookie: `bdc_os_session=${sessionToken}` },
      })
      expect([204, 404]).toContain(response.status)
    }
  } finally {
    psql(`DELETE FROM public.app_users WHERE email='${email}'`)
    psql(`DELETE FROM public.app_sessions WHERE token_hash='${sessionHash}'`)
  }
})

test('Docker sends a one-use dealer invitation through Mailpit and the invitee activates it', async ({ page }) => {
  expect(psql(`INSERT INTO public.app_sessions (user_id, token_hash, expires_at) SELECT id, '${sessionHash}', now() + interval '30 minutes' FROM public.app_users WHERE account_type='admin' AND status='active' LIMIT 1`)).toContain('INSERT 0 1')
  const created = await fetch(`${backendUrl}/auth/admin/dealers`, {
    method: 'POST', headers: { cookie: `bdc_os_session=${sessionToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ dealerName, ownerName: 'QA invitación local', ownerEmail: email }),
  })
  expect(created.status).toBe(201)
  const result = await created.json() as { dealer: { id: string }; invitation: { delivery: string } }
  dealerId = result.dealer.id
  expect(result.invitation.delivery).toBe('sent')

  type MailpitItem = { ID: string; To: Array<{ Address: string }> }
  const inbox = async () => {
    const response = await fetch(`${mailpitUrl}/api/v1/messages?limit=100`)
    expect(response.ok).toBe(true)
    const data = await response.json() as { messages: MailpitItem[] }
    return data.messages.find((item) => item.To.some((recipient) => recipient.Address === email))
  }
  await expect.poll(inbox).toBeTruthy()
  const messageId = (await inbox())!.ID
  const messageResponse = await fetch(`${mailpitUrl}/api/v1/message/${messageId}`)
  expect(messageResponse.ok).toBe(true)
  const message = await messageResponse.json() as { Text: string; HTML: string }
  const inviteUrl = message.Text.match(/https?:\/\/[^\s]+\/auth\/invitations\/accept\?token=[A-Za-z0-9_-]+/)?.[0]
  expect(inviteUrl).toBeTruthy()
  expect(new URL(inviteUrl!).origin).toBe(inviteOrigin)
  expect(message.HTML).toContain('Definir contraseña')

  await page.goto(inviteUrl!)
  await expect(page.getByRole('heading', { name: 'Activa tu cuenta' })).toBeVisible()
  const password = `QA-local-${stamp}-segura`
  await page.getByLabel('Contraseña', { exact: true }).fill(password)
  await page.getByLabel('Confirma la contraseña').fill(password)
  const activation = page.waitForResponse((response) => response.url().endsWith('/auth/invitations/accept') && response.request().method() === 'POST')
  await page.getByRole('button', { name: 'Crear cuenta' }).click()
  expect((await activation).status()).toBe(200)
  await expect(page.getByRole('status')).toContainText('Cuenta activada.')

  const token = new URL(inviteUrl!).searchParams.get('token')!
  const repeated = await fetch(`${backendUrl}/auth/invitations/accept`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, password }),
  })
  expect(repeated.status).toBe(400)
  expect(psql(`SELECT count(*) FROM public.user_tenant_memberships m JOIN public.app_users u ON u.id=m.user_id WHERE u.email='${email}' AND m.tenant_id='${dealerId}'`)).toMatch(/\b1\b/)
})
