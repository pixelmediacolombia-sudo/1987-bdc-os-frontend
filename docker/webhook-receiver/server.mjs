import { createHmac, timingSafeEqual } from 'node:crypto'
import { createServer } from 'node:http'

const port = Number.parseInt(process.env.PORT ?? '3031', 10)
const adminSecret = process.env.WEBHOOK_RECEIVER_SECRET ?? ''
if (Buffer.byteLength(adminSecret, 'utf8') < 32)
  throw new Error('WEBHOOK_RECEIVER_SECRET must contain at least 32 bytes')
const events = new Map()
const dealerSecrets = new Map()

async function readBody(request, response) {
  const chunks = []
  let length = 0
  for await (const chunk of request) {
    length += chunk.length
    if (length > 256_000) {
      response.writeHead(413).end()
      return undefined
    }
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

function safeEqual(left, right) {
  return (
    typeof left === 'string' &&
    left.length === right.length &&
    timingSafeEqual(Buffer.from(left), Buffer.from(right))
  )
}

const server = createServer(async (request, response) => {
  if (request.method === 'GET' && request.url === '/health') {
    response
      .writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ status: 'ok' }))
    return
  }
  if (request.method === 'GET' && (request.url === '/' || request.url === '/deliveries')) {
    if (!safeEqual(request.headers['x-bdc-config-secret'], adminSecret)) {
      response
        .writeHead(401, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        .end(JSON.stringify({ error: 'unauthorized' }))
      return
    }
    const deliveries = [...events.values()].slice(-100).reverse()
    response.writeHead(200, {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    })
    response.end(JSON.stringify({ receiver: 'local', count: events.size, deliveries }, null, 2))
    return
  }
  if (request.method === 'POST' && request.url === '/configure') {
    if (!safeEqual(request.headers['x-bdc-config-secret'], adminSecret)) {
      response
        .writeHead(401, { 'content-type': 'application/json' })
        .end(JSON.stringify({ error: 'invalid_config_signature' }))
      return
    }
    const rawBody = await readBody(request, response)
    if (!rawBody) return
    let config
    try {
      config = JSON.parse(rawBody.toString('utf8'))
    } catch {
      response
        .writeHead(400, { 'content-type': 'application/json' })
        .end(JSON.stringify({ error: 'invalid_json' }))
      return
    }
    if (
      !/^[0-9a-f-]{36}$/i.test(config?.tenantId ?? '') ||
      Buffer.byteLength(config?.signingSecret ?? '', 'utf8') < 32
    ) {
      response
        .writeHead(400, { 'content-type': 'application/json' })
        .end(JSON.stringify({ error: 'invalid_dealer_config' }))
      return
    }
    dealerSecrets.set(config.tenantId, config.signingSecret)
    response.writeHead(204).end()
    return
  }
  if (request.method !== 'POST' || !['/events', '/local-webhook'].includes(request.url ?? '')) {
    response
      .writeHead(404, { 'content-type': 'application/json' })
      .end(JSON.stringify({ error: 'not_found' }))
    return
  }

  const rawBody = await readBody(request, response)
  if (!rawBody) return
  let event
  try {
    event = JSON.parse(rawBody.toString('utf8'))
  } catch {
    response
      .writeHead(400, { 'content-type': 'application/json' })
      .end(JSON.stringify({ error: 'invalid_json' }))
    return
  }
  const signingSecret = dealerSecrets.get(event?.tenantId) ?? adminSecret
  const supplied = request.headers['x-bdc-signature']
  const expected = 'sha256=' + createHmac('sha256', signingSecret).update(rawBody).digest('hex')
  if (!safeEqual(supplied, expected)) {
    response
      .writeHead(401, { 'content-type': 'application/json' })
      .end(JSON.stringify({ error: 'invalid_signature' }))
    return
  }
  const idempotencyKey = request.headers['x-bdc-idempotency-key']
  if (typeof idempotencyKey !== 'string' || !idempotencyKey || idempotencyKey.length > 100) {
    response
      .writeHead(400, { 'content-type': 'application/json' })
      .end(JSON.stringify({ error: 'missing_idempotency_key' }))
    return
  }
  if (events.has(idempotencyKey)) {
    response
      .writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify({ accepted: true, duplicate: true }))
    return
  }
  events.set(idempotencyKey, {
    idempotencyKey,
    deliveryId: request.headers['x-bdc-delivery-id'] ?? null,
    eventId: request.headers['x-bdc-event-id'] ?? null,
    eventType: request.headers['x-bdc-event-type'] ?? null,
    receivedAt: new Date().toISOString(),
    event,
  })
  response
    .writeHead(202, { 'content-type': 'application/json' })
    .end(JSON.stringify({ accepted: true, duplicate: false }))
})

server.listen(port, '0.0.0.0', () => console.info('[local webhook receiver] listening on ' + port))
