const { database, dealer } = require('./apx-g06-qa-fixture.cjs')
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
    if (!actor) throw new Error('Existing global administrator required')
    const repo =
        new (require('./dist/modules/automations/migration/workflow-migration.repository').WorkflowMigrationRepository)(
          runtime,
        ),
      tenant = ${JSON.stringify(dealer)}
    await repo.demo(tenant, actor.id)
    const ids = (
      await p.query(
        'SELECT id FROM public.workflow_migration_items WHERE tenant_id=$1 AND location_id=$2',
        [tenant, 'qa-apx-g06:' + tenant],
      )
    ).rows.map((r) => r.id)
    for (const id of ids) {
      let d = await repo.details(tenant, id)
      if (!d.item.workflowId && !d.item.issues.length) {
        await repo.command(tenant, actor.id, id, 'rebuild', {
          confirm: true,
          expectedRevision: d.item.revision,
          requestKey: require('crypto').randomUUID(),
        })
        d = await repo.details(tenant, id)
        await repo.command(tenant, actor.id, id, 'validate', {
          confirm: true,
          expectedRevision: d.item.revision,
          requestKey: require('crypto').randomUUID(),
        })
      }
    }
    const items = []
    for (const id of ids) items.push((await repo.details(tenant, id)).item)
    console.log(JSON.stringify({ items, externalEffects: 0, accountsCreated: 0 }))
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
