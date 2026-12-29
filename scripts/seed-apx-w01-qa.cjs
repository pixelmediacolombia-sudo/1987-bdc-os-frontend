// Local, idempotent review data. Never resets or deletes an existing QA record.
const { execFileSync } = require('node:child_process')
const ids = {
  contact: 'f038ddc3-30e2-46a9-925e-801600ad1e20',
  conversation: 'f038ddc3-30e2-46a9-925e-801600ad1e21',
  advisorOpportunity: 'f038ddc3-30e2-46a9-925e-801600ad1e22',
  managerOpportunity: 'f038ddc3-30e2-46a9-925e-801600ad1e23',
  advisorVisit: 'f038ddc3-30e2-46a9-925e-801600ad1e24',
  managerVisit: 'f038ddc3-30e2-46a9-925e-801600ad1e25',
  rescheduledVisit: 'f038ddc3-30e2-46a9-925e-801600ad1e26',
}
const readOnly = process.argv.includes('--check')
const script = `;(async () => {
  const p =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const c = await p.connect()
  const ids = ${JSON.stringify(ids)}
  try {
    await c.query('BEGIN')
    await c.query("SELECT pg_advisory_xact_lock(hashtext('hgs-apx-w01-permanent-qa'))")
    const emails = ['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test']
    const users = (
      await c.query(
        "SELECT u.id::text,u.email,m.tenant_id::text,m.role FROM public.app_users u JOIN public.user_tenant_memberships m ON m.user_id=u.id WHERE u.email=ANY($1::text[]) AND u.status='active'",
        [emails],
      )
    ).rows
    const manager = users.find((u) => u.email === emails[0]),
      advisor = users.find((u) => u.email === emails[1])
    if (
      users.length !== 2 ||
      !manager ||
      !advisor ||
      manager.role !== 'manager' ||
      advisor.role !== 'advisor' ||
      manager.tenant_id !== advisor.tenant_id ||
      manager.tenant_id !== '240cfecd-e850-47e6-b426-c15910375bb9'
    )
      throw new Error('Permanent QA identities must keep their single demo dealer and roles.')
    const dealer = manager.tenant_id
    const existing = (
      await c.query('SELECT tenant_id::text,provider_contact_id FROM public.contacts WHERE id=$1', [
        ids.contact,
      ])
    ).rows[0]
    if (
      existing &&
      (existing.tenant_id !== dealer ||
        existing.provider_contact_id !== 'manual:qa-permanent:apx-w01')
    )
      throw new Error('The permanent QA contact ID is already used by another record.')
    if (!${readOnly}) {
      await c.query(
        "INSERT INTO public.contacts (id,tenant_id,provider_contact_id,display_name,preferred_language,consent_state) VALUES ($1,$2,'manual:qa-permanent:apx-w01','APX-W01 QA-018 · caso móvil','es','unknown') ON CONFLICT (id) DO NOTHING",
        [ids.contact, dealer],
      )
      await c.query(
        "INSERT INTO public.conversations (id,tenant_id,contact_id,provider_conversation_id,channel,assigned_user_id) VALUES ($1,$2,$3,'qa-permanent:apx-w01','whatsapp',$4) ON CONFLICT (id) DO NOTHING",
        [ids.conversation, dealer, ids.contact, advisor.id],
      )
      for (let i = 0; i < 38; i++) {
        const id = 'b2c07b5e-1be2-4e97-ae42-' + String(i + 1).padStart(12, '0')
        await c.query(
          "INSERT INTO public.messages (id,tenant_id,conversation_id,external_id,direction,sender_type,content,status,created_at) VALUES ($1,$2,$3,$4,'inbound','client',$5,'received',now()-($6::text||' minutes')::interval) ON CONFLICT (id) DO NOTHING",
          [
            id,
            dealer,
            ids.conversation,
            'qa-permanent:apx-w01:message:' + i,
            'QA-018 · mensaje ' +
              (i + 1) +
              ' · Busco una unidad disponible para visitar el dealer. Demostración permanente responsive, sin envío a proveedores.',
            50 - i,
          ],
        )
      }
      for (const [id, title, owner] of [
        [ids.advisorOpportunity, 'APX-W01 QA · visita del asesor', advisor.id],
        [ids.managerOpportunity, 'APX-W01 QA · gestión de visita', manager.id],
      ]) {
        await c.query(
          "INSERT INTO public.opportunities (id,tenant_id,contact_id,title,contact_name,stage,assigned_user_id) VALUES ($1,$2,$3,$4,'APX-W01 QA-018 · caso móvil','working',$5) ON CONFLICT (id) DO NOTHING",
          [id, dealer, ids.contact, title, owner],
        )
      }
      for (const [id, title, owner, opportunity, time, status, vin] of [
        [
          ids.advisorVisit,
          'APX-W01 QA · visita con VIN',
          advisor.id,
          ids.advisorOpportunity,
          '16:00',
          'completed',
          '1HGCM82633A004352',
        ],
        [
          ids.managerVisit,
          'APX-W01 QA · cita privada del gestor',
          manager.id,
          ids.managerOpportunity,
          '16:00',
          'completed',
          null,
        ],
        [
          ids.rescheduledVisit,
          'APX-W01 QA · cita móvil reprogramada',
          advisor.id,
          ids.advisorOpportunity,
          '17:30',
          'scheduled',
          null,
        ],
      ]) {
        await c.query(
          "INSERT INTO public.appointments (id,tenant_id,contact_id,opportunity_id,assigned_user_id,title,starts_at,ends_at,status,vehicle_vin) VALUES ($1,$2,$3,$4,$5,$6,(((now() AT TIME ZONE 'America/Bogota')::date+$7::time) AT TIME ZONE 'America/Bogota'),(((now() AT TIME ZONE 'America/Bogota')::date+$7::time+interval '30 minutes') AT TIME ZONE 'America/Bogota'),$8,$9) ON CONFLICT (id) DO NOTHING",
          [id, dealer, ids.contact, opportunity, owner, title, time, status, vin],
        )
      }
      await c.query(
        "INSERT INTO public.appointment_evidence (appointment_id,tenant_id,arrival_at,arrival_source,sale_at,sale_source,sale_folio) VALUES ($1,$2,now(),'manual',now(),'manual','QA-APX-W01-FOLIO-PENDIENTE') ON CONFLICT (appointment_id) DO NOTHING",
        [ids.advisorVisit, dealer],
      )
    }
    const contact = (
      await c.query(
        'SELECT id::text,display_name FROM public.contacts WHERE id=$1 AND tenant_id=$2',
        [ids.contact, dealer],
      )
    ).rows[0]
    const conversations = (
      await c.query(
        'SELECT id::text,assigned_user_id::text FROM public.conversations WHERE id=$1 AND tenant_id=$2',
        [ids.conversation, dealer],
      )
    ).rows
    const messages = Number(
      (
        await c.query(
          'SELECT count(*)::int AS total FROM public.messages WHERE conversation_id=$1 AND tenant_id=$2',
          [ids.conversation, dealer],
        )
      ).rows[0].total,
    )
    const opportunities = (
      await c.query(
        'SELECT id::text,title,assigned_user_id::text FROM public.opportunities WHERE id=ANY($1::uuid[]) AND tenant_id=$2 ORDER BY id',
        [[ids.advisorOpportunity, ids.managerOpportunity], dealer],
      )
    ).rows
    const appointments = (
      await c.query(
        "SELECT id::text,title,status,assigned_user_id::text,to_char(starts_at AT TIME ZONE 'America/Bogota','YYYY-MM-DD') AS day,starts_at,ends_at FROM public.appointments WHERE id=ANY($1::uuid[]) AND tenant_id=$2 ORDER BY id",
        [[ids.advisorVisit, ids.managerVisit, ids.rescheduledVisit], dealer],
      )
    ).rows
    if (
      !contact ||
      conversations.length !== 1 ||
      messages < 38 ||
      opportunities.length !== 2 ||
      appointments.length !== 3
    )
      throw new Error('The permanent APX-W01 demonstration is incomplete.')
    await c.query('COMMIT')
    console.log(
      JSON.stringify({
        dealerId: dealer,
        contactId: contact.id,
        contactName: contact.display_name,
        conversationId: ids.conversation,
        messages,
        opportunities,
        appointments,
        users: users.map((u) => ({ email: u.email, role: u.role })),
        ids,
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
