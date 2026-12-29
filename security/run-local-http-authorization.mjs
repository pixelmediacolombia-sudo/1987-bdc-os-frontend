import { execFileSync, spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'

const base = process.env.SECURITY_BASE ?? 'http://127.0.0.1:4473'
if (new URL(base).hostname !== '127.0.0.1') throw new Error('Refusing a non-local target')
const [sessionA, sessionB] = [
  randomBytes(32).toString('base64url'),
  randomBytes(32).toString('base64url'),
]
const hashes = [sessionA, sessionB].map((session) =>
  createHash('sha256').update(session).digest('hex'),
)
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
const cookie = `bdc_os_session=${sessionA}`
const headers = { Cookie: cookie, 'Content-Type': 'application/json' }
let inserted = 0
try {
  for (const [index, hash] of hashes.entries()) {
    const result = psql(
      `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) SELECT id,'${hash}',now()+interval '30 minutes' FROM public.app_users WHERE email='perf-user-${index + 1}@example.test'`,
    )
    if (!result.includes('INSERT 0 1'))
      throw new Error(`Could not create synthetic session ${index + 1}`)
    inserted += 1
  }
  const dealers = await fetch(new URL('/auth/contacts/dealers', base), {
    headers: { Cookie: cookie },
  })
  if (!dealers.ok) throw new Error(`Synthetic dealer lookup: ${dealers.status}`)
  const dealerId = (await dealers.json()).dealers[0]?.id
  if (!dealerId) throw new Error('Synthetic dealer missing')
  const createdResponse = await fetch(new URL('/auth/api-tokens', base), {
    method: 'POST',
    headers,
    body: JSON.stringify({
      dealerId,
      name: `Security local ${Date.now()}`,
      scopes: ['contacts:read'],
      expiresInDays: 30,
    }),
  })
  if (createdResponse.status !== 201)
    throw new Error(`Temporary token creation: ${createdResponse.status}`)
  const created = await createdResponse.json()
  try {
    const run = spawnSync(process.execPath, ['security/local-http-authorization.mjs'], {
      cwd: process.cwd(),
      stdio: 'inherit',
      env: {
        ...process.env,
        SECURITY_BASE: base,
        SECURITY_SESSION_A: sessionA,
        SECURITY_SESSION_B: sessionB,
        SECURITY_TOKEN_A: created.secret,
      },
    })
    if (run.error) throw run.error
    if (run.status !== 0) throw new Error(`Authorization matrix exited ${run.status}`)
  } finally {
    const removed = await fetch(
      new URL(`/auth/api-tokens/${created.token.id}?dealerId=${dealerId}`, base),
      {
        method: 'DELETE',
        headers: { Cookie: cookie },
      },
    )
    if (!removed.ok) throw new Error(`Temporary token cleanup: ${removed.status}`)
  }
} finally {
  if (inserted)
    psql(
      `DELETE FROM public.app_sessions WHERE token_hash IN (${hashes
        .slice(0, inserted)
        .map((hash) => `'${hash}'`)
        .join(',')})`,
    )
}
