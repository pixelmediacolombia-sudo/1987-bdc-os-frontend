const { database } = require('./apx-g05-qa-fixture.cjs')

async function seed(checkOnly) {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const pool =
    require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool()
  const client = await pool.connect()
  const dealer = '240cfecd-e850-47e6-b426-c15910375bb9'
  const id = (number) => `30800000-0000-4000-8000-${String(number).padStart(12, '0')}`
  try {
    await client.query('BEGIN')
    await client.query(
      "SELECT set_config('app.tenant_id',$1,true),set_config('app.history_import','true',true)",
      [dealer],
    )
    const memberships = (
      await client.query(
        `SELECT u.id::text,u.email,m.tenant_id::text FROM public.app_users u
         JOIN public.user_tenant_memberships m ON m.user_id=u.id
         WHERE u.status='active' AND u.email=ANY($1::text[])`,
        [['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test']],
      )
    ).rows
    if (memberships.length !== 2 || memberships.some((row) => row.tenant_id !== dealer))
      throw new Error('Existing single-dealer QA identities required')
    const advisor = memberships.find((row) => row.email === 'qa.meta.asesor@hgs.test').id
    if (!checkOnly) {
      await client.query(
        `INSERT INTO public.contacts
          (id,tenant_id,provider_contact_id,display_name,preferred_language,consent_state)
         VALUES ($1,$2,'manual:qa-permanent:apx-g08','APX-G08 QA-018 · anuncio B y alternativa','es','unknown')
         ON CONFLICT (id) DO NOTHING`,
        [id(1), dealer],
      )
      await client.query(
        `INSERT INTO public.conversations
          (id,tenant_id,contact_id,provider_conversation_id,channel,assigned_user_id)
         VALUES ($1,$2,$3,'manual:qa-permanent:apx-g08','whatsapp',$4)
         ON CONFLICT (id) DO NOTHING`,
        [id(2), dealer, id(1), advisor],
      )
      for (const [number, content, time] of [
        [3, 'QA sintético: consulta anterior del anuncio A.', '2026-12-29T14:00:00Z'],
        [
          4,
          'QA sintético: vi el anuncio B del VIN 1HGCM82633A004352. Busco una alternativa.',
          '2026-12-30T14:00:00Z',
        ],
      ]) {
        await client.query(
          `INSERT INTO public.messages
            (id,tenant_id,conversation_id,external_id,direction,sender_type,content,status,created_at)
           VALUES ($1,$2,$3,$4,'inbound','client',$5,'received',$6)
           ON CONFLICT (id) DO NOTHING`,
          [id(number), dealer, id(2), `qa-permanent:apx-g08:${number}`, content, time],
        )
        await client.query(
          `INSERT INTO public.marketing_touchpoints
            (id,tenant_id,contact_id,conversation_id,message_id,provider_message_id,
             channel,provenance,ad_id,campaign_id,advertised_vehicle_vin,
             advertised_vehicle_reference,advertised_vehicle_evidence_kind)
           VALUES ($1,$2,$3,$4,$5,$6,'whatsapp','qa_local',$7,'APX-G08 QA · campaña',
             $8,$9,'qa') ON CONFLICT (id) DO NOTHING`,
          [
            id(number + 10),
            dealer,
            id(1),
            id(2),
            id(number),
            `qa-permanent:apx-g08:${number}`,
            `APX-G08 QA · anuncio ${number === 3 ? 'A' : 'B'}`,
            number === 3 ? '1HGCM82633A004350' : '1HGCM82633A004352',
            `fixture:apx-g08:ad-${number === 3 ? 'A' : 'B'}`,
          ],
        )
      }
      for (const [number, title, status, error] of [
        [5, 'APX-G08 QA-018 · alternativa al anuncio B', 'compared', null],
        [6, 'APX-G08 QA · resultado incierto', 'failed', 'delivery_outcome_unknown'],
        [7, 'APX-G08 QA · acuse sintético', 'sent', null],
      ]) {
        await client.query(
          `INSERT INTO public.opportunities
            (id,tenant_id,contact_id,title,contact_name,stage,assigned_user_id)
           VALUES ($1,$2,$3,$4,'APX-G08 QA-018','working',$5)
           ON CONFLICT (id) DO NOTHING`,
          [id(number), dealer, id(1), title, advisor],
        )
        await client.query(
          `INSERT INTO public.commercial_signal_ledger
            (id,tenant_id,opportunity_id,contact_id,source_message_id,touchpoint_id,
             status,reason_code,rule_version,channel,emitter,route_version,delivery_error,
             provider_ack_id,delivered_at,compared_at)
           VALUES ($1,$2,$3,$4,$5,$6,$7,'apx_g08_qa','commercial_signal_v1',
             'whatsapp','hgs_direct',1,$8,$9,$10,$11)
           ON CONFLICT (id) DO NOTHING`,
          [
            id(number + 20),
            dealer,
            id(number),
            id(1),
            id(4),
            id(14),
            status,
            error,
            status === 'sent' ? 'APX-G08-QA-ACK-NO-REAL' : null,
            status === 'sent' ? '2026-12-30T14:30:00Z' : null,
            `2026-12-30T14:${String(40 - number).padStart(2, '0')}:00Z`,
          ],
        )
      }
      for (const [number, title, vin] of [
        [8, 'APX-G08 QA · solo llegada', '1HGCM82633A004352'],
        [9, 'APX-G08 QA · alternativa con folio sintético', '1HGCM82633A004353'],
      ]) {
        await client.query(
          `INSERT INTO public.appointments
            (id,tenant_id,contact_id,opportunity_id,assigned_user_id,title,starts_at,ends_at,status,vehicle_vin)
           VALUES ($1,$2,$3,$4,$5,$6,'2026-12-30T16:00:00Z','2026-12-30T16:30:00Z','completed',$7)
           ON CONFLICT (id) DO NOTHING`,
          [id(number), dealer, id(1), id(5), advisor, title, vin],
        )
        await client.query(
          `INSERT INTO public.appointment_evidence
            (appointment_id,tenant_id,arrival_at,arrival_source,arrival_reference,sale_at,sale_source,sale_folio)
           VALUES ($1,$2,'2026-12-30T16:00:00Z','qa_import','fixture:apx-g08',
             $3,$4,$5) ON CONFLICT (appointment_id) DO NOTHING`,
          [
            id(number),
            dealer,
            number === 9 ? '2026-12-30T17:00:00Z' : null,
            number === 9 ? 'qa_import' : null,
            number === 9 ? 'APX-G08-QA-FOLIO-SINTETICO' : null,
          ],
        )
      }
    }
    const counts = (
      await client.query(
        `SELECT
          (SELECT count(*)::int FROM public.commercial_signal_ledger WHERE tenant_id=$1 AND id=ANY($2::uuid[])) AS signals,
          (SELECT count(*)::int FROM public.appointments WHERE tenant_id=$1 AND id=ANY($3::uuid[])) AS appointments,
          (SELECT count(*)::int FROM public.appointments WHERE tenant_id=$1 AND id=ANY($3::uuid[]) AND reminder_at IS NOT NULL) AS reminders`,
        [dealer, [id(25), id(26), id(27)], [id(8), id(9)]],
      )
    ).rows[0]
    if (counts.signals !== 3 || counts.appointments !== 2 || counts.reminders !== 0)
      throw new Error('APX-G08 QA demonstration is incomplete or has reminders')
    await client.query('COMMIT')
    console.log(JSON.stringify({ dealer, conversationId: id(2), ...counts, externalSends: 0 }))
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
    await pool.end()
  }
}

if (require.main === module) {
  process.stdout.write(
    database(`(${seed.toString()})(${process.argv.includes('--check')}).catch((error) => {
      console.error(error.message)
      process.exit(1)
    })`),
  )
}

module.exports = { seed }
