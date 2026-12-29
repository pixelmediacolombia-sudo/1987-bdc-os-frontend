import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'

const base = process.env.SECURITY_BASE ?? 'http://127.0.0.1:4473'
const sessionA = process.env.SECURITY_SESSION_A
const sessionB = process.env.SECURITY_SESSION_B
const sessionAdmin = process.env.SECURITY_SESSION_ADMIN
const readTokenA = process.env.SECURITY_READ_TOKEN_A
const writeTokenA = process.env.SECURITY_WRITE_TOKEN_A
const tokenIdB = process.env.SECURITY_TOKEN_ID_B
const agentIdB = process.env.SECURITY_AGENT_ID_B
if (
  !sessionA ||
  !sessionB ||
  !sessionAdmin ||
  !readTokenA ||
  !writeTokenA ||
  !tokenIdB ||
  !agentIdB
) {
  throw new Error(
    'Set synthetic sessions, scoped tokens, the dealer B token ID, and SECURITY_AGENT_ID_B.',
  )
}
assert.match(agentIdB, /^[0-9a-f-]{36}$/i, 'A real dealer B agent ID is required')

async function request(path, { session, token, method = 'GET', body, headers = {} } = {}) {
  const response = await fetch(new URL(path, base), {
    method,
    headers: {
      ...(session ? { Cookie: `bdc_os_session=${session}` } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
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

const results = []

function record(name, result, expected) {
  const entry = { name, status: result.status, expected }
  results.push(entry)
  console.log(JSON.stringify(entry))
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
const appointmentDay = new Date(inThirtyDays)
while (appointmentDay.getUTCDay() === 0 || appointmentDay.getUTCDay() === 6)
  appointmentDay.setUTCDate(appointmentDay.getUTCDate() + 1)
const appointmentDate = appointmentDay.toISOString().slice(0, 10)

function requireFixture(response, collection, label) {
  assert.equal(
    response.status,
    200,
    `${label}: owner fixture request failed with ${response.status}`,
  )
  const id = response.json?.[collection]?.[0]?.id
  assert.match(id ?? '', /^[0-9a-f-]{36}$/i, `${label}: a real dealer B fixture is required`)
  return id
}

const contactsB = await request(`/auth/contacts?dealerId=${dealerB}&limit=5&offset=0`, {
  session: sessionB,
})
const contactB = requireFixture(contactsB, 'contacts', 'contact')

const convsB = await request(`/auth/conversations?dealerId=${dealerB}&limit=5&offset=0`, {
  session: sessionB,
})
const conversationB = requireFixture(convsB, 'conversations', 'conversation')

const oppsB = await request(`/auth/opportunities?dealerId=${dealerB}`, { session: sessionB })
const opportunityB = requireFixture(oppsB, 'opportunities', 'opportunity')

const tasksB = await request(`/auth/tasks?dealerId=${dealerB}&status=all`, { session: sessionB })
const taskB = requireFixture(tasksB, 'tasks', 'task')

const apptsB = await request(
  `/auth/appointments?dealerId=${dealerB}&from=${encodeURIComponent(now.toISOString())}&to=${encodeURIComponent(inThirtyDays.toISOString())}`,
  { session: sessionB },
)
const appointmentB = requireFixture(apptsB, 'appointments', 'appointment')

const wfsB = await request(`/auth/automation/workflows?dealerId=${dealerB}`, { session: sessionB })
const workflowB = requireFixture(wfsB, 'workflows', 'workflow')

const notifsB = await request(`/auth/notifications?dealerId=${dealerB}`, { session: sessionB })
const notificationB = requireFixture(notifsB, 'notifications', 'notification')

const agentsB = await request(`/auth/conversation-agents?dealerId=${dealerB}`, {
  session: sessionB,
})
assert.ok(
  [200, 404].includes(agentsB.status),
  `conversation agents owner returned ${agentsB.status}`,
)
if (agentsB.status === 200)
  assert.ok(
    agentsB.json?.agents?.some((agent) => agent.id === agentIdB),
    'Synthetic dealer B agent was not visible to its owner',
  )

// 1. Extended cross-dealer reads (including nested IDs)
const extendedReads = [
  ['conversations-assignees', `/auth/conversations/assignees?dealerId=${dealerB}`, false],
  ['conversation-agents', `/auth/conversation-agents?dealerId=${dealerB}`, false],
  ['dealer-policy', `/auth/dealer/policies/${dealerB}`, false],
  [
    'automation-inbound-webhook-settings',
    `/auth/automation/inbound-webhook-settings?dealerId=${dealerB}`,
    false,
  ],
  ['contact-detail', `/auth/contacts/${contactB}?dealerId=${dealerB}`, true],
  [
    'opportunity-activity',
    `/auth/opportunities/${opportunityB}/activity?dealerId=${dealerB}`,
    true,
  ],
  [
    'automation-workflow-detail',
    `/auth/automation/workflows/${workflowB}?dealerId=${dealerB}`,
    true,
  ],
  [
    'automation-workflow-runs',
    `/auth/automation/workflows/${workflowB}/runs?dealerId=${dealerB}`,
    true,
  ],
]

const notificationsCheck = await request(`/auth/notifications?dealerId=${dealerB}`, {
  session: sessionA,
})
record('notifications:other-dealer-param-ignored', notificationsCheck, '200 own-only')
assert.equal(notificationsCheck.status, 200)
assert.ok(!notificationsCheck.text.includes(dealerB), 'notifications leaked target dealerId')
assert.ok((notificationsCheck.json?.notifications ?? []).every((item) => item.dealerId !== dealerB))

for (const [name, path, checkOwner] of extendedReads) {
  if (checkOwner) {
    const owner = await request(path, { session: sessionB })
    record(`${name}:owner`, owner, '200')
    assert.equal(owner.status, 200, `${name} owner failed with ${owner.status}`)
  }
  const outsider = await request(path, { session: sessionA })
  record(`${name}:other-dealer`, outsider, '403/404')
  assert.ok([403, 404].includes(outsider.status), `${name} accepted outsider: ${outsider.status}`)
  assert.ok(!outsider.text.includes(dealerB), `${name} leaked target dealerId`)
}

// 2. Extended cross-dealer writes, nested IDs, and deletions
const extendedMutations = [
  [
    'contacts-create-foreign',
    'POST',
    '/auth/contacts',
    { dealerId: dealerB, displayName: 'Cross probe' },
  ],
  [
    'contacts-patch-foreign',
    'PATCH',
    `/auth/contacts/${contactB}?dealerId=${dealerB}`,
    { dealerId: dealerB, displayName: 'Cross probe' },
  ],
  [
    'conversation-message-foreign',
    'POST',
    `/auth/conversations/${conversationB}/messages?dealerId=${dealerB}`,
    { clientMessageId: randomUUID(), content: 'Cross probe' },
  ],
  [
    'conversation-patch-foreign',
    'PATCH',
    `/auth/conversations/${conversationB}?dealerId=${dealerB}`,
    { dealerId: dealerB, status: 'closed' },
  ],
  [
    'opportunities-create-foreign',
    'POST',
    '/auth/opportunities',
    {
      dealerId: dealerB,
      contactId: contactB,
      contactName: 'Synthetic contact',
      title: 'Cross probe',
    },
  ],
  [
    'opportunities-nested-foreign-contact',
    'POST',
    '/auth/opportunities',
    {
      dealerId: dealerA,
      contactId: contactB,
      contactName: 'Synthetic contact',
      title: 'Nested cross probe',
    },
  ],
  [
    'tasks-patch-foreign',
    'PATCH',
    `/auth/tasks/${taskB}?dealerId=${dealerB}`,
    { dealerId: dealerB, status: 'completed' },
  ],
  [
    'appointments-create-foreign',
    'POST',
    '/auth/appointments',
    {
      dealerId: dealerB,
      contactId: contactB,
      startsAtLocal: `${appointmentDate}T10:00`,
      endsAtLocal: `${appointmentDate}T11:00`,
      title: 'Cross probe',
    },
  ],
  [
    'appointments-nested-foreign-contact',
    'POST',
    '/auth/appointments',
    {
      dealerId: dealerA,
      contactId: contactB,
      startsAtLocal: `${appointmentDate}T10:00`,
      endsAtLocal: `${appointmentDate}T11:00`,
      title: 'Nested cross probe',
    },
  ],
  [
    'appointments-patch-foreign',
    'PATCH',
    `/auth/appointments/${appointmentB}?dealerId=${dealerB}`,
    { dealerId: dealerB, status: 'cancelled' },
  ],
  [
    'notifications-read-foreign',
    'PATCH',
    `/auth/notifications/${notificationB}/read?dealerId=${dealerB}`,
    {},
  ],
  [
    'api-tokens-rotate-foreign',
    'POST',
    `/auth/api-tokens/${tokenIdB}/rotate?dealerId=${dealerB}`,
    {},
  ],
  [
    'api-tokens-delete-foreign',
    'DELETE',
    `/auth/api-tokens/${tokenIdB}?dealerId=${dealerB}`,
    undefined,
  ],
  [
    'automation-folder-create-foreign',
    'POST',
    '/auth/automation/workflow-folders',
    { dealerId: dealerB, name: 'Cross probe' },
  ],
  [
    'automation-workflow-draft-foreign',
    'PUT',
    `/auth/automation/workflows/${workflowB}/draft?dealerId=${dealerB}`,
    { dealerId: dealerB, definition: { nodes: [], edges: [] } },
  ],
  [
    'automation-workflow-folder-foreign',
    'PUT',
    `/auth/automation/workflows/${workflowB}/folder?dealerId=${dealerB}`,
    { dealerId: dealerB, folderId: null },
  ],
  [
    'automation-workflow-publish-foreign',
    'POST',
    `/auth/automation/workflows/${workflowB}/publish?dealerId=${dealerB}`,
    { dealerId: dealerB },
  ],
  [
    'automation-workflow-testrun-foreign',
    'POST',
    `/auth/automation/workflows/${workflowB}/test-runs?dealerId=${dealerB}`,
    { dealerId: dealerB },
  ],
  [
    'automation-inbound-webhook-put-foreign',
    'PUT',
    '/auth/automation/inbound-webhook-settings',
    { dealerId: dealerB, enabled: false },
  ],
  [
    'conversation-agent-create-foreign',
    'POST',
    '/auth/conversation-agents',
    {
      dealerId: dealerB,
      name: 'Cross probe',
      instructions: 'Synthetic instructions',
      model: 'gpt-test',
      knowledgeBase: '',
      enabled: false,
    },
  ],
  [
    'conversation-agent-update-foreign',
    'PUT',
    `/auth/conversation-agents/${agentIdB}?dealerId=${dealerB}`,
    {
      dealerId: dealerB,
      name: 'Cross probe',
      instructions: 'Synthetic instructions',
      model: 'gpt-test',
      knowledgeBase: '',
      enabled: false,
    },
  ],
  [
    'dealer-policy-preview-foreign',
    'POST',
    `/auth/dealer/policies/${dealerB}/preview`,
    { overrides: {} },
  ],
  [
    'dealer-policy-put-foreign',
    'PUT',
    `/auth/dealer/policies/${dealerB}`,
    { overrides: {}, previewToken: 'invalid' },
  ],
]

for (const [name, method, path, body] of extendedMutations) {
  const denied = await request(path, { session: sessionA, method, body })
  const nestedError = {
    'opportunities-nested-foreign-contact':
      /El contacto y el responsable deben pertenecer al dealer actual/,
    'appointments-nested-foreign-contact': /El contacto debe pertenecer al dealer actual/,
  }[name]
  record(`${name}`, denied, nestedError ? '400 tenant mismatch' : '403/404')
  if (nestedError) {
    assert.equal(
      denied.status,
      400,
      `${name} did not reject the foreign nested ID: ${denied.status}: ${denied.text}`,
    )
    assert.match(denied.json?.error ?? '', nestedError, `${name} failed before tenant validation`)
  } else {
    assert.ok(
      [403, 404].includes(denied.status),
      `${name} did not prove tenant denial: ${denied.status}: ${denied.text}`,
    )
  }
  assert.ok(!denied.text.includes(dealerB), `${name} leaked target dealerId`)
}

// 3. Restricted Admin endpoints (dealer user must receive 403)
const adminRoutes = [
  ['admin-dealers', 'GET', '/auth/admin/dealers'],
  ['admin-dealer-config', 'GET', `/auth/admin/dealers/${dealerA}/configuration`],
  ['admin-dealer-meta-connect', 'GET', `/auth/admin/dealers/${dealerA}/meta/connect`],
  ['admin-dealer-meta-state', 'PUT', `/auth/admin/dealers/${dealerA}/meta/state`],
  ['admin-dealer-create', 'POST', '/auth/admin/dealers'],
  ['admin-dealer-delete', 'DELETE', `/auth/admin/dealers/${dealerA}`],
  ['admin-dealer-name', 'PATCH', `/auth/admin/dealers/${dealerA}/name`],
  ['admin-dealer-invitation', 'POST', `/auth/admin/dealers/${dealerA}/invitations`],
  ['admin-dealer-policy', 'GET', `/auth/admin/dealers/${dealerA}/policy`],
  ['admin-dealer-policy-preview', 'POST', `/auth/admin/dealers/${dealerA}/policy/preview`],
  ['admin-dealer-policy-save', 'PUT', `/auth/admin/dealers/${dealerA}/policy`],
  ['admin-users', 'GET', '/auth/admin/users'],
  ['admin-audit', 'GET', '/auth/admin/audit'],
  ['admin-system-health', 'GET', '/auth/admin/system/health'],
  ['admin-platform-controls', 'GET', '/auth/admin/platform/controls'],
  ['admin-platform-preview', 'POST', '/auth/admin/platform/controls/preview'],
  ['admin-platform-save', 'PUT', '/auth/admin/platform/controls/rules'],
  ['admin-platform-rollback', 'POST', '/auth/admin/platform/controls/rollback'],
  ['admin-meta-simulator', 'GET', '/auth/admin/configuration/meta-simulator'],
  ['admin-meta-simulator-save', 'PUT', '/auth/admin/configuration/meta-simulator'],
  ['admin-meta-simulator-test', 'POST', '/auth/admin/configuration/meta-simulator/test'],
]

const adminPositiveReads = new Set([
  'admin-dealers',
  'admin-dealer-config',
  'admin-dealer-policy',
  'admin-users',
  'admin-audit',
  'admin-system-health',
  'admin-platform-controls',
  'admin-meta-simulator',
])
const adminBodies = {
  'admin-dealer-create': {
    dealerName: 'Security probe',
    ownerName: 'QA',
    ownerEmail: `security-${randomUUID()}@example.test`,
  },
  'admin-dealer-name': { name: 'Security probe' },
  'admin-dealer-invitation': { email: `security-${randomUUID()}@example.test`, displayName: 'QA' },
}

for (const [name, method, path] of adminRoutes) {
  const denied = await request(path, {
    session: sessionA,
    method,
    body: method === 'GET' || method === 'DELETE' ? undefined : (adminBodies[name] ?? {}),
  })
  record(name, denied, '403')
  assert.equal(denied.status, 403, `${name} allowed non-admin: ${denied.status}`)
  if (adminPositiveReads.has(name)) {
    const allowed = await request(path, { session: sessionAdmin, method })
    record(`${name}:admin-allowed`, allowed, '200')
    assert.equal(allowed.status, 200, `${name} denied real admin: ${allowed.status}`)
  }
}

// 4. Scoped API tokens isolation (/backend/api/v1/*)
const readScopeChecks = [
  ['api-v1-read-contacts', 'GET', '/backend/api/v1/contacts', readTokenA, 200],
  [
    'api-v1-read-token-denied-conversations',
    'GET',
    '/backend/api/v1/conversations',
    readTokenA,
    403,
  ],
  [
    'api-v1-read-token-denied-opportunities',
    'GET',
    '/backend/api/v1/opportunities',
    readTokenA,
    403,
  ],
  [
    'api-v1-read-token-denied-dealer-profile',
    'GET',
    '/backend/api/v1/dealer/profile',
    readTokenA,
    403,
  ],
  ['api-v1-read-token-denied-post-contacts', 'POST', '/backend/api/v1/contacts', readTokenA, 403],
  ['api-v1-write-token-denied-get-contacts', 'GET', '/backend/api/v1/contacts', writeTokenA, 403],
]

for (const [name, method, path, token, expected] of readScopeChecks) {
  const res = await request(path, {
    token,
    method,
    body: method === 'POST' ? { dealerId: dealerA, displayName: 'Scope probe' } : undefined,
  })
  record(name, res, String(expected))
  assert.equal(res.status, expected, `${name} expected ${expected}, got ${res.status}`)
}

const writeTokenForeignPatch = await request(`/backend/api/v1/contacts/${contactB}`, {
  token: writeTokenA,
  method: 'PATCH',
  body: { displayName: 'Cross token probe', email: 'cross-probe@example.test' },
})
record('api-v1-write-token-foreign-contact', writeTokenForeignPatch, '403/404')
assert.ok(
  [403, 404].includes(writeTokenForeignPatch.status),
  `Foreign contact PATCH via write token returned ${writeTokenForeignPatch.status}: ${writeTokenForeignPatch.text}`,
)

const oversizedApiV1 = await request('/backend/api/v1/contacts', {
  token: writeTokenA,
  method: 'POST',
  body: { displayName: 'X'.repeat(17_000) },
})
record('api-v1-oversized-body', oversizedApiV1, '413')
assert.equal(oversizedApiV1.status, 413, `Oversized api-v1 body returned ${oversizedApiV1.status}`)

// 5. Restricted fields / no secret leakage on settings & tokens
const tokenList = await request(`/auth/api-tokens?dealerId=${dealerA}`, { session: sessionA })
assert.equal(tokenList.status, 200)
for (const item of tokenList.json?.tokens ?? []) {
  assert.equal(item.secret, undefined, 'API token list leaked secret')
  assert.equal(item.tokenHash, undefined, 'API token list leaked tokenHash')
}
record('api-tokens-no-secret-leak', tokenList, '200 without secret/tokenHash')

const webhookSettings = await request(`/auth/automation/webhook-settings?dealerId=${dealerA}`, {
  session: sessionA,
})
assert.equal(webhookSettings.status, 200)
assert.equal(webhookSettings.json?.secret, undefined, 'Webhook settings leaked raw secret')
record('webhook-settings-no-secret-leak', webhookSettings, '200 without raw secret')

const inboundSettings = await request(
  `/auth/automation/inbound-webhook-settings?dealerId=${dealerA}`,
  { session: sessionA },
)
assert.equal(inboundSettings.status, 200)
assert.equal(inboundSettings.json?.secret, undefined, 'Inbound webhook settings leaked raw secret')
assert.equal(inboundSettings.json?.token, undefined, 'Inbound webhook settings leaked raw token')
record('inbound-webhook-settings-no-secret-leak', inboundSettings, '200 without raw secret')

console.log(
  JSON.stringify({
    result: 'passed',
    totalChecks: results.length,
    extendedReads: extendedReads.length,
    extendedMutations: extendedMutations.length,
    adminRoutes: adminRoutes.length,
    scopedTokenChecks: readScopeChecks.length + 1,
    secretLeakChecks: 3,
  }),
)
