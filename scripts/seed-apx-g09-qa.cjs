const { database, dealer, create, cleanup, command } = require('./apx-g09-qa-fixture.cjs')

async function inspect() {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const pool =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const tenant = '240cfecd-e850-47e6-b426-c15910375bb9'
  try {
    const batch = (
      await pool.query(
        "SELECT id::text,route_owner,route_version,delivery_enabled FROM public.ghl_capture_batches WHERE tenant_id=$1 AND location_id='qa-g09-permanent'",
        [tenant],
      )
    ).rows[0]
    if (!batch) throw new Error('Permanent APX-G09 QA inventory is missing')
    const counts = (
      await pool.query(
        `SELECT count(*)::int AS captures,count(DISTINCT contact_id)::int AS contacts,
          count(*) FILTER (WHERE (normalized->'consent'->>'marketingAccepted')::boolean=false)::int AS marketing_declined,
          count(*) FILTER (WHERE (normalized->'consent'->>'marketingAccepted')::boolean=true)::int AS marketing_accepted,
          (SELECT count(*)::int FROM public.ghl_capture_history WHERE tenant_id=$1 AND batch_id=$2) AS history,
          (SELECT count(*)::int FROM public.automation_event_outbox WHERE tenant_id=$1 AND entity_id IN(SELECT contact_id FROM public.ghl_capture_submissions WHERE tenant_id=$1 AND batch_id=$2)) AS automation_events,
          (SELECT count(*)::int FROM public.capi_events WHERE dealer_id=$1 AND contact_id IN(SELECT contact_id FROM public.ghl_capture_submissions WHERE tenant_id=$1 AND batch_id=$2)) AS legacy_deliveries,
          (SELECT count(*)::int FROM public.commercial_signal_ledger WHERE tenant_id=$1 AND contact_id IN(SELECT contact_id FROM public.ghl_capture_submissions WHERE tenant_id=$1 AND batch_id=$2)) AS commercial_signals
         FROM public.ghl_capture_submissions WHERE tenant_id=$1 AND batch_id=$2`,
        [tenant, batch.id],
      )
    ).rows[0]
    console.log(JSON.stringify({ batch, ...counts }))
  } finally {
    await pool.end()
  }
}

function audit() {
  return JSON.parse(
    database(
      `(${inspect.toString()})().catch((error) => { console.error(error.message); process.exit(1) })`,
    ),
  )
}

async function main() {
  if (process.argv.includes('--check')) {
    const result = audit()
    if (
      result.captures < 2 ||
      result.contacts < 2 ||
      result.batch.delivery_enabled ||
      result.automation_events ||
      result.legacy_deliveries ||
      result.commercial_signals
    )
      throw new Error(
        'Permanent QA audit has missing cases or unexpected effects; preserve records for review',
      )
    console.log(JSON.stringify({ ...result, preservedManualChanges: true }))
    return
  }
  const fixture = create('qa-g09-permanent')
  const base = `http://127.0.0.1:3000/auth/dealer/capture-migrations`
  const request = async (path = '', method = 'GET', body) => {
    const response = await fetch(`${base}${path}?dealerId=${dealer}`, {
      method,
      headers: {
        cookie: `bdc_os_session=${fixture.sessions.admin.token}`,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    })
    const result = await response.json()
    if (!response.ok) throw new Error(`Local APX-G09 API ${response.status}: ${result.error}`)
    return result
  }
  try {
    const existing = (await request()).items.find((batch) => batch.locationId === fixture.prefix)
    if (!existing) {
      const preview = await request('/preview', 'POST', { bundle: fixture.bundle })
      const batch = await request('/register', 'POST', {
        bundle: fixture.bundle,
        checksum: preview.checksum,
        confirm: true,
      })
      for (const capture of [
        command('form-vehicle', 'qa-g09-vehicle', 'page-vehicle', false),
        command('form-visit', 'qa-g09-visit', null, true),
      ])
        await request(`/${batch.id}/rehearse`, 'POST', {
          capture,
          expectedVersion: 0,
          confirm: true,
        })
      await request(`/${batch.id}/prepare`, 'POST', {
        expectedVersion: 0,
        note: 'APX-G09 QA permanente: preparación local tras conciliar tres activos; sin redirecciones.',
        confirm: true,
      })
      await request(`/${batch.id}/return`, 'POST', {
        expectedVersion: 1,
        note: 'APX-G09 QA permanente: retorno a selección GHL conservando capturas y consentimientos.',
        confirm: true,
      })
    }
    console.log(
      JSON.stringify({ ...audit(), preservedManualChanges: Boolean(existing), externalActions: 0 }),
    )
  } finally {
    cleanup(fixture, false)
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
