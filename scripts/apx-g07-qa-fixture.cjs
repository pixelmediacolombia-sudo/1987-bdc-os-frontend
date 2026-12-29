const previous = require('./apx-g06-qa-fixture.cjs')
const { database, dealer } = previous

function create(prefix) {
  if (!/^qa-g07-[a-f0-9-]+$/.test(prefix)) throw new Error('Owned temporary QA prefix required')
  const sessionFixture = previous.create(prefix.replace('qa-g07-', 'qa-g06-'))
  try {
    const bundle = JSON.parse(
      database(
        `;(async () => {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const bundle = require('./dist/features/operation-migrations/operation-qa').operationQa(
    ${JSON.stringify(dealer)},
    ${JSON.stringify(prefix)},
  )
  bundle.locationName += ' · ' + ${JSON.stringify(prefix.slice(-8))}
  for (const rows of Object.values(bundle.records))
    for (const r of rows) {
      if (r.data.title) r.data.title += ' · ' + ${JSON.stringify(prefix.slice(-8))}
      if (r.data.name) r.data.name += ' · ' + ${JSON.stringify(prefix.slice(-8))}
    }
  console.log(JSON.stringify(bundle))
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`,
      ),
    )
    return { prefix, dealer, bundle, sessions: sessionFixture.sessions, sessionFixture }
  } catch (e) {
    previous.cleanup(sessionFixture)
    throw e
  }
}

function cleanup(f) {
  if (!/^qa-g07-[a-f0-9-]+$/.test(f.prefix)) throw new Error('Temporary fixture guard')
  try {
    database(`;(async () => {
  const p =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    c = await p.connect(),
    f = ${JSON.stringify({ prefix: f.prefix, dealer: f.dealer })}
  try {
    await c.query('BEGIN')
    await c.query(
      "SELECT set_config('app.tenant_id',$1,true),set_config('app.history_import','true',true)",
      [f.dealer],
    )
    const batches = (
      await c.query(
        'SELECT id FROM public.ghl_operation_batches WHERE tenant_id=$1 AND location_id=$2',
        [f.dealer, f.prefix],
      )
    ).rows
    for (const b of batches) {
      const records = (
        await c.query(
          'SELECT kind,destination_id FROM public.ghl_operation_records WHERE tenant_id=$1 AND batch_id=$2',
          [f.dealer, b.id],
        )
      ).rows
      for (const [kind, table, col] of [
        ['tasks', 'crm_tasks', 'id'],
        ['evidence', 'appointment_evidence', 'appointment_id'],
        ['appointments', 'appointments', 'id'],
        ['opportunities', 'opportunities', 'id'],
        ['contacts', 'contacts', 'id'],
      ])
        await c.query(
          'DELETE FROM public.' + table + ' WHERE tenant_id=$1 AND ' + col + '=ANY($2::uuid[])',
          [f.dealer, records.filter((r) => r.kind === kind).map((r) => r.destination_id)],
        )
      await c.query(
        'DELETE FROM public.crm_notifications WHERE tenant_id=$1 AND automation_reference_id LIKE $2',
        [f.dealer, 'apx-g07-qa:' + b.id + ':%'],
      )
      await c.query('DELETE FROM public.ghl_operation_batches WHERE tenant_id=$1 AND id=$2', [
        f.dealer,
        b.id,
      ])
    }
    await c.query('COMMIT')
  } catch (e) {
    await c.query('ROLLBACK')
    throw e
  } finally {
    c.release()
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`)
  } finally {
    previous.cleanup(f.sessionFixture)
  }
}
module.exports = { create, cleanup, database, dealer }
