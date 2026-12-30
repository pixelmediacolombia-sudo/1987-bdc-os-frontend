const { database } = require('./apx-g05-qa-fixture.cjs')

async function audit() {
  const pool =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const dealer = '240cfecd-e850-47e6-b426-c15910375bb9'
  try {
    const users = (
      await pool.query(
        `SELECT u.email,count(m.tenant_id)::int AS memberships,
          bool_and(m.tenant_id=$2::uuid) AS expected_dealer
         FROM public.app_users u
         LEFT JOIN public.user_tenant_memberships m ON m.user_id=u.id
         WHERE u.email=ANY($1::text[]) GROUP BY u.email ORDER BY u.email`,
        [['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test'], dealer],
      )
    ).rows
    const effects = (
      await pool.query(
        `SELECT
          (SELECT count(*)::int FROM public.automation_event_outbox
            WHERE tenant_id=$1 AND entity_id::text LIKE '30800000-0000-4000-8000-%') AS automation_events,
          (SELECT count(*)::int FROM public.capi_events
            WHERE dealer_id=$1 AND contact_id='30800000-0000-4000-8000-000000000001') AS legacy_deliveries,
          (SELECT COALESCE(sum(delivery_attempts),0)::int FROM public.commercial_signal_ledger
            WHERE tenant_id=$1 AND id::text LIKE '30800000-0000-4000-8000-%') AS direct_attempts,
          (SELECT count(*)::int FROM public.appointments
            WHERE tenant_id=$1 AND id::text LIKE '30800000-0000-4000-8000-%'
              AND reminder_at IS NOT NULL) AS active_reminders`,
        [dealer],
      )
    ).rows[0]
    const routes = (
      await pool.query(
        `SELECT channel,selected_emitter,delivery_enabled,version
         FROM public.commercial_signal_routes WHERE tenant_id=$1 ORDER BY channel`,
        [dealer],
      )
    ).rows
    const result = { users, effects, routes }
    console.log(JSON.stringify(result))
    if (
      users.length !== 2 ||
      users.some((user) => user.memberships !== 1 || !user.expected_dealer) ||
      Object.values(effects).some((count) => count !== 0) ||
      routes.some((route) => route.delivery_enabled)
    )
      process.exitCode = 1
  } finally {
    await pool.end()
  }
}

process.stdout.write(
  database(`(${audit.toString()})().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })`),
)
