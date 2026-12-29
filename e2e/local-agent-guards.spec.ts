import { agentsEnabled, backendUrl, postgresDb, composeArgs } from './local-target'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { expect, test } from '@playwright/test'

const stamp = Date.now()
const dealerIds = [randomUUID(), randomUUID()]
const userIds = [randomUUID(), randomUUID()]
const sessions = [randomBytes(32).toString('base64url'), randomBytes(32).toString('base64url')]
const hashes = sessions.map((session) => createHash('sha256').update(session).digest('hex'))
const agentId = randomUUID()
const conversationId = randomUUID()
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
  const inserts = dealerIds.flatMap((dealerId, index) => [
    `INSERT INTO public.tenants (dealer_id,dealer_name,timezone,policy_version,status,sofia_enabled,qualification_flow_enabled,qualification_signal_enabled) VALUES ('${dealerId}','QA Agente Guard ${index + 1} ${stamp}','America/Bogota','qa-agent','active',false,false,false)`,
    `INSERT INTO public.app_users (id,email,display_name,account_type,status) VALUES ('${userIds[index]}','qa-agent-guard-${index + 1}-${stamp}@example.test','QA Agente Guard ${index + 1}','user','active')`,
    `INSERT INTO public.user_tenant_memberships (user_id,tenant_id,role) VALUES ('${userIds[index]}','${dealerId}','manager')`,
    `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) VALUES ('${userIds[index]}','${hashes[index]}',now()+interval '30 minutes')`,
  ])
  inserts.push(
    `INSERT INTO public.conversation_agents (id,tenant_id,name,instructions,model,knowledge_base,enabled,created_by_user_id,updated_by_user_id) VALUES ('${agentId}','${dealerIds[0]}','QA Guard ${stamp}','Responde con brevedad.','gpt-6-luna','',false,'${userIds[0]}','${userIds[0]}')`,
  )
  psql(`BEGIN; ${inserts.join('; ')}; COMMIT;`)
  seeded = true
})

test.afterAll(() => {
  if (!seeded) return
  psql(
    `BEGIN; DELETE FROM public.app_sessions WHERE token_hash IN ('${hashes[0]}','${hashes[1]}'); DELETE FROM public.user_tenant_memberships WHERE tenant_id IN ('${dealerIds[0]}','${dealerIds[1]}'); DELETE FROM public.tenants WHERE dealer_id IN ('${dealerIds[0]}','${dealerIds[1]}'); DELETE FROM public.app_users WHERE id IN ('${userIds[0]}','${userIds[1]}'); COMMIT;`,
  )
})

test('Docker rejects unsafe draft requests before any provider call or message write', async () => {
  const draft = (session: string, dealerId: string, confirmExternalProcessing: boolean) =>
    fetch(`${backendUrl}/auth/conversation-agents/${agentId}/draft`, {
      method: 'POST',
      headers: { cookie: `bdc_os_session=${session}`, 'content-type': 'application/json' },
      body: JSON.stringify({ dealerId, conversationId, confirmExternalProcessing }),
    })
  expect((await draft(sessions[0], dealerIds[0], false)).status).toBe(400)
  expect((await draft(sessions[1], dealerIds[0], true)).status).toBe(403)
  const disabledAgent = await draft(sessions[0], dealerIds[0], true)
  expect(disabledAgent.status).toBe(agentsEnabled ? 409 : 404)
  if (!agentsEnabled)
    expect((await disabledAgent.json()).error).toBe('Esta función todavía no está habilitada.')
  const messages = psql(
    `SELECT count(*) FROM public.messages WHERE tenant_id IN ('${dealerIds[0]}','${dealerIds[1]}')`,
  )
  expect(messages.trim()).toBe('0')
})
