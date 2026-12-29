const assert = require('node:assert/strict'),
  { randomUUID } = require('node:crypto')
const qa = require('../scripts/apx-g07-qa-fixture.cjs')
const root = 'http://localhost:4173/backend/auth',
  base = root + '/dealer/operation-migrations'
;(async () => {
  const f = qa.create('qa-g07-' + randomUUID()),
    checks = []

  async function call(path = '', method = 'GET', data, role = 'admin', tenant = f.dealer) {
    const r = await fetch(base + path + '?dealerId=' + tenant, {
      method,
      headers: {
        'content-type': 'application/json',
        ...(role ? { cookie: 'bdc_os_session=' + f.sessions[role].token } : {}),
      },
      ...(data ? { body: JSON.stringify(data) } : {}),
    })
    return { status: r.status, body: await r.json() }
  }

  try {
    assert.equal((await call('', 'GET', null, null)).status, 401)
    assert.equal((await call('', 'GET', null, 'advisor')).status, 403)
    assert.equal(
      (await call('', 'GET', null, 'manager', '72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77')).status,
      403,
    )
    assert.equal((await call('/preview', 'POST', { bundle: f.bundle }, 'manager')).status, 403)
    assert.equal((await call('', 'GET', null, 'manager')).status, 200)
    checks.push('roles_and_dealer_isolation')
    const bad = structuredClone(f.bundle)
    bad.records.tasks[0].data.ownerId = 'missing'
    assert.equal((await call('/preview', 'POST', { bundle: bad })).body.canImport, false)
    const p = await call('/preview', 'POST', { bundle: f.bundle })
    assert.equal(p.status, 200)
    assert.equal(p.body.canImport, true, JSON.stringify(p.body.issues))
    assert.deepEqual(
      p.body.counts.map((c) => c.count),
      [1, 5, 5, 4],
    )
    assert.equal(
      (await call('/import', 'POST', { bundle: f.bundle, confirm: true, checksum: '0'.repeat(64) }))
        .status,
      409,
    )
    const results = await Promise.all(
      [0, 1].map(() =>
        call('/import', 'POST', { bundle: f.bundle, confirm: true, checksum: p.body.checksum }),
      ),
    )
    for (const r of results) assert.equal(r.status, 200, JSON.stringify(r.body))
    assert.equal(results[0].body.id, results[1].body.id)
    assert.deepEqual(results.map((r) => r.body.reused).sort(), [false, true])
    const id = results[0].body.id
    checks.push('atomic_import_concurrent_repeat_and_stale_preview')
    const collision = structuredClone(f.bundle)
    collision.locationId += '-collision'
    const collisionPreview = (await call('/preview', 'POST', { bundle: collision })).body
    assert.equal(collisionPreview.canImport, true)
    assert.equal(
      (
        await call('/import', 'POST', {
          bundle: collision,
          confirm: true,
          checksum: collisionPreview.checksum,
        })
      ).status,
      503,
    )
    assert.ok(!(await call()).body.items.some((b) => b.locationId === collision.locationId))
    checks.push('database_failure_rolls_back_all_partial_writes')
    let detail = (await call('/' + id)).body
    assert.equal(detail.rows.length, 17)
    assert.ok(
      detail.rows.every((r) => r.matches),
      JSON.stringify(detail.rows.filter((r) => !r.matches)),
    )
    const rows = detail.rows,
      contact = rows.find((r) => r.kind === 'contacts').destinationId
    const arrival = rows.find((r) => r.kind === 'evidence' && r.sourceId === 'arrival-only')
    assert.ok(arrival.actual.arrival_at)
    assert.equal(arrival.actual.sale_at, null)
    const sale = rows.find((r) => r.kind === 'evidence' && r.sourceId === 'sale-verified')
    assert.equal(sale.actual.sale_source, 'qa_import')
    assert.equal(sale.actual.sale_folio, f.bundle.records.appointments[4].data.sale.reference)
    for (const r of rows.filter((r) => r.kind === 'appointments')) {
      assert.equal(r.actual.reminder_at, null)
      assert.equal(r.actual.reminder_minutes, null)
    }
    assert.equal(
      rows.filter((r) => r.kind === 'appointments' && r.sourceId === 'confirmed').length,
      1,
    )
    assert.equal(
      rows.find((r) => r.kind === 'appointments' && r.sourceId === 'confirmed').actual.starts_at,
      '2026-12-30T15:00:00+00:00',
    )
    checks.push('source_fields_timestamps_owner_stage_history_and_separate_evidence')
    const changed = structuredClone(f.bundle)
    changed.records.contacts[0].data.name += ' changed'
    assert.equal((await call('/preview', 'POST', { bundle: changed })).body.canImport, false)
    for (const role of ['manager', 'advisor']) {
      const r = await fetch(root + '/tasks?dealerId=' + f.dealer + '&contactId=' + contact, {
        headers: { cookie: 'bdc_os_session=' + f.sessions[role].token },
      })
      assert.equal(r.status, 200)
      assert.equal((await r.json()).tasks.length, 4)
    }
    checks.push('native_tasks_visible_to_existing_manager_and_assigned_advisor')
    const native = JSON.parse(
      qa.database(
        `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const ids = ${JSON.stringify(rows.filter((r) => r.kind !== 'evidence').map((r) => r.destinationId))}
    const events = Number(
      (
        await p.query(
          'SELECT count(*) FROM public.automation_event_outbox WHERE tenant_id=$1 AND entity_id=ANY($2::uuid[])',
          [${JSON.stringify(f.dealer)}, ids],
        )
      ).rows[0].count,
    )
    const runtime = new (require('pg').Pool)({
      connectionString: 'postgresql://bdc:bdc_runtime_local_only@postgres:5432/bdc_os_local',
    })
    try {
      console.log(
        JSON.stringify({
          events,
          unscoped: Number(
            (await runtime.query('SELECT count(*) FROM public.ghl_operation_batches')).rows[0]
              .count,
          ),
        }),
      )
    } finally {
      await runtime.end()
    }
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
    assert.deepEqual(native, { events: 0, unscoped: 0 })
    checks.push('no_automation_events_and_forced_runtime_RLS')
    const task = rows.find((r) => r.kind === 'tasks')
    qa.database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query(
      "UPDATE public.crm_tasks SET title=title||' manual' WHERE tenant_id=$1 AND id=$2",
      [${JSON.stringify(f.dealer)}, ${JSON.stringify(task.destinationId)}],
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
    )
    detail = (await call('/' + id)).body
    assert.equal(detail.rows.filter((r) => !r.matches).length, 1)
    assert.equal(
      (await call('/' + id + '/rollback', 'POST', { confirm: true, checksum: p.body.checksum }))
        .status,
      409,
    )
    checks.push('manual_change_blocks_entire_rollback')
    qa.database(
      `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query('UPDATE public.crm_tasks SET title=$3 WHERE tenant_id=$1 AND id=$2', [
      ${JSON.stringify(f.dealer)},
      ${JSON.stringify(task.destinationId)},
      ${JSON.stringify(task.actual.title)},
    ])
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
    )
    const dependency = randomUUID(),
      opportunity = rows.find((r) => r.kind === 'opportunities').destinationId
    try {
      qa.database(
        `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query(
      "INSERT INTO public.crm_tasks(id,tenant_id,source_entity_type,source_entity_id,title) VALUES($1,$2,'opportunity',$3,'APX-G07 temporary dependency')",
      [
        ${JSON.stringify(dependency)},
        '72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77',
        ${JSON.stringify(opportunity)},
      ],
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
      )
      assert.equal(
        (await call('/' + id + '/rollback', 'POST', { confirm: true, checksum: p.body.checksum }))
          .status,
        409,
      )
      checks.push('rollback_detects_later_polymorphic_dependencies_hidden_by_RLS')
    } finally {
      qa.database(
        `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    await p.query(
      "DELETE FROM public.crm_tasks WHERE id=$1 AND title='APX-G07 temporary dependency'",
      [${JSON.stringify(dependency)}],
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
      )
    }
    const rollback = await call('/' + id + '/rollback', 'POST', {
      confirm: true,
      checksum: p.body.checksum,
    })
    assert.equal(rollback.status, 200, JSON.stringify(rollback.body))
    assert.equal(
      (await call('/' + id + '/rollback', 'POST', { confirm: true, checksum: p.body.checksum }))
        .body.reused,
      true,
    )
    assert.equal((await call('/' + id)).body.status, 'rolled_back')
    assert.equal((await call('/preview', 'POST', { bundle: f.bundle })).body.canImport, false)
    checks.push('protected_rollback_and_terminal_source_claim')
    console.log(JSON.stringify({ checks, externalSends: 0, accountsCreated: 0 }))
  } finally {
    qa.cleanup(f)
  }
})().catch((e) => {
  console.error(e.message)
  process.exitCode = 1
})
