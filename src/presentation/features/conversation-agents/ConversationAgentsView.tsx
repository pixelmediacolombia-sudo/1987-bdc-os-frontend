import { useEffect, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type { ConversationAgent, ConversationAgentInput } from '../../../domain/conversation-agent/conversation-agent'
import type { ContactDealer } from '../../../domain/contact/contact'
import { HttpError } from '../../../infrastructure/http/http-client'
import Icon from '../../components/Icon'
import './conversation-agents.css'

const blank = { name: '', instructions: '', model: '', knowledgeBase: '' }

export default function ConversationAgentsView() {
  const [dealers, setDealers] = useState<ContactDealer[]>([])
  const [dealerId, setDealerId] = useState('')
  const [agents, setAgents] = useState<ConversationAgent[]>([])
  const [models, setModels] = useState<string[]>([])
  const [providerConfigured, setProviderConfigured] = useState(false)
  const [form, setForm] = useState(blank)
  const [editingId, setEditingId] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    appServices.contacts.listDealers().then((items) => {
      if (!active) return
      setDealers(items)
      setDealerId((current) => current || items[0]?.id || '')
    }).catch((cause: unknown) => { if (active) setError(message(cause, 'No pudimos cargar los dealers.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!dealerId) return
    let active = true
    setLoading(true)
    setError('')
    Promise.all([appServices.conversationAgents.models(dealerId), appServices.conversationAgents.list(dealerId)]).then(([provider, list]) => {
      if (!active) return
      setModels(provider.models)
      setProviderConfigured(provider.providerConfigured)
      setAgents(list)
      setForm((current) => ({ ...current, model: current.model || provider.models[0] || '' }))
    }).catch((cause: unknown) => { if (active) setError(message(cause, 'No pudimos cargar los asistentes.')) })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [dealerId])

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!dealerId || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    const current = agents.find((agent) => agent.id === editingId)
    const input: ConversationAgentInput = { dealerId, ...form, enabled: current?.enabled ?? false }
    try {
      const agent = await appServices.conversationAgents.save(input, editingId || undefined)
      setAgents((items) => editingId ? items.map((item) => item.id === agent.id ? agent : item) : [...items, agent].sort((a, b) => a.name.localeCompare(b.name)))
      setForm({ ...blank, model: models[0] ?? '' })
      setEditingId('')
      setNotice(editingId ? 'Asistente actualizado.' : 'Asistente creado y apagado. Actívalo cuando esté listo.')
    } catch (cause) { setError(message(cause, 'No pudimos guardar el asistente.')) }
    finally { setSaving(false) }
  }

  const toggle = async (agent: ConversationAgent) => {
    setError('')
    setNotice('')
    try {
      const saved = await appServices.conversationAgents.save({ dealerId, name: agent.name, instructions: agent.instructions, model: agent.model, knowledgeBase: agent.knowledgeBase, enabled: !agent.enabled }, agent.id)
      setAgents((items) => items.map((item) => item.id === saved.id ? saved : item))
      setNotice(saved.enabled ? `${saved.name} está activo para generar borradores.` : `${saved.name} quedó apagado.`)
    } catch (cause) { setError(message(cause, 'No pudimos cambiar el estado del asistente.')) }
  }

  const edit = (agent: ConversationAgent) => {
    setEditingId(agent.id)
    setForm({ name: agent.name, instructions: agent.instructions, model: agent.model, knowledgeBase: agent.knowledgeBase })
    setNotice('')
  }

  return <section className="conversation-agents-view" aria-labelledby="conversation-agents-title">
    <header className="conversation-agents-heading"><div><span className="eyebrow">CRM-07 · COPILOTOS DE TEXTO</span><h1 id="conversation-agents-title">Asistentes conversacionales</h1><p>Configura agentes sencillos para preparar respuestas que el equipo revisa antes de enviar.</p></div>{dealers.length > 1 && <label>Dealer<select aria-label="Dealer de asistentes" value={dealerId} onChange={(event) => { setDealerId(event.target.value); setEditingId(''); setForm(blank); setNotice('') }} disabled={loading}><option value="">Selecciona un dealer</option>{dealers.map((dealer) => <option key={dealer.id} value={dealer.id}>{dealer.name || 'Dealer sin nombre'}</option>)}</select></label>}</header>
    <div className="conversation-agents-privacy"><Icon name="brain" size={19} /><p><strong>El agente solo crea borradores.</strong> Al confirmar, se envían a OpenAI los mensajes recientes, los hechos activos, la configuración de Sofia de este dealer y las instrucciones y base aprobada del agente. Sofia conserva la política y la clasificación A/B/C; las instrucciones personalizan el tono y objetivo. No hay envío automático.</p></div>
    {error && <p className="conversation-agents-error" role="alert">{error}</p>}
    {notice && <p className="conversation-agents-notice" role="status">{notice}</p>}
    {!providerConfigured && !loading && !error && <p className="conversation-agents-warning">OpenAI no está configurado en el backend local. Puedes preparar asistentes; la generación quedará disponible cuando se configure.</p>}
    <div className="conversation-agents-layout">
      <section className="conversation-agent-list" aria-labelledby="agent-list-title"><div className="conversation-agents-section-heading"><div><span className="eyebrow">POR DEALER</span><h2 id="agent-list-title">Tus asistentes</h2></div><span>{agents.length}</span></div>
        {loading ? <p className="conversation-agents-empty">Cargando asistentes…</p> : agents.length ? agents.map((agent) => <article className="conversation-agent-card" key={agent.id}><span className={`conversation-agent-status ${agent.enabled ? 'is-enabled' : ''}`} aria-label={agent.enabled ? 'Activo' : 'Apagado'}><Icon name="brain" size={17} /></span><div className="conversation-agent-card-main"><div><h3>{agent.name}</h3><span className={`conversation-agent-pill ${agent.enabled ? 'is-enabled' : ''}`}>{agent.enabled ? 'Activo' : 'Apagado'}</span></div><p>{agent.instructions}</p><small>{agent.model}{agent.knowledgeBase ? ' · Base aprobada configurada' : ' · Sin base adicional'}</small><div className="conversation-agent-card-actions"><button className="secondary" onClick={() => edit(agent)}>Editar</button><button className={agent.enabled ? 'secondary' : 'primary'} onClick={() => void toggle(agent)}>{agent.enabled ? 'Apagar' : 'Activar'}</button></div></div></article>) : <div className="conversation-agents-empty"><Icon name="brain" size={21} /><strong>Aún no hay asistentes</strong><span>Crea uno con instrucciones cortas y una base de conocimiento aprobada si hace falta.</span></div>}
      </section>
      <section className="conversation-agent-editor" aria-labelledby="agent-editor-title"><div className="conversation-agents-section-heading"><div><span className="eyebrow">CONFIGURACIÓN</span><h2 id="agent-editor-title">{editingId ? 'Editar asistente' : 'Nuevo asistente'}</h2></div></div>
        <form onSubmit={(event) => void save(event)}><label>Nombre<input required maxLength={80} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="Ej. Asesor de primera respuesta" /></label><label>Instrucciones esenciales<textarea required maxLength={3000} rows={4} value={form.instructions} onChange={(event) => setForm({ ...form, instructions: event.target.value })} placeholder="Define el tono, objetivo y límites del agente…" /></label><label>Modelo OpenAI<select required value={form.model} onChange={(event) => setForm({ ...form, model: event.target.value })}>{models.map((model) => <option key={model} value={model}>{model}</option>)}</select></label><label>Base de conocimiento aprobada <span>(opcional)</span><textarea maxLength={6000} rows={4} value={form.knowledgeBase} onChange={(event) => setForm({ ...form, knowledgeBase: event.target.value })} placeholder="Información aprobada del dealer para responder preguntas…" /></label><p className="conversation-agent-editor-note">La base se comparte con OpenAI junto con el contexto cuando confirmes una generación.</p><footer><button type="button" className="secondary" onClick={() => { setEditingId(''); setForm({ ...blank, model: models[0] ?? '' }) }} disabled={saving}>Limpiar</button><button className="primary" type="submit" disabled={saving || !models.length}>{saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Crear asistente'}</button></footer></form>
      </section>
    </div>
  </section>
}

function message(cause: unknown, fallback: string): string {
  if (cause instanceof HttpError && cause.status === 404) return 'CRM-07 está apagado en el backend local. Activa CONVERSATION_AGENTS_ENABLED para habilitar esta función.'
  return cause instanceof Error ? cause.message : fallback
}
