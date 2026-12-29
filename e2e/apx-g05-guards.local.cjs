const qa = require('../scripts/apx-g05-qa-fixture.cjs'),
  crypto = require('node:crypto')
const f = qa.create('qa-g05-' + crypto.randomUUID(), 'es')
try {
  const result = qa.database(`;(async () => {
  const assert = require('node:assert/strict'),
    { Pool } = require('pg'),
    {
      withTenant,
    } = require('./dist/features/identity/infrastructure/persistence/postgres/tenant-transaction')
  const {
    SofiaAssistanceRepository,
    sameAssistanceContext,
  } = require('./dist/modules/conversation-agents/infrastructure/persistence/postgres/sofia-assistance.repository')
  const {
      SofiaOutboundGuard,
    } = require('./dist/modules/conversation-agents/application/sofia-outbound-guard'),
    {
      AssistanceConflict,
      AssistanceSuppressed,
    } = require('./dist/modules/conversation-agents/domain/sofia-assistance')
  const p = new Pool({
      connectionString: 'postgresql://bdc:bdc_runtime_local_only@postgres:5432/bdc_os_local',
      max: 8,
    }),
    admin =
      require('./dist/features/reports/presentation/http/meta-signals.local.fixture').localMetaPool(),
    f = ${JSON.stringify(f)}
  const repo = new SofiaAssistanceRepository(p)
  let calls = 0,
    held = false,
    release,
    started
  let ready = new Promise((r) => (started = r))
  const provider = {
    send: async () => {
      calls++
      if (held) {
        started()
        await new Promise((r) => (release = r))
      }
      return { providerMessageId: 'qa-local:' + calls }
    },
  }
  const automatic = new SofiaOutboundGuard(p, provider),
    manual = new SofiaOutboundGuard(p, provider, true),
    input = {
      tenantId: f.dealer,
      contactId: f.prefix + ':contact',
      channel: 'WhatsApp',
      content: 'QA local, never external',
      semanticHash: 'qa',
    }
  try {
    const original = await repo.load(f.dealer, f.conversationId, f.advisorId)
    assert.equal(original.blockReason, null)
    assert.equal(original.facts.find((x) => x.key === 'down_payment_declared').value, '2000')
    assert.equal(await repo.load(f.dealer, f.conversationId, f.managerId), null)
    await automatic.send(input)
    assert.equal(calls, 1)
    const failingCommitPool = {
      connect: async () => {
        const client = await p.connect()
        return {
          query: async (sql, ...params) => {
            if (sql === 'COMMIT') throw new Error('QA commit failure')
            return client.query(sql, ...params)
          },
          release: () => client.release(),
        }
      },
    }
    assert.equal(
      (
        await new SofiaOutboundGuard(failingCommitPool, {
          send: async () => ({ providerMessageId: 'qa-accepted' }),
        }).send(input)
      ).providerMessageId,
      'qa-accepted',
    )
    await repo.setMode(f.dealer, f.conversationId, f.advisorId, f.advisorId, 'human', 0)
    const human = await repo.load(f.dealer, f.conversationId, f.advisorId)
    assert.equal(human.mode, 'human')
    assert.equal(human.state, 'open')
    assert.equal(human.revision, 1)
    assert.deepEqual(human.facts, original.facts)
    await assert.rejects(
      () => automatic.send(input),
      (e) => e instanceof AssistanceSuppressed && e.reason === 'human_control',
    )
    assert.equal(calls, 1)
    await manual.send(input)
    assert.equal(calls, 2)
    await assert.rejects(
      () => repo.setMode(f.dealer, f.conversationId, f.advisorId, f.advisorId, 'assisted', 0),
      AssistanceConflict,
    )
    await repo.setMode(f.dealer, f.conversationId, f.advisorId, f.advisorId, 'assisted', 1)
    held = true
    const pending = automatic.send(input)
    await ready
    let completed = false
    const takeover = repo
      .setMode(f.dealer, f.conversationId, f.advisorId, f.advisorId, 'human', 2)
      .then(() => {
        completed = true
      })
    await new Promise((r) => setTimeout(r, 40))
    assert.equal(completed, false)
    release()
    await pending
    await takeover
    held = false
    await assert.rejects(() => automatic.send(input), AssistanceSuppressed)
    assert.equal(calls, 3)
    // Exercise the same real persistence path used by inbound Meta webhooks.
    const {
      PostgresWebhookRepository,
    } = require('./dist/modules/webhooks/infrastructure/persistence/postgres/postgres-webhook.repository')
    const webhooks = new PostgresWebhookRepository(p),
      inbound = await admin.connect()
    try {
      await inbound.query('BEGIN')
      await inbound.query(
        "SELECT set_config('app.tenant_id',$1,true),set_config('app.history_import','true',true)",
        [f.dealer],
      )
      for (const [i, content] of ['STOP', 'Hello again'].entries())
        await webhooks.persistInboundMessage(inbound, f.dealer, {
          externalId: f.prefix + ':stop:' + i,
          contactId: f.prefix + ':contact',
          conversationId: f.prefix + ':conversation',
          channel: 'whatsapp',
          content,
          semanticHash: f.prefix + ':stop:' + i,
        })
      await inbound.query('COMMIT')
    } catch (e) {
      await inbound.query('ROLLBACK')
      throw e
    } finally {
      inbound.release()
    }
    assert.equal(
      (await admin.query('SELECT consent_state FROM public.contacts WHERE id=$1', [f.contactId]))
        .rows[0].consent_state,
      'denied',
    )
    await assert.rejects(
      () => manual.send(input),
      (e) => e instanceof AssistanceSuppressed && e.reason === 'opt_out',
    )
    await assert.rejects(
      () => repo.setMode(f.dealer, f.conversationId, f.advisorId, f.advisorId, 'assisted', 3),
      AssistanceConflict,
    )
    assert.equal(calls, 3)
    assert.equal((await p.query('SELECT * FROM public.conversation_assistance')).rowCount, 0)
    assert.equal(
      await withTenant(
        p,
        '72aa4bb9-18a5-4c76-9fd5-8ebd479b2b77',
        async (c) =>
          (
            await c.query('SELECT * FROM public.conversation_assistance WHERE conversation_id=$1', [
              f.conversationId,
            ])
          ).rowCount,
      ),
      0,
    )
    const before = await repo.load(f.dealer, f.conversationId)
    await admin.query(
      "UPDATE public.facts SET value='21000' WHERE tenant_id=$1 AND contact_id=$2 AND key='vehicle_budget_total' AND active=true",
      [f.dealer, f.contactId],
    )
    assert.equal(sameAssistanceContext(before, await repo.load(f.dealer, f.conversationId)), false)
    console.log(
      JSON.stringify({
        passed: true,
        externalSends: 0,
        checks: [
          'memory_retained',
          'assigned_advisor_scope',
          'human_control_durable',
          'manual_reply_allowed_under_human',
          'automatic_reply_blocked',
          'revision_conflict',
          'inflight_send_finishes_before_takeover_ack',
          'inbound_STOP_persisted',
          'later_inbound_does_not_resume',
          'optout_blocks_manual_and_automatic',
          'no_resume_after_optout',
          'runtime_RLS',
          'memory_change_invalidates_context',
        ],
      }),
    )
  } finally {
    await p.end()
    await admin.end()
  }
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
`)
  process.stdout.write(result)
} finally {
  qa.cleanup(f)
}
