const { execFileSync } = require('node:child_process')

// Additive, local-only demo. Existing QA accounts, memberships and cases are never updated.
const script = `;(async () => {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const client = await p.connect()
  try {
    const dealer = '240cfecd-e850-47e6-b426-c15910375bb9'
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
    if (!advisor) throw new Error('Permanent QA advisor required')
    const demos = []
    for (const [channel, label] of [
      ['messenger', 'Messenger'],
      ['instagram', 'Instagram'],
      ['whatsapp', 'WhatsApp'],
    ]) {
      const provider = 'manual:qa-apx-g03:' + channel
      let contact = (
        await client.query(
          "INSERT INTO public.contacts(tenant_id,provider_contact_id,display_name,preferred_language,consent_state) VALUES($1,$2,$3,'unknown','unknown') ON CONFLICT(tenant_id,provider_contact_id) DO NOTHING RETURNING id",
          [dealer, provider, 'APX-G03 QA · ' + label],
        )
      ).rows[0]
      if (!contact)
        contact = (
          await client.query(
            'SELECT id FROM public.contacts WHERE tenant_id=$1 AND provider_contact_id=$2',
            [dealer, provider],
          )
        ).rows[0]
      const identity = 'qa-permanent:apx-g03:' + channel
      let cv = (
        await client.query(
          "INSERT INTO public.conversations(tenant_id,contact_id,provider_conversation_id,channel,owner,state,last_activity,assigned_user_id,history_imported) VALUES($1,$2,$3,$4,'qa','paused',now(),$5,true) ON CONFLICT(tenant_id,provider_conversation_id) WHERE provider_conversation_id IS NOT NULL DO NOTHING RETURNING id",
          [dealer, contact.id, identity, channel, advisor.id],
        )
      ).rows[0]
      if (!cv)
        cv = (
          await client.query(
            'SELECT id FROM public.conversations WHERE tenant_id=$1 AND provider_conversation_id=$2',
            [dealer, identity],
          )
        ).rows[0]
      const rows = [
        {
          key: 'literal',
          direction: 'inbound',
          content:
            '  Original English / Español\\nAPX-G03 QA: historial de ejemplo, sin mensajes externos.  ',
        },
        {
          key: 'media',
          direction: 'inbound',
          content:
            'Adjuntos QA: imagen y audio de referencia. La descarga real requiere un activo conectado y un archivo vigente.',
          attachments: [
            {
              kind: 'image',
              providerMediaId: 'qa-image-reference',
              mimeType: 'image/jpeg',
              filename: 'referencia-qa.jpg',
            },
            {
              kind: 'audio',
              providerMediaId: 'qa-audio-reference',
              mimeType: 'audio/ogg',
              filename: 'referencia-qa.ogg',
            },
          ],
        },
        ...['sent', 'delivered', 'read', 'failed'].map((status) => ({
          key: status,
          direction: 'outbound',
          content: 'Ejemplo QA local · ' + status + ' · sin envío externo.',
          delivery: status,
        })),
      ]
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i]
        await client.query(
          "INSERT INTO public.messages(tenant_id,conversation_id,external_id,direction,sender_type,content,status,created_at,provider_account_id,provider_attachments,delivery_status,delivery_at,delivery_source) SELECT $1,$2,$3,$4,$5,$6,'received',$7,$8,$9::jsonb,$10,$7,$11 WHERE NOT EXISTS(SELECT 1 FROM public.messages WHERE tenant_id=$1 AND conversation_id=$2 AND external_id=$3)",
          [
            dealer,
            cv.id,
            identity + ':' + row.key,
            row.direction,
            row.direction === 'inbound' ? 'client' : 'staff',
            row.content,
            new Date(Date.UTC(2026, 11, 29, 12, i)),
            'qa-local:' + channel,
            JSON.stringify(row.attachments || []),
            row.delivery || null,
            row.delivery ? 'local_qa' : null,
          ],
        )
      }
      demos.push({ channel, label, contactId: contact.id, conversationId: cv.id })
    }
    await client.query('COMMIT')
    console.log(JSON.stringify({ dealerId: dealer, demos, externalSends: 0 }))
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
