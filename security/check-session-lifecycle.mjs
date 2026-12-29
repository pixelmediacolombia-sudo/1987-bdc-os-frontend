import assert from 'node:assert/strict'
import { createHash, randomBytes } from 'node:crypto'
import { execFileSync } from 'node:child_process'

const base = 'http://127.0.0.1:4473'
const tokens = [randomBytes(32).toString('base64url'), randomBytes(32).toString('base64url')]
const hashes = tokens.map((token) => createHash('sha256').update(token).digest('hex'))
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
const check = async (token) =>
  (
    await fetch(`${base}/auth/contacts/dealers`, {
      headers: { Cookie: `bdc_os_session=${token}` },
    })
  ).status
const checkConcurrent = async (token, expected, label) => {
  const statuses = await Promise.all(Array.from({ length: 20 }, () => check(token)))
  assert.ok(
    statuses.every((status) => status === expected),
    `${label}: ${statuses.join(',')}`,
  )
  return statuses.length
}

try {
  for (const hash of hashes) {
    const result = psql(
      `INSERT INTO public.app_sessions (user_id, token_hash, expires_at) SELECT id, '${hash}', now() + interval '5 minutes' FROM public.app_users WHERE email='perf-user-1@example.test'`,
    )
    assert.match(result, /INSERT 0 1/)
  }
  assert.equal(await check(tokens[0]), 200)
  assert.equal(await check(tokens[1]), 200)

  psql(
    `UPDATE public.app_sessions SET expires_at=now()-interval '1 second' WHERE token_hash='${hashes[0]}'`,
  )
  assert.equal(await check(tokens[0]), 401, 'Expired session remained active')
  const expiredConcurrent = await checkConcurrent(
    tokens[0],
    401,
    'Expired session under concurrent reads',
  )

  psql(`DELETE FROM public.app_sessions WHERE token_hash='${hashes[1]}'`)
  assert.equal(await check(tokens[1]), 401, 'Revoked session remained active')
  const revokedConcurrent = await checkConcurrent(
    tokens[1],
    401,
    'Revoked session under concurrent reads',
  )
  console.log(
    JSON.stringify({
      result: 'passed',
      expiredSessionStatus: 401,
      revokedSessionStatus: 401,
      expiredConcurrent,
      revokedConcurrent,
    }),
  )
} finally {
  psql(`DELETE FROM public.app_sessions WHERE token_hash IN ('${hashes[0]}','${hashes[1]}')`)
}
