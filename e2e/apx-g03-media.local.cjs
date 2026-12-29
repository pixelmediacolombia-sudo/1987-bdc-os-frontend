const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lRkAAAAASUVORK5CYII='
const ogg = execFileSync(
  'docker',
  [
    'compose',
    'exec',
    '-T',
    'backend',
    'ffmpeg',
    '-v',
    'error',
    '-f',
    'lavfi',
    '-i',
    'anullsrc=r=16000:cl=mono',
    '-t',
    '0.2',
    '-c:a',
    'libopus',
    '-f',
    'ogg',
    'pipe:1',
  ],
  { maxBuffer: 1024 * 1024 },
).toString('base64')
const script = `;(async () => {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const assert = require('node:assert/strict'),
    crypto = require('node:crypto'),
    express = require('express'),
    http = require('node:http'),
    { Pool } = require('pg')
  const fixture =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    runtime = new Pool({
      connectionString: 'postgresql://bdc:bdc_runtime_local_only@postgres:5432/bdc_os_local',
    })
  const {
    ConversationMediaRepository,
  } = require('./dist/modules/media/infrastructure/persistence/conversation-media.repository')
  const {
    ArchivedConversationAttachmentReader,
    ConversationMediaArchiveWorker,
  } = require('./dist/modules/media/application/conversation-media-archive.service')
  const {
      MetaGraphApiClient,
    } = require('./dist/features/meta/infrastructure/meta-graph-api.client'),
    {
      MetaOutboundMessageProvider,
    } = require('./dist/features/meta/infrastructure/meta-outbound-message.provider')
  const dealer = '240cfecd-e850-47e6-b426-c15910375bb9',
    other = '72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77',
    prefix = 'qa-g03-files-' + crypto.randomUUID()
  const bytes = {
      image: Buffer.from('${png}', 'base64'),
      audio: Buffer.from('${ogg}', 'base64'),
    },
    sessions = [],
    contacts = [],
    conversations = []
  let server,
    graph,
    uploadMode = 'ok',
    sendMode = 'ok',
    sourceAvailable = true,
    uploads = 0,
    sends = 0,
    sourceReads = 0
  const sent = []
  try {
    const users = (
      await fixture.query('SELECT id,email FROM public.app_users WHERE email=ANY($1::text[])', [
        ['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test'],
      ])
    ).rows
    for (const user of users) {
      const token = crypto.randomUUID() + crypto.randomUUID(),
        hash = crypto.createHash('sha256').update(token).digest('hex')
      await fixture.query(
        "INSERT INTO public.app_sessions(user_id,token_hash,expires_at) VALUES($1,$2,now()+interval '15 minutes')",
        [user.id, hash],
      )
      sessions.push({ user, token, hash })
    }
    const manager = sessions.find((s) => s.user.email === 'qa.meta.gestor@hgs.test'),
      advisor = sessions.find((s) => s.user.email === 'qa.meta.asesor@hgs.test')
    assert.ok(manager && advisor)
    for (const channel of ['messenger', 'instagram', 'whatsapp']) {
      const contact = crypto.randomUUID(),
        conversation = crypto.randomUUID()
      contacts.push(contact)
      conversations.push({ id: conversation, contact, channel })
      const c = await fixture.connect()
      try {
        await c.query('BEGIN')
        await c.query("SELECT set_config('app.history_import','true',true)")
        await c.query(
          "INSERT INTO public.contacts(id,tenant_id,provider_contact_id,display_name,preferred_language,consent_state) VALUES($1,$2,$3,'APX-G03 temporary file test','unknown','unknown')",
          [contact, dealer, prefix + ':' + channel],
        )
        await c.query(
          "INSERT INTO public.conversations(id,tenant_id,contact_id,provider_conversation_id,channel,owner,state,assigned_user_id,history_imported) VALUES($1,$2,$3,$4,$5,'qa','open',$6,true)",
          [conversation, dealer, contact, prefix + ':' + channel, channel, manager.user.id],
        )
        await c.query('COMMIT')
      } catch (error) {
        await c.query('ROLLBACK')
        throw error
      } finally {
        c.release()
      }
    }
    graph = http.createServer((req, res) => {
      const chunks = []
      req.on('data', (b) => chunks.push(b))
      req.on('end', () => {
        const body = Buffer.concat(chunks),
          url = new URL(req.url, 'http://127.0.0.1')
        assert.equal(url.searchParams.has('access_token'), false)
        assert.match(req.headers.authorization, /^Bearer local-/)
        if (url.pathname.endsWith('/media') || url.pathname.endsWith('/message_attachments')) {
          uploads++
          assert.ok(body.includes(bytes.image) || body.includes(bytes.audio))
          if (url.pathname.includes('page') && body.toString().includes('instagram'))
            assert.ok(body.toString().includes('platform'))
          res.writeHead(uploadMode === 'ok' ? 200 : 503, { 'content-type': 'application/json' })
          res.end(
            JSON.stringify(
              url.pathname.endsWith('/media')
                ? { id: 'upload-' + uploads }
                : { attachment_id: 'upload-' + uploads },
            ),
          )
        } else {
          sends++
          const json = JSON.parse(body.toString())
          sent.push({ path: url.pathname, body: json })
          if (sendMode === 'uncertain') {
            req.socket.destroy()
            return
          }
          res.writeHead(200, { 'content-type': 'application/json' })
          res.end(
            JSON.stringify({
              message_id: prefix + '-mid-' + sends,
              messages: [{ id: prefix + '-mid-' + sends }],
            }),
          )
        }
      })
    })
    await new Promise((resolve) => graph.listen(0, '127.0.0.1', resolve))
    const provider = new MetaOutboundMessageProvider(
      {
        getForTenant: async (tenant) =>
          tenant === dealer
            ? {
                healthState: 'healthy',
                pageId: prefix + '-page',
                instagramBusinessId: prefix + '-ig',
                whatsappPhoneNumberId: prefix + '-phone',
                pageAccessToken: 'local-page-token',
                whatsappAccessToken: 'local-wa-token',
                grantedScopes: [
                  'pages_messaging',
                  'instagram_manage_messages',
                  'whatsapp_business_messaging',
                ],
              }
            : undefined,
        updateHealthState: async () => {},
      },
      new MetaGraphApiClient('http://127.0.0.1:' + graph.address().port, 'v27.0'),
    )
    const repository = new ConversationMediaRepository(runtime)
    const reader = new ArchivedConversationAttachmentReader(repository, {
      read: async (tenant, account, attachment) => {
        assert.equal(tenant, dealer)
        if (!String(account).startsWith(prefix) || !sourceAvailable)
          throw new Error('Source expired')
        sourceReads++
        return bytes[attachment.kind]
      },
    })
    const app = express()
    app.use(express.json({ limit: '16kb' }))
    app.use(
      '/auth',
      require('./dist/features/contacts/presentation/http/contacts.routes').createContactsRouter(
        runtime,
        {
          send: (input) => provider.send({ ...input, semanticHash: 'qa:' + input.clientMessageId }),
        },
        reader,
      ),
    )
    server = app.listen(0, '127.0.0.1')
    await new Promise((resolve) => server.once('listening', resolve))
    const base = 'http://127.0.0.1:' + server.address().port
    const rawUpload = async (
      cv,
      id,
      data = bytes.image,
      type = 'image/png',
      token = manager.token,
      tenant = dealer,
    ) =>
      fetch(
        base +
          '/auth/conversations/' +
          cv.id +
          '/attachments?' +
          new URLSearchParams({
            dealerId: tenant,
            uploadId: id,
            filename: type.startsWith('image/') ? 'imagen ñ.png' : 'audio.ogg',
          }),
        {
          method: 'POST',
          headers: {
            'content-type': 'application/octet-stream',
            'x-media-type': type,
            ...(token ? { cookie: 'bdc_os_session=' + token } : {}),
          },
          body: data,
        },
      )
    const post = async (cv, id, attachmentId) =>
      fetch(base + '/auth/conversations/' + cv.id + '/messages?dealerId=' + dealer, {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: 'bdc_os_session=' + manager.token },
        body: JSON.stringify({ clientMessageId: id, content: '', attachmentId }),
      })
    const get = async (cv, message, index = 0, token = manager.token, tenant = dealer) =>
      fetch(
        base +
          '/auth/contacts/' +
          cv.contact +
          '/messages/' +
          message +
          '/attachments/' +
          index +
          '?dealerId=' +
          tenant,
        { headers: { cookie: 'bdc_os_session=' + token } },
      )
    const first = conversations[0]
    assert.equal(
      (await rawUpload(first, crypto.randomUUID(), bytes.image, 'image/png', '')).status,
      401,
    )
    assert.equal(
      (await rawUpload(first, crypto.randomUUID(), bytes.image, 'image/png', advisor.token)).status,
      404,
    )
    assert.equal(
      (await rawUpload(first, crypto.randomUUID(), bytes.image, 'image/png', manager.token, other))
        .status,
      403,
    )
    assert.equal(
      (await rawUpload(first, crypto.randomUUID(), Buffer.from('<script/>'), 'image/png')).status,
      422,
    )
    const tooLarge = Buffer.alloc(5 * 1024 * 1024 + 1)
    bytes.image.copy(tooLarge)
    assert.equal((await rawUpload(first, crypto.randomUUID(), tooLarge)).status, 422)
    const max = Buffer.alloc(10 * 1024 * 1024 + 1)
    assert.equal((await rawUpload(first, crypto.randomUUID(), max)).status, 413)
    for (const cv of conversations)
      for (const kind of ['image', 'audio']) {
        const uploadId = crypto.randomUUID(),
          id = crypto.randomUUID(),
          type = kind === 'image' ? 'image/png' : 'audio/ogg'
        const uploaded = await rawUpload(cv, uploadId, bytes[kind], type)
        assert.equal(uploaded.status, 201)
        const stored = (await uploaded.json()).attachment
        assert.equal(stored.sha256, crypto.createHash('sha256').update(bytes[kind]).digest('hex'))
        assert.equal((await rawUpload(cv, uploadId, bytes[kind], type)).status, 201)
        const changed = Buffer.concat([bytes[kind], Buffer.from('changed')])
        assert.equal((await rawUpload(cv, uploadId, changed, type)).status, 409)
        const before = sends,
          res = await post(cv, id, uploadId)
        assert.equal(res.status, 201)
        const message = (await res.json()).message
        const duplicate = await post(cv, id, uploadId)
        assert.equal(duplicate.status, 200)
        assert.equal(sends, before + 1)
        assert.equal((await post(cv, crypto.randomUUID(), uploadId)).status, 409)
        const download = await get(cv, message.id)
        assert.equal(download.status, 200)
        assert.deepEqual(Buffer.from(await download.arrayBuffer()), bytes[kind])
        assert.match(download.headers.get('content-disposition'), /attachment/)
        assert.equal(download.headers.get('cache-control'), 'private, no-store')
        assert.equal((await get(cv, message.id, 0, advisor.token)).status, 404)
        assert.equal((await get(cv, message.id, 0, manager.token, other)).status, 403)
        // Re-create service/repository objects after the source is unavailable; bytes remain in PostgreSQL.
        const cold = new ArchivedConversationAttachmentReader(
          new ConversationMediaRepository(runtime),
          {
            read: async () => {
              throw new Error('No provider connection')
            },
          },
        )
        assert.deepEqual(
          await cold.read(dealer, 'revoked', { kind }, { messageId: message.id, index: 0 }),
          bytes[kind],
        )
      }
    assert.equal(uploads, 6)
    assert.equal(sends, 6)
    assert.equal(sent.filter((r) => r.body.messaging_product === 'whatsapp').length, 2)
    assert.equal(
      sent.every((r) => r.body.text === undefined),
      true,
    )
    // A file uploaded in another conversation cannot be sent here.
    const foreignId = crypto.randomUUID()
    assert.equal((await rawUpload(conversations[1], foreignId)).status, 201)
    assert.equal((await post(first, crypto.randomUUID(), foreignId)).status, 404)
    // Upload failure has no send; retry reuses the local message and file.
    const retryFile = crypto.randomUUID(),
      retryId = crypto.randomUUID()
    await rawUpload(first, retryFile)
    uploadMode = 'reject'
    const beforeFailure = sends
    const rejected = await post(first, retryId, retryFile)
    assert.equal(rejected.status, 502)
    assert.equal((await rejected.json()).message.status, 'failed')
    assert.equal(sends, beforeFailure)
    uploadMode = 'ok'
    assert.equal((await post(first, retryId, retryFile)).status, 201)
    assert.equal(sends, beforeFailure + 1)
    // Missing send response blocks a replay instead of uploading/sending a second message.
    const unknownFile = crypto.randomUUID(),
      unknownId = crypto.randomUUID()
    await rawUpload(first, unknownFile)
    sendMode = 'uncertain'
    const uncertain = await post(first, unknownId, unknownFile)
    assert.equal(uncertain.status, 502)
    const uncertainMessage = (await uncertain.json()).message
    assert.equal(uncertainMessage.status, 'uncertain')
    const afterUnknown = sends
    assert.equal((await post(first, unknownId, unknownFile)).status, 409)
    assert.equal(sends, afterUnknown)
    sendMode = 'ok'
    // Inbound archive: the durable worker retries a missing source and stores it when available.
    const incoming = crypto.randomUUID()
    const client = await fixture.connect()
    try {
      await client.query('BEGIN')
      await client.query("SELECT set_config('app.history_import','true',true)")
      await client.query(
        "INSERT INTO public.messages(id,tenant_id,conversation_id,external_id,direction,sender_type,content,status,provider_account_id,provider_attachments) VALUES($1,$2,$3,$4,'inbound','client','Archivo temporal QA','received',$5,$6::jsonb)",
        [
          incoming,
          dealer,
          first.id,
          prefix + ':incoming',
          prefix + '-page',
          JSON.stringify([
            { kind: 'image', url: 'https://expired.invalid/image', filename: 'permanent.png' },
          ]),
        ],
      )
      await client.query('COMMIT')
    } finally {
      client.release()
    }
    const worker = new ConversationMediaArchiveWorker(repository, reader)
    sourceAvailable = false
    for (let i = 0; i < 5; i++) await worker.tick()
    let job = (
      await fixture.query(
        'SELECT state,attempts FROM public.conversation_media_archive_jobs WHERE message_id=$1',
        [incoming],
      )
    ).rows[0]
    assert.equal(job.state, 'failed')
    assert.ok(job.attempts > 0)
    sourceAvailable = true
    await fixture.query(
      'UPDATE public.conversation_media_archive_jobs SET next_attempt_at=now(),lease_until=NULL WHERE message_id=$1',
      [incoming],
    )
    for (let i = 0; i < 5; i++) await worker.tick()
    job = (
      await fixture.query(
        'SELECT state FROM public.conversation_media_archive_jobs WHERE message_id=$1',
        [incoming],
      )
    ).rows[0]
    assert.equal(job.state, 'stored')
    sourceAvailable = false
    const afterExpiry = await get(first, incoming)
    assert.equal(afterExpiry.status, 200)
    assert.deepEqual(Buffer.from(await afterExpiry.arrayBuffer()), bytes.image)
    assert.equal(sourceReads, 1)
    await fixture.query('UPDATE public.conversations SET assigned_user_id=$2 WHERE id=$1', [
      first.id,
      advisor.user.id,
    ])
    assert.equal((await get(first, incoming, 0, advisor.token)).status, 200)
    assert.equal(
      Number(
        (await runtime.query('SELECT count(*) FROM public.conversation_media_files')).rows[0].count,
      ),
      0,
    )
    console.log(
      JSON.stringify({
        passed: true,
        channels: 3,
        kinds: 2,
        externalSends: 0,
        checks: [
          'real_multipart_upload_contract',
          'six_attachment_sends_local_Graph',
          'file_and_request_idempotency',
          'wrong_conversation_404',
          'upload_rejection_retry',
          'uncertain_send_no_replay',
          'worker_retry_to_stored',
          'download_after_source_expiry',
          'fresh_repository_download',
          'sha256_integrity',
          'upload_limits_and_types',
          'tenant_and_advisor_isolation',
          'runtime_RLS',
        ],
      }),
    )
  } finally {
    if (server) await new Promise((resolve) => server.close(resolve))
    if (graph) await new Promise((resolve) => graph.close(resolve))
    try {
      const ids = conversations.map((c) => c.id)
      const messageIds = (
        await fixture.query(
          'SELECT id FROM public.messages WHERE tenant_id=$1 AND conversation_id=ANY($2::uuid[])',
          [dealer, ids],
        )
      ).rows.map((r) => r.id)
      await fixture.query(
        'DELETE FROM public.automation_event_outbox WHERE tenant_id=$1 AND entity_id=ANY($2::uuid[])',
        [dealer, [...ids, ...contacts, ...messageIds]],
      )
      // Audit events remain append-only, including test sends; never disable or bypass the audit trigger.
      await fixture.query(
        'DELETE FROM public.conversation_media_files WHERE tenant_id=$1 AND conversation_id=ANY($2::uuid[])',
        [dealer, ids],
      )
      await fixture.query(
        'DELETE FROM public.messages WHERE tenant_id=$1 AND conversation_id=ANY($2::uuid[])',
        [dealer, ids],
      )
      await fixture.query(
        'DELETE FROM public.conversations WHERE tenant_id=$1 AND id=ANY($2::uuid[])',
        [dealer, ids],
      )
      await fixture.query('DELETE FROM public.contacts WHERE tenant_id=$1 AND id=ANY($2::uuid[])', [
        dealer,
        contacts,
      ])
    } finally {
      for (const session of sessions)
        await fixture.query('DELETE FROM public.app_sessions WHERE user_id=$1 AND token_hash=$2', [
          session.user.id,
          session.hash,
        ])
      await runtime.end()
      await fixture.end()
    }
  }
})().catch((error) => {
  console.error(error.stack)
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
  { encoding: 'utf8', maxBuffer: 2 * 1024 * 1024 },
)
fs.writeFileSync(
  'output/evidence/apx-g03-media-integracion-local-2026-12-29.json',
  JSON.stringify(JSON.parse(output), null, 2),
)
process.stdout.write(output)
