import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const base = process.env.SECURITY_BASE ?? 'http://127.0.0.1:4473'
assert.equal(new URL(base).hostname, '127.0.0.1', 'Refusing a non-local target')
const session = randomBytes(32).toString('base64url')
const hash = createHash('sha256').update(session).digest('hex')
const cookie = `bdc_os_session=${session}`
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
      '-Atc',
      sql,
    ],
    { cwd: process.cwd(), encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
  ).trim()

let tokenId
let dealerId
try {
  assert.equal(
    psql(
      `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) SELECT id,'${hash}',now()+interval '30 minutes' FROM public.app_users WHERE email='perf-user-1@example.test' RETURNING user_id`,
    ).length > 0,
    true,
  )
  const dealers = await fetch(`${base}/auth/contacts/dealers`, { headers: { Cookie: cookie } })
  assert.equal(dealers.status, 200)
  dealerId = (await dealers.json()).dealers[0]?.id
  assert.ok(dealerId)

  const created = await fetch(`${base}/auth/api-tokens`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dealerId,
      name: `Concurrency QA ${Date.now()}`,
      scopes: ['contacts:read'],
      expiresInDays: 30,
    }),
  })
  assert.equal(created.status, 201)
  const token = await created.json()
  tokenId = token.token.id
  assert.ok(token.secret)

  // PostgreSQL uses calendar-minute quotas. Give all requests the same window.
  const second = Number(psql('SELECT EXTRACT(SECOND FROM clock_timestamp())::float'))
  if (second >= 20)
    await new Promise((resolve) => setTimeout(resolve, Math.ceil((60 - second) * 1000) + 250))

  const responses = await Promise.all(
    Array.from({ length: 150 }, () =>
      fetch(`${base}/backend/api/v1/contacts`, {
        headers: { Authorization: `Bearer ${token.secret}` },
      }),
    ),
  )
  const allowed = responses.filter((response) => response.status === 200).length
  const limited = responses.filter((response) => response.status === 429).length
  const state = psql(
    `SELECT usage_count,usage_window_started_at,clock_timestamp() FROM public.dealer_api_access_tokens WHERE id='${tokenId}'`,
  )
  console.log(JSON.stringify({ diagnostic: 'quota state', allowed, limited, state }))
  assert.deepEqual({ allowed, limited }, { allowed: 120, limited: 30 })
  assert.equal(
    responses.every((response) => [200, 429].includes(response.status)),
    true,
  )
  assert.equal(
    responses
      .filter((response) => response.status === 429)
      .every((response) => /^[0-9a-f-]{36}$/i.test(response.headers.get('x-correlation-id') ?? '')),
    true,
  )

  const rotatedResponse = await fetch(
    `${base}/auth/api-tokens/${tokenId}/rotate?dealerId=${dealerId}`,
    {
      method: 'POST',
      headers: { Cookie: cookie },
    },
  )
  assert.equal(rotatedResponse.status, 201)
  const rotated = await rotatedResponse.json()
  assert.ok(rotated.secret)
  tokenId = rotated.token.id
  assert.equal(
    (
      await fetch(`${base}/backend/api/v1/contacts`, {
        headers: { Authorization: `Bearer ${token.secret}` },
      })
    ).status,
    401,
  )
  const revokedStatuses = await Promise.all(
    Array.from(
      { length: 20 },
      async () =>
        (
          await fetch(`${base}/backend/api/v1/contacts`, {
            headers: { Authorization: `Bearer ${token.secret}` },
          })
        ).status,
    ),
  )
  assert.ok(
    revokedStatuses.every((status) => status === 401),
    `Rotated token remained usable under concurrent reads: ${revokedStatuses.join(',')}`,
  )
  assert.equal(
    (
      await fetch(`${base}/backend/api/v1/contacts`, {
        headers: { Authorization: `Bearer ${rotated.secret}` },
      })
    ).status,
    200,
  )
  console.log(
    JSON.stringify({
      result: 'passed',
      concurrentRequests: 150,
      allowed,
      rateLimited: limited,
      revokedOnRotation: true,
      revokedConcurrent: revokedStatuses.length,
    }),
  )
} finally {
  if (tokenId && dealerId) {
    const revoked = await fetch(`${base}/auth/api-tokens/${tokenId}?dealerId=${dealerId}`, {
      method: 'DELETE',
      headers: { Cookie: cookie },
    })
    if (revoked.status !== 204) throw new Error(`QA token cleanup failed: ${revoked.status}`)
  }
  psql(`DELETE FROM public.app_sessions WHERE token_hash='${hash}'`)
}
