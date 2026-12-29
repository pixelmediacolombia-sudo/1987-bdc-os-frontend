const { database } = require('./apx-g05-qa-fixture.cjs')
const dealer = '240cfecd-e850-47e6-b426-c15910375bb9'

function create(prefix) {
  if (!/^qa-g06-[a-f0-9-]+$/.test(prefix))
    throw new Error('An owned temporary QA prefix is required')
  return JSON.parse(
    database(`;(async () => {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const p =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    crypto = require('crypto')
  try {
    const tenant = ${JSON.stringify(dealer)},
      sessions = {}
    const users = (
      await p.query(
        "SELECT id::text,email,account_type FROM public.app_users WHERE status='active' AND (email=ANY($1::text[]) OR account_type='admin') ORDER BY created_at",
        [['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test']],
      )
    ).rows
    for (const [name, user] of [
      ['admin', users.find((u) => u.account_type === 'admin')],
      ['manager', users.find((u) => u.email === 'qa.meta.gestor@hgs.test')],
      ['advisor', users.find((u) => u.email === 'qa.meta.asesor@hgs.test')],
    ]) {
      if (!user) throw new Error('Existing QA accounts required')
      const token = crypto.randomBytes(32).toString('base64url'),
        hash = crypto.createHash('sha256').update(token).digest('hex')
      await p.query(
        "INSERT INTO public.app_sessions(user_id,token_hash,expires_at)VALUES($1,$2,now()+interval '20 minutes')",
        [user.id, hash],
      )
      sessions[name] = { userId: user.id, token, hash }
    }
    const bundle =
      require('./dist/modules/automations/migration/workflow-migration.domain').qaInventory(
        tenant,
        sessions.advisor.userId,
        ${JSON.stringify(prefix)},
      )
    for (const workflow of bundle.workflows)
      workflow.name += ' · ' + ${JSON.stringify(prefix.slice(-6))}
    console.log(
      JSON.stringify({
        prefix: ${JSON.stringify(prefix)},
        dealer: tenant,
        sessions,
        bundle,
      }),
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`),
  )
}

function cleanup(f) {
  if (!/^qa-g06-[a-f0-9-]+$/.test(f.prefix)) throw new Error('Temporary scope required')
  database(`;(async () => {
  const p =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    c = await p.connect(),
    f = ${JSON.stringify(f)}
  try {
    await c.query('BEGIN')
    const workflows = (
      await c.query(
        'SELECT workflow_id FROM public.workflow_migration_items WHERE tenant_id=$1 AND location_id=$2',
        [f.dealer, f.prefix],
      )
    ).rows
      .map((r) => r.workflow_id)
      .filter(Boolean)
    for (const id of workflows)
      await c.query('SELECT pg_advisory_xact_lock(hashtextextended($1,0))', [
        'workflow-migration:' + f.dealer + ':' + id,
      ])
    const runs = (
      await c.query(
        'SELECT id,event_id FROM public.automation_runs WHERE tenant_id=$1 AND workflow_id=ANY($2::uuid[])',
        [f.dealer, workflows],
      )
    ).rows
    const contacts = (
      await c.query(
        'SELECT id FROM public.contacts WHERE tenant_id=$1 AND provider_contact_id=ANY($2::text[])',
        [f.dealer, workflows.map((id) => 'qa-local:automation:apx-g06:' + id)],
      )
    ).rows.map((r) => r.id)
    const conversations = (
      await c.query(
        'SELECT id FROM public.conversations WHERE tenant_id=$1 AND contact_id=ANY($2::uuid[])',
        [f.dealer, contacts],
      )
    ).rows.map((r) => r.id)
    const messages = (
      await c.query(
        'SELECT id FROM public.messages WHERE tenant_id=$1 AND conversation_id=ANY($2::uuid[])',
        [f.dealer, conversations],
      )
    ).rows.map((r) => r.id)
    await c.query(
      "DELETE FROM public.crm_tasks WHERE tenant_id=$1 AND (contact_id=ANY($2::uuid[]) OR split_part(automation_reference_id,':',2)=ANY($3::text[]))",
      [f.dealer, contacts, runs.map((r) => r.id)],
    )
    await c.query(
      "DELETE FROM public.crm_notifications WHERE tenant_id=$1 AND split_part(automation_reference_id,':',2)=ANY($2::text[])",
      [f.dealer, runs.map((r) => r.id)],
    )
    await c.query(
      'DELETE FROM public.workflow_migration_items WHERE tenant_id=$1 AND location_id=$2',
      [f.dealer, f.prefix],
    )
    await c.query(
      'DELETE FROM public.automation_workflows WHERE tenant_id=$1 AND id=ANY($2::uuid[])',
      [f.dealer, workflows],
    )
    await c.query(
      'DELETE FROM public.automation_event_outbox WHERE tenant_id=$1 AND (id=ANY($2::uuid[]) OR entity_id=ANY($3::uuid[]))',
      [f.dealer, runs.map((r) => r.event_id), [...contacts, ...conversations, ...messages]],
    )
    await c.query('DELETE FROM public.contacts WHERE tenant_id=$1 AND id=ANY($2::uuid[])', [
      f.dealer,
      contacts,
    ])
    for (const s of Object.values(f.sessions))
      await c.query('DELETE FROM public.app_sessions WHERE user_id=$1 AND token_hash=$2', [
        s.userId,
        s.hash,
      ])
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
}
module.exports = { create, cleanup, database, dealer }
