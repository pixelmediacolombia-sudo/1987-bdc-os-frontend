const assert = require('node:assert/strict'),
  crypto = require('node:crypto'),
  qa = require('../scripts/apx-g06-qa-fixture.cjs')
const fixture = qa.create('qa-g06-' + crypto.randomUUID()),
  base = 'http://localhost:4173/backend/auth',
  path = '/dealer/workflow-migrations',
  checks = []
const call = async (role, method, url, body) => {
  const response = await fetch(base + url, {
    method,
    headers: {
      ...(role ? { cookie: 'bdc_os_session=' + fixture.sessions[role].token } : {}),
      'content-type': 'application/json',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  return { status: response.status, body: await response.json() }
}
const url = (suffix = '', dealer = fixture.dealer) => path + suffix + '?dealerId=' + dealer
const detail = async (id) => (await call('admin', 'GET', url('/' + id))).body
const command = async (id, action, extra = {}, key = crypto.randomUUID()) => {
  const d = await detail(id)
  return call('admin', 'POST', url('/' + id + '/' + action), {
    confirm: true,
    expectedRevision: d.item.revision,
    requestKey: key,
    ...extra,
  })
}
const db = (script) =>
  JSON.parse(
    qa.database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    ${script}
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
    ),
  )
;(async () => {
  try {
    assert.equal((await call(null, 'GET', url())).status, 401)
    assert.equal((await call('advisor', 'GET', url())).status, 403)
    assert.equal(
      (await call('manager', 'GET', url('', '72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77'))).status,
      403,
    )
    assert.equal(
      (await call('manager', 'POST', url('/inventory'), { confirm: true, bundle: fixture.bundle }))
        .status,
      403,
    )
    checks.push('admin_only_writes_and_dealer_isolation')
    const captured = await call('admin', 'POST', url('/inventory'), {
      confirm: true,
      bundle: fixture.bundle,
    })
    assert.equal(captured.status, 200, JSON.stringify(captured.body))
    assert.equal(captured.body.created, 3)
    assert.equal(
      (await call('admin', 'POST', url('/inventory'), { confirm: true, bundle: fixture.bundle }))
        .body.reused,
      3,
    )
    const changed = structuredClone(fixture.bundle)
    changed.workflows[0].name += ' changed'
    assert.equal(
      (await call('admin', 'POST', url('/inventory'), { confirm: true, bundle: changed })).status,
      409,
    )
    checks.push('source_capture_idempotence_and_no_overwrite')
    const items = (await call('manager', 'GET', url())).body.items.filter(
      (i) =>
        i.locationName === fixture.bundle.locationName &&
        fixture.bundle.workflows.some((w) => w.id === i.sourceId),
    )
    // Source names can match permanent QA; select exact owned location through the database.
    const ids = db(
      `console.log(JSON.stringify((await p.query('SELECT id,source_id FROM public.workflow_migration_items WHERE tenant_id=$1 AND location_id=$2',[${JSON.stringify(fixture.dealer)},${JSON.stringify(fixture.prefix)}])).rows));`,
    )
    assert.equal(ids.length, 3)
    const blocked = ids.find((i) => i.source_id === 'qa-unsupported')
    assert.equal((await command(blocked.id, 'rebuild')).status, 409)
    checks.push('unsupported_steps_blocked')
    for (const source of ids.filter((i) => i.id !== blocked.id)) {
      const rebuilt = await command(source.id, 'rebuild')
      assert.equal(rebuilt.status, 200, JSON.stringify(rebuilt.body))
      let d = await detail(source.id)
      const workflow = d.item.workflowId
      assert.equal(
        (
          await call('manager', 'POST', `/automation/workflows/${workflow}/test-runs`, {
            dealerId: fixture.dealer,
            eventType: 'message.received',
            requestKey: crypto.randomUUID(),
          })
        ).status,
        409,
      )
      assert.equal(
        (await command(source.id, 'activate', { sourceDisabledConfirmed: true })).status,
        409,
      )
      assert.equal((await command(source.id, 'validate')).status, 200)
      d = await detail(source.id)
      assert.equal(d.item.validation.passed, true)
      const activationBody = {
        confirm: true,
        expectedRevision: d.item.revision,
        requestKey: crypto.randomUUID(),
        sourceDisabledConfirmed: true,
      }
      assert.equal(
        (await call('admin', 'POST', url('/' + source.id + '/activate'), activationBody)).status,
        200,
      )
      assert.equal(
        (await call('admin', 'POST', url('/' + source.id + '/activate'), activationBody)).body
          .reused,
        true,
      )
      const requestKey = crypto.randomUUID(),
        runUrl = `/automation/workflows/${workflow}/test-runs`,
        input = { dealerId: fixture.dealer, eventType: 'message.received', requestKey }
      const start = await call('manager', 'POST', runUrl, input)
      assert.equal(start.status, 202, JSON.stringify(start.body))
      const run = start.body.run.id
      assert.equal((await call('manager', 'POST', runUrl, input)).body.run.id, run)
      let state
      for (let attempt = 0; attempt < 80; attempt++) {
        state = db(
          `console.log(JSON.stringify((await p.query('SELECT status,last_error FROM public.automation_runs WHERE id=$1',[${JSON.stringify(run)}])).rows[0]));`,
        )
        if (['succeeded', 'failed', 'dead_letter', 'cancelled'].includes(state.status)) break
        await new Promise((r) => setTimeout(r, 250))
      }
      assert.equal(state.status, 'succeeded', JSON.stringify(state))
      const proof = db(
        `const run=${JSON.stringify(run)},workflow=${JSON.stringify(workflow)};console.log(JSON.stringify({tasks:(await p.query("SELECT count(*) FROM public.crm_tasks WHERE automation_reference_id LIKE $1",['automation:'+run+':%'])).rows[0].count,steps:(await p.query('SELECT node_type,status FROM public.automation_run_steps WHERE run_id=$1 ORDER BY started_at',[run])).rows,cursor:(await p.query('SELECT round_robin_state FROM public.automation_workflows WHERE id=$1',[workflow])).rows[0].round_robin_state,auto:(await p.query('SELECT count(*) FROM public.automation_runs r JOIN public.workflow_migration_items mi ON mi.tenant_id=r.tenant_id AND mi.workflow_id=r.workflow_id JOIN public.automation_event_outbox e ON e.tenant_id=r.tenant_id AND e.id=r.event_id WHERE mi.workflow_id=$1 AND e.origin<>$2',[workflow,'system'])).rows[0].count}));`,
      )
      assert.equal(proof.tasks, '1')
      assert.equal(proof.auto, '0')
      assert.ok(proof.steps.some((s) => s.node_type === 'conversation.assign_round_robin'))
      if (source.source_id === 'qa-wait-followup')
        assert.ok(proof.steps.some((s) => s.node_type === 'flow.wait'))
      if (source.source_id === 'qa-channel-assignment') {
        d = await detail(source.id)
        const changedDefinition = structuredClone(d.definition)
        changedDefinition.nodes.find((n) => n.type === 'task.create').config.title +=
          ' · changed action'
        assert.equal(
          (
            await call(
              'manager',
              'PUT',
              `/automation/workflows/${workflow}/draft?dealerId=${fixture.dealer}`,
              {
                dealerId: fixture.dealer,
                name: changedDefinition.name,
                definition: changedDefinition,
                expectedRevision: d.item.draftRevision,
              },
            )
          ).status,
          200,
        )
        assert.equal((await command(source.id, 'validate')).status, 200)
        assert.equal((await detail(source.id)).item.validation.passed, false)
        assert.equal(
          (await command(source.id, 'activate', { sourceDisabledConfirmed: true })).status,
          409,
        )
        checks.push('changed_native_actions_cannot_reactivate')
      }
      d = await detail(source.id)
      const historic = d.history.find((h) => h.action === 'rebuild'),
        revisionBeforeRestore = d.item.draftRevision
      assert.equal(
        (
          await command(source.id, 'rollback', {
            historyId: historic.id,
            expectedWorkflowRevision: revisionBeforeRestore,
          })
        ).status,
        200,
      )
      d = await detail(source.id)
      assert.equal(d.item.owner, 'paused')
      assert.equal(d.item.publishedRevision, null)
      assert.equal(d.item.validation, null)
      assert.equal(d.item.draftRevision, revisionBeforeRestore + 1)
      const after = db(
        `console.log(JSON.stringify((await p.query('SELECT round_robin_state FROM public.automation_workflows WHERE id=$1',[${JSON.stringify(workflow)}])).rows[0].round_robin_state));`,
      )
      assert.deepEqual(after, proof.cursor)
      assert.equal(
        (await call('manager', 'POST', runUrl, { ...input, requestKey: crypto.randomUUID() }))
          .status,
        409,
      )
      assert.equal((await command(source.id, 'validate')).status, 200)
      assert.equal(
        (await command(source.id, 'activate', { sourceDisabledConfirmed: true })).status,
        200,
      )
      const queued = await call('manager', 'POST', runUrl, {
        ...input,
        requestKey: crypto.randomUUID(),
      })
      assert.equal(queued.status, 202)
      assert.equal((await command(source.id, 'pause')).status, 200)
      const stopped = db(
        `const run=${JSON.stringify(queued.body.run.id)};console.log(JSON.stringify({status:(await p.query('SELECT status FROM public.automation_runs WHERE id=$1',[run])).rows[0].status,tasks:(await p.query('SELECT count(*) FROM public.crm_tasks WHERE automation_reference_id LIKE $1',['automation:'+run+':%'])).rows[0].count}));`,
      )
      assert.deepEqual(stopped, { status: 'cancelled', tasks: '0' })
      checks.push(
        source.source_id +
          ':native_round_robin_task_wait_idempotence_rollback_and_pending_cancellation',
      )
    }
    const rls = db(
      `const {Pool}=require('pg'),runtime=new Pool({connectionString:'postgresql://bdc:bdc_runtime_local_only@postgres:5432/bdc_os_local'});try{const unscoped=(await runtime.query('SELECT * FROM public.workflow_migration_items')).rowCount;const other=await require('./dist/features/identity/infrastructure/persistence/postgres/tenant-transaction').withTenant(runtime,'72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77',async c=>(await c.query('SELECT * FROM public.workflow_migration_items WHERE location_id=$1',[${JSON.stringify(fixture.prefix)}])).rowCount);console.log(JSON.stringify({unscoped,other}));}finally{await runtime.end()}`,
    )
    assert.deepEqual(rls, { unscoped: 0, other: 0 })
    checks.push('runtime_RLS_for_inventory')
    console.log(JSON.stringify({ passed: true, checks, externalSends: 0, accountsCreated: 0 }))
  } finally {
    qa.cleanup(fixture)
  }
})().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
