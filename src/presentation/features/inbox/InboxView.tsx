import { uiLocale } from '../../i18n/ui-locale'
import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import SavedProposal from './SavedProposal'

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type { ContactConversation, ContactDealer, ContactMessage, InboxAssignee, InboxConversation } from '../../../domain/contact/contact'
import { contactInitials, contactLabel } from '../../../domain/contact/contact'
import { HttpError } from '../../../infrastructure/http/http-client'
import Icon from '../../components/Icon'
import CommercialQualificationPanel from './CommercialQualificationPanel'
import type { ConversationAgent } from '../../../domain/conversation-agent/conversation-agent'
import type { InventoryOfferProof } from '../../../domain/inventory/inventory'

const channels: Record<string, string> = { messenger: 'Messenger', facebook: 'Facebook', fb: 'Facebook', instagram: 'Instagram', ig: 'Instagram', whatsapp: 'WhatsApp' }
type AgentAvailability = 'loading' | 'active' | 'inactive' | 'unavailable'
const agentAvailabilityLabels: Record<AgentAvailability, string> = { loading: 'Consultando…', active: 'Solo borradores', inactive: 'Desactivado', unavailable: 'No disponible' }
function dateLabel(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'Fecha no disponible' : new Intl.DateTimeFormat(uiLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function InboxView({ search, onSearch, focusConversationId = '', focusDealerId = '', onShowAll = () => {} }: { search: string; onSearch: (value: string) => void; focusConversationId?: string; focusDealerId?: string; onShowAll?: () => void }) {
  const [dealers, setDealers] = useState<ContactDealer[]>([])
  const [dealerId, setDealerId] = useState('')
  const [channel, setChannel] = useState('')
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [offset, setOffset] = useState(0)
  const [total, setTotal] = useState(0)
  const [assignees, setAssignees] = useState<InboxAssignee[]>([])
  const [canAssign, setCanAssign] = useState(false)
  const [items, setItems] = useState<InboxConversation[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [selectedConversation, setSelectedConversation] = useState<ContactConversation | null>(null)
  const [replyDraft, setReplyDraft] = useState('')
  const [proposalProof, setProposalProof] = useState<InventoryOfferProof | null>(null)
  const [replyError, setReplyError] = useState('')
  const [replyNotice, setReplyNotice] = useState('')
  const [replyUncertain, setReplyUncertain] = useState(false)
  const [replySaving, setReplySaving] = useState(false)
  const [conversationAgents, setConversationAgents] = useState<ConversationAgent[]>([])
  const [agentAvailability, setAgentAvailability] = useState<AgentAvailability>('loading')
  const [showAgentDraft, setShowAgentDraft] = useState(false)
  const [showInventoryProposal, setShowInventoryProposal] = useState(false)
  const [selectedAgentId, setSelectedAgentId] = useState('')
  const [confirmAgentProcessing, setConfirmAgentProcessing] = useState(false)
  const [agentDraftLoading, setAgentDraftLoading] = useState(false)
  const [agentDraftError, setAgentDraftError] = useState('')
  const replyRequestId = useRef<string | null>(null)
  const draftContext = useRef('')
  const [loading, setLoading] = useState(true)
  const [detailLoading, setDetailLoading] = useState(false)
  const [error, setError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [actionError, setActionError] = useState('')
  const [updating, setUpdating] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const selected = useMemo(() => items.find((item) => item.id === selectedId) ?? null, [items, selectedId])
  draftContext.current = `${dealerId}:${selectedId}`
  const activeDealer = dealers.find((dealer) => dealer.id === dealerId)

  useEffect(() => { setOffset(0); setItems([]); setTotal(0); setSelectedId('') }, [dealerId, search, channel, unreadOnly, focusConversationId])
  useEffect(() => { setShowAgentDraft(false); setConfirmAgentProcessing(false); setShowInventoryProposal(false) }, [dealerId, selectedId])

  useEffect(() => {
    let active = true
    setCanAssign(false)
    if (dealerId) appServices.dealerPolicy.get(dealerId, 'dealer').then((policy) => {
      if (active) setCanAssign(policy.canEdit === true)
    }).catch(() => { if (active) setCanAssign(false) })
    return () => { active = false }
  }, [dealerId])

  const closeAgentDraft = () => { setShowAgentDraft(false); setConfirmAgentProcessing(false) }

  useEffect(() => {
    let active = true
    appServices.contacts.listDealers().then(requireSingleDealer).then((result) => {
      if (!active) return
      setDealers(result)
      setDealerId((current) => focusDealerId && result.some((dealer) => dealer.id === focusDealerId) ? focusDealerId : current || result[0]?.id || '')
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'No pudimos cargar los dealers asociados.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [retryCount, focusDealerId])

  useEffect(() => {
    if (!dealerId) return
    let active = true
    setLoading(true)
    setError('')
    const timer = window.setTimeout(() => {
      Promise.all([appServices.contacts.listConversations(dealerId, { search, channel, unreadOnly, offset, conversationId: focusConversationId }), appServices.contacts.listConversationAssignees(dealerId)]).then(([result, people]) => {
        if (!active) return
        setItems((current) => offset === 0 ? result.conversations : [...current, ...result.conversations])
        setTotal(result.total)
        setAssignees(people)
        if (offset === 0) setSelectedId((current) => result.conversations.some((item) => item.id === (focusConversationId || current)) ? (focusConversationId || current) : '')
      }).catch((cause: unknown) => {
        if (active) { if (offset === 0) setItems([]); setError(cause instanceof Error ? cause.message : 'No pudimos cargar las conversaciones.') }
      }).finally(() => { if (active) setLoading(false) })
    }, search.trim() ? 180 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [dealerId, search, channel, unreadOnly, offset, retryCount, focusConversationId])

  useEffect(() => {
    if (!dealerId) { setConversationAgents([]); setAgentAvailability('unavailable'); return }
    let active = true
    setAgentAvailability('loading')
    appServices.conversationAgents.list(dealerId).then((agents) => {
      if (!active) return
      const enabledAgents = agents.filter((agent) => agent.enabled)
      setConversationAgents(enabledAgents)
      setAgentAvailability(enabledAgents.length > 0 ? 'active' : 'inactive')
    }).catch(() => {
      if (!active) return
      setConversationAgents([])
      setAgentAvailability('unavailable')
    })
    return () => { active = false }
  }, [dealerId])

  const generateAgentDraft = async () => {
    if (!selected || !dealerId || !selectedAgentId || !confirmAgentProcessing || agentDraftLoading) return
    const requestedContext = draftContext.current
    setAgentDraftLoading(true)
    setAgentDraftError('')
    try {
      const result = await appServices.conversationAgents.draft(dealerId, selectedAgentId, selected.id)
      if (draftContext.current !== requestedContext) return
      const agent = conversationAgents.find((item) => item.id === selectedAgentId)
      setReplyDraft(result.draft)
      setProposalProof(null)
      setReplyNotice(`${agent?.name ?? 'El asistente'} preparó un borrador. Revísalo antes de enviarlo.`)
      closeAgentDraft()
    } catch (cause) {
      if (draftContext.current === requestedContext) setAgentDraftError(cause instanceof Error ? cause.message : 'No pudimos generar el borrador.')
    } finally { setAgentDraftLoading(false) }
  }

  const updateSelected = async (input: { assignedUserId?: string | null; isRead?: boolean }) => {
    if (!selected || !dealerId || updating) return
    setUpdating(true)
    setActionError('')
    try {
      await appServices.contacts.updateConversation(dealerId, selected.id, input)
      setItems((current) => current.map((item) => item.id !== selected.id ? item : {
        ...item,
        ...(Object.hasOwn(input, 'assignedUserId') ? { assignedUserId: input.assignedUserId ?? null, assignedUserName: assignees.find((person) => person.id === input.assignedUserId)?.displayName ?? null } : {}),
        ...(Object.hasOwn(input, 'isRead') ? { isRead: input.isRead ?? item.isRead } : {}),
      }))
      if (unreadOnly && input.isRead === true) {
        setItems((current) => current.filter((item) => item.id !== selected.id))
        setTotal((current) => Math.max(0, current - 1))
        setSelectedId('')
        setRetryCount((current) => current + 1)
      }
    } catch (cause) { setActionError(cause instanceof Error ? cause.message : 'No pudimos actualizar la conversación.') }
    finally { setUpdating(false) }
  }

  const sendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!selected || !selectedConversation || !dealerId || !replyDraft.trim() || replySaving || replyUncertain) return
    const requestId = replyRequestId.current ?? globalThis.crypto.randomUUID()
    replyRequestId.current = requestId
    setReplySaving(true)
    setReplyError('')
    setReplyNotice('')
    try {
      const result = await appServices.contacts.sendConversationMessage(dealerId, selected.id, {
        clientMessageId: requestId, content: replyDraft, ...(proposalProof ? { inventoryProof: proposalProof } : {}),
      })
      const saved = result.message
      setSelectedConversation((current) => current ? { ...current, messages: [...current.messages.filter((message) => message.id !== saved.id), saved] } : current)
      if (saved.status === 'pending' || saved.status === 'uncertain') {
        setReplyUncertain(true)
        setReplyError(saved.status === 'uncertain' ? 'No pudimos confirmar la entrega. Verifica la conversación antes de volver a intentar.' : 'El mensaje sigue en proceso. Espera la confirmación antes de responder de nuevo.')
        return
      }
      setItems((current) => current.map((item) => item.id === selected.id
        ? { ...item, lastMessage: saved.content, lastDirection: 'outbound', lastActivity: saved.createdAt }
        : item))
      setReplyDraft('')
      setProposalProof(null)
      setReplyNotice('Mensaje enviado.')
      replyRequestId.current = null
    } catch (cause) {
      const payload = cause instanceof HttpError ? cause.payload : {}
      const saved = payload.message && typeof payload.message === 'object' ? payload.message as ContactMessage : undefined
      if (saved) setSelectedConversation((current) => current ? { ...current, messages: [...current.messages.filter((message) => message.id !== saved.id), saved] } : current)
      const uncertain = saved?.status === 'uncertain'
      setReplyUncertain(Boolean(uncertain))
      setReplyError(cause instanceof Error ? cause.message : 'No pudimos confirmar el envío. Puedes volver a consultar el estado.')
    } finally {
      setReplySaving(false)
    }
  }

  useEffect(() => {
    if (!selected || !dealerId) { setSelectedConversation(null); return }
    let active = true
    setDetailLoading(true)
    setDetailError('')
    setSelectedConversation(null)
    setReplyDraft('')
    setProposalProof(null)
    setReplyError('')
    setReplyNotice('')
    setReplyUncertain(false)
    replyRequestId.current = null
    appServices.contacts.get(dealerId, selected.contactId).then((contact) => {
      if (active) setSelectedConversation(contact.conversations.find((item) => item.id === selected.id) ?? null)
    }).catch((cause: unknown) => {
      if (active) setDetailError(cause instanceof Error ? cause.message : 'No pudimos cargar los mensajes.')
    }).finally(() => { if (active) setDetailLoading(false) })
    return () => { active = false }
  }, [dealerId, selected?.id, selected?.contactId])

  const threadMessages = useMemo(() => [
    ...(selectedConversation?.messages ?? []),
  ].sort((left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt)), [selectedConversation])
  const latestOutbound = [...threadMessages].reverse().find((message) => message.direction === 'outbound')
  const deliveryBlocked = replyUncertain || latestOutbound?.status === 'pending' || latestOutbound?.status === 'uncertain'

  return <section className={`inbox-view ${selected ? 'inbox-view--detail' : ''}`} aria-labelledby="inbox-title">
      <header className="inbox-heading"><div><span className="eyebrow">CONVERSACIONES DEL DEALER</span><h1 id="inbox-title">Bandeja</h1><p>{selected ? `Conversación con ${contactLabel({ displayName: selected.contactName, phone: selected.phone, email: null })}` : 'Revisa y busca conversaciones por nombre, teléfono, mensaje o canal.'}</p></div>{selected && <button type="button" className="secondary inbox-back-button" aria-label="Regresar a la bandeja" onClick={() => { setSelectedId(''); if (focusConversationId) onShowAll() }}>← Volver</button>}</header>
    {!selected && <div className="inbox-toolbar"><div className="inbox-dealer-scope"><small>ACCESO DEL DEALER</small><strong>{activeDealer?.name || (loading ? 'Cargando dealer…' : 'Dealer no disponible')}</strong></div><div className={`inbox-ai-agent-status is-${agentAvailability}`} role="status" aria-label={`Copiloto ${agentAvailabilityLabels[agentAvailability].toLowerCase()}`}><span className="inbox-ai-agent-status-dot" aria-hidden="true"/><span>Copiloto</span><strong>{agentAvailabilityLabels[agentAvailability]}</strong></div><label className="inbox-channel-filter"><span>Canal</span><select aria-label="Filtrar por canal" value={channel} onChange={(event) => setChannel(event.target.value)}><option value="">Todos los canales</option><option value="messenger">Messenger</option><option value="instagram">Instagram</option><option value="whatsapp">WhatsApp</option></select></label><button className={`secondary inbox-unread-filter ${unreadOnly ? 'active' : ''}`} aria-pressed={unreadOnly} onClick={() => setUnreadOnly((value) => !value)}>No leídas</button><span className="inbox-count">{items.length} mostradas · {total} {unreadOnly ? 'sin leer' : 'conversaciones'}</span></div>}
    {error ? <div className="inbox-error" role="alert"><p>{error}</p><button className="secondary" onClick={() => setRetryCount((value) => value + 1)}>Reintentar</button></div> : <div className={`inbox-workspace ${selected ? 'is-detail' : 'is-list'}`}>
      {!selected && <aside className="inbox-list-panel" aria-label="Lista de conversaciones"><div className="inbox-list-heading"><strong>Recientes</strong><span>{loading ? 'Cargando…' : items.length}</span></div>
        {loading && offset === 0 ? <p className="inbox-empty">Cargando conversaciones…</p> : items.length ? <><ul className="inbox-conversation-list">{items.map((item) => <li key={item.id}><button className={`inbox-conversation-card ${item.id === selectedId ? 'selected' : ''} ${item.isRead ? '' : 'unread'}`} aria-current={item.id === selectedId ? 'true' : undefined} onClick={() => setSelectedId(item.id)}><span className="inbox-avatar">{contactInitials(contactLabel({ displayName: item.contactName, phone: item.phone, email: null }))}</span><span className="inbox-card-main"><span className="inbox-card-top"><strong translate="no">{contactLabel({ displayName: item.contactName, phone: item.phone, email: null })}</strong><time>{dateLabel(item.lastActivity)}</time></span><span className="inbox-card-preview" translate="no">{item.lastMessage || 'Sin mensajes registrados'}</span><span className="inbox-card-meta"><span>{channels[item.channel.toLowerCase()] || item.channel}</span><span>{item.assignedUserName ? `Asignada a ${item.assignedUserName}` : 'Sin asignar'}</span><span>{item.isRead ? 'Leída' : 'No leída'}</span></span></span></button></li>)}</ul>{items.length < total && <button className="secondary inbox-load-more" disabled={loading} onClick={() => setOffset(items.length)}>{loading ? 'Cargando…' : 'Cargar más conversaciones'}</button>}</> : <div className="inbox-empty"><Icon name="inbox" size={19} /><strong>{search.trim() ? 'No encontramos conversaciones' : unreadOnly ? 'No hay conversaciones sin leer' : 'No hay conversaciones'}</strong><span>{search.trim() ? 'Prueba con otro nombre, teléfono o mensaje.' : 'Cuando lleguen mensajes al dealer, aparecerán aquí.'}</span>{search.trim() && <button className="secondary" onClick={() => onSearch('')}>Limpiar búsqueda</button>}</div>}
      </aside>}
      {selected && <section className="inbox-thread-panel" aria-label="Detalle de conversación">
        <>
          <header className="inbox-thread-heading"><span className="inbox-avatar">{contactInitials(contactLabel({ displayName: selected.contactName, phone: selected.phone, email: null }))}</span><div><h2 translate="no">{contactLabel({ displayName: selected.contactName, phone: selected.phone, email: null })}</h2><p>{channels[selected.channel.toLowerCase()] || selected.channel} · {selected.phone || 'Sin teléfono'}</p></div><span className="inbox-thread-state">{selected.state === 'open' ? 'Abierta' : selected.state}</span></header>
          <div className="inbox-assignment-controls"><label>Asignada a<select aria-label="Asignar conversación" value={selected.assignedUserId ?? ''} disabled={updating || !canAssign} onChange={(event) => void updateSelected({ assignedUserId: event.target.value || null })}><option value="">Sin asignar</option>{assignees.map((person) => <option key={person.id} value={person.id}>{person.displayName}</option>)}</select></label><button className="secondary" disabled={updating} onClick={() => void updateSelected({ isRead: !selected.isRead })}>{selected.isRead ? 'Marcar no leída' : 'Marcar leída'}</button></div>
          {actionError && <p className="inbox-action-error" role="alert">{actionError}</p>}
          <div className="inbox-thread-content">
          <div className="inbox-thread-messages" role="region" aria-label="Historial de mensajes" tabIndex={0}>
            {detailLoading ? <p className="inbox-thread-message-state">Cargando mensajes…</p> : detailError ? <p className="inbox-thread-message-state error">{detailError}</p> : threadMessages.length ? threadMessages.map((message) => <article className={`inbox-message ${message.direction === 'outbound' ? 'outbound' : ''} ${message.status === 'failed' ? 'delivery-failed' : ''} ${message.status === 'uncertain' ? 'delivery-uncertain' : ''}`} key={message.id}><p translate="no">{message.content}</p><small>{message.direction === 'outbound' ? message.senderName || 'Equipo' : 'Contacto'} · {dateLabel(message.createdAt)}{message.status === 'sent' ? ' · Enviado' : message.status === 'pending' ? ' · Enviando' : message.status === 'failed' ? ' · No enviado' : message.status === 'uncertain' ? ' · Entrega sin confirmar' : ''}</small></article>) : <p className="inbox-thread-message-state">Esta conversación todavía no tiene mensajes.</p>}
          </div>
          {selectedConversation && !detailError && <CommercialQualificationPanel dealerId={dealerId} conversationId={selected.id} contactId={selected.contactId} messages={threadMessages} />}
          </div>
          {selectedConversation && !detailError ? <div className="inbox-reply-area">
            {replyNotice && <p className="inbox-reply-success" role="status">{replyNotice}</p>}
            {replyError && <p className="inbox-reply-error" role="alert">{replyError}</p>}
            <form className="inbox-reply-form" onSubmit={sendReply}>
              <div className="inbox-reply-label-row"><label htmlFor="inbox-reply-draft">Responder</label><div className="inbox-reply-tools"><button type="button" className="secondary" onClick={() => setShowInventoryProposal(true)} disabled={replySaving || detailLoading || deliveryBlocked}>Proponer vehículos</button>{conversationAgents.length > 0 && <button type="button" className="secondary inbox-agent-draft-button" onClick={() => { setSelectedAgentId(conversationAgents[0]?.id ?? ''); setAgentDraftError(''); setConfirmAgentProcessing(false); setShowAgentDraft(true) }} disabled={replySaving || detailLoading || deliveryBlocked}><Icon name="brain" size={14} />Crear borrador con IA</button>}</div></div>
              {proposalProof && <p className="inbox-proposal-proof">Propuesta vinculada al VIN {proposalProof.vin}, USD {(proposalProof.priceCents / 100).toFixed(2)}, versión {proposalProof.rowVersion}. <button type="button" className="secondary" onClick={() => { setProposalProof(null); setReplyDraft(''); replyRequestId.current = null }}>Quitar propuesta</button></p>}
              <textarea id="inbox-reply-draft" aria-label="Escribe tu mensaje" rows={3} maxLength={2000} value={replyDraft} onChange={(event) => setReplyDraft(event.target.value)} placeholder="Escribe un mensaje…" disabled={replySaving || deliveryBlocked} readOnly={Boolean(proposalProof)} />
              <footer><span>{replyDraft.length}/2000</span><button className="primary" type="submit" disabled={!replyDraft.trim() || replySaving || detailLoading || deliveryBlocked}>{replySaving ? 'Enviando…' : deliveryBlocked ? 'Entrega en revisión' : replyError ? 'Reintentar envío' : 'Enviar mensaje'}</button></footer>
            </form>
          </div> : <footer className="inbox-readonly-note">El historial no está disponible en este momento.</footer>}
        </>
      </section>}
    </div>}
    {showInventoryProposal && selected && selectedConversation?.id === selected.id && <SavedProposal dealerId={dealerId} conversationId={selected.id} agentId={conversationAgents[0]?.id} messages={threadMessages} onClose={() => setShowInventoryProposal(false)} onSelect={(unit, content) => { setReplyDraft(content); setProposalProof(unit.proof); setReplyError(''); setReplyNotice('Propuesta lista para revisar. La disponibilidad se comprobará al enviar.'); replyRequestId.current = null; setShowInventoryProposal(false) }} />}
    {showAgentDraft && selected && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget && !agentDraftLoading) closeAgentDraft() }}><section className="dialog inbox-agent-draft-dialog" role="dialog" aria-modal="true" aria-labelledby="inbox-agent-draft-title"><header><span className="dialog-icon"><Icon name="brain" size={17} /></span><button className="icon-button" aria-label="Cerrar" onClick={closeAgentDraft} disabled={agentDraftLoading}><Icon name="close" /></button></header><h2 id="inbox-agent-draft-title">Crear borrador con IA</h2><p>Se enviarán a OpenAI los últimos mensajes, los hechos activos, la configuración de SofIA para este dealer y las instrucciones y base aprobada del agente. La política y clasificación A/B/C de SofIA se mantienen como base. No se enviará ningún mensaje automáticamente.</p><label>Agente de SofIA<select value={selectedAgentId} onChange={(event) => setSelectedAgentId(event.target.value)}>{conversationAgents.map((agent) => <option key={agent.id} value={agent.id}>{agent.name} · {agent.model}</option>)}</select></label><label className="inbox-agent-consent"><input type="checkbox" checked={confirmAgentProcessing} onChange={(event) => setConfirmAgentProcessing(event.target.checked)} /><span>Confirmo que quiero enviar este contexto a OpenAI para preparar un borrador.</span></label>{agentDraftError && <p className="conversation-agents-error" role="alert">{agentDraftError}</p>}<footer><button type="button" className="secondary" onClick={closeAgentDraft} disabled={agentDraftLoading}>Cancelar</button><button type="button" className="primary" onClick={() => void generateAgentDraft()} disabled={!confirmAgentProcessing || !selectedAgentId || agentDraftLoading}>{agentDraftLoading ? 'Generando…' : 'Generar borrador'}</button></footer></section></div>}
  </section>
}
