import { createHash } from 'node:crypto'

const base = 'http://127.0.0.1:4300'
const cookie = 'bdc_os_session=hgs-perf-user-session-1'
const dealerResponse = await fetch(`${base}/auth/contacts/dealers`, { headers: { Cookie: cookie } })
if (!dealerResponse.ok) throw new Error(`dealer lookup: ${dealerResponse.status}`)
const dealerId = (await dealerResponse.json()).dealers[0]?.id
const hash = createHash('md5').update('hgs-perf-contact-1-1').digest('hex')
const contactId = `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(17, 20)}-${hash.slice(20)}`
const offset = 3000 + Math.floor(Math.random() * 1000)
const date = new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10)
const payload = JSON.stringify({
  dealerId,
  contactId,
  title: 'Performance appointment collision',
  startsAtLocal: `${date}T14:00`,
  endsAtLocal: `${date}T15:00`,
  reminderMinutes: null,
})
const submit = () =>
  fetch(`${base}/auth/appointments`, {
    method: 'POST',
    headers: { Cookie: cookie, 'Content-Type': 'application/json' },
    body: payload,
  })
const responses = await Promise.all([submit(), submit()])
const statuses = responses.map((response) => response.status).sort()
console.log(JSON.stringify({ date, statuses }))
if (statuses.join(',') !== '201,409')
  throw new Error('Expected one creation and one deliberate conflict')
