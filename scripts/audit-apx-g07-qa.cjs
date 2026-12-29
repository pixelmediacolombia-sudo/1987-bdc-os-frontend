const { database, dealer } = require('./apx-g07-qa-fixture.cjs')
process.stdout.write(
  database(`;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const tenant = ${JSON.stringify(dealer)},
      temporary = Number(
        (
          await p.query(
            "SELECT count(*) FROM public.ghl_operation_batches WHERE tenant_id=$1 AND location_id LIKE 'qa-g07-%'",
            [tenant],
          )
        ).rows[0].count,
      )
    const batch = (
      await p.query(
        'SELECT id,status FROM public.ghl_operation_batches WHERE tenant_id=$1 AND location_id=$2',
        [tenant, 'qa-apx-g07:' + tenant],
      )
    ).rows[0]
    const rows = batch
      ? (
          await p.query(
            'SELECT kind,count(*) FROM public.ghl_operation_records WHERE tenant_id=$1 AND batch_id=$2 GROUP BY kind ORDER BY kind',
            [tenant, batch.id],
          )
        ).rows
      : []
    console.log(JSON.stringify({ temporary, permanent: batch ?? null, rows }))
    if (temporary || !batch) process.exitCode = 1
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`),
)
