const { execFileSync } = require('node:child_process')
const image =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lRkAAAAASUVORK5CYII='
// A short silent Opus fixture, generated locally; no recording or third-party media is used.
const audio = execFileSync(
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
  const crypto = require('node:crypto'),
    p =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    client = await p.connect()
  try {
    const dealer = '240cfecd-e850-47e6-b426-c15910375bb9',
      identity = 'qa-permanent:apx-g03:stored-files'
    await client.query('BEGIN')
    await client.query(
      "SELECT set_config('app.tenant_id',$1,true),set_config('app.history_import','true',true)",
      [dealer],
    )
    const advisor = (
      await client.query(
        "SELECT u.id FROM public.app_users u JOIN public.user_tenant_memberships m ON m.user_id=u.id WHERE u.email='qa.meta.asesor@hgs.test' AND m.tenant_id=$1",
        [dealer],
      )
    ).rows[0]
    if (!advisor) throw new Error('Existing permanent QA advisor required')
    let contact = (
      await client.query(
        "INSERT INTO public.contacts(tenant_id,provider_contact_id,display_name,preferred_language,consent_state) VALUES($1,$2,'APX-G03 QA · archivos conservados','unknown','unknown') ON CONFLICT(tenant_id,provider_contact_id) DO NOTHING RETURNING id",
        [dealer, identity],
      )
    ).rows[0]
    if (!contact)
      contact = (
        await client.query(
          'SELECT id FROM public.contacts WHERE tenant_id=$1 AND provider_contact_id=$2',
          [dealer, identity],
        )
      ).rows[0]
    let conversation = (
      await client.query(
        "INSERT INTO public.conversations(tenant_id,contact_id,provider_conversation_id,channel,owner,state,last_activity,assigned_user_id,history_imported) VALUES($1,$2,$3,'whatsapp','qa','open',now(),$4,true) ON CONFLICT(tenant_id,provider_conversation_id) WHERE provider_conversation_id IS NOT NULL DO NOTHING RETURNING id",
        [dealer, contact.id, identity, advisor.id],
      )
    ).rows[0]
    if (!conversation)
      conversation = (
        await client.query(
          'SELECT id FROM public.conversations WHERE tenant_id=$1 AND provider_conversation_id=$2',
          [dealer, identity],
        )
      ).rows[0]
    const files = []
    for (const [kind, base64, mime, filename] of [
      ['image', '${image}', 'image/png', 'imagen-QA.png'],
      ['audio', '${audio}', 'audio/ogg', 'silencio-QA.ogg'],
    ]) {
      const bytes = Buffer.from(base64, 'base64'),
        fileId = crypto.randomUUID()
      const added = (
        await client.query(
          "INSERT INTO public.messages(tenant_id,conversation_id,external_id,direction,sender_type,content,status,created_at,provider_account_id,provider_attachments) SELECT $1,$2,$3,'inbound','client',$4,'received',$5,'qa-local:stored-files',$6::jsonb WHERE NOT EXISTS(SELECT 1 FROM public.messages WHERE tenant_id=$1 AND conversation_id=$2 AND external_id=$3) RETURNING id",
          [
            dealer,
            conversation.id,
            identity + ':' + kind,
            'Archivo QA local conservado en HGS · ' + filename + ' · sin envío externo.',
            new Date(Date.UTC(2026, 11, 29, 13, kind === 'image' ? 0 : 1)),
            JSON.stringify([
              { kind, mimeType: mime, filename, archiveId: fileId, size: bytes.length },
            ]),
          ],
        )
      ).rows[0]
      if (added)
        await client.query(
          "INSERT INTO public.conversation_media_files(id,tenant_id,conversation_id,message_id,attachment_index,origin,kind,mime_type,filename,byte_length,sha256,data) VALUES($1,$2,$3,$4,0,'inbound',$5,$6,$7,$8,$9,$10)",
          [
            fileId,
            dealer,
            conversation.id,
            added.id,
            kind,
            mime,
            filename,
            bytes.length,
            crypto.createHash('sha256').update(bytes).digest('hex'),
            bytes,
          ],
        )
      const stored = (
        await client.query(
          'SELECT f.message_id::text AS message_id,f.filename,f.sha256,f.byte_length FROM public.conversation_media_files f JOIN public.messages m ON m.id=f.message_id AND m.tenant_id=f.tenant_id WHERE f.tenant_id=$1 AND m.external_id=$2',
          [dealer, identity + ':' + kind],
        )
      ).rows[0]
      if (!stored)
        throw new Error('A permanent stored QA file was removed; existing data was preserved')
      files.push({
        kind,
        messageId: stored.message_id,
        filename: stored.filename,
        sha256: stored.sha256,
        size: stored.byte_length,
      })
    }
    await client.query('COMMIT')
    console.log(
      JSON.stringify({
        dealerId: dealer,
        contactId: contact.id,
        conversationId: conversation.id,
        files,
        externalSends: 0,
      }),
    )
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
    await p.end()
  }
})().catch((error) => {
  console.error(error.message)
  process.exit(1)
})
`
process.stdout.write(
  execFileSync(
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
  ),
)
