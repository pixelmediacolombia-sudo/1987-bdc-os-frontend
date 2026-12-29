import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'

const base = process.env.SECURITY_BASE ?? 'http://127.0.0.1:4473'
const backendBase = process.env.SECURITY_BACKEND_BASE ?? 'http://127.0.0.1:4300'
assert.equal(new URL(base).hostname, '127.0.0.1', 'Refusing a non-local target')
assert.equal(new URL(backendBase).hostname, '127.0.0.1', 'Refusing a non-local backend target')

const composeFiles = (process.env.PERF_COMPOSE_FILES ?? 'perf/compose.yaml')
  .split(',')
  .filter(Boolean)
const composeArgs = ['compose', ...composeFiles.flatMap((file) => ['-f', file])]

const dockerCompose = (args, { allowFail = false } = {}) => {
  try {
    return execFileSync('docker', [...composeArgs, ...args], {
      cwd: process.cwd(),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } catch (error) {
    if (allowFail) return ''
    throw error
  }
}

const psql = (sql) =>
  dockerCompose([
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
  ])

const postgresId = dockerCompose(['ps', '-q', 'postgres'])
assert.ok(postgresId, 'Isolated performance PostgreSQL is unavailable')
const postgres = JSON.parse(
  execFileSync('docker', ['inspect', postgresId], { encoding: 'utf8' }),
)[0]
assert.equal(
  postgres?.Config?.Labels?.['com.docker.compose.project'],
  'hgs-crm-perf',
  'Refusing to stop services outside the isolated performance project',
)
const webhookClaim = psql(
  "SELECT pg_get_functiondef('public.claim_automation_webhook_deliveries(uuid,integer,integer)'::regprocedure)",
)
assert.match(webhookClaim, /attempts>=6/, 'Expired webhook leases must allow the sixth attempt')
assert.match(webhookClaim, /attempts<6/, 'Pending webhooks must be claimable for the sixth attempt')
const attemptsConstraint = psql(
  "SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid='public.automation_webhook_deliveries'::regclass AND conname='automation_webhook_deliveries_attempts_check'",
)
assert.match(
  attemptsConstraint,
  /attempts <= 6/,
  'The delivery table must permit the sixth attempt',
)

const [session1, session2] = [
  randomBytes(32).toString('base64url'),
  randomBytes(32).toString('base64url'),
]
const hashes = [session1, session2].map((s) => createHash('sha256').update(s).digest('hex'))
const secretsToRedactCheck = [
  'hgs-perf-inbound-secret-2026-12-14-1',
  'hgs-perf-inbound-secret-2026-12-14-2',
  'bdc_local_only_not_for_production',
  'bdc_runtime_local_only',
  session1,
  session2,
]

let inserted = 0
let receiverStopped = false
let redisStopped = false

try {
  for (const [index, hash] of hashes.entries()) {
    const res = psql(
      `INSERT INTO public.app_sessions (user_id,token_hash,expires_at) SELECT id,'${hash}',now()+interval '30 minutes' FROM public.app_users WHERE email='perf-user-${index + 1}@example.test' RETURNING user_id`,
    )
    assert.ok(res.length > 0, `Could not create synthetic session ${index + 1}`)
    inserted += 1
  }

  const getDealer = async (session) => {
    const res = await fetch(`${base}/auth/contacts/dealers`, {
      headers: { Cookie: `bdc_os_session=${session}` },
    })
    assert.equal(res.status, 200)
    const id = (await res.json()).dealers?.[0]?.id
    assert.match(id ?? '', /^[0-9a-f-]{36}$/i)
    return id
  }

  const dealer1 = await getDealer(session1)
  const dealer2 = await getDealer(session2)
  assert.notEqual(dealer1, dealer2)

  // 1. Prolonged outage (65s) of webhook-receiver across 2 dealers
  const startedAt = new Date().toISOString()
  dockerCompose(['stop', 'webhook-receiver'])
  receiverStopped = true

  const sendInbound = async (dealerId, secret, key) => {
    const res = await fetch(`${backendBase}/webhooks/inbound/${dealerId}/contacts`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      body: JSON.stringify({
        source: 'website-form',
        externalId: key,
        contact: { name: `Resilience ${key}`, email: `${key}@example.test` },
      }),
    })
    const correlationId = res.headers.get('x-correlation-id')
    const json = await res.json()
    return { status: res.status, correlationId, json }
  }

  const stamp = Date.now()
  const keys1 = [`res-d1-a-${stamp}`, `res-d1-b-${stamp}`, `res-d1-c-${stamp}`]
  const keys2 = [`res-d2-a-${stamp}`, `res-d2-b-${stamp}`, `res-d2-c-${stamp}`]

  for (const key of keys1) {
    const first = await sendInbound(dealer1, 'hgs-perf-inbound-secret-2026-12-14-1', key)
    assert.equal(first.status, 201)
    assert.equal(first.json.duplicate, false)
    const dup = await sendInbound(dealer1, 'hgs-perf-inbound-secret-2026-12-14-1', key)
    assert.equal(dup.status, 200)
    assert.equal(dup.json.duplicate, true)
    assert.equal(dup.json.contactId, first.json.contactId)
  }
  for (const key of keys2) {
    const first = await sendInbound(dealer2, 'hgs-perf-inbound-secret-2026-12-14-2', key)
    assert.equal(first.status, 201)
    assert.equal(first.json.duplicate, false)
    const dup = await sendInbound(dealer2, 'hgs-perf-inbound-secret-2026-12-14-2', key)
    assert.equal(dup.status, 200)
    assert.equal(dup.json.duplicate, true)
    assert.equal(dup.json.contactId, first.json.contactId)
  }

  console.log(JSON.stringify({ phase: 'webhook-receiver-down-waiting', seconds: 65 }))
  await new Promise((resolve) => setTimeout(resolve, 65_000))

  const outboxDuringOutage = psql(
    `SELECT status || ':' || count(*) FROM public.automation_event_outbox WHERE created_at >= '${startedAt}' GROUP BY status ORDER BY status`,
  )
  console.log(JSON.stringify({ phase: 'during-outage', outboxDuringOutage }))

  dockerCompose(['start', 'webhook-receiver'])
  receiverStopped = false

  // Poll up to 60s for queues to drain
  let drained = false
  let finalOutbox = ''
  let finalDeliveries = ''
  for (let attempt = 0; attempt < 30; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 2000))
    finalOutbox = psql(
      `SELECT count(*) FROM public.automation_event_outbox WHERE status IN ('pending','processing')`,
    )
    finalDeliveries = psql(
      `SELECT count(*) FROM public.automation_webhook_deliveries WHERE status IN ('pending','retrying')`,
    )
    if (finalOutbox === '0' && finalDeliveries === '0') {
      drained = true
      break
    }
  }
  assert.equal(
    drained,
    true,
    `Queues did not drain after recovery: outbox=${finalOutbox}, deliveries=${finalDeliveries}`,
  )

  const deliveryBreakdown = psql(
    `SELECT tenant_id || '|' || status || '|' || count(*) FROM public.automation_webhook_deliveries WHERE created_at >= '${startedAt}' GROUP BY tenant_id, status ORDER BY tenant_id, status`,
  )
  const outboxBreakdown = psql(
    `SELECT tenant_id || '|' || status || '|' || count(*) FROM public.automation_event_outbox WHERE created_at >= '${startedAt}' GROUP BY tenant_id, status ORDER BY tenant_id, status`,
  )
  console.log(JSON.stringify({ phase: 'recovered', outboxBreakdown, deliveryBreakdown }))
  const deliveryRows = deliveryBreakdown
    .split('\n')
    .filter(Boolean)
    .map((row) => row.split('|'))
  const outboxRows = outboxBreakdown
    .split('\n')
    .filter(Boolean)
    .map((row) => row.split('|'))
  for (const dealerId of [dealer1, dealer2]) {
    assert.equal(
      deliveryRows
        .filter(([tenantId]) => tenantId === dealerId)
        .reduce((total, [, status, count]) => total + (status === 'sent' ? Number(count) : 0), 0),
      3,
      `${dealerId}: not all webhook deliveries were sent`,
    )
    assert.equal(
      deliveryRows.filter(([tenantId, status]) => tenantId === dealerId && status === 'failed')
        .length,
      0,
      `${dealerId}: terminal webhook delivery failure`,
    )
    assert.equal(
      outboxRows
        .filter(([tenantId]) => tenantId === dealerId)
        .reduce(
          (total, [, status, count]) => total + (status === 'completed' ? Number(count) : 0),
          0,
        ),
      3,
      `${dealerId}: not all outbox events completed`,
    )
  }

  // 2. Brief Redis outage (10s) and recovery
  dockerCompose(['stop', 'redis'])
  redisStopped = true
  await new Promise((resolve) => setTimeout(resolve, 10_000))
  dockerCompose(['start', 'redis'])
  redisStopped = false

  let redisRecovered = false
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 1500))
    const dealersRes = await fetch(`${base}/auth/contacts/dealers`, {
      headers: { Cookie: `bdc_os_session=${session1}` },
    })
    if (dealersRes.status === 200) {
      redisRecovered = true
      break
    }
  }
  assert.equal(redisRecovered, true, 'Backend did not recover after Redis restart')

  // 3. Log secret scan (last 5 minutes of backend logs)
  const logs = dockerCompose(['logs', '--since', '5m', 'backend'], { allowFail: true })
  const leaked = secretsToRedactCheck.filter((secret) => logs.includes(secret))
  assert.deepEqual(leaked, [], `Secrets leaked in backend logs: ${leaked.join(', ')}`)

  console.log(
    JSON.stringify({
      result: 'passed',
      dealersTested: 2,
      prolongedOutageSeconds: 65,
      queuesDrained: drained,
      redisRecovered,
      leakedSecretsInLogs: leaked.length,
    }),
  )
} finally {
  if (receiverStopped) dockerCompose(['start', 'webhook-receiver'], { allowFail: true })
  if (redisStopped) dockerCompose(['start', 'redis'], { allowFail: true })
  if (inserted) {
    psql(
      `DELETE FROM public.app_sessions WHERE token_hash IN (${hashes
        .slice(0, inserted)
        .map((h) => `'${h}'`)
        .join(',')})`,
    )
  }
}
