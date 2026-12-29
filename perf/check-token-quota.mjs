// One synthetic token on the isolated backend; the user's QA token is untouched.
const base = 'http://127.0.0.1:4300'
const cookie = 'bdc_os_session=hgs-perf-user-session-1'
const dealerResponse = await fetch(`${base}/auth/contacts/dealers`, { headers: { Cookie: cookie } })
if (!dealerResponse.ok) throw new Error(`dealer lookup: ${dealerResponse.status}`)
const dealerId = (await dealerResponse.json()).dealers[0]?.id
if (!dealerId) throw new Error('Synthetic dealer missing')

const createdResponse = await fetch(`${base}/auth/api-tokens`, {
  method: 'POST',
  headers: { Cookie: cookie, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    dealerId,
    name: `Performance quota ${Date.now()}`,
    scopes: ['contacts:read'],
    expiresInDays: 30,
  }),
})
if (createdResponse.status !== 201)
  throw new Error(`create token: ${createdResponse.status} ${await createdResponse.text()}`)
const created = await createdResponse.json()
const counts = {}
try {
  const responses = await Promise.all(
    Array.from({ length: 121 }, () =>
      fetch(`${base}/api/v1/contacts`, {
        headers: { Authorization: `Bearer ${created.secret}` },
      }),
    ),
  )
  for (const response of responses) counts[response.status] = (counts[response.status] || 0) + 1
  console.log(JSON.stringify({ requests: 121, counts }))
  if (counts[200] !== 120 || counts[429] !== 1 || Object.keys(counts).length !== 2) {
    throw new Error(`Unexpected quota result: ${JSON.stringify(counts)}`)
  }
} finally {
  const deleted = await fetch(`${base}/auth/api-tokens/${created.token.id}?dealerId=${dealerId}`, {
    method: 'DELETE',
    headers: { Cookie: cookie },
  })
  if (!deleted.ok) throw new Error(`cleanup token: ${deleted.status}`)
}
