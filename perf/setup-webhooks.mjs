// Configure only the isolated performance stack and its synthetic dealers.
const base = process.env.PERF_BASE || 'http://127.0.0.1:4300'
const count = Number(process.env.PERF_WEBHOOK_DEALERS || '10')
if (!base.startsWith('http://127.0.0.1:4300') && !base.startsWith('http://localhost:4300')) {
  throw new Error('This setup only accepts the isolated performance backend on port 4300.')
}

async function json(url, init = {}) {
  const response = await fetch(url, init)
  const body = await response.text()
  if (!response.ok) throw new Error(`${init.method || 'GET'} ${url}: ${response.status} ${body}`)
  return body ? JSON.parse(body) : null
}

for (let n = 1; n <= count; n++) {
  const headers = {
    Cookie: `bdc_os_session=hgs-perf-user-session-${n}`,
    'Content-Type': 'application/json',
  }
  const dealerId = (await json(`${base}/auth/contacts/dealers`, { headers })).dealers[0].id
  const inboundToken = `hgs-perf-inbound-secret-2026-12-14-${n}`
  const signingSecret = `hgs-perf-outbound-signing-secret-2026-12-14-${n}`
  await json(`${base}/auth/automation/inbound-webhook-settings`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({ dealerId, enabled: true, token: inboundToken }),
  })
  await json(`${base}/auth/automation/webhook-settings`, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      dealerId,
      enabled: true,
      receiverUrl: 'http://webhook-receiver:3031/events',
      eventTypes: ['contact.created'],
      signingSecret,
    }),
  })
  const workflowName = 'Performance inbound tag'
  const listed = await json(`${base}/auth/automation/workflows?dealerId=${dealerId}`, { headers })
  if (listed.workflows.some((item) => item.name === workflowName && item.publishedRevision)) {
    process.stdout.write(`dealer ${n}: existing workflow\n`)
    continue
  }
  const created = await json(`${base}/auth/automation/workflows`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ dealerId, name: workflowName }),
  })
  const workflowId = created.workflow.id
  const triggerId = crypto.randomUUID(),
    actionId = crypto.randomUUID(),
    endId = crypto.randomUUID()
  const definition = {
    schemaVersion: 1,
    name: workflowName,
    nodes: [
      {
        id: triggerId,
        type: 'trigger.event',
        position: { x: 0, y: 0 },
        config: { eventType: 'contact.created' },
      },
      {
        id: actionId,
        type: 'contact.manage_tag',
        position: { x: 300, y: 0 },
        config: { action: 'add', tag: 'perf-inbound' },
      },
      { id: endId, type: 'flow.end', position: { x: 600, y: 0 }, config: { outcome: 'complete' } },
    ],
    edges: [
      {
        id: crypto.randomUUID(),
        source: triggerId,
        sourcePort: 'next',
        target: actionId,
        targetPort: 'in',
      },
      {
        id: crypto.randomUUID(),
        source: actionId,
        sourcePort: 'next',
        target: endId,
        targetPort: 'in',
      },
    ],
  }
  const saved = await json(
    `${base}/auth/automation/workflows/${workflowId}/draft?dealerId=${dealerId}`,
    {
      method: 'PUT',
      headers,
      body: JSON.stringify({ dealerId, name: workflowName, definition, expectedRevision: 1 }),
    },
  )
  if (saved.validationIssues?.length)
    throw new Error(`dealer ${n}: ${JSON.stringify(saved.validationIssues)}`)
  await json(`${base}/auth/automation/workflows/${workflowId}/publish`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ dealerId, expectedRevision: 2 }),
  })
  process.stdout.write(`dealer ${n}: configured and published\n`)
}
