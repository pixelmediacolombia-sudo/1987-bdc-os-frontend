const { randomUUID } = require('node:crypto')
const previous = require('./apx-g09-qa-fixture.cjs')
const { database, dealer } = previous

function create(caseKey = `qa-p01-${randomUUID()}`) {
  if (!/^qa-p01-(permanent|[a-f0-9-]{36})$/.test(caseKey))
    throw new Error('Owned pilot QA key required')
  const sessionFixture = previous.create(`qa-g09-${randomUUID()}`)
  return {
    caseKey,
    title:
      caseKey === 'qa-p01-permanent'
        ? 'APX-P01 QA-018 · piloto integral'
        : `APX-P01 QA-018 · ensayo ${caseKey.slice(-8)}`,
    dealer,
    sessions: sessionFixture.sessions,
    sessionFixture,
  }
}

async function removeOwnedRecords(caseKey, tenant) {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const pool =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(
      "SELECT set_config('app.tenant_id',$1,true),set_config('app.history_import','true',true)",
      [tenant],
    )
    const runs = (
      await client.query(
        'SELECT id::text,refs FROM public.pilot_qa_runs WHERE tenant_id=$1 AND case_key=$2',
        [tenant, caseKey],
      )
    ).rows
    for (const run of runs) {
      const owned = await client.query(
        'SELECT 1 FROM public.contacts WHERE tenant_id=$1 AND id=$2 AND provider_contact_id=$3',
        [tenant, run.refs.contact, 'manual:qa-permanent:apx-p01:' + run.id],
      )
      if (owned.rowCount !== 1)
        throw new Error('Preserve pilot data with missing or changed ownership')
      const records = (
        await client.query(
          'SELECT kind,record_key FROM public.pilot_qa_records WHERE tenant_id=$1 AND run_id=$2',
          [tenant, run.id],
        )
      ).rows
      const definitions = require('./dist/features/pilot-rehearsals/pilot-domain').pilotDefinitions
      const kinds = [
        'signal',
        'task',
        'evidence',
        'appointment',
        'opportunity',
        'qualificationHistory',
        'qualification',
        'assistance',
        'touchpoint',
        'message',
        'conversation',
        'contact',
        'inventory',
        'inventorySource',
      ]
      for (const kind of kinds) {
        const definition = definitions[kind]
        const keys = records
          .filter((record) => record.kind === kind)
          .map((record) => record.record_key)
        await client.query(
          'DELETE FROM public.' +
            definition.table +
            ' WHERE tenant_id=$1 AND ' +
            definition.key +
            '::text=ANY($2::text[])',
          [tenant, keys],
        )
      }
      await client.query(
        'DELETE FROM public.crm_notifications WHERE tenant_id=$1 AND automation_reference_id LIKE $2',
        [tenant, 'apx-p01-qa:' + run.id + ':%'],
      )
      await client.query('DELETE FROM public.pilot_qa_events WHERE tenant_id=$1 AND run_id=$2', [
        tenant,
        run.id,
      ])
      await client.query('DELETE FROM public.pilot_qa_records WHERE tenant_id=$1 AND run_id=$2', [
        tenant,
        run.id,
      ])
      await client.query('DELETE FROM public.pilot_qa_runs WHERE tenant_id=$1 AND id=$2', [
        tenant,
        run.id,
      ])
    }
    await client.query('COMMIT')
    console.log(JSON.stringify({ cleaned: true }))
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

function cleanup(fixture, removeRecords = true) {
  if (removeRecords && !/^qa-p01-[a-f0-9-]{36}$/.test(fixture.caseKey))
    throw new Error('Only owned temporary pilot cases can be removed')
  try {
    if (removeRecords)
      database(`(${removeOwnedRecords.toString()})(${JSON.stringify(fixture.caseKey)}, ${JSON.stringify(dealer)}).catch(error => {
        console.error(error.message)
        process.exit(1)
      })`)
  } finally {
    previous.cleanup(fixture.sessionFixture, false)
  }
}

module.exports = { create, cleanup, database, dealer }
