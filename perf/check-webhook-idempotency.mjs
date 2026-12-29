// Concurrent replay against one synthetic dealer in the isolated stack.
const base = 'http://127.0.0.1:4300'
const dealerResponse = await fetch(`${base}/auth/contacts/dealers`, {
  headers: { Cookie: 'bdc_os_session=hgs-perf-user-session-1' },
})
if (!dealerResponse.ok) throw new Error(`Dealer lookup: ${dealerResponse.status}`)
const dealerId = (await dealerResponse.json()).dealers[0].id
const key = `perf-replay-${Date.now()}`
const body = JSON.stringify({
  source: 'website-form',
  externalId: key,
  contact: { name: 'Performance Replay', email: `${key}@example.test` },
})
const headers = {
  Authorization: 'Bearer hgs-perf-inbound-secret-2026-12-14-1',
  'Content-Type': 'application/json',
  'Idempotency-Key': key,
}
const responses = await Promise.all(
  Array.from({ length: 20 }, () =>
    fetch(`${base}/webhooks/inbound/${dealerId}/contacts`, { method: 'POST', headers, body }),
  ),
)
const results = await Promise.all(
  responses.map(async (response) => ({
    status: response.status,
    body: await response.json(),
  })),
)
const created = results.filter((result) => result.status === 201 && result.body.duplicate === false)
const duplicate = results.filter(
  (result) => result.status === 200 && result.body.duplicate === true,
)
const contactIds = new Set(results.map((result) => result.body.contactId))
if (created.length !== 1 || duplicate.length !== 19 || contactIds.size !== 1) {
  throw new Error(`Idempotency mismatch: ${JSON.stringify(results)}`)
}
const conflict = await fetch(`${base}/webhooks/inbound/${dealerId}/contacts`, {
  method: 'POST',
  headers,
  body: JSON.stringify({
    source: 'website-form',
    externalId: key,
    contact: { name: 'Different payload', email: `${key}@example.test` },
  }),
})
if (conflict.status !== 409) throw new Error(`Expected 409, received ${conflict.status}`)
console.log(
  JSON.stringify({
    created: created.length,
    duplicate: duplicate.length,
    uniqueContactIds: contactIds.size,
    changedPayloadStatus: conflict.status,
  }),
)
