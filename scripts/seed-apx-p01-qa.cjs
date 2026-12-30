const { create, cleanup, database, dealer } = require('./apx-p01-qa-fixture.cjs')

async function inspect() {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const pool =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  try {
    const tenant = '240cfecd-e850-47e6-b426-c15910375bb9'
    const row = (
      await pool.query(
        "SELECT id::text FROM public.pilot_qa_runs WHERE tenant_id=$1 AND case_key='qa-p01-permanent'",
        [tenant],
      )
    ).rows[0]
    if (!row) throw new Error('Permanent APX-P01 case is missing')
    const data =
      await new (require('./dist/features/pilot-rehearsals/pilot-repository').PilotRepository)(
        pool,
      ).details(tenant, row.id)
    console.log(
      JSON.stringify({
        id: row.id,
        state: data.state,
        version: data.version,
        records: data.comparisons.length,
        matched: data.matched,
        productionReady: data.productionReady,
        realReturnProven: data.realReturnProven,
        safety: data.safety,
        history: data.events.length,
        contactId: data.refs.contact,
        conversationId: data.refs.conversation,
        realBlockers: data.realBlockers,
      }),
    )
  } finally {
    await pool.end()
  }
}

function audit() {
  return JSON.parse(
    database(
      `(${inspect.toString()})().catch((error) => {
        console.error(error.message)
        process.exit(1)
      })`,
    ),
  )
}

async function main() {
  if (process.argv.includes('--check')) {
    const result = audit()
    if (
      !result.matched ||
      result.records !== 20 ||
      result.productionReady ||
      result.realReturnProven
    )
      throw new Error('Pilot QA evidence changed; preserve and review the case')
    console.log(JSON.stringify({ ...result, preservedManualChanges: true }))
    return
  }
  const fixture = create('qa-p01-permanent')
  const request = async (path = '', body) => {
    const response = await fetch(
      `http://127.0.0.1:3000/auth/dealer/pilot-rehearsals${path}?dealerId=${dealer}`,
      {
        method: body ? 'POST' : 'GET',
        headers: {
          cookie: `bdc_os_session=${fixture.sessions.admin.token}`,
          ...(body ? { 'content-type': 'application/json' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      },
    )
    const data = await response.json()
    if (!response.ok) throw new Error(`Local pilot API ${response.status}: ${data.error}`)
    return data
  }
  try {
    const existing = (await request()).items.find((run) => run.caseKey === fixture.caseKey)
    if (!existing) {
      const prepared = await request('/prepare', {
        caseKey: fixture.caseKey,
        title: fixture.title,
        confirm: true,
      })
      for (const action of ['verify', 'return']) {
        const data = await request(`/${prepared.id}`)
        await request(`/${prepared.id}/${action}`, {
          expectedVersion: data.version,
          expectedFingerprint: data.fingerprint,
          note:
            action === 'verify'
              ? 'APX-P01 QA permanente: evidencia sintética conciliada; sin corte real.'
              : 'APX-P01 QA permanente: retorno del expediente conservando los registros y emisores anteriores.',
          confirm: true,
        })
      }
    }
    console.log(
      JSON.stringify({ ...audit(), preservedManualChanges: Boolean(existing), externalSends: 0 }),
    )
  } finally {
    cleanup(fixture, false)
  }
}

main().catch((error) => {
  console.error(error.message)
  process.exitCode = 1
})
