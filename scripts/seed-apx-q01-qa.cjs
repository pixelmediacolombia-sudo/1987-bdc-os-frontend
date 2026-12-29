// Permanent local review case. Repeated execution only inserts missing records.
const { execFileSync } = require('node:child_process')
const script = `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const c = await p.connect()
  try {
    await c.query('BEGIN')
    const dealer = '240cfecd-e850-47e6-b426-c15910375bb9',
      contact = 'c43c1ae5-fd8b-4fae-ad08-6cb128315a80',
      conversation = 'c43c1ae5-fd8b-4fae-ad08-6cb128315a81'
    const members = (
      await c.query(
        "SELECT u.id::text,u.email,m.tenant_id::text,m.role FROM public.app_users u JOIN public.user_tenant_memberships m ON m.user_id=u.id WHERE u.email=ANY($1::text[]) AND u.status='active'",
        [['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test']],
      )
    ).rows
    const advisor = members.find(
      (u) => u.email === 'qa.meta.asesor@hgs.test' && u.role === 'advisor',
    )
    if (members.length !== 2 || !advisor || members.some((u) => u.tenant_id !== dealer))
      throw new Error('Reuse the original single-dealer QA accounts.')
    const existing = (
      await c.query('SELECT tenant_id::text,provider_contact_id FROM public.contacts WHERE id=$1', [
        contact,
      ])
    ).rows[0]
    if (
      existing &&
      (existing.tenant_id !== dealer ||
        existing.provider_contact_id !== 'manual:qa-permanent:apx-q01')
    )
      throw new Error('Review contact ID conflict.')
    await c.query(
      "INSERT INTO public.contacts (id,tenant_id,provider_contact_id,display_name,preferred_language,consent_state) VALUES ($1,$2,'manual:qa-permanent:apx-q01','APX-Q01 QA · idiomas','es','unknown') ON CONFLICT (id) DO NOTHING",
      [contact, dealer],
    )
    await c.query(
      "INSERT INTO public.conversations (id,tenant_id,contact_id,provider_conversation_id,channel,assigned_user_id) VALUES ($1,$2,$3,'qa-permanent:apx-q01','whatsapp',$4) ON CONFLICT (id) DO NOTHING",
      [conversation, dealer, contact, advisor.id],
    )
    for (const [index, content] of ['Nuevo', 'Guardar', 'Cancelar', 'Inventario'].entries()) {
      const outbound = index === 2
      await c.query(
        "INSERT INTO public.messages (id,tenant_id,conversation_id,external_id,direction,sender_type,sender_user_id,content,status,created_at) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,now()-interval '20 minutes'+($10::text||' seconds')::interval) ON CONFLICT (id) DO NOTHING",
        [
          'cb8e2553-d9e8-4730-83b9-' + String(index + 1).padStart(12, '0'),
          dealer,
          conversation,
          'qa-permanent:apx-q01:message:' + index,
          outbound ? 'outbound' : 'inbound',
          outbound ? 'agent' : 'client',
          outbound ? advisor.id : null,
          content,
          outbound ? 'failed' : 'received',
          index,
        ],
      )
    }
    const messages = (
      await c.query(
        'SELECT id::text,direction,content,status FROM public.messages WHERE conversation_id=$1 AND tenant_id=$2 ORDER BY created_at,id',
        [conversation, dealer],
      )
    ).rows
    const saved = (
      await c.query('SELECT display_name FROM public.contacts WHERE id=$1 AND tenant_id=$2', [
        contact,
        dealer,
      ])
    ).rows[0]
    if (messages.length < 4 || !saved)
      throw new Error('Permanent language demonstration is incomplete.')
    await c.query('COMMIT')
    console.log(
      JSON.stringify({
        dealerId: dealer,
        contactId: contact,
        conversationId: conversation,
        contactName: saved.display_name,
        messages,
        externalSends: 0,
      }),
    )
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
