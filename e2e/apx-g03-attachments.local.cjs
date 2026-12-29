const assert = require('node:assert/strict')
const { execFileSync } = require('node:child_process')

// A reader double belongs only to this local integration test, never to the application runtime.
const script = `;(async () => {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const { randomUUID, createHash } = require('node:crypto'),
    express = require('express'),
    { Pool } = require('pg')
  const fixture =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const runtime = new Pool({
    connectionString: 'postgresql://bdc:bdc_runtime_local_only@postgres:5432/bdc_os_local',
  })
  const assert = require('node:assert/strict')
  const dealer = '240cfecd-e850-47e6-b426-c15910375bb9',
    other = '72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77'
  const contact = randomUUID(),
    conversation = randomUUID(),
    message = randomUUID(),
    prefix = 'qa-g03-attachment-' + randomUUID()
  const sessions = []
  let server,
    reads = 0
  try {
    const users = (
      await fixture.query('SELECT id,email FROM public.app_users WHERE email=ANY($1::text[])', [
        ['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test'],
      ])
    ).rows
    for (const user of users) {
      const token = randomUUID() + randomUUID(),
        hash = createHash('sha256').update(token).digest('hex')
      await fixture.query(
        "INSERT INTO public.app_sessions(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '10 minutes')",
        [user.id, hash],
      )
      sessions.push({ user, token, hash })
    }
    const manager = sessions.find((s) => s.user.email === 'qa.meta.gestor@hgs.test'),
      advisor = sessions.find((s) => s.user.email === 'qa.meta.asesor@hgs.test')
    assert.ok(manager && advisor)
    const client = await fixture.connect()
    try {
      await client.query('BEGIN')
      await client.query("SELECT set_config('app.history_import','true',true)")
      await client.query(
        "INSERT INTO public.contacts(id,tenant_id,provider_contact_id,display_name,preferred_language,consent_state) VALUES($1,$2,$3,'APX-G03 temporary attachment test','unknown','unknown')",
        [contact, dealer, prefix],
      )
      await client.query(
        "INSERT INTO public.conversations(id,tenant_id,contact_id,provider_conversation_id,channel,owner,state,assigned_user_id,history_imported) VALUES($1,$2,$3,$4,'whatsapp','qa','paused',$5,true)",
        [conversation, dealer, contact, prefix, manager.user.id],
      )
      await client.query(
        "INSERT INTO public.messages(id,tenant_id,conversation_id,external_id,direction,sender_type,content,status,provider_account_id,provider_attachments) VALUES($1,$2,$3,$4,'inbound','client','Temporary attachment QA','received','test-asset',$5::jsonb)",
        [
          message,
          dealer,
          conversation,
          prefix,
          JSON.stringify([
            { kind: 'image', filename: 'QA image.jpg', providerMediaId: 'test-media' },
          ]),
        ],
      )
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
    const app = express()
    app.use(
      '/auth',
      require('./dist/features/contacts/presentation/http/contact-detail.routes').createContactDetailRouter(
        runtime,
        {
          read: async (tenant, asset, attachment) => {
            assert.equal(tenant, dealer)
            assert.equal(asset, 'test-asset')
            assert.equal(attachment.providerMediaId, 'test-media')
            reads++
            return Buffer.from('QA image bytes')
          },
        },
      ),
    )
    server = app.listen(0, '127.0.0.1')
    await new Promise((resolve) => server.once('listening', resolve))
    const base = 'http://127.0.0.1:' + server.address().port
    const path = '/auth/contacts/' + contact + '/messages/' + message + '/attachments/0?dealerId='
    const get = async (token, tenant = dealer, customPath = path) =>
      fetch(base + customPath + tenant, {
        headers: token ? { cookie: 'bdc_os_session=' + token } : {},
      })
    assert.equal((await get()).status, 401)
    assert.equal((await get(advisor.token)).status, 404)
    assert.equal((await get(manager.token, other)).status, 403)
    assert.equal(reads, 0)
    const allowed = await get(manager.token)
    assert.equal(allowed.status, 200)
    assert.equal(await allowed.text(), 'QA image bytes')
    assert.equal(allowed.headers.get('cache-control'), 'private, no-store')
    assert.equal(allowed.headers.get('x-content-type-options'), 'nosniff')
    assert.match(allowed.headers.get('content-disposition'), /attachment;/)
    assert.match(allowed.headers.get('content-type'), /application\\/octet-stream/)
    await fixture.query('UPDATE public.conversations SET assigned_user_id=$2 WHERE id=$1', [
      conversation,
      advisor.user.id,
    ])
    assert.equal((await get(advisor.token)).status, 200)
    assert.equal(
      (await get(manager.token, dealer, path.replace('/attachments/0', '/attachments/9'))).status,
      404,
    )
    assert.equal(reads, 2)
    console.log(
      JSON.stringify({
        passed: true,
        checks: [
          'anonymous_401',
          'unassigned_advisor_404',
          'other_dealer_403',
          'manager_download',
          'assigned_advisor_download',
          'bounded_index_404',
          'private_download_headers',
        ],
        externalRequests: 0,
      }),
    )
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve))
    await fixture.query('DELETE FROM public.messages WHERE tenant_id=$1 AND id=$2', [
      dealer,
      message,
    ])
    await fixture.query('DELETE FROM public.conversations WHERE tenant_id=$1 AND id=$2', [
      dealer,
      conversation,
    ])
    await fixture.query('DELETE FROM public.contacts WHERE tenant_id=$1 AND id=$2', [
      dealer,
      contact,
    ])
    for (const session of sessions)
      await fixture.query('DELETE FROM public.app_sessions WHERE user_id=$1 AND token_hash=$2', [
        session.user.id,
        session.hash,
      ])
    await runtime.end()
    await fixture.end()
  }
})().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
`
const output = execFileSync(
  'docker',
  [
    'compose',
    'exec',
    '-T',
    '-e',
    'DATABASE_URL=postgresql://bdc_local:bdc_local_only_not_for_production@postgres:5432/bdc_os_local',
    'backend',
    'node',
    '-r',
    'module-alias/register',
    '-e',
    script,
  ],
  { encoding: 'utf8' },
)
assert.equal(JSON.parse(output).passed, true)
process.stdout.write(output)
