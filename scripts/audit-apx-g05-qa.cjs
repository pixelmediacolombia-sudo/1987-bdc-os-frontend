const { database } = require('./apx-g05-qa-fixture.cjs')
const result = JSON.parse(
  database(`;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const temporary = {}
    for (const [table, column] of [
      ['contacts', 'provider_contact_id'],
      ['conversations', 'provider_conversation_id'],
      ['inventory_sources', 'source_id'],
    ]) {
      temporary[table] = Number(
        (
          await p.query(
            'SELECT count(*) FROM public.' + table + ' WHERE ' + column + " LIKE 'qa-g05-%'",
          )
        ).rows[0].count,
      )
    }
    temporary.agents = Number(
      (
        await p.query(
          "SELECT count(*) FROM public.conversation_agents WHERE name ~ '^APX-G05 QA · SofIA (ES|EN) · '",
        )
      ).rows[0].count,
    )
    const permanent = (
      await p.query(
        "SELECT c.display_name AS name,c.preferred_language AS language,c.consent_state AS consent,cv.id::text AS conversation,cv.state,COALESCE(a.mode,'assisted') AS mode,(SELECT count(*) FROM public.facts f WHERE f.tenant_id=c.tenant_id AND f.contact_id=c.id AND f.active) AS facts FROM public.contacts c JOIN public.conversations cv ON cv.tenant_id=c.tenant_id AND cv.contact_id=c.id LEFT JOIN public.conversation_assistance a ON a.tenant_id=cv.tenant_id AND a.conversation_id=cv.id WHERE c.provider_contact_id LIKE 'qa-permanent:apx-g05:%' ORDER BY c.display_name",
      )
    ).rows
    console.log(JSON.stringify({ temporary, permanent }))
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`),
)
if (Object.values(result.temporary).some((count) => count !== 0) || result.permanent.length !== 2)
  process.exitCode = 1
console.log(JSON.stringify(result))
