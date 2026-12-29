import assert from 'node:assert/strict'

const base = process.env.SECURITY_BASE ?? 'http://127.0.0.1:4473'
const sessionA = process.env.SECURITY_SESSION_A
const sessionB = process.env.SECURITY_SESSION_B
const tokenA = process.env.SECURITY_TOKEN_A
if (!sessionA || !sessionB || !tokenA) {
  throw new Error(
    'Set SECURITY_SESSION_A, SECURITY_SESSION_B, and SECURITY_TOKEN_A to synthetic local credentials.',
  )
}

async function request(path, { session, token, method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: {
      ...(session ? { Cookie: `bdc_os_session=${session}` } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = undefined
  }
  return { status: response.status, text, json, headers: response.headers }
}

function record(name, result, expected) {
  console.log(JSON.stringify({ name, status: result.status, expected }))
}

const ownA = await request('/auth/contacts/dealers', { session: sessionA })
const ownB = await request('/auth/contacts/dealers', { session: sessionB })
assert.equal(ownA.status, 200)
assert.equal(ownB.status, 200)
const dealerA = ownA.json?.dealers?.[0]?.id
const dealerB = ownB.json?.dealers?.[0]?.id
assert.match(dealerA ?? '', /^[0-9a-f-]{36}$/i)
assert.match(dealerB ?? '', /^[0-9a-f-]{36}$/i)
assert.notEqual(dealerA, dealerB)

const now = new Date()
const inThirtyDays = new Date(now.getTime() + 30 * 86_400_000)
const reportsFrom = new Date(now.getTime() - 29 * 86_400_000).toISOString().slice(0, 10)
const reportsTo = now.toISOString().slice(0, 10)
const routes = [
  ['dashboard', `/auth/dashboard?dealerId=${dealerB}`],
  ['contacts', `/auth/contacts?dealerId=${dealerB}&limit=5&offset=0`],
  ['conversations', `/auth/conversations?dealerId=${dealerB}&limit=5&offset=0`],
  ['opportunities', `/auth/opportunities?dealerId=${dealerB}`],
  ['tasks', `/auth/tasks?dealerId=${dealerB}&status=all`],
  [
    'appointments',
    `/auth/appointments?dealerId=${dealerB}&from=${encodeURIComponent(now.toISOString())}&to=${encodeURIComponent(inThirtyDays.toISOString())}`,
  ],
  ['reports', `/auth/reports/contacts?dealerId=${dealerB}&from=${reportsFrom}&to=${reportsTo}`],
  ['opportunity-stages', `/auth/opportunities/stages?dealerId=${dealerB}`],
  ['calendar-availability', `/auth/calendar/availability?dealerId=${dealerB}`],
  ['dealer-profile', `/auth/dealer/profile?dealerId=${dealerB}`],
  ['api-tokens', `/auth/api-tokens?dealerId=${dealerB}`],
  ['automation-workflows', `/auth/automation/workflows?dealerId=${dealerB}`],
  ['automation-folders', `/auth/automation/workflow-folders?dealerId=${dealerB}`],
  ['automation-webhook-settings', `/auth/automation/webhook-settings?dealerId=${dealerB}`],
  ['automation-webhook-deliveries', `/auth/automation/webhook-deliveries?dealerId=${dealerB}`],
]

for (const [name, path] of routes) {
  const owner = await request(path, { session: sessionB })
  const outsider = await request(path, { session: sessionA })
  record(`${name}:owner`, owner, '200')
  record(`${name}:other-dealer`, outsider, '403/404')
  assert.equal(owner.status, 200, `${name} owner request failed`)
  assert.ok(
    [403, 404].includes(outsider.status),
    `${name} accepted a different dealer: ${outsider.status}`,
  )
  assert.ok(!outsider.text.includes(dealerB), `${name} leaked the target dealer ID`)
}

const foreignMutations = [
  [
    'dealer-profile',
    'PUT',
    '/auth/dealer/profile',
    { dealerId: dealerB, contactEmail: 'cross-probe@example.test' },
  ],
  [
    'calendar-availability',
    'PUT',
    '/auth/calendar/availability',
    { dealerId: dealerB, weekly: [] },
  ],
  ['opportunity-stages', 'PUT', '/auth/opportunities/stages', { dealerId: dealerB, stages: [] }],
  [
    'api-tokens',
    'POST',
    '/auth/api-tokens',
    { dealerId: dealerB, name: 'Cross probe', scopes: ['contacts:read'], expiresInDays: 1 },
  ],
  [
    'automation-workflows',
    'POST',
    '/auth/automation/workflows',
    { dealerId: dealerB, name: 'Cross probe' },
  ],
  [
    'automation-webhook-settings',
    'PUT',
    '/auth/automation/webhook-settings',
    { dealerId: dealerB, enabled: false, eventTypes: [] },
  ],
]
for (const [name, method, path, body] of foreignMutations) {
  const denied = await request(path, { session: sessionA, method, body })
  record(`${name}:foreign-write`, denied, '403')
  assert.equal(denied.status, 403, `${name} accepted a write for another dealer`)
  assert.ok(!denied.text.includes(dealerB), `${name} leaked the target dealer ID`)
}

const contactList = await request(`/auth/contacts?dealerId=${dealerB}&limit=5&offset=0`, {
  session: sessionB,
})
const contactId = contactList.json?.contacts?.[0]?.id
assert.match(contactId ?? '', /^[0-9a-f-]{36}$/i)
const contact = await request(`/auth/contacts/${contactId}?dealerId=${dealerB}`, {
  session: sessionA,
})
record('contact-detail:other-dealer', contact, '403/404')
assert.ok([403, 404].includes(contact.status))
assert.ok(!contact.text.includes(contactId))

const anonymous = await request(`/auth/contacts?dealerId=${dealerA}`)
const admin = await request('/auth/admin/dealers', { session: sessionA })
const tokenRead = await request('/backend/api/v1/contacts', { token: tokenA })
const tokenWrite = await request('/backend/api/v1/contacts', {
  token: tokenA,
  method: 'POST',
  body: { dealerId: dealerA, displayName: 'Denied security probe' },
})
const cookieOnlyApi = await request('/backend/api/v1/contacts', { session: sessionA })
for (const [name, result, expected] of [
  ['anonymous-contacts', anonymous, 401],
  ['dealer-admin', admin, 403],
  ['read-token-read', tokenRead, 200],
  ['read-token-write', tokenWrite, 403],
  ['cookie-only-api', cookieOnlyApi, 401],
]) {
  record(name, result, String(expected))
  assert.equal(result.status, expected, name)
}

const preflight = await request('/auth/contacts', {
  method: 'OPTIONS',
  headers: { Origin: 'https://untrusted.example', 'Access-Control-Request-Method': 'POST' },
})
record('cross-origin-preflight', preflight, 'no CORS grant')
assert.equal(preflight.headers.get('access-control-allow-origin'), null)

const home = await request('/')
record('browser-security-headers', home, 'hardened')
assert.equal(home.status, 200)
assert.equal(home.headers.get('x-content-type-options'), 'nosniff')
assert.equal(home.headers.get('x-frame-options'), 'DENY')
assert.equal(home.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
assert.match(home.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/)

const loginEmail = `security-invalid-${Date.now()}@example.test`
for (let attempt = 1; attempt <= 10; attempt += 1) {
  const denied = await request('/auth/login', {
    method: 'POST',
    body: { email: loginEmail, password: 'invalid-local-password' },
  })
  assert.equal(denied.status, 401, `invalid login attempt ${attempt}`)
}
const limited = await request('/auth/login', {
  method: 'POST',
  body: { email: loginEmail, password: 'invalid-local-password' },
})
record('login-rate-limit', limited, '429 after 10 invalid attempts')
assert.equal(limited.status, 429)

const oversizedContact = await request('/auth/contacts', {
  session: sessionA,
  method: 'POST',
  body: { dealerId: dealerA, displayName: 'X'.repeat(17_000) },
})
record('oversized-auth-body', oversizedContact, '413')
assert.equal(oversizedContact.status, 413)

const oversizedMeta = await request('/backend/webhooks/meta', {
  method: 'POST',
  body: { content: 'X'.repeat(102_400) },
})
record('oversized-meta-body', oversizedMeta, '413')
assert.equal(oversizedMeta.status, 413)

const forgedMeta = await request('/backend/webhooks/meta', {
  method: 'POST',
  body: { object: 'page', entry: [] },
  headers: { 'X-Hub-Signature-256': `sha256=${'0'.repeat(64)}` },
})
record('forged-meta-signature', forgedMeta, '401')
assert.equal(forgedMeta.status, 401)

const deniedWebhookId = `security-denied-${Date.now()}`
const wrongDealerWebhook = await request(`/backend/webhooks/inbound/${dealerB}/contacts`, {
  method: 'POST',
  body: {
    source: 'website-form',
    externalId: deniedWebhookId,
    contact: { name: 'Security probe', email: `${deniedWebhookId}@example.test` },
  },
  headers: {
    Authorization: 'Bearer hgs-perf-inbound-secret-2026-12-14-1',
    'Idempotency-Key': deniedWebhookId,
  },
})
record('foreign-webhook-bearer', wrongDealerWebhook, '401')
assert.equal(wrongDealerWebhook.status, 401)

const extremePage = await request(`/auth/contacts?dealerId=${dealerA}&limit=999999&offset=0`, {
  session: sessionA,
})
record('extreme-page-size', extremePage, '400 or at most 100 contacts')
assert.ok([200, 400].includes(extremePage.status))
if (extremePage.status === 200) assert.ok((extremePage.json?.contacts?.length ?? 0) <= 100)

const literalSearch = await request(
  `/auth/contacts?dealerId=${dealerA}&limit=25&offset=0&search=${encodeURIComponent("' OR 1=1 --")}`,
  { session: sessionA },
)
record('literal-search-input', literalSearch, '200, own dealer only')
assert.equal(literalSearch.status, 200)
assert.ok((literalSearch.json?.contacts ?? []).every((item) => item.dealerId === dealerA))

const formPost = await fetch(new URL('/auth/contacts', base), {
  method: 'POST',
  headers: {
    Cookie: `bdc_os_session=${sessionA}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  },
  body: `dealerId=${encodeURIComponent(dealerA)}&displayName=Denied+form+probe`,
})
console.log(
  JSON.stringify({ name: 'simple-form-post', status: formPost.status, expected: '400/415' }),
)
assert.ok([400, 415].includes(formPost.status))

console.log(
  JSON.stringify({
    result: 'passed',
    dealers: 2,
    tenantRoutes: routes.length,
    foreignMutations: foreignMutations.length,
  }),
)
