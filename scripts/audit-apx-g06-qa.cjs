const { database, dealer } = require('./apx-g06-qa-fixture.cjs')
process.stdout.write(
  database(`;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const tenant = ${JSON.stringify(dealer)}
    const temporary = Number(
      (
        await p.query(
          "SELECT count(*) FROM public.workflow_migration_items WHERE tenant_id=$1 AND location_id LIKE 'qa-g06-%'",
          [tenant],
        )
      ).rows[0].count,
    )
    const unlinkedContacts = Number(
      (
        await p.query(
          "SELECT count(*) FROM public.contacts c WHERE c.tenant_id=$1 AND c.provider_contact_id LIKE 'qa-local:automation:apx-g06:%' AND NOT EXISTS(SELECT 1 FROM public.workflow_migration_items i WHERE i.tenant_id=c.tenant_id AND 'qa-local:automation:apx-g06:'||i.workflow_id::text=c.provider_contact_id)",
          [tenant],
        )
      ).rows[0].count,
    )
    const items = (
      await p.query(
        "SELECT i.source_definition->>'name' AS name,i.owner,i.revision,w.draft_revision,w.published_revision,(i.validation->>'passed')::boolean AS parity_passed,(SELECT count(*) FROM public.workflow_migration_history h WHERE h.tenant_id=i.tenant_id AND h.item_id=i.id) AS history FROM public.workflow_migration_items i LEFT JOIN public.automation_workflows w ON w.tenant_id=i.tenant_id AND w.id=i.workflow_id WHERE i.tenant_id=$1 AND i.location_id=$2 ORDER BY name",
        [tenant, 'qa-apx-g06:' + tenant],
      )
    ).rows
    console.log(JSON.stringify({ temporary, unlinkedContacts, items }))
    if (temporary || unlinkedContacts || items.length !== 3) process.exitCode = 1
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`),
)
