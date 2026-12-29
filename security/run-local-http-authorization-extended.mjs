import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, randomBytes, randomUUID } from 'node:crypto'

const base = process.env.SECURITY_BASE ?? 'http://127.0.0.1:4473'
if (new URL(base).hostname !== '127.0.0.1') throw new Error('Refusing a non-local target')
const [sessionA, sessionB, sessionAdmin] = [
  randomBytes(32).toString('base64url'),
  randomBytes(32).toString('base64url'),
  randomBytes(32).toString('base64url'),
]
const hashes = [sessionA, sessionB, sessionAdmin].map((session) =>
  createHash('sha256').update(session).digest('hex'),
)
const sessionEmails = [
  'perf-user-1@example.test',
  'perf-user-2@example.test',
  'perf-admin@example.test',
]
const psql = (sql) =>
  execFileSync(
    'docker',
    [
      'compose',
      '-f',
      'perf/compose.yaml',
      'exec',
      '-T',
      'postgres',
      'psql',
      '-U',
      'bdc_local',
      '-d',
      'bdc_os_perf',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sql,
    ],
    { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  )

const cookieA = `bdc_os_session=${sessionA}`
const cookieB = `bdc_os_session=${sessionB}`
const headersA = { Cookie: cookieA, 'Content-Type': 'application/json' }
const headersB = { Cookie: cookieB, 'Content-Type': 'application/json' }

let inserted = 0
let dealerA
let dealerB
let readTokenIdA
let writeTokenIdA
let tokenIdB
let notificationIdB
let agentIdB

try {
  for (const [index, hash] of hashes.entries()) {
    const result = psql(
      `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) SELECT id,'${hash}',now()+interval '30 minutes' FROM public.app_users WHERE email='${sessionEmails[index]}'`,
    )
    if (!result.includes('INSERT 0 1'))
      throw new Error(`Could not create synthetic session ${index + 1}`)
    inserted += 1
  }

  const dealersA = await fetch(new URL('/auth/contacts/dealers', base), {
    headers: { Cookie: cookieA },
  })
  const dealersB = await fetch(new URL('/auth/contacts/dealers', base), {
    headers: { Cookie: cookieB },
  })
  if (!dealersA.ok || !dealersB.ok) throw new Error('Synthetic dealer lookup failed')
  dealerA = (await dealersA.json()).dealers[0]?.id
  dealerB = (await dealersB.json()).dealers[0]?.id
  if (!dealerA || !dealerB) throw new Error('Synthetic dealers missing')

  notificationIdB = randomUUID()
  const notificationInsert = psql(
    `INSERT INTO public.crm_notifications (id,tenant_id,recipient_user_id,title,body,automation_reference_id) SELECT '${notificationIdB}','${dealerB}',id,'Security probe','Synthetic notification','security-${notificationIdB}' FROM public.app_users WHERE email='perf-user-2@example.test'`,
  )
  if (!notificationInsert.includes('INSERT 0 1'))
    throw new Error('Could not create synthetic dealer B notification')
  agentIdB = randomUUID()
  const agentInsert = psql(
    `INSERT INTO public.conversation_agents (id,tenant_id,name,instructions,model,created_by_user_id,updated_by_user_id) SELECT '${agentIdB}','${dealerB}','Security ${agentIdB}','Synthetic instructions','gpt-test',id,id FROM public.app_users WHERE email='perf-user-2@example.test'`,
  )
  if (!agentInsert.includes('INSERT 0 1'))
    throw new Error('Could not create synthetic dealer B agent')

  const createToken = async (headers, dealerId, name, scopes) => {
    const res = await fetch(new URL('/auth/api-tokens', base), {
      method: 'POST',
      headers,
      body: JSON.stringify({ dealerId, name, scopes, expiresInDays: 30 }),
    })
    if (res.status !== 201) throw new Error(`Temporary token creation (${name}): ${res.status}`)
    return res.json()
  }

  const readToken = await createToken(headersA, dealerA, `SecExtRead ${Date.now()}`, [
    'contacts:read',
  ])
  readTokenIdA = readToken.token.id
  const writeToken = await createToken(headersA, dealerA, `SecExtWrite ${Date.now()}`, [
    'contacts:write',
  ])
  writeTokenIdA = writeToken.token.id
  const foreignToken = await createToken(headersB, dealerB, `SecExtForeign ${Date.now()}`, [
    'contacts:read',
  ])
  tokenIdB = foreignToken.token.id

  const run = spawnSync(process.execPath, ['security/local-http-authorization-extended.mjs'], {
    cwd: process.cwd(),
    stdio: 'inherit',
    env: {
      ...process.env,
      SECURITY_BASE: base,
      SECURITY_SESSION_A: sessionA,
      SECURITY_SESSION_B: sessionB,
      SECURITY_SESSION_ADMIN: sessionAdmin,
      SECURITY_READ_TOKEN_A: readToken.secret,
      SECURITY_WRITE_TOKEN_A: writeToken.secret,
      SECURITY_TOKEN_ID_B: tokenIdB,
      SECURITY_AGENT_ID_B: agentIdB,
    },
  })
  if (run.error) throw run.error
  if (run.status !== 0) throw new Error(`Extended authorization matrix exited ${run.status}`)
} finally {
  if (agentIdB) psql(`DELETE FROM public.conversation_agents WHERE id='${agentIdB}'`)
  if (notificationIdB) psql(`DELETE FROM public.crm_notifications WHERE id='${notificationIdB}'`)
  if (readTokenIdA && dealerA) {
    await fetch(new URL(`/auth/api-tokens/${readTokenIdA}?dealerId=${dealerA}`, base), {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    }).catch(() => {})
  }
  if (writeTokenIdA && dealerA) {
    await fetch(new URL(`/auth/api-tokens/${writeTokenIdA}?dealerId=${dealerA}`, base), {
      method: 'DELETE',
      headers: { Cookie: cookieA },
    }).catch(() => {})
  }
  if (tokenIdB && dealerB) {
    await fetch(new URL(`/auth/api-tokens/${tokenIdB}?dealerId=${dealerB}`, base), {
      method: 'DELETE',
      headers: { Cookie: cookieB },
    }).catch(() => {})
  }
  if (inserted) {
    psql(
      `DELETE FROM public.app_sessions WHERE token_hash IN (${hashes
        .slice(0, inserted)
        .map((hash) => `'${hash}'`)
        .join(',')})`,
    )
  }
}
