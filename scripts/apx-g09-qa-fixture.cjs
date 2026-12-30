const { database } = require('./apx-g05-qa-fixture.cjs')
const dealer = '240cfecd-e850-47e6-b426-c15910375bb9'

function create(prefix) {
  if (!/^qa-g09-(permanent|[a-f0-9-]{36})$/.test(prefix))
    throw new Error('Owned APX-G09 QA prefix required')
  return JSON.parse(
    database(`(async () => {
    if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
    const pool = require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
    const client = await pool.connect()
    const crypto = require('node:crypto')
    const sessions = {}
    try {
      await client.query('BEGIN')
      const users = (await client.query(
        "SELECT id::text,email,account_type FROM public.app_users WHERE status='active' AND (email=ANY($1::text[]) OR account_type='admin') ORDER BY created_at",
        [['qa.meta.gestor@hgs.test','qa.meta.asesor@hgs.test']]
      )).rows
      for (const [role, user] of [
        ['admin',users.find((u) => u.account_type==='admin')],
        ['manager',users.find((u) => u.email==='qa.meta.gestor@hgs.test')],
        ['advisor',users.find((u) => u.email==='qa.meta.asesor@hgs.test')]
      ]) {
        if (!user) throw new Error('Existing QA identities required')
        if (role !== 'admin') {
          const memberships = (await client.query('SELECT tenant_id::text FROM public.user_tenant_memberships WHERE user_id=$1',[user.id])).rows
          if (memberships.length !== 1 || memberships[0].tenant_id !== ${JSON.stringify(dealer)}) throw new Error('Preserve the existing single-dealer QA membership')
        }
        const token = crypto.randomBytes(32).toString('base64url')
        const hash = crypto.createHash('sha256').update(token).digest('hex')
        await client.query("INSERT INTO public.app_sessions(user_id,token_hash,expires_at) VALUES ($1,$2,now()+interval '30 minutes')",[user.id,hash])
        sessions[role] = {userId:user.id,token,hash}
      }
      const bundle = require('./dist/features/capture-migrations/capture-qa').captureQa(${JSON.stringify(dealer)},${JSON.stringify(prefix)})
      await client.query('COMMIT')
      console.log(JSON.stringify({prefix:${JSON.stringify(prefix)},dealer:${JSON.stringify(dealer)},sessions,bundle}))
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
      await pool.end()
    }
  })().catch((error) => { console.error(error.message); process.exit(1) })`),
  )
}

function cleanup(fixture, removeRecords = true) {
  if (removeRecords && !/^qa-g09-[a-f0-9-]{36}$/.test(fixture.prefix))
    throw new Error('Only owned temporary APX-G09 records can be removed')
  const safeFixture = {
    prefix: fixture.prefix,
    dealer: fixture.dealer,
    sessions: Object.fromEntries(
      Object.entries(fixture.sessions).map(([role, session]) => [
        role,
        { userId: session.userId, hash: session.hash },
      ]),
    ),
  }
  database(`(async () => {
    if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
    const pool = require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
    const client = await pool.connect()
    const fixture = ${JSON.stringify(safeFixture)}
    try {
      await client.query('BEGIN')
      await client.query("SELECT set_config('app.tenant_id',$1,true),set_config('app.history_import','true',true)",[fixture.dealer])
      if (${removeRecords}) {
        const batches = (await client.query('SELECT id::text FROM public.ghl_capture_batches WHERE tenant_id=$1 AND location_id=$2',[fixture.dealer,fixture.prefix])).rows
        for (const batch of batches) {
          const contacts = (await client.query('SELECT contact_id::text FROM public.ghl_capture_submissions WHERE tenant_id=$1 AND batch_id=$2',[fixture.dealer,batch.id])).rows.map((r) => r.contact_id)
          await client.query('DELETE FROM public.ghl_capture_submissions WHERE tenant_id=$1 AND batch_id=$2',[fixture.dealer,batch.id])
          await client.query('DELETE FROM public.ghl_capture_history WHERE tenant_id=$1 AND batch_id=$2',[fixture.dealer,batch.id])
          await client.query('DELETE FROM public.crm_notifications WHERE tenant_id=$1 AND automation_reference_id LIKE $2',[fixture.dealer,'apx-g09-qa:'+batch.id+':%'])
          await client.query('DELETE FROM public.ghl_capture_batches WHERE tenant_id=$1 AND id=$2',[fixture.dealer,batch.id])
          await client.query('DELETE FROM public.contacts WHERE tenant_id=$1 AND id=ANY($2::uuid[]) AND provider_contact_id LIKE $3',[fixture.dealer,contacts,'manual:qa-permanent:apx-g09:'+batch.id+':%'])
        }
      }
      for (const session of Object.values(fixture.sessions))
        await client.query('DELETE FROM public.app_sessions WHERE user_id=$1 AND token_hash=$2',[session.userId,session.hash])
      await client.query('COMMIT')
      console.log(JSON.stringify({cleaned:true}))
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
      await pool.end()
    }
  })().catch((error) => { console.error(error.message); process.exit(1) })`)
}

function command(formId, requestId, pageId = null, marketingAccepted = false) {
  return {
    requestId,
    formId,
    pageId,
    values: {
      full_name: 'Comprador sintético APX-G09',
      email_address: `${requestId}@example.test`,
      vehicle_interest: 'Vehículo alternativo QA · conservar origen',
    },
    processingAccepted: true,
    marketingAccepted,
  }
}

module.exports = { database, dealer, create, cleanup, command }
