import assert from 'node:assert/strict'

// Run only against the isolated, seeded HGS CRM performance stack.
const base = process.env.SECURITY_BASE ?? 'http://127.0.0.1:4473'
assert.equal(new URL(base).hostname, '127.0.0.1', 'Refusing a non-local target')
const sessionA = process.env.SECURITY_SESSION_A ?? 'hgs-perf-user-session-1'
const sessionB = process.env.SECURITY_SESSION_B ?? 'hgs-perf-user-session-2'

async function request(path, session, method = 'GET', body) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: {
      Cookie: `bdc_os_session=${session}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    json = null
  }
  return { status: response.status, text, json, headers: response.headers }
}

const home = await request('/', sessionA)
assert.equal(home.status, 200)
assert.match(home.headers.get('content-security-policy') ?? '', /script-src 'self'/)
assert.match(home.headers.get('content-security-policy') ?? '', /default-src 'self'/)
assert.match(home.headers.get('permissions-policy') ?? '', /geolocation=\(\)/)

const dealersA = await request('/auth/contacts/dealers', sessionA)
const dealersB = await request('/auth/contacts/dealers', sessionB)
assert.equal(dealersA.status, 200)
assert.equal(dealersB.status, 200)
const dealerA = dealersA.json.dealers[0].id
const dealerB = dealersB.json.dealers[0].id
assert.notEqual(dealerA, dealerB)

for (const [resource, body, listKey] of [
  ['contacts', { displayName: 'Unauthorized mutation probe' }, 'contacts'],
  ['conversations', { isRead: true }, 'conversations'],
]) {
  const listPath = `/auth/${resource}?dealerId=${dealerB}&limit=1&offset=0`
  const before = await request(listPath, sessionB)
  assert.equal(before.status, 200)
  const target = before.json[listKey][0]
  assert.ok(target?.id, `No synthetic ${resource} to test`)
  const field = resource === 'contacts' ? 'displayName' : 'isRead'

  for (const [scenario, dealerId] of [
    ['foreign-dealer', dealerB],
    ['own-dealer-foreign-object', dealerA],
  ]) {
    const path = `/auth/${resource}/${target.id}?dealerId=${dealerId}`
    const response = await request(path, sessionA, 'PATCH', body)
    console.log(JSON.stringify({ resource, scenario, status: response.status }))
    assert.ok(
      [403, 404].includes(response.status),
      `${resource} ${scenario} returned ${response.status}`,
    )
    assert.ok(!response.text.includes(target.id), `${resource} ${scenario} exposed a foreign ID`)
  }

  const after = await request(listPath, sessionB)
  assert.equal(after.status, 200)
  assert.equal(
    after.json[listKey][0][field],
    target[field],
    `${resource} changed after denied update`,
  )
}

for (const [resource, query, field, changed] of [
  ['opportunities', '', 'stage', (value) => (value === 'new' ? 'working' : 'new')],
  ['tasks', '&status=all', 'status', (value) => (value === 'open' ? 'completed' : 'open')],
  [
    'appointments',
    '&from=2026-01-01T00:00:00Z&to=2027-12-31T00:00:00Z',
    'title',
    () => 'Unauthorized mutation probe',
  ],
]) {
  const listPath = `/auth/${resource}?dealerId=${dealerB}${query}`
  const before = await request(listPath, sessionB)
  assert.equal(before.status, 200)
  const target = before.json[resource][0]
  assert.ok(target?.id, `No synthetic ${resource} to test`)
  const body = { [field]: changed(target[field]) }
  for (const [scenario, dealerId] of [
    ['foreign-dealer', dealerB],
    ['own-dealer-foreign-object', dealerA],
  ]) {
    const response = await request(
      `/auth/${resource}/${target.id}?dealerId=${dealerId}`,
      sessionA,
      'PATCH',
      body,
    )
    console.log(JSON.stringify({ resource, scenario, status: response.status }))
    assert.ok(
      [403, 404].includes(response.status),
      `${resource} ${scenario} returned ${response.status}`,
    )
    assert.ok(!response.text.includes(target.id), `${resource} ${scenario} exposed a foreign ID`)
  }
  const after = await request(listPath, sessionB)
  assert.equal(after.status, 200)
  assert.equal(
    after.json[resource][0][field],
    target[field],
    `${resource} changed after denied update`,
  )
}

for (const resource of ['contacts', 'conversations']) {
  const path = `/auth/${resource}?dealerId=${dealerA}&limit=25&offset=0&search=${encodeURIComponent("' OR 1=1 --")}`
  const result = await request(path, sessionA)
  console.log(JSON.stringify({ resource, scenario: 'literal-sql-input', status: result.status }))
  assert.equal(result.status, 200)
  assert.ok(result.json[resource].every((item) => item.dealerId === dealerA))
}

console.log(JSON.stringify({ result: 'passed', isolationScenarios: 10, literalInputScenarios: 2 }))
