const { database, dealer } = require('./apx-g07-qa-fixture.cjs')
process.stdout.write(
  database(`;(async () => {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const p =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    { Pool } = require('pg'),
    runtime = new Pool({
      connectionString: 'postgresql://bdc:bdc_runtime_local_only@postgres:5432/bdc_os_local',
    })
  try {
    const actor = (
      await p.query(
        "SELECT id FROM public.app_users WHERE account_type='admin' AND status='active' ORDER BY created_at LIMIT 1",
      )
    ).rows[0]
    if (!actor) throw new Error('Existing administrator required')
    const repo =
        new (require('./dist/features/operation-migrations/operation-repository').OperationRepository)(
          runtime,
        ),
      tenant = ${JSON.stringify(dealer)},
      bundle = await repo.demo(tenant),
      preview = await repo.preview(tenant, bundle)
    if (!preview.canImport)
      throw new Error('Permanent source requires review; no manual changes are reset')
    const result = await repo.execute(tenant, actor.id, bundle, preview.checksum),
      details = await repo.details(tenant, result.id)
    console.log(
      JSON.stringify({
        id: result.id,
        reused: result.reused,
        status: details.status,
        counts: details.counts,
        matches: details.rows.filter((r) => r.matches).length,
        differences: details.rows.filter((r) => !r.matches).length,
        externalActions: 0,
        accountsCreated: 0,
      }),
    )
  } finally {
    await runtime.end()
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`),
)
