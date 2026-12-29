import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'

const dealerId = process.env.LOCAL_DEALER_ID
const workflowId = process.env.LOCAL_WORKFLOW_ID
if (!/^[0-9a-f-]{36}$/i.test(dealerId ?? '') || !/^[0-9a-f-]{36}$/i.test(workflowId ?? '')) {
  throw new Error('Set LOCAL_DEALER_ID and LOCAL_WORKFLOW_ID to local UUIDs')
}
const candidate = process.env.BDC_E2E_TARGET === 'perf'
const psql = (sql) =>
  execFileSync(
    'docker',
    [
      'compose',
      ...(candidate ? ['-f', 'perf/compose.yaml'] : []),
      'exec',
      '-T',
      'postgres',
      'psql',
      '-U',
      'bdc_local',
      '-d',
      candidate ? 'bdc_os_perf' : 'bdc_os_local',
      '-t',
      '-A',
      '-v',
      'ON_ERROR_STOP=1',
      '-c',
      sql,
    ],
    { encoding: 'utf8' },
  ).trim()
const advisorIds = psql(
  `SELECT jsonb_array_elements_text(node->'config'->'advisorIds') FROM public.automation_workflows w CROSS JOIN LATERAL jsonb_array_elements(w.published_definition->'nodes') node WHERE w.id='${workflowId}' AND w.tenant_id='${dealerId}' AND node->>'type'='conversation.assign_round_robin'`,
).split(/\r?\n/)
if (advisorIds.length !== 4)
  throw new Error(`Expected four published advisors, got ${advisorIds.length}`)
const names = advisorIds.map((id) =>
  psql(`SELECT display_name FROM public.app_users WHERE id='${id}'`),
)
if (names.join(',') !== 'David,Hugo,Ericka,Edgar')
  throw new Error(`Unexpected assignment order: ${names.join(', ')}`)

for (let index = 0; index < 5; index++) {
  const key = randomUUID()
  const conversationId = psql(`WITH contact AS (
    INSERT INTO public.contacts (tenant_id,provider_contact_id,display_name)
    VALUES ('${dealerId}','qa-round:${key}','QA ronda ${index + 1}') RETURNING id
  ), conversation AS (
    INSERT INTO public.conversations (tenant_id,contact_id,provider_conversation_id,channel,state)
    SELECT '${dealerId}',id,'qa-round:${key}','messenger','open' FROM contact RETURNING id
  ), message AS (
    INSERT INTO public.messages (tenant_id,conversation_id,direction,sender_type,content,status)
    SELECT '${dealerId}',id,'inbound','client','Mensaje local de prueba ${index + 1}','received' FROM conversation
  ) SELECT id FROM conversation`)
  let assigned = ''
  for (let attempt = 0; attempt < 30; attempt++) {
    assigned = psql(
      `SELECT COALESCE(assigned_user_id::text,'') FROM public.conversations WHERE id='${conversationId}'`,
    )
    if (assigned) break
    await new Promise((resolve) => setTimeout(resolve, 500))
  }
  if (assigned !== advisorIds[index % 4])
    throw new Error(
      `Round ${index + 1}: expected ${names[index % 4]}, got ${assigned || 'unassigned'}`,
    )
  console.log(`Ronda ${index + 1}: ${names[index % 4]} · conversación ${conversationId}`)
}
