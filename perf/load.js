import http from 'k6/http'
import { check } from 'k6'
import { sleep } from 'k6'
import { hmac, md5 } from 'k6/crypto'

const base = __ENV.PERF_BASE || 'http://backend:3000'
const mode = __ENV.PERF_MODE || 'mixed'
const rate = Number(__ENV.PERF_RATE || '5')
const duration = __ENV.PERF_DURATION || '30s'
const vus = Number(__ENV.PERF_VUS || '50')
const dealerCount = Number(__ENV.PERF_DEALERS || '10')
const acceptance =
  __ENV.PERF_ACCEPT === '1'
    ? Object.fromEntries([
        ...[
          'admin-audit',
          'admin-dealers',
          'admin-users',
          'api-token-contacts',
          'appointments',
          'contacts-search',
          'conversations',
          'dashboard',
          'opportunities',
          'tasks',
        ].map((route) => [`http_req_duration{route:${route}}`, ['p(95)<500']]),
        ...['contacts-write', 'inbound-webhook', 'meta-webhook'].map((route) => [
          `http_req_duration{route:${route}}`,
          ['p(95)<1000'],
        ]),
        ['http_req_duration{route:reports}', ['p(95)<2000']],
      ])
    : {}

export const options = {
  scenarios: {
    load:
      __ENV.PERF_EXECUTOR === 'vus'
        ? { executor: 'constant-vus', vus, duration }
        : {
            executor: 'constant-arrival-rate',
            rate,
            timeUnit: '1s',
            duration,
            preAllocatedVUs: vus,
            maxVUs: vus * 2,
          },
  },
  thresholds: {
    checks: ['rate==1'],
    http_req_failed: ['rate==0'],
    ...acceptance,
    ...(__ENV.PERF_EXECUTOR === 'vus' ? {} : { dropped_iterations: ['count==0'] }),
  },
}

function cookie(n) {
  return { headers: { Cookie: `bdc_os_session=hgs-perf-user-session-${n}` }, tags: { route: mode } }
}

function syntheticUuid(value) {
  const hex = md5(value, 'hex')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20)}`
}

export function setup() {
  if (['health', 'static', 'admin', 'admin-users', 'admin-audit', 'tokens'].includes(mode))
    return []
  const dealers = []
  for (let n = 1; n <= dealerCount; n++) {
    const response = http.get(`${base}/auth/contacts/dealers`, cookie(n))
    if (response.status !== 200) throw new Error(`No session for dealer ${n}: ${response.status}`)
    const dealerId = response.json('dealers.0.id')
    if (!dealerId) throw new Error(`No dealer ID for session ${n}`)
    dealers.push(dealerId)
  }
  return dealers
}

export default function (dealers) {
  let path
  let params
  let label
  let selectedDealerId
  const combinedChoice = mode === 'combined_all' ? Math.random() : 1
  if (mode === 'health') {
    path = '/health'
    label = 'health'
  } else if (mode === 'static') {
    path = '/'
    label = 'static'
  } else if (mode === 'admin' || combinedChoice < 0.03) {
    const adminVariant = mode === 'admin' ? 0 : Math.random()
    path =
      adminVariant < 1 / 3
        ? '/auth/admin/dealers'
        : adminVariant < 2 / 3
          ? '/auth/admin/users?limit=25&offset=0'
          : '/auth/admin/audit?limit=25&offset=0'
    label = path.includes('/dealers')
      ? 'admin-dealers'
      : path.includes('/users')
        ? 'admin-users'
        : 'admin-audit'
    params = {
      headers: { Cookie: 'bdc_os_session=hgs-perf-admin-session' },
      tags: { route: label },
    }
  } else if (mode === 'admin-users' || mode === 'admin-audit') {
    path =
      mode === 'admin-users'
        ? '/auth/admin/users?limit=25&offset=0'
        : '/auth/admin/audit?limit=25&offset=0'
    label = mode
    params = {
      headers: { Cookie: 'bdc_os_session=hgs-perf-admin-session' },
      tags: { route: label },
    }
  } else if (mode === 'tokens' || combinedChoice < 0.08) {
    const n = Math.floor(Math.random() * dealerCount) + 1
    path = '/api/v1/contacts'
    label = 'api-token-contacts'
    params = {
      headers: { Authorization: `Bearer hgs_perf_token_${String(n).padStart(40, '0')}` },
      tags: { route: label },
    }
  } else if (mode === 'opportunities-write' || mode === 'appointments-write') {
    const n = Math.floor(Math.random() * dealers.length) + 1
    const dealerId = dealers[n - 1]
    const headers = {
      Cookie: `bdc_os_session=hgs-perf-user-session-${n}`,
      'Content-Type': 'application/json',
    }
    let path, payload
    if (mode === 'opportunities-write') {
      path = '/auth/opportunities'
      payload = {
        dealerId,
        title: `Performance opportunity ${n} ${__VU} ${__ITER}`,
        contactName: `Performance buyer ${n}`,
        amountCents: 1000000,
        stage: 'new',
      }
    } else {
      path = '/auth/appointments'
      const slot = __VU * 1000 + __ITER
      const dayOffset = Number(__ENV.PERF_SLOT_OFFSET || '400') + Math.floor(slot / 8)
      const hour = 9 + (slot % 8)
      const date = new Date(Date.now() + dayOffset * 86400000).toISOString().slice(0, 10)
      payload = {
        dealerId,
        title: `Performance appointment ${n} ${__VU} ${__ITER}`,
        contactId: syntheticUuid(`hgs-perf-contact-${n}-1`),
        startsAtLocal: `${date}T${String(hour).padStart(2, '0')}:00`,
        endsAtLocal: `${date}T${String(hour + 1).padStart(2, '0')}:00`,
        reminderMinutes: null,
      }
    }
    const response = http.post(base + path, JSON.stringify(payload), {
      headers,
      tags: { route: mode },
    })
    check(
      response,
      {
        'HTTP 201': (r) => r.status === 201,
        'created in selected dealer': (r) =>
          r.status === 201 &&
          r.json(
            mode === 'opportunities-write' ? 'opportunity.dealerId' : 'appointment.dealerId',
          ) === dealerId,
      },
      { route: mode },
    )
    return
  } else if (combinedChoice < 0.13) {
    const n = Math.floor(Math.random() * dealers.length) + 1
    const dealerId = dealers[n - 1]
    const email = `perf-write-${n}-${__VU}-${__ITER}-${Math.floor(Math.random() * 1e9)}@example.test`
    const response = http.post(
      `${base}/auth/contacts`,
      JSON.stringify({ dealerId, displayName: `Performance Write ${n}`, email }),
      {
        headers: {
          Cookie: `bdc_os_session=hgs-perf-user-session-${n}`,
          'Content-Type': 'application/json',
        },
        tags: { route: 'contacts-write' },
      },
    )
    check(
      response,
      {
        'HTTP 201': (r) => r.status === 201,
        'created in selected dealer': (r) =>
          r.status === 201 && r.json('contact.dealerId') === dealerId,
      },
      { route: 'contacts-write' },
    )
    return
  } else if (mode === 'meta' || combinedChoice < 0.25) {
    const n = Math.floor(Math.random() * dealers.length) + 1
    const id = `perf-meta-mid-${n}-${__VU}-${__ITER}-${Math.floor(Math.random() * 1e9)}`
    const pageId = `perf-meta-page-${n}`
    const body = JSON.stringify({
      object: 'page',
      entry: [
        {
          id: pageId,
          messaging: [
            {
              sender: { id: `perf-meta-sender-${id}` },
              recipient: { id: pageId },
              message: { mid: id, text: 'Prueba local de carga' },
            },
          ],
        },
      ],
    })
    const signature = `sha256=${hmac('sha256', 'local-meta-app-secret-for-tests-only', body, 'hex')}`
    const response = http.post(`${base}/webhooks/meta`, body, {
      headers: {
        'Content-Type': 'application/json',
        'X-Hub-Signature-256': signature,
      },
      tags: { route: 'meta-webhook' },
    })
    check(
      response,
      { 'Meta ACK and queued': (r) => r.status === 200 && r.json('queued') === true },
      { route: 'meta-webhook' },
    )
    return
  } else if (
    mode === 'webhooks' ||
    (mode === 'combined' && Math.random() < 0.2) ||
    combinedChoice < 0.4
  ) {
    const n = Math.floor(Math.random() * dealers.length) + 1
    const dealerId = dealers[n - 1]
    const externalId = `perf-hook-${n}-${__VU}-${__ITER}-${Math.floor(Math.random() * 1e9)}`
    const response = http.post(
      `${base}/webhooks/inbound/${dealerId}/contacts`,
      JSON.stringify({
        source: 'website-form',
        externalId,
        contact: { name: `Performance Webhook ${n}`, email: `${externalId}@example.test` },
      }),
      {
        headers: {
          Authorization: `Bearer hgs-perf-inbound-secret-2026-12-14-${n}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': externalId,
        },
        tags: { route: 'inbound-webhook' },
      },
    )
    check(
      response,
      {
        'webhook HTTP 201': (r) => r.status === 201,
        'webhook created exactly once': (r) => r.status === 201 && r.json('duplicate') === false,
      },
      { route: 'inbound-webhook' },
    )
    if (__ENV.PERF_EXECUTOR === 'vus') sleep(Number(__ENV.PERF_THINK_SECONDS || '1'))
    return
  } else {
    const n = Math.floor(Math.random() * dealers.length) + 1
    const dealerId = dealers[n - 1]
    selectedDealerId = dealerId
    if (mode === 'writes') {
      const email = `perf-write-${n}-${__VU}-${__ITER}-${Math.floor(Math.random() * 1e9)}@example.test`
      const response = http.post(
        `${base}/auth/contacts`,
        JSON.stringify({ dealerId, displayName: `Performance Write ${n}`, email }),
        {
          headers: {
            Cookie: `bdc_os_session=hgs-perf-user-session-${n}`,
            'Content-Type': 'application/json',
          },
          tags: { route: 'contacts-write' },
        },
      )
      check(
        response,
        {
          'HTTP 201': (r) => r.status === 201,
          'created in selected dealer': (r) =>
            r.status === 201 && r.json('contact.dealerId') === dealerId,
        },
        { route: 'contacts-write' },
      )
      if (__ENV.PERF_EXECUTOR === 'vus') sleep(Number(__ENV.PERF_THINK_SECONDS || '1'))
      return
    }
    const mixed = mode === 'mixed' || mode === 'combined' || mode === 'combined_all'
    const choice = mixed ? Math.random() : 0
    if (mode === 'reports' || mode === 'report-year' || (mixed && choice >= 0.9)) {
      const to = new Date().toISOString().slice(0, 10)
      const from = new Date(Date.now() - (mode === 'report-year' ? 365 : 29) * 86400000)
        .toISOString()
        .slice(0, 10)
      path = `/auth/reports/contacts?dealerId=${dealerId}&from=${from}&to=${to}`
      label = mode === 'report-year' ? 'report-year' : 'reports'
    } else if (
      mode === 'search' ||
      mode === 'search-deep' ||
      (mixed && choice >= 0.6 && choice < 0.76)
    ) {
      path = `/auth/contacts?dealerId=${dealerId}&limit=25&offset=${mode === 'search' || mode === 'search-deep' ? '175' : '0'}&sort=recent&search=Performance`
      label = 'contacts-search'
    } else if (mode === 'contacts') {
      path = `/auth/contacts?dealerId=${dealerId}&limit=25&offset=0&sort=recent`
      label = 'contacts'
    } else if (mode === 'conversations') {
      path = `/auth/conversations?dealerId=${dealerId}&limit=25&offset=0`
      label = 'conversations'
    } else if (mode === 'opportunities' || (mixed && choice >= 0.82 && choice < 0.88)) {
      path = `/auth/opportunities?dealerId=${dealerId}`
      label = 'opportunities'
    } else if (mode === 'tasks' || (mixed && choice >= 0.76 && choice < 0.82)) {
      path = `/auth/tasks?dealerId=${dealerId}&status=all`
      label = 'tasks'
    } else if (mode === 'appointments' || (mixed && choice >= 0.88 && choice < 0.9)) {
      const from = new Date().toISOString()
      const to = new Date(Date.now() + 30 * 86400000).toISOString()
      path = `/auth/appointments?dealerId=${dealerId}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`
      label = 'appointments'
    } else if (mixed && choice >= 0.3) {
      path = `/auth/conversations?dealerId=${dealerId}&limit=25&offset=0`
      label = 'conversations'
    } else {
      path = `/auth/dashboard?dealerId=${dealerId}`
      label = 'dashboard'
    }
    params = cookie(n)
    params.tags.route = label
  }
  if (!params) params = { tags: { route: label } }
  const response = http.get(base + path, params)
  check(response, { 'HTTP 200': (r) => r.status === 200 }, { route: label })
  if (response.status === 200 && label === 'contacts-search' && __ITER % 10 === 0) {
    check(
      response,
      {
        'contacts belong to selected dealer': (r) => {
          const contacts = r.json('contacts') || []
          return contacts.every((contact) => contact.dealerId === selectedDealerId)
        },
      },
      { route: label },
    )
  }
  if (__ENV.PERF_EXECUTOR === 'vus') sleep(Number(__ENV.PERF_THINK_SECONDS || '1'))
}
