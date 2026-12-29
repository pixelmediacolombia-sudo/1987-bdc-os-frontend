import DealerManagementLinks, {
  type ManagementDestination,
} from '../../components/DealerManagementLinks'
import { useUnsavedWorkspaceChanges, useWorkspaceNavigation } from '../../app/WorkspaceNavigation'
import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type {
  ConversationAgent,
  ConversationAgentInput,
} from '../../../domain/conversation-agent/conversation-agent'
import { HttpError } from '../../../infrastructure/http/http-client'
import type { Language } from '../../i18n/strings'
import { DealerPolicyOverridesPanel } from '../admin/DealerPolicyOverridesPanel'
import Icon from '../../components/Icon'
import './conversation-agents.css'

const blank = { name: '', instructions: '', model: '', knowledgeBase: '' }

export default function ConversationAgentsView({
  language = 'es',
  search = '',
  onOpenManagement,
  onOpenInbox,
}: {
  language?: Language
  search?: string
  onOpenManagement?: (destination: ManagementDestination) => void
  onOpenInbox?: () => void
}) {
  const { request: requestNavigation } = useWorkspaceNavigation()
  const [retry, setRetry] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [pendingAgentId, setPendingAgentId] = useState('')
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
  const [tab, setTab] = useState<'drafts' | 'policy'>('drafts')

  useEffect(() => {
    let active = true
    appServices.contacts
      .listDealers()
      .then(requireSingleDealer)
      .then((items) => {
        if (!active) return
        const manageable = items.filter((dealer) => dealer.role !== 'advisor')
        setDealerId(manageable[0]?.id ?? '')
        if (!manageable.length)
          setLoadError('No tienes un dealer con permisos de gestor para configurar SofIA.')
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(message(cause, 'No pudimos cargar los dealers.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [retry])

  useEffect(() => {
    if (!dealerId) return
    let active = true
    setLoading(true)
    setLoaded(false)
    setLoadError('')
    setError('')
    setAgents([])
    setModels([])
    setProviderConfigured(false)
    Promise.all([
      appServices.conversationAgents.models(dealerId),
      appServices.conversationAgents.list(dealerId),
    ])
      .then(([provider, list]) => {
        if (!active) return
        setModels(provider.models)
        setProviderConfigured(provider.providerConfigured)
        setAgents(list)
        setLoaded(true)
        setForm((current) => ({ ...current, model: current.model || provider.models[0] || '' }))
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(message(cause, 'No pudimos cargar los agentes de borrador.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [dealerId, retry])

  const editing = agents.find((agent) => agent.id === editingId)
  const initialForm = editing
    ? {
        name: editing.name,
        instructions: editing.instructions,
        model: editing.model,
        knowledgeBase: editing.knowledgeBase,
      }
    : { ...blank, model: models[0] ?? '' }
  const dirty = loaded && JSON.stringify(form) !== JSON.stringify(initialForm)
  const resetForm = () => {
    setEditingId('')
    setForm({ ...blank, model: models[0] ?? '' })
    setError('')
  }
  useUnsavedWorkspaceChanges({
    dirty,
    busy: saving || Boolean(pendingAgentId),
    label: 'SofIA',
    discard: resetForm,
  })
  const visibleAgents = agents.filter((agent) =>
    (agent.name + ' ' + agent.instructions + ' ' + agent.model)
      .toLocaleLowerCase('es')
      .includes(search.trim().toLocaleLowerCase('es')),
  )

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!dealerId || !loaded || saving || pendingAgentId) return
    setSaving(true)
    setError('')
    setNotice('')
    const current = agents.find((agent) => agent.id === editingId)
    const input: ConversationAgentInput = { dealerId, ...form, enabled: current?.enabled ?? false }
    try {
      const agent = await appServices.conversationAgents.save(input, editingId || undefined)
      setAgents((items) =>
        editingId
          ? items.map((item) => (item.id === agent.id ? agent : item))
          : [...items, agent].sort((a, b) => a.name.localeCompare(b.name)),
      )
      setForm({ ...blank, model: models[0] ?? '' })
      setEditingId('')
      setNotice(
        editingId ? 'Agente actualizado.' : 'Agente creado y apagado. Actívalo cuando esté listo.',
      )
    } catch (cause) {
      setError(message(cause, 'No pudimos guardar el agente.'))
    } finally {
      setSaving(false)
    }
  }

  const toggle = async (agent: ConversationAgent) => {
    if (!loaded || saving || pendingAgentId) return
    setPendingAgentId(agent.id)
    setError('')
    setNotice('')
    try {
      const saved = await appServices.conversationAgents.save(
        {
          dealerId,
          name: agent.name,
          instructions: agent.instructions,
          model: agent.model,
          knowledgeBase: agent.knowledgeBase,
          enabled: !agent.enabled,
        },
        agent.id,
      )
      setAgents((items) => items.map((item) => (item.id === saved.id ? saved : item)))
      setNotice(
        saved.enabled
          ? `${saved.name} está activo para generar borradores.`
          : `${saved.name} quedó apagado.`,
      )
    } catch (cause) {
      setError(message(cause, 'No pudimos cambiar el estado del agente.'))
    } finally {
      setPendingAgentId('')
    }
  }

  const edit = (agent: ConversationAgent) => {
    setEditingId(agent.id)
    setForm({
      name: agent.name,
      instructions: agent.instructions,
      model: agent.model,
      knowledgeBase: agent.knowledgeBase,
    })
    setNotice('')
  }

  return (
    <section className="conversation-agents-view" aria-labelledby="conversation-agents-title">
      <header className="conversation-agents-heading">
        <div>
          <span className="eyebrow">CONVERSACIONES DEL DEALER</span>
          <h1 id="conversation-agents-title">SofIA</h1>
          <p>Revisa la política de respuesta y prepara borradores para tu equipo.</p>
        </div>
        {onOpenInbox && (
          <button className="secondary" onClick={onOpenInbox}>
            Ver Bandeja
          </button>
        )}
      </header>
      <DealerManagementLinks active="SofIA" onOpen={onOpenManagement} language={language} />
      <div
        className="conversation-agents-tabs"
        role="tablist"
        aria-label="Funciones de SofIA"
        onKeyDown={(event) => {
          if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
          event.preventDefault()
          const next =
            event.key === 'Home'
              ? 'drafts'
              : event.key === 'End'
                ? 'policy'
                : tab === 'drafts'
                  ? 'policy'
                  : 'drafts'
          if (next !== tab)
            requestNavigation(() => {
              setTab(next)
              document
                .getElementById(next === 'drafts' ? 'sofia-drafts-tab' : 'sofia-policy-tab')
                ?.focus()
            })
        }}
      >
        <button
          id="sofia-drafts-tab"
          type="button"
          role="tab"
          tabIndex={tab === 'drafts' ? 0 : -1}
          aria-selected={tab === 'drafts'}
          aria-controls="sofia-drafts-panel"
          onClick={() => {
            if (tab !== 'drafts') requestNavigation(() => setTab('drafts'))
          }}
        >
          Agentes de borrador
        </button>
        <button
          id="sofia-policy-tab"
          type="button"
          role="tab"
          tabIndex={tab === 'policy' ? 0 : -1}
          aria-selected={tab === 'policy'}
          aria-controls="sofia-policy-panel"
          onClick={() => {
            if (tab !== 'policy') requestNavigation(() => setTab('policy'))
          }}
        >
          Política de SofIA
        </button>
      </div>
      {tab === 'drafts' && (
        <div id="sofia-drafts-panel" role="tabpanel" aria-labelledby="sofia-drafts-tab">
          <div className="conversation-agents-privacy">
            <Icon name="brain" size={19} />
            <p>
              <strong>El agente solo crea borradores.</strong> Al confirmar, se envían a OpenAI los
              mensajes recientes, los hechos activos, la configuración de SofIA de este dealer y las
              instrucciones y base aprobada del agente. SofIA conserva la política y la
              clasificación A/B/C; las instrucciones personalizan el tono y objetivo. No hay envío
              automático.
            </p>
          </div>
          {loadError && (
            <div className="conversation-agents-error conversation-agents-retry" role="alert">
              <span>{loadError}</span>
              <button
                className="secondary"
                onClick={() => {
                  setLoadError('')
                  setRetry((value) => value + 1)
                }}
              >
                Reintentar SofIA
              </button>
            </div>
          )}
          {error && (
            <p className="conversation-agents-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="conversation-agents-notice" role="status">
              {notice}
            </p>
          )}
          {!providerConfigured && loaded && !loading && !loadError && (
            <p className="conversation-agents-warning">
              OpenAI no está configurado en el backend local. Puedes preparar agentes de borrador;
              la generación quedará disponible cuando se configure.
            </p>
          )}
          <div className="conversation-agents-layout">
            <section className="conversation-agent-list" aria-labelledby="agent-list-title">
              <div className="conversation-agents-section-heading">
                <div>
                  <span className="eyebrow">POR DEALER</span>
                  <h2 id="agent-list-title">Agentes de borrador</h2>
                </div>
                <span>{agents.length}</span>
              </div>
              {loading ? (
                <p className="conversation-agents-empty" role="status">
                  Cargando agentes…
                </p>
              ) : !loaded ? (
                <p className="conversation-agents-empty">
                  Recupera la conexión para consultar los agentes.
                </p>
              ) : visibleAgents.length ? (
                visibleAgents.map((agent) => (
                  <article className="conversation-agent-card" key={agent.id}>
                    <span
                      className={`conversation-agent-status ${agent.enabled ? 'is-enabled' : ''}`}
                      aria-label={agent.enabled ? 'Activo' : 'Apagado'}
                    >
                      <Icon name="brain" size={17} />
                    </span>
                    <div className="conversation-agent-card-main">
                      <div>
                        <h3>{agent.name}</h3>
                        <span
                          className={`conversation-agent-pill ${agent.enabled ? 'is-enabled' : ''}`}
                        >
                          {agent.enabled ? 'Activo' : 'Apagado'}
                        </span>
                      </div>
                      <p>{agent.instructions}</p>
                      <small>
                        {agent.model}
                        {agent.knowledgeBase
                          ? ' · Base aprobada configurada'
                          : ' · Sin base adicional'}
                      </small>
                      <div className="conversation-agent-card-actions">
                        <button
                          className="secondary"
                          disabled={saving || Boolean(pendingAgentId)}
                          onClick={() => requestNavigation(() => edit(agent))}
                        >
                          Editar
                        </button>
                        <button
                          className={agent.enabled ? 'secondary' : 'primary'}
                          disabled={saving || Boolean(pendingAgentId)}
                          onClick={() => void toggle(agent)}
                        >
                          {agent.enabled ? 'Apagar' : 'Activar'}
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              ) : (
                <div className="conversation-agents-empty">
                  <Icon name="brain" size={21} />
                  <strong>
                    {search.trim() ? 'Sin agentes para esta búsqueda' : 'Aún no hay agentes'}
                  </strong>
                  <span>
                    {search.trim()
                      ? 'Prueba con otro nombre o modelo.'
                      : 'Crea uno con instrucciones cortas y una base de conocimiento aprobada si hace falta.'}
                  </span>
                </div>
              )}
            </section>
            <section className="conversation-agent-editor" aria-labelledby="agent-editor-title">
              <div className="conversation-agents-section-heading">
                <div>
                  <span className="eyebrow">CONFIGURACIÓN</span>
                  <h2 id="agent-editor-title">{editingId ? 'Editar agente' : 'Nuevo agente'}</h2>
                </div>
              </div>
              <form onSubmit={(event) => void save(event)}>
                <fieldset disabled={!loaded || loading || saving || Boolean(pendingAgentId)}>
                  <label>
                    Nombre
                    <input
                      required
                      maxLength={80}
                      value={form.name}
                      onChange={(event) => setForm({ ...form, name: event.target.value })}
                      placeholder="Ej. Asesor de primera respuesta"
                    />
                  </label>
                  <label>
                    Instrucciones esenciales
                    <textarea
                      required
                      maxLength={3000}
                      rows={4}
                      value={form.instructions}
                      onChange={(event) => setForm({ ...form, instructions: event.target.value })}
                      placeholder="Define el tono, objetivo y límites del agente…"
                    />
                  </label>
                  <label>
                    Modelo OpenAI
                    <select
                      required
                      value={form.model}
                      onChange={(event) => setForm({ ...form, model: event.target.value })}
                    >
                      {models.map((model) => (
                        <option key={model} value={model}>
                          {model}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Base de conocimiento aprobada <span>(opcional)</span>
                    <textarea
                      maxLength={6000}
                      rows={4}
                      value={form.knowledgeBase}
                      onChange={(event) => setForm({ ...form, knowledgeBase: event.target.value })}
                      placeholder="Información aprobada del dealer para responder preguntas…"
                    />
                  </label>
                  <p className="conversation-agent-editor-note">
                    La base se comparte con OpenAI junto con el contexto cuando confirmes una
                    generación.
                  </p>
                  <footer>
                    <button
                      type="button"
                      className="secondary"
                      onClick={() => requestNavigation(resetForm)}
                      disabled={saving}
                    >
                      Limpiar
                    </button>
                    <button
                      className="primary"
                      type="submit"
                      disabled={saving || !loaded || !models.length || Boolean(pendingAgentId)}
                    >
                      {saving ? 'Guardando…' : editingId ? 'Guardar cambios' : 'Crear agente'}
                    </button>
                  </footer>
                </fieldset>
              </form>
            </section>
          </div>
        </div>
      )}
      {tab === 'policy' && (
        <div
          id="sofia-policy-panel"
          className="conversation-agents-policy"
          role="tabpanel"
          aria-labelledby="sofia-policy-tab"
        >
          <p>
            SofIA usa la política del dealer para los mínimos de inicial, horarios silenciosos y
            vencimiento de respuesta. También conserva la clasificación A/B/C. El gestor puede
            revisar y publicar versiones aquí; la activación técnica del motor la administra HGS
            CRM.
          </p>
          {dealerId ? (
            <DealerPolicyOverridesPanel dealerId={dealerId} access="dealer" language={language} />
          ) : (
            <p>No se pudo resolver el dealer de tu cuenta.</p>
          )}
        </div>
      )}
    </section>
  )
}

function message(cause: unknown, fallback: string): string {
  if (cause instanceof HttpError && cause.status === 404)
    return 'CRM-07 está apagado en el backend local. Activa CONVERSATION_AGENTS_ENABLED para habilitar esta función.'
  return cause instanceof Error ? cause.message : fallback
}
