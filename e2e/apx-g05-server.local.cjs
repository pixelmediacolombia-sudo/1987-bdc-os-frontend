// Isolated test API only: real HTTP/PG/auth and the real model adapter against a local model double.
const express = require('express'),
  http = require('node:http'),
  { Pool } = require('pg')
const {
  createConversationAgentsRouter,
} = require('./dist/modules/conversation-agents/presentation/http/conversation-agents.routes')
const {
  createContactsRouter,
} = require('./dist/features/contacts/presentation/http/contacts.routes')
const {
  ConversationAgentOpenAiAdapter,
} = require('./dist/modules/conversation-agents/infrastructure/conversation-agent-openai.adapter')
const {
  SofiaOutboundGuard,
} = require('./dist/modules/conversation-agents/application/sofia-outbound-guard')
const {
  LocalPolicyPackProvider,
} = require('./dist/modules/memory/infrastructure/policies/local-policy-pack.provider')
const {
  PostgresDealerPolicyOverridesRepository,
} = require('./dist/modules/control/infrastructure/persistence/postgres/postgres-dealer-policy-overrides.repository')
const { resolve } = require('node:path')
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 8 })
let config = { vins: [], defer: false },
  pending = [],
  calls = [],
  sends = []
const model = express()
model.use(express.json())
model.post('/v1/chat/completions', (req, res) => {
  const input = JSON.parse(req.body.messages.at(-1).content)
  const language = /Idioma preferido registrado del contacto: ([a-z-]+)/i.exec(
    req.body.messages[0].content,
  )?.[1]
  calls.push({
    model: req.body.model,
    language,
    facts: input.activeFacts,
    inventory: input.inventoryProposal,
    policy: req.body.messages[0].content,
  })
  const reply = () => {
    const content = input.inventoryProposal
      ? JSON.stringify({
          vins: input.inventoryProposal.candidates
            .filter((unit) => config.vins.includes(unit.vin))
            .slice(0, 2)
            .map((unit) => unit.vin),
        })
      : language === 'en'
        ? 'I have your $22,000 total budget and $2,000 down payment recorded. Which day would suit you for a visit?'
        : 'Conservo tu presupuesto total de $22,000 y tu inicial de $2,000. ¿Qué día te funciona para una visita?'
    res.json({ choices: [{ message: { content } }] })
  }
  if (config.defer) pending.push(reply)
  else reply()
})
model.listen(3046, '127.0.0.1')
const adapter = new ConversationAgentOpenAiAdapter(
  'http://127.0.0.1:3046/v1',
  'qa-local-model-only',
)
const provider = {
  send: async (input) => {
    sends.push({ tenantId: input.tenantId, contactId: input.contactId, content: input.content })
    return { providerMessageId: 'qa-g05:' + sends.length }
  },
}
const manual = new SofiaOutboundGuard(pool, provider, true)
const app = express()
app.use(express.json())
app.get('/qa/health', (_req, res) => res.json({ ready: true }))
app.get('/qa/stats', (_req, res) => res.json({ calls, sends, pending: pending.length }))
app.post('/qa/config', (req, res) => {
  config = { ...config, ...req.body }
  res.json({ ok: true })
})
app.post('/qa/release', (_req, res) => {
  config.defer = false
  pending.splice(0).forEach((reply) => reply())
  res.json({ ok: true })
})
const policy = new LocalPolicyPackProvider(
  resolve('policies'),
  new PostgresDealerPolicyOverridesRepository(pool),
)
app.use(
  '/auth',
  createConversationAgentsRouter(
    pool,
    true,
    (process.env.OPENAI_CONVERSATION_AGENT_MODELS || 'gpt-6-luna').split(','),
    adapter.generate.bind(adapter),
    policy,
  ),
)
app.use(
  '/auth',
  createContactsRouter(pool, {
    send: (input) =>
      manual.send({
        ...input,
        semanticHash: 'qa-g05:' + input.clientMessageId,
        channel: input.channel,
      }),
  }),
)
app.listen(3045, '0.0.0.0', () => console.log('APX-G05 local test API ready'))
process.on('SIGTERM', () => {
  pool.end().finally(() => process.exit(0))
})
