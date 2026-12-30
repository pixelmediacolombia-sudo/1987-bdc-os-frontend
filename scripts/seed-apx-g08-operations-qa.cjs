const { randomBytes, createHash } = require('node:crypto')
const { database } = require('./apx-g05-qa-fixture.cjs')

const dealer = '240cfecd-e850-47e6-b426-c15910375bb9'
const recordId = (number) => `30900000-0000-4000-8000-${String(number).padStart(12, '0')}`

async function prepare(checkOnly) {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const pool =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const client = await pool.connect()
  const tenant = '240cfecd-e850-47e6-b426-c15910375bb9'
  const id = (number) => `30900000-0000-4000-8000-${String(number).padStart(12, '0')}`
  try {
    const existing =
      (
        await client.query('SELECT id FROM public.contacts WHERE tenant_id=$1 AND id=$2', [
          tenant,
          id(1),
        ])
      ).rowCount === 1
    if (!checkOnly && !existing) {
      await client.query('BEGIN')
      await client.query(
        "SELECT set_config('app.tenant_id',$1,true),set_config('app.history_import','true',true)",
        [tenant],
      )
      const users = (
        await client.query(
          `SELECT u.id::text,u.email,m.tenant_id::text
        FROM public.app_users u JOIN public.user_tenant_memberships m ON m.user_id=u.id
        WHERE u.status='active' AND u.email=ANY($1::text[])`,
          [['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test']],
        )
      ).rows
      if (users.length !== 2 || users.some((user) => user.tenant_id !== tenant))
        throw new Error('Existing single-dealer QA accounts required')
      const advisor = users.find((user) => user.email === 'qa.meta.asesor@hgs.test').id
      await client.query(
        `INSERT INTO public.contacts
        (id,tenant_id,provider_contact_id,display_name,preferred_language,consent_state)
        VALUES ($1,$2,'manual:qa-permanent:apx-g08-operations','APX-G08 QA · conciliación local','es','unknown')`,
        [id(1), tenant],
      )
      await client.query(
        `INSERT INTO public.conversations
        (id,tenant_id,contact_id,provider_conversation_id,channel,assigned_user_id)
        VALUES ($1,$2,$3,'manual:qa-permanent:apx-g08-operations','instagram',$4)`,
        [id(2), tenant, id(1), advisor],
      )
      await client.query(
        `INSERT INTO public.messages
        (id,tenant_id,conversation_id,external_id,direction,sender_type,content,status)
        VALUES ($1,$2,$3,'qa-permanent:apx-g08-operations:message','inbound','client',
          'QA sintética: comprobar revisión, preparación y retorno sin envíos a proveedores.','received')`,
        [id(3), tenant, id(2)],
      )
      await client.query(
        `INSERT INTO public.marketing_touchpoints
        (id,tenant_id,contact_id,conversation_id,message_id,provider_message_id,channel,provenance,ad_id)
        VALUES ($1,$2,$3,$4,$5,'qa-permanent:apx-g08-operations:message','instagram','qa_local','APX-G08 QA · conciliación')`,
        [id(4), tenant, id(1), id(2), id(3)],
      )
      for (const [number, title, status, error] of [
        [5, 'APX-G08 QA · resultado incierto revisado', 'failed', 'delivery_outcome_unknown'],
        [6, 'APX-G08 QA · sin entrega revisada', 'compared', null],
      ]) {
        await client.query(
          `INSERT INTO public.opportunities
          (id,tenant_id,contact_id,title,contact_name,stage,assigned_user_id)
          VALUES ($1,$2,$3,$4,'APX-G08 QA · conciliación local','working',$5)`,
          [id(number), tenant, id(1), title, advisor],
        )
        await client.query(
          `INSERT INTO public.commercial_signal_ledger
          (id,tenant_id,opportunity_id,contact_id,source_message_id,touchpoint_id,status,reason_code,rule_version,channel,emitter,delivery_error)
          VALUES ($1,$2,$3,$4,$5,$6,$7,'apx_g08_qa','commercial_signal_v1','instagram','hgs_direct',$8)`,
          [id(number + 20), tenant, id(number), id(1), id(3), id(4), status, error],
        )
      }
      await client.query('COMMIT')
    }
    const counts = (
      await client.query(
        `SELECT
      (SELECT count(*)::int FROM public.commercial_signal_ledger WHERE tenant_id=$1 AND id=ANY($2::uuid[])) AS signals,
      (SELECT count(*)::int FROM public.commercial_signal_reconciliations WHERE tenant_id=$1 AND event_record_id=ANY($2::uuid[])) AS reviews,
      (SELECT count(*)::int FROM public.commercial_signal_ledger WHERE tenant_id=$1 AND id=ANY($2::uuid[]) AND delivery_review_required) AS frozen,
      (SELECT COALESCE(sum(delivery_attempts),0)::int FROM public.commercial_signal_ledger WHERE tenant_id=$1 AND id=ANY($2::uuid[])) AS delivery_attempts,
      (SELECT count(*)::int FROM public.automation_event_outbox WHERE tenant_id=$1 AND entity_id::text LIKE '30900000-0000-4000-8000-%') AS automation_events,
      (SELECT count(*)::int FROM public.capi_events WHERE dealer_id=$1 AND contact_id=$3) AS legacy_deliveries`,
        [tenant, [id(25), id(26)], id(1)],
      )
    ).rows[0]
    console.log(JSON.stringify({ existing, ...counts }))
    if (
      checkOnly &&
      (counts.signals !== 2 ||
        counts.reviews < 3 ||
        counts.delivery_attempts ||
        counts.automation_events ||
        counts.legacy_deliveries)
    )
      process.exitCode = 1
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

function runPrepare(checkOnly) {
  return JSON.parse(
    database(`(${prepare.toString()})(${checkOnly}).catch((error) => {
    console.error(error.message)
    process.exit(1)
  })`),
  )
}

function session(token, hash, remove = false) {
  return JSON.parse(
    database(`(async () => {
    if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
    const pool = require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
    try {
      const user = (await pool.query("SELECT id::text FROM public.app_users WHERE account_type='admin' AND status='active' ORDER BY created_at LIMIT 1")).rows[0]
      if (!user) throw new Error('Existing global administrator required')
      if (${remove}) {
        await pool.query('DELETE FROM public.app_sessions WHERE user_id=$1 AND token_hash=$2', [user.id, ${JSON.stringify(hash)}])
      } else {
        await pool.query("INSERT INTO public.app_sessions(user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '10 minutes')", [user.id, ${JSON.stringify(hash)}])
      }
      console.log(JSON.stringify({ id: user.id }))
    } finally {
      await pool.end()
    }
  })().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })`),
  )
}

async function main() {
  const checkOnly = process.argv.includes('--check')
  const result = runPrepare(checkOnly)
  if (checkOnly || result.existing) {
    console.log(JSON.stringify({ ...result, preservedManualChanges: true }))
    return
  }
  const token = randomBytes(32).toString('base64url')
  const hash = createHash('sha256').update(token).digest('hex')
  session(token, hash)
  const request = async (path, method = 'GET', body) => {
    const response = await fetch(`http://127.0.0.1:3000/auth/commercial-signal-routes${path}`, {
      method,
      headers: {
        cookie: `bdc_os_session=${token}`,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    const data = await response.json()
    if (!response.ok) throw new Error(`Local review API ${response.status}: ${data.error}`)
    return data
  }
  try {
    const original = await request(`?dealerId=${dealer}`)
    const review = async (number, outcome, reference) => {
      const page = await request(`/reconciliation?dealerId=${dealer}&channel=instagram`)
      const item = page.items.find((row) => row.recordId === recordId(number))
      if (!item?.isQa) throw new Error('Only the owned synthetic demonstration may be reviewed')
      return request('/reconciliation', 'POST', {
        dealerId: dealer,
        channel: 'instagram',
        source: 'commercial',
        recordId: item.recordId,
        expectedFingerprint: item.fingerprint,
        expectedReviewId: item.review?.id ?? null,
        outcome,
        reference,
        note: 'APX-G08 QA · ensayo permanente sin envíos externos; conservar evidencia e identidad.',
        confirm: true,
      })
    }
    await review(25, 'hold', 'qa:g08-operations-initial-review')
    await review(26, 'not_delivered', 'qa:g08-operations-not-delivered')
    await review(25, 'not_delivered', 'qa:g08-operations-synthetic-resolution')
    const preview = await request('/preview', 'POST', {
      dealerId: dealer,
      channel: 'instagram',
      emitter: 'ghl',
      expectedVersion: 0,
    })
    let history = { rehearsed: false, preservedExistingSelection: true }
    if (!preview.currentEmitter && preview.blockers.length === 0) {
      const staged = await request('', 'PUT', {
        dealerId: dealer,
        channel: 'instagram',
        emitter: 'ghl',
        expectedVersion: 0,
      })
      const restored = await request(`/history/${staged.history.id}/rollback`, 'POST', {
        dealerId: dealer,
        channel: 'instagram',
        expectedVersion: staged.route.version,
        note: 'APX-G08 QA · ensayo permanente: restaurar ausencia de selección sin activar envíos.',
        confirm: true,
      })
      if (restored.route !== null)
        throw new Error('The owned rehearsal did not restore the initial absence of selection')
      history = {
        rehearsed: true,
        stageId: staged.history.id,
        rollbackId: restored.history.id,
        preservedExistingSelection: true,
      }
    }
    const after = await request(`?dealerId=${dealer}`)
    if (JSON.stringify(after.routes) !== JSON.stringify(original.routes))
      throw new Error('Selection changed concurrently; preserve it and review manually')
    console.log(JSON.stringify({ ...runPrepare(true), ...history, externalSends: 0 }))
  } finally {
    session(token, hash, true)
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
