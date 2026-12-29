const { execFileSync } = require('node:child_process')
const dealer = '240cfecd-e850-47e6-b426-c15910375bb9'

function database(script) {
  return execFileSync(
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
}

function create(prefix, language = 'es') {
  if (!/^(qa-g05-|qa-permanent:apx-g05:)[a-z0-9:-]+$/.test(prefix))
    throw new Error('Explicit local QA prefix required')
  const data = {
    prefix,
    language,
    dealer,
    label:
      'APX-G05 QA-018 · ' +
      language.toUpperCase() +
      (prefix.startsWith('qa-g05-') ? ' · ' + prefix.slice(-8) : ''),
    agentName:
      'APX-G05 QA · SofIA ' +
      language.toUpperCase() +
      (prefix.startsWith('qa-g05-') ? ' · ' + prefix.slice(-8) : ''),
  }
  return JSON.parse(
    database(`;(async () => {
  if (process.env.NODE_ENV !== 'development') throw new Error('Local QA only')
  const p =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    c = await p.connect(),
    crypto = require('node:crypto'),
    d = ${JSON.stringify(data)}
  try {
    await c.query('BEGIN')
    await c.query(
      "SELECT set_config('app.tenant_id',$1,true),set_config('app.history_import','true',true)",
      [d.dealer],
    )
    const users = (
      await c.query(
        'SELECT u.id::text,u.email,m.role FROM public.app_users u JOIN public.user_tenant_memberships m ON m.user_id=u.id WHERE m.tenant_id=$1 AND u.email=ANY($2::text[])',
        [d.dealer, ['qa.meta.gestor@hgs.test', 'qa.meta.asesor@hgs.test']],
      )
    ).rows
    const manager = users.find((u) => u.role === 'manager'),
      advisor = users.find((u) => u.role === 'advisor')
    if (!manager || !advisor) throw new Error('Existing QA memberships required')
    const existing = (
      await c.query(
        'SELECT id::text FROM public.contacts WHERE tenant_id=$1 AND provider_contact_id=$2',
        [d.dealer, d.prefix + ':contact'],
      )
    ).rows[0]
    let contact = existing
    if (!contact)
      contact = (
        await c.query(
          "INSERT INTO public.contacts(tenant_id,provider_contact_id,display_name,preferred_language,consent_state) VALUES($1,$2,$3,$4,'granted') RETURNING id::text",
          [d.dealer, d.prefix + ':contact', d.label, d.language],
        )
      ).rows[0]
    let cv = (
      await c.query(
        "INSERT INTO public.conversations(tenant_id,contact_id,provider_conversation_id,channel,owner,state,last_activity,assigned_user_id,history_imported) VALUES($1,$2,$3,'whatsapp','qa','open',now(),$4,true) ON CONFLICT(tenant_id,provider_conversation_id) WHERE provider_conversation_id IS NOT NULL DO NOTHING RETURNING id::text",
        [d.dealer, contact.id, d.prefix + ':conversation', advisor.id],
      )
    ).rows[0]
    if (!cv)
      cv = (
        await c.query(
          'SELECT id::text FROM public.conversations WHERE tenant_id=$1 AND provider_conversation_id=$2',
          [d.dealer, d.prefix + ':conversation'],
        )
      ).rows[0]
    const sourceId = d.prefix + ':inventory'
    const vinBase =
      'G05' + crypto.createHash('sha256').update(d.prefix).digest('hex').slice(0, 12).toUpperCase()
    const units = [
      { vin: vinBase + '01', make: 'Toyota', model: 'RAV4', price: 2250000, status: 'sold' },
      { vin: vinBase + '02', make: 'Mazda', model: 'CX-5', price: 2090000, status: 'available' },
      { vin: vinBase + '03', make: 'Honda', model: 'CR-V', price: 2170000, status: 'available' },
    ]
    await c.query(
      "INSERT INTO public.inventory_sources(tenant_id,source_id,state,last_confirmed_at) VALUES($1,$2,'active',now()) ON CONFLICT DO NOTHING",
      [d.dealer, sourceId],
    )
    for (const u of units)
      await c.query(
        "INSERT INTO public.inventory_units(tenant_id,source_id,vin,branch_code,stock_number,year,make,model,condition,price_cents,currency,mileage,status,source_updated_at,content_hash,row_version,confirmed_version,confirmed_at) VALUES($1,$2,$3,'QA',$4,2024,$5,$6,'used',$7,'USD',24000,$8,now(),$9,1,1,now()) ON CONFLICT(tenant_id,vin) DO NOTHING",
        [
          d.dealer,
          sourceId,
          u.vin,
          'APX-G05-' + u.model,
          u.make,
          u.model,
          u.price,
          u.status,
          crypto.createHash('sha256').update(JSON.stringify(u)).digest('hex'),
        ],
      )
    const model = (process.env.OPENAI_CONVERSATION_AGENT_MODELS || 'gpt-6-luna')
      .split(',')[0]
      .trim()
    let agent = (
      await c.query(
        'SELECT id::text FROM public.conversation_agents WHERE tenant_id=$1 AND lower(name)=lower($2)',
        [d.dealer, d.agentName],
      )
    ).rows[0]
    if (!agent)
      agent = (
        await c.query(
          'INSERT INTO public.conversation_agents(tenant_id,name,instructions,model,knowledge_base,enabled,created_by_user_id,updated_by_user_id) VALUES($1,$2,$3,$4,$5,true,$6,$6) RETURNING id::text',
          [
            d.dealer,
            d.agentName,
            'Prepara borradores breves en el idioma del comprador. Sigue la política del dealer. No apruebes financiamiento ni envíes mensajes.',
            '' + model,
            'Caso sintético APX-G05. Inventario y memoria se consultan en HGS, nunca se inventan.',
            manager.id,
          ],
        )
      ).rows[0]
    if (!existing) {
      const body =
        d.language === 'en'
          ? 'I am looking for a Toyota RAV4; I also accept Mazda CX-5 or Honda CR-V; my total budget is USD 22,000; used; down payment USD 2,000'
          : 'Busco Toyota RAV4; acepto Mazda CX-5 y Honda CR-V; presupuesto total USD 22000; usado; inicial USD 2000'
      const messages = [
        d.language === 'en'
          ? 'APX-G05 synthetic QA. I came from ad B. No external messages.'
          : 'APX-G05 QA sintético. Vengo del anuncio B. Sin mensajes externos.',
        body,
      ]
      let sourceMessage
      for (let i = 0; i < messages.length; i++)
        sourceMessage = (
          await c.query(
            "INSERT INTO public.messages(tenant_id,conversation_id,external_id,direction,sender_type,content,status,created_at) VALUES($1,$2,$3,'inbound','client',$4,'received',now()-($5::int*interval '1 minute')) RETURNING id::text",
            [d.dealer, cv.id, d.prefix + ':message:' + i, messages[i], messages.length - i],
          )
        ).rows[0].id
      for (const [key, value] of Object.entries({
        contact_name: 'Mateo QA',
        vehicle_model_interest: 'Toyota RAV4',
        vehicle_category: 'SUV',
        vehicle_budget_total: '22000',
        down_payment_declared: '2000',
        purchase_timeline: d.language === 'en' ? 'this week' : 'esta semana',
      }))
        await c.query(
          'INSERT INTO public.facts(tenant_id,contact_id,key,value,source_message_id,confidence) VALUES($1,$2,$3,$4,$5,1)',
          [d.dealer, contact.id, key, value, sourceMessage],
        )
      for (const [kind, answered] of [
        ['vehicle_model_interest', true],
        ['purchase_timeline', true],
        ['visit_time', false],
      ])
        await c.query(
          'INSERT INTO public.objectives(tenant_id,contact_id,objective_type,asked,answered) VALUES($1,$2,$3,$4,$5)',
          [d.dealer, contact.id, kind, answered, answered],
        )
    }
    await c.query('COMMIT')
    console.log(
      JSON.stringify({
        ...d,
        contactId: contact.id,
        conversationId: cv.id,
        sourceId,
        units,
        agentId: agent.id,
        model,
        managerId: manager.id,
        advisorId: advisor.id,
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
`),
  )
}

function cleanup(fixture) {
  if (!fixture.prefix.startsWith('qa-g05-'))
    throw new Error('Permanent QA fixtures cannot be deleted')
  database(`;(async () => {
  const p =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    f = ${JSON.stringify(fixture)}
  try {
    await p.query(
      'DELETE FROM public.conversations WHERE tenant_id=$1 AND id=$2 AND provider_conversation_id=$3',
      [f.dealer, f.conversationId, f.prefix + ':conversation'],
    )
    await p.query(
      'DELETE FROM public.contacts WHERE tenant_id=$1 AND id=$2 AND provider_contact_id=$3',
      [f.dealer, f.contactId, f.prefix + ':contact'],
    )
    await p.query('DELETE FROM public.inventory_units WHERE tenant_id=$1 AND source_id=$2', [
      f.dealer,
      f.sourceId,
    ])
    await p.query('DELETE FROM public.inventory_sources WHERE tenant_id=$1 AND source_id=$2', [
      f.dealer,
      f.sourceId,
    ])
    await p.query(
      'DELETE FROM public.conversation_agents WHERE tenant_id=$1 AND id=$2 AND name=$3',
      [f.dealer, f.agentId, f.agentName],
    )
  } finally {
    await p.end()
  }
})().catch((e) => {
  console.error(e.message)
  process.exit(1)
})
`)
}
module.exports = { create, cleanup, database }
