import { uiLocale } from '../../i18n/ui-locale'
import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import SavedProposal from './SavedProposal'
import SofiaAssistancePanel from './SofiaAssistancePanel'
import { useSofiaAssistance } from './useSofiaAssistance'
import MessageDelivery from './MessageDelivery'
import MessageAttachments from './MessageAttachments'
import AttachmentComposer from './AttachmentComposer'
import InboxListResizeHandle from './InboxListResizeHandle'
import { conversationDraftKey, type ReplyDraft, type AttachmentDraft } from './inbox-drafts'

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type {
  ContactConversation,
  ContactDealer,
  ContactDetail,
  ContactMessage,
  InboxAssignee,
  InboxConversation,
} from '../../../domain/contact/contact'
import { contactInitials, contactLabel } from '../../../domain/contact/contact'
import { HttpError } from '../../../infrastructure/http/http-client'
import Icon from '../../components/Icon'
import CommercialQualificationPanel from './CommercialQualificationPanel'
import type {
  ConversationAgent,
  SofiaAssistanceContext,
} from '../../../domain/conversation-agent/conversation-agent'
import type { InventoryOfferProof } from '../../../domain/inventory/inventory'

const channels: Record<string, string> = {
  messenger: 'Messenger',
  facebook: 'Facebook',
  fb: 'Facebook',
  instagram: 'Instagram',
  ig: 'Instagram',
  whatsapp: 'WhatsApp',
}
type AgentAvailability = 'loading' | 'active' | 'inactive' | 'unavailable'
const agentAvailabilityLabels: Record<AgentAvailability, string> = {
  loading: 'Consultando…',
  active: 'Solo borradores',
  inactive: 'Desactivado',
  unavailable: 'No disponible',
}

function dateLabel(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Fecha no disponible'
    : new Intl.DateTimeFormat(uiLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function InboxView({
  search,
  onSearch,
  focusConversationId = '',
  focusDealerId = '',
  onShowAll = () => {},
}: {
  search: string
  onSearch: (value: string) => void
  focusConversationId?: string
  focusDealerId?: string
  onShowAll?: () => void
}) {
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
  const assistance = useSofiaAssistance(dealerId, selectedId)
  const [agentReviewDraft, setAgentReviewDraft] = useState('')
  const [replaceDraftConfirmed, setReplaceDraftConfirmed] = useState(false)
  const agentReviewContext = useRef<SofiaAssistanceContext | null>(null)
  const [selectedConversation, setSelectedConversation] = useState<ContactConversation | null>(null)
  const [selectedContact, setSelectedContact] = useState<ContactDetail | null>(null)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [focusMode, setFocusMode] = useState(false)
  const [composerExpanded, setComposerExpanded] = useState(false)
  const [overlayDetails, setOverlayDetails] = useState(
    () => window.matchMedia?.('(max-width: 1599px)').matches ?? true,
  )
  const detailsTrigger = useRef<HTMLButtonElement>(null)
  const workspaceRef = useRef<HTMLDivElement>(null)
  const historyRegion = useRef<HTMLDivElement>(null)
  const historyPinned = useRef(true)
  const viewedConversation = useRef('')
  const replyDrafts = useRef(new Map<string, ReplyDraft>())
  const attachmentDrafts = useRef(new Map<string, AttachmentDraft>())
  const [replyDraft, setReplyDraft] = useState('')
  const [proposalProof, setProposalProof] = useState<InventoryOfferProof | null>(null)
  const [replyError, setReplyError] = useState('')
  const [replyNotice, setReplyNotice] = useState('')
  const [replyUncertain, setReplyUncertain] = useState(false)
  const [replySaving, setReplySaving] = useState(false)
  const [mediaSending, setMediaSending] = useState(false)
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
  const [refreshingHistory, setRefreshingHistory] = useState(false)
  const [historyError, setHistoryError] = useState('')
  const [actionError, setActionError] = useState('')
  const [updating, setUpdating] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const selected = useMemo(
    () => items.find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  )
  draftContext.current = `${dealerId}:${selectedId}`
  const latestReplyDraft = useRef<ReplyDraft>({
    text: '',
    proof: null,
    requestId: null,
    uncertain: false,
  })
  latestReplyDraft.current = {
    text: replyDraft,
    proof: proposalProof,
    requestId: replyRequestId.current,
    uncertain: replyUncertain,
  }
  const en = uiLocale() === 'en-US'
  useEffect(() => {
    const query = window.matchMedia?.('(max-width: 1599px)')
    if (!query) return
    const update = () => setOverlayDetails(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  function chooseConversation(id: string) {
    if (replySaving || mediaSending) return
    if (selected)
      replyDrafts.current.set(conversationDraftKey(dealerId, selected.id), latestReplyDraft.current)
    setSelectedId(id)
    setDetailsOpen(false)
    setComposerExpanded(false)
    if (!id) setFocusMode(false)
    if (!id && focusConversationId) onShowAll()
  }

  function closeDetails() {
    setDetailsOpen(false)
    detailsTrigger.current?.focus({ preventScroll: true })
  }

  const activeDealer = dealers.find((dealer) => dealer.id === dealerId)

  useEffect(() => {
    setOffset(0)
    setItems([])
    setTotal(0)
    setSelectedId('')
    setFocusMode(false)
    setDetailsOpen(false)
  }, [dealerId, search, channel, unreadOnly, focusConversationId])
  useEffect(() => {
    setShowAgentDraft(false)
    setConfirmAgentProcessing(false)
    setShowInventoryProposal(false)
  }, [dealerId, selectedId])

  useEffect(() => {
    let active = true
    setCanAssign(false)
    if (dealerId)
      appServices.dealerPolicy
        .get(dealerId, 'dealer')
        .then((policy) => {
          if (active) setCanAssign(policy.canEdit === true)
        })
        .catch(() => {
          if (active) setCanAssign(false)
        })
    return () => {
      active = false
    }
  }, [dealerId])

  const closeAgentDraft = () => {
    setShowAgentDraft(false)
    setConfirmAgentProcessing(false)
    setAgentReviewDraft('')
    setReplaceDraftConfirmed(false)
    agentReviewContext.current = null
  }

  useEffect(() => {
    let active = true
    appServices.contacts
      .listDealers()
      .then(requireSingleDealer)
      .then((result) => {
        if (!active) return
        setDealers(result)
        setDealerId((current) =>
          focusDealerId && result.some((dealer) => dealer.id === focusDealerId)
            ? focusDealerId
            : current || result[0]?.id || '',
        )
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : 'No pudimos cargar los dealers asociados.',
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [retryCount, focusDealerId])

  useEffect(() => {
    if (!dealerId) return
    let active = true
    setLoading(true)
    setError('')
    const timer = window.setTimeout(
      () => {
        Promise.all([
          appServices.contacts.listConversations(dealerId, {
            search,
            channel,
            unreadOnly,
            offset,
            conversationId: focusConversationId,
          }),
          appServices.contacts.listConversationAssignees(dealerId),
        ])
          .then(([result, people]) => {
            if (!active) return
            setItems((current) =>
              offset === 0 ? result.conversations : [...current, ...result.conversations],
            )
            setTotal(result.total)
            setAssignees(people)
            if (offset === 0)
              setSelectedId((current) =>
                result.conversations.some((item) => item.id === (focusConversationId || current))
                  ? focusConversationId || current
                  : '',
              )
          })
          .catch((cause: unknown) => {
            if (active) {
              if (offset === 0) setItems([])
              setError(
                cause instanceof Error ? cause.message : 'No pudimos cargar las conversaciones.',
              )
            }
          })
          .finally(() => {
            if (active) setLoading(false)
          })
      },
      search.trim() ? 180 : 0,
    )
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [dealerId, search, channel, unreadOnly, offset, retryCount, focusConversationId])

  useEffect(() => {
    if (!dealerId) {
      setConversationAgents([])
      setAgentAvailability('unavailable')
      return
    }
    let active = true
    setAgentAvailability('loading')
    appServices.conversationAgents
      .list(dealerId)
      .then((agents) => {
        if (!active) return
        const enabledAgents = agents.filter((agent) => agent.enabled)
        setConversationAgents(enabledAgents)
        setAgentAvailability(enabledAgents.length > 0 ? 'active' : 'inactive')
      })
      .catch(() => {
        if (!active) return
        setConversationAgents([])
        setAgentAvailability('unavailable')
      })
    return () => {
      active = false
    }
  }, [dealerId])

  const generateAgentDraft = async () => {
    if (
      !selected ||
      !dealerId ||
      !selectedAgentId ||
      !confirmAgentProcessing ||
      agentDraftLoading ||
      !assistance.context ||
      assistance.context.blockReason
    )
      return
    const requestedContext = draftContext.current
    const reviewContext = assistance.context
    setAgentDraftLoading(true)
    setAgentDraftError('')
    try {
      const result = await appServices.conversationAgents.draft(
        dealerId,
        selectedAgentId,
        selected.id,
      )
      if (draftContext.current !== requestedContext) return
      setAgentReviewDraft(result.draft)
      agentReviewContext.current = reviewContext
      setReplaceDraftConfirmed(false)
    } catch (cause) {
      if (draftContext.current === requestedContext)
        setAgentDraftError(
          cause instanceof Error ? cause.message : 'No pudimos generar el borrador.',
        )
    } finally {
      setAgentDraftLoading(false)
    }
  }

  const applyAgentDraft = async () => {
    if (
      !agentReviewDraft.trim() ||
      agentReviewDraft.length > 2000 ||
      agentDraftLoading ||
      (replyDraft.trim() && !replaceDraftConfirmed)
    )
      return
    const requested = draftContext.current
    setAgentDraftLoading(true)
    setAgentDraftError('')
    try {
      const latest = await assistance.refresh()
      const previous = agentReviewContext.current
      if (draftContext.current !== requested) return
      if (
        !latest ||
        latest.blockReason ||
        !previous ||
        latest.revision !== previous.revision ||
        latest.latestInboundId !== previous.latestInboundId ||
        latest.latestMessageId !== previous.latestMessageId ||
        latest.policyVersion !== previous.policyVersion ||
        latest.policyRevision !== previous.policyRevision ||
        latest.preferredLanguage !== previous.preferredLanguage ||
        JSON.stringify(latest.facts) !== JSON.stringify(previous.facts) ||
        JSON.stringify(latest.objectives) !== JSON.stringify(previous.objectives)
      ) {
        setAgentDraftError(
          en
            ? 'The case changed. Refresh and create a new draft.'
            : 'El caso cambió. Actualiza y genera un borrador nuevo.',
        )
        return
      }
      setReplyDraft(agentReviewDraft)
      setProposalProof(null)
      replyRequestId.current = null
      setReplyNotice(
        en
          ? 'Reviewed draft ready. Sending remains your decision.'
          : 'Borrador revisado y listo. Tú decides si lo envías.',
      )
      closeAgentDraft()
    } finally {
      setAgentDraftLoading(false)
    }
  }

  const updateSelected = async (input: { assignedUserId?: string | null; isRead?: boolean }) => {
    if (!selected || !dealerId || updating) return
    setUpdating(true)
    setActionError('')
    try {
      await appServices.contacts.updateConversation(dealerId, selected.id, input)
      setItems((current) =>
        current.map((item) =>
          item.id !== selected.id
            ? item
            : {
                ...item,
                ...(Object.hasOwn(input, 'assignedUserId')
                  ? {
                      assignedUserId: input.assignedUserId ?? null,
                      assignedUserName:
                        assignees.find((person) => person.id === input.assignedUserId)
                          ?.displayName ?? null,
                    }
                  : {}),
                ...(Object.hasOwn(input, 'isRead') ? { isRead: input.isRead ?? item.isRead } : {}),
              },
        ),
      )
      if (unreadOnly && input.isRead === true) {
        setItems((current) => current.filter((item) => item.id !== selected.id))
        setTotal((current) => Math.max(0, current - 1))
        setSelectedId('')
        setRetryCount((current) => current + 1)
      }
    } catch (cause) {
      setActionError(
        cause instanceof Error ? cause.message : 'No pudimos actualizar la conversación.',
      )
    } finally {
      setUpdating(false)
    }
  }

  const sendReply = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (
      !selected ||
      !selectedConversation ||
      !dealerId ||
      !replyDraft.trim() ||
      replySaving ||
      replyUncertain
    )
      return
    const requestContext = draftContext.current
    const submittedDraft = { text: replyDraft, proof: proposalProof }
    const requestId = replyRequestId.current ?? globalThis.crypto.randomUUID()
    replyRequestId.current = requestId
    setReplySaving(true)
    setReplyError('')
    setReplyNotice('')
    try {
      const result = await appServices.contacts.sendConversationMessage(dealerId, selected.id, {
        clientMessageId: requestId,
        content: replyDraft,
        ...(proposalProof ? { inventoryProof: proposalProof } : {}),
      })
      const saved = result.message
      replyDrafts.current.set(
        requestContext,
        saved.status === 'sent'
          ? { text: '', proof: null, requestId: null, uncertain: false }
          : { ...submittedDraft, requestId, uncertain: true },
      )
      if (draftContext.current !== requestContext) return
      setSelectedConversation((current) =>
        current
          ? {
              ...current,
              messages: [...current.messages.filter((message) => message.id !== saved.id), saved],
            }
          : current,
      )
      if (saved.status === 'pending' || saved.status === 'uncertain') {
        setReplyUncertain(true)
        setReplyError(
          saved.status === 'uncertain'
            ? 'No pudimos confirmar la entrega. Verifica la conversación antes de volver a intentar.'
            : 'El mensaje sigue en proceso. Espera la confirmación antes de responder de nuevo.',
        )
        return
      }
      setItems((current) =>
        current.map((item) =>
          item.id === selected.id
            ? {
                ...item,
                lastMessage: saved.content,
                lastDirection: 'outbound',
                lastActivity: saved.createdAt,
              }
            : item,
        ),
      )
      setReplyDraft('')
      setProposalProof(null)
      setReplyNotice(
        uiLocale() === 'en-US'
          ? 'Meta accepted the message. Delivery is pending confirmation.'
          : 'Meta aceptó el mensaje. La entrega está pendiente de confirmar.',
      )
      replyRequestId.current = null
    } catch (cause) {
      const payload = cause instanceof HttpError ? cause.payload : {}
      const saved =
        payload.message && typeof payload.message === 'object'
          ? (payload.message as ContactMessage)
          : undefined
      replyDrafts.current.set(requestContext, {
        ...submittedDraft,
        requestId,
        uncertain: saved?.status === 'uncertain' || saved?.status === 'pending',
      })
      if (draftContext.current !== requestContext) return
      if (saved)
        setSelectedConversation((current) =>
          current
            ? {
                ...current,
                messages: [...current.messages.filter((message) => message.id !== saved.id), saved],
              }
            : current,
        )
      const uncertain = saved?.status === 'uncertain'
      setReplyUncertain(Boolean(uncertain))
      setReplyError(
        cause instanceof Error
          ? cause.message
          : 'No pudimos confirmar el envío. Puedes volver a consultar el estado.',
      )
    } finally {
      setReplySaving(false)
    }
  }

  useEffect(() => {
    if (!selected || !dealerId) {
      setSelectedConversation(null)
      return
    }
    let active = true
    setDetailLoading(true)
    setDetailError('')
    setSelectedConversation(null)
    const key = conversationDraftKey(dealerId, selected.id)
    const cached = replyDrafts.current.get(key)
    setReplyDraft(cached?.text ?? '')
    setProposalProof(cached?.proof ?? null)
    setReplyError('')
    setReplyNotice('')
    setReplyUncertain(cached?.uncertain ?? false)
    replyRequestId.current = cached?.requestId ?? null
    setSelectedContact(null)
    appServices.contacts
      .get(dealerId, selected.contactId)
      .then((contact) => {
        if (active) {
          setSelectedContact(contact)
          setSelectedConversation(
            contact.conversations.find((item) => item.id === selected.id) ?? null,
          )
        }
      })
      .catch((cause: unknown) => {
        if (active)
          setDetailError(cause instanceof Error ? cause.message : 'No pudimos cargar los mensajes.')
      })
      .finally(() => {
        if (active) setDetailLoading(false)
      })
    return () => {
      active = false
      replyDrafts.current.set(key, latestReplyDraft.current)
    }
  }, [dealerId, selected?.id, selected?.contactId])

  const threadMessages = useMemo(
    () =>
      [...(selectedConversation?.messages ?? [])].sort(
        (left, right) => Date.parse(left.createdAt) - Date.parse(right.createdAt),
      ),
    [selectedConversation],
  )
  useEffect(() => {
    if (!selectedConversation || !historyRegion.current) return
    if (viewedConversation.current !== selectedConversation.id) {
      viewedConversation.current = selectedConversation.id
      historyPinned.current = true
    }
    if (historyPinned.current) historyRegion.current.scrollTop = historyRegion.current.scrollHeight
  }, [selectedConversation?.id, threadMessages.length])
  const latestOutbound = [...threadMessages]
    .reverse()
    .find((message) => message.direction === 'outbound')
  const deliveryBlocked =
    assistance.context?.blockReason === 'opt_out' ||
    replyUncertain ||
    mediaSending ||
    latestOutbound?.status === 'pending' ||
    latestOutbound?.status === 'uncertain'

  async function refreshHistory() {
    if (!selected || !dealerId || refreshingHistory) return
    const requestedContext = draftContext.current
    void assistance.refresh()
    setRefreshingHistory(true)
    setHistoryError('')
    try {
      const contact = await appServices.contacts.get(dealerId, selected.contactId)
      if (draftContext.current === requestedContext) {
        setDetailError('')
        setSelectedContact(contact)
        setSelectedConversation(
          contact.conversations.find((item) => item.id === selected.id) ?? null,
        )
      }
    } catch {
      if (draftContext.current === requestedContext)
        setHistoryError(
          uiLocale() === 'en-US'
            ? 'Could not refresh delivery status.'
            : 'No pudimos actualizar el estado de entrega.',
        )
    } finally {
      setRefreshingHistory(false)
    }
  }

  return (
    <section
      className={`inbox-view inbox-workbench ${selected ? 'inbox-view--detail' : ''} ${focusMode ? 'is-focused' : ''} ${detailsOpen && !overlayDetails ? 'has-details' : ''}`}
      aria-labelledby="inbox-title"
    >
      {selected ? (
        <h1 id="inbox-title" className="inbox-screen-title">
          {en ? 'Inbox' : 'Bandeja'}
        </h1>
      ) : (
        <header className="inbox-heading">
          <div>
            <h1 id="inbox-title">{en ? 'Inbox' : 'Bandeja'}</h1>
            <p>
              {en
                ? 'Your dealer’s conversations, in one place.'
                : 'Las conversaciones de tu dealer, en un solo lugar.'}
            </p>
          </div>
        </header>
      )}
      {error ? (
        <div className="inbox-error" role="alert">
          <p>{error}</p>
          <button className="secondary" onClick={() => setRetryCount((value) => value + 1)}>
            {en ? 'Retry' : 'Reintentar'}
          </button>
        </div>
      ) : (
        <div ref={workspaceRef} className={`inbox-workspace ${selected ? 'is-detail' : 'is-list'}`}>
          <aside
            className="inbox-list-panel"
            id="inbox-conversations"
            aria-label={en ? 'Conversation list' : 'Lista de conversaciones'}
          >
            <div className="inbox-list-heading">
              <div>
                <h2>{en ? 'Conversations' : 'Conversaciones'}</h2>
                <small translate="no">{activeDealer?.name || (loading ? '…' : '')}</small>
              </div>
              <span>{loading ? '…' : total}</span>
            </div>
            <div className="inbox-list-filters">
              <label>
                <span className="inbox-screen-title">{en ? 'Channel' : 'Canal'}</span>
                <select
                  aria-label={en ? 'Filter by channel' : 'Filtrar por canal'}
                  value={channel}
                  disabled={replySaving || mediaSending}
                  onChange={(event) => setChannel(event.target.value)}
                >
                  <option value="">{en ? 'All channels' : 'Todos los canales'}</option>
                  <option value="messenger">Messenger</option>
                  <option value="instagram">Instagram</option>
                  <option value="whatsapp">WhatsApp</option>
                </select>
              </label>
              <button
                type="button"
                className={`inbox-unread-filter ${unreadOnly ? 'active' : ''}`}
                disabled={replySaving || mediaSending}
                aria-pressed={unreadOnly}
                onClick={() => setUnreadOnly((value) => !value)}
              >
                {en ? 'Unread' : 'No leídas'}
              </button>
            </div>
            {loading && offset === 0 ? (
              <p className="inbox-empty" role="status">
                {en ? 'Loading conversations…' : 'Cargando conversaciones…'}
              </p>
            ) : items.length ? (
              <ul className="inbox-conversation-list">
                {items.map((item) => (
                  <li key={item.id}>
                    <button
                      disabled={replySaving || mediaSending}
                      className={`inbox-conversation-card ${item.id === selectedId ? 'selected' : ''} ${item.isRead ? '' : 'unread'}`}
                      aria-current={item.id === selectedId ? 'true' : undefined}
                      onClick={() => chooseConversation(item.id)}
                    >
                      <span className="inbox-avatar">
                        {contactInitials(
                          contactLabel({
                            displayName: item.contactName,
                            phone: item.phone,
                            email: null,
                          }),
                        )}
                      </span>
                      <span className="inbox-card-main">
                        <span className="inbox-card-top">
                          <strong translate="no">
                            {contactLabel({
                              displayName: item.contactName,
                              phone: item.phone,
                              email: null,
                            })}
                          </strong>
                          <time>
                            {new Date(item.lastActivity).toLocaleDateString(uiLocale(), {
                              day: 'numeric',
                              month: 'short',
                            })}
                          </time>
                        </span>
                        <span className="inbox-card-preview" translate="no">
                          {item.lastMessage ||
                            (en ? 'No messages yet' : 'Sin mensajes registrados')}
                        </span>
                        <span className="inbox-card-meta">
                          <span>{channels[item.channel.toLowerCase()] || item.channel}</span>
                          <span translate="no">
                            {item.assignedUserName || (en ? 'Unassigned' : 'Sin asignar')}
                          </span>
                          {!item.isRead && (
                            <span
                              className="inbox-unread-dot"
                              aria-label={en ? 'Unread' : 'No leída'}
                            />
                          )}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="inbox-empty">
                <Icon name="inbox" size={24} />
                <strong>{en ? 'No conversations found' : 'No encontramos conversaciones'}</strong>
                <span>
                  {en ? 'Try a different search or filter.' : 'Prueba con otra búsqueda o filtro.'}
                </span>
                {search.trim() && (
                  <button className="secondary" onClick={() => onSearch('')}>
                    {en ? 'Clear search' : 'Limpiar búsqueda'}
                  </button>
                )}
              </div>
            )}
            {items.length < total && (
              <button
                className="secondary inbox-load-more"
                disabled={loading}
                onClick={() => setOffset(items.length)}
              >
                {loading
                  ? en
                    ? 'Loading…'
                    : 'Cargando…'
                  : en
                    ? 'Load more conversations'
                    : 'Cargar más conversaciones'}
              </button>
            )}
            <div className={`inbox-ai-agent-status is-${agentAvailability}`} role="status">
              <span className="inbox-ai-agent-status-dot" aria-hidden="true" />
              <span>
                {en ? 'Copilot' : 'Copiloto'} · {agentAvailabilityLabels[agentAvailability]}
              </span>
            </div>
          </aside>
          <InboxListResizeHandle workspaceRef={workspaceRef} en={en} />
          {selected ? (
            <section
              className="inbox-thread-panel"
              aria-label={en ? 'Conversation details' : 'Detalle de conversación'}
            >
              <header className="inbox-thread-heading">
                <button
                  type="button"
                  className="inbox-icon-button inbox-back-button"
                  disabled={replySaving || mediaSending}
                  aria-label={en ? 'Return to inbox' : 'Regresar a la bandeja'}
                  title={en ? 'Return to inbox' : 'Regresar a la bandeja'}
                  onClick={() => chooseConversation('')}
                >
                  <Icon name="arrow-left" size={18} />
                </button>
                <span className="inbox-avatar">
                  {contactInitials(
                    contactLabel({
                      displayName: selected.contactName,
                      phone: selected.phone,
                      email: null,
                    }),
                  )}
                </span>
                <div className="inbox-thread-identity">
                  <h2
                    translate="no"
                    title={contactLabel({
                      displayName: selected.contactName,
                      phone: selected.phone,
                      email: null,
                    })}
                  >
                    {contactLabel({
                      displayName: selected.contactName,
                      phone: selected.phone,
                      email: null,
                    })}
                  </h2>
                  <p>
                    <span>{channels[selected.channel.toLowerCase()] || selected.channel}</span>
                    <span aria-hidden="true"> · </span>
                    <span translate="no">
                      {selected.assignedUserName || (en ? 'Unassigned' : 'Sin asignar')}
                    </span>
                  </p>
                </div>
                <span className="inbox-thread-state">
                  {selected.state === 'open'
                    ? en
                      ? 'Open'
                      : 'Abierta'
                    : selected.state === 'paused'
                      ? en
                        ? 'Paused'
                        : 'Pausada'
                      : en
                        ? 'Closed'
                        : 'Cerrada'}
                </span>
                <div className="inbox-header-actions">
                  <button
                    type="button"
                    className="inbox-icon-button inbox-focus-button"
                    aria-expanded={!focusMode}
                    aria-controls="inbox-conversations"
                    title={
                      en
                        ? focusMode
                          ? 'Show conversation list'
                          : 'Hide conversation list'
                        : focusMode
                          ? 'Mostrar lista de conversaciones'
                          : 'Ocultar lista de conversaciones'
                    }
                    aria-label={
                      en
                        ? focusMode
                          ? 'Show conversation list'
                          : 'Hide conversation list'
                        : focusMode
                          ? 'Mostrar lista de conversaciones'
                          : 'Ocultar lista de conversaciones'
                    }
                    onClick={() => setFocusMode((value) => !value)}
                  >
                    <Icon name="inbox" size={17} />
                  </button>
                  <button
                    className="inbox-icon-button inbox-read-button"
                    type="button"
                    disabled={updating}
                    aria-label={
                      selected.isRead
                        ? en
                          ? 'Mark unread'
                          : 'Marcar no leída'
                        : en
                          ? 'Mark read'
                          : 'Marcar leída'
                    }
                    title={
                      selected.isRead
                        ? en
                          ? 'Mark unread'
                          : 'Marcar no leída'
                        : en
                          ? 'Mark read'
                          : 'Marcar leída'
                    }
                    onClick={() => void updateSelected({ isRead: !selected.isRead })}
                  >
                    <Icon name="mail" size={17} />
                  </button>
                  <button
                    className="inbox-icon-button"
                    type="button"
                    disabled={detailLoading || refreshingHistory}
                    aria-label={
                      en ? 'Refresh messages and delivery' : 'Actualizar mensajes y entrega'
                    }
                    title={en ? 'Refresh messages and delivery' : 'Actualizar mensajes y entrega'}
                    onClick={() => void refreshHistory()}
                  >
                    <Icon name="message-rotate" size={17} />
                  </button>
                  <button
                    ref={detailsTrigger}
                    className={`inbox-icon-button ${detailsOpen ? 'active' : ''}`}
                    type="button"
                    aria-label={en ? 'Contact details' : 'Detalles del contacto'}
                    title={en ? 'Contact details' : 'Detalles del contacto'}
                    aria-expanded={detailsOpen}
                    aria-controls="inbox-contact-details"
                    onClick={() => setDetailsOpen((value) => !value)}
                  >
                    <Icon name="user-round" size={18} />
                  </button>
                </div>
              </header>
              {(actionError || historyError) && (
                <p className="inbox-action-error" role="alert">
                  {actionError || historyError}
                </p>
              )}
              <div className="inbox-thread-content">
                <div
                  ref={historyRegion}
                  className="inbox-thread-messages"
                  role="region"
                  aria-label={en ? 'Message history' : 'Historial de mensajes'}
                  tabIndex={0}
                  aria-busy={detailLoading || refreshingHistory}
                  onScroll={(event) => {
                    const region = event.currentTarget
                    historyPinned.current =
                      region.scrollHeight - region.scrollTop - region.clientHeight < 60
                  }}
                >
                  {detailLoading ? (
                    <p className="inbox-thread-message-state" role="status">
                      {en ? 'Loading messages…' : 'Cargando mensajes…'}
                    </p>
                  ) : detailError ? (
                    <div className="inbox-thread-message-state error" role="alert">
                      <p>{detailError}</p>
                      <button className="secondary" onClick={() => void refreshHistory()}>
                        {en ? 'Retry' : 'Reintentar'}
                      </button>
                    </div>
                  ) : threadMessages.length ? (
                    threadMessages.map((message) => (
                      <article
                        className={`inbox-message ${message.direction === 'outbound' ? 'outbound' : ''} ${message.status === 'failed' ? 'delivery-failed' : ''} ${message.status === 'uncertain' ? 'delivery-uncertain' : ''}`}
                        key={message.id}
                      >
                        <p translate="no">{message.content}</p>
                        <MessageAttachments message={message} />
                        <small>
                          {message.direction === 'outbound'
                            ? message.senderName || (en ? 'Team' : 'Equipo')
                            : en
                              ? 'Contact'
                              : 'Contacto'}{' '}
                          · {dateLabel(message.createdAt)}
                          <MessageDelivery message={message} />
                        </small>
                      </article>
                    ))
                  ) : (
                    <p className="inbox-thread-message-state">
                      {en
                        ? 'This conversation has no messages yet.'
                        : 'Esta conversación todavía no tiene mensajes.'}
                    </p>
                  )}
                </div>
              </div>
              {selectedConversation && !detailError ? (
                <div className={`inbox-reply-area ${composerExpanded ? 'is-expanded' : ''}`}>
                  {replyNotice && (
                    <p className="inbox-reply-success" role="status">
                      {replyNotice}
                    </p>
                  )}
                  {replyError && (
                    <p className="inbox-reply-error" role="alert">
                      {replyError}
                    </p>
                  )}
                  <form id="inbox-reply-form" className="inbox-reply-form" onSubmit={sendReply}>
                    <div className="inbox-reply-label-row">
                      <label htmlFor="inbox-reply-draft">{en ? 'Reply' : 'Responder'}</label>
                      <button
                        type="button"
                        className="inbox-tool-button"
                        aria-expanded={composerExpanded}
                        aria-controls="inbox-reply-draft"
                        onClick={() => setComposerExpanded((value) => !value)}
                      >
                        {en
                          ? composerExpanded
                            ? 'Collapse reply'
                            : 'Expand reply'
                          : composerExpanded
                            ? 'Contraer respuesta'
                            : 'Ampliar respuesta'}
                        <Icon name="chevron" size={13} />
                      </button>
                    </div>
                    {proposalProof && (
                      <p className="inbox-proposal-proof">
                        VIN <span translate="no">{proposalProof.vin}</span> · USD{' '}
                        {(proposalProof.priceCents / 100).toFixed(2)}
                        <button
                          type="button"
                          className="inbox-tool-button"
                          onClick={() => {
                            setProposalProof(null)
                            setReplyDraft('')
                            replyRequestId.current = null
                          }}
                        >
                          {en ? 'Remove proposal' : 'Quitar propuesta'}
                        </button>
                      </p>
                    )}
                    <textarea
                      id="inbox-reply-draft"
                      aria-label={en ? 'Write your message' : 'Escribe tu mensaje'}
                      rows={2}
                      maxLength={2000}
                      value={replyDraft}
                      onChange={(event) => setReplyDraft(event.target.value)}
                      placeholder={en ? 'Write a message…' : 'Escribe un mensaje…'}
                      disabled={replySaving || deliveryBlocked}
                      readOnly={Boolean(proposalProof)}
                    />
                  </form>
                  <div className="inbox-composer-toolbar">
                    <AttachmentComposer
                      key={conversationDraftKey(dealerId, selected.id)}
                      dealerId={dealerId}
                      conversationId={selected.id}
                      draftCache={{
                        read: () =>
                          attachmentDrafts.current.get(conversationDraftKey(dealerId, selected.id)),
                        write: (value) =>
                          attachmentDrafts.current.set(
                            conversationDraftKey(dealerId, selected.id),
                            value,
                          ),
                      }}
                      disabled={
                        assistance.context?.blockReason === 'opt_out' ||
                        selectedConversation.state !== 'open' ||
                        replySaving ||
                        detailLoading ||
                        replyUncertain ||
                        latestOutbound?.status === 'pending' ||
                        latestOutbound?.status === 'uncertain'
                      }
                      onBusy={setMediaSending}
                      onChanged={refreshHistory}
                    />
                    <div className="inbox-reply-tools">
                      <button
                        type="button"
                        className="inbox-tool-button"
                        title={en ? 'Propose vehicles' : 'Proponer vehículos'}
                        onClick={() => setShowInventoryProposal(true)}
                        disabled={replySaving || detailLoading || deliveryBlocked}
                      >
                        <Icon name="car" size={17} />
                        <span>{en ? 'Vehicles' : 'Vehículos'}</span>
                      </button>
                      <button
                        type="button"
                        className="inbox-tool-button"
                        title={en ? 'SofIA context' : 'Contexto de SofIA'}
                        aria-label={en ? 'SofIA context' : 'Contexto de SofIA'}
                        onClick={() => {
                          setDetailsOpen(true)
                          window.requestAnimationFrame(() =>
                            document
                              .getElementById('sofia-assistance')
                              ?.scrollIntoView({ block: 'nearest' }),
                          )
                        }}
                      >
                        <Icon name="brain" size={16} />
                        <span>SofIA</span>
                      </button>
                    </div>
                    <span className="inbox-reply-counter">{replyDraft.length}/2000</span>
                    <button
                      className="primary inbox-send-reply"
                      type="submit"
                      form="inbox-reply-form"
                      disabled={
                        !replyDraft.trim() || replySaving || detailLoading || deliveryBlocked
                      }
                    >
                      {replySaving
                        ? en
                          ? 'Sending…'
                          : 'Enviando…'
                        : assistance.context?.blockReason === 'opt_out'
                          ? en
                            ? 'Contact opted out'
                            : 'Contacto dado de baja'
                          : deliveryBlocked
                            ? en
                              ? 'Delivery under review'
                              : 'Entrega en revisión'
                            : en
                              ? 'Send message'
                              : 'Enviar mensaje'}
                      <Icon name="arrow" size={16} />
                    </button>
                  </div>
                </div>
              ) : (
                <footer className="inbox-readonly-note">
                  {en
                    ? 'History is unavailable right now.'
                    : 'El historial no está disponible en este momento.'}
                </footer>
              )}
            </section>
          ) : (
            <section className="inbox-idle">
              <Icon name="inbox" size={30} />
              <h2>{en ? 'Select a conversation' : 'Selecciona una conversación'}</h2>
              <p>
                {en
                  ? 'Read, reply and review customer details here.'
                  : 'Lee, responde y consulta los datos del cliente desde aquí.'}
              </p>
            </section>
          )}
          {selected && detailsOpen && (
            <>
              {overlayDetails && (
                <button
                  className="inbox-details-backdrop"
                  data-modal-backdrop
                  aria-label={en ? 'Close contact details' : 'Cerrar detalles del contacto'}
                  onClick={closeDetails}
                />
              )}
              <aside
                id="inbox-contact-details"
                className={`inbox-contact-details ${overlayDetails ? 'is-overlay' : ''}`}
                role={overlayDetails ? 'dialog' : undefined}
                aria-modal={overlayDetails ? true : undefined}
                aria-labelledby="inbox-details-title"
              >
                <header>
                  <h2 id="inbox-details-title">
                    {en ? 'Contact details' : 'Detalles del contacto'}
                  </h2>
                  <button
                    className="inbox-icon-button"
                    type="button"
                    aria-label={en ? 'Close contact details' : 'Cerrar detalles del contacto'}
                    onClick={closeDetails}
                  >
                    <Icon name="close" size={17} />
                  </button>
                </header>
                <div className="inbox-details-content">
                  <section>
                    <h3>{en ? 'Contact' : 'Contacto'}</h3>
                    <strong translate="no">
                      {contactLabel({
                        displayName: selected.contactName,
                        phone: selected.phone,
                        email: null,
                      })}
                    </strong>
                    <dl>
                      <div>
                        <dt>{en ? 'Phone' : 'Teléfono'}</dt>
                        <dd translate="no">{selected.phone || '—'}</dd>
                      </div>
                      <div>
                        <dt>{en ? 'Email' : 'Correo'}</dt>
                        <dd translate="no">{selectedContact?.email || '—'}</dd>
                      </div>
                      <div>
                        <dt>{en ? 'Channel' : 'Canal'}</dt>
                        <dd>{channels[selected.channel.toLowerCase()] || selected.channel}</dd>
                      </div>
                    </dl>
                  </section>
                  <section className="inbox-assignment-controls">
                    <h3>{en ? 'Ownership' : 'Asignación'}</h3>
                    <label>
                      {en ? 'Assigned to' : 'Asignada a'}
                      <select
                        aria-label={en ? 'Assign conversation' : 'Asignar conversación'}
                        value={selected.assignedUserId ?? ''}
                        disabled={updating || !canAssign}
                        onChange={(event) =>
                          void updateSelected({ assignedUserId: event.target.value || null })
                        }
                      >
                        <option value="">{en ? 'Unassigned' : 'Sin asignar'}</option>
                        {assignees.map((person) => (
                          <option key={person.id} value={person.id} translate="no">
                            {person.displayName}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button
                      className="secondary"
                      disabled={updating}
                      onClick={() => void updateSelected({ isRead: !selected.isRead })}
                    >
                      {selected.isRead
                        ? en
                          ? 'Mark unread'
                          : 'Marcar no leída'
                        : en
                          ? 'Mark read'
                          : 'Marcar leída'}
                    </button>
                  </section>
                  <SofiaAssistancePanel
                    context={assistance.context}
                    loading={assistance.loading}
                    busy={assistance.busy}
                    error={assistance.error}
                    canDraft={conversationAgents.length > 0}
                    onRefresh={() => {
                      void assistance.refresh()
                    }}
                    onControl={(mode) => {
                      void assistance.control(mode)
                    }}
                    onInventory={() => {
                      setDetailsOpen(false)
                      setShowInventoryProposal(true)
                    }}
                    onDraft={() => {
                      setDetailsOpen(false)
                      setSelectedAgentId(conversationAgents[0]?.id ?? '')
                      setAgentDraftError('')
                      setAgentReviewDraft('')
                      setConfirmAgentProcessing(false)
                      setShowAgentDraft(true)
                    }}
                  />
                  {selectedConversation && !detailError && (
                    <CommercialQualificationPanel
                      dealerId={dealerId}
                      conversationId={selected.id}
                      contactId={selected.contactId}
                      messages={threadMessages}
                      canReviewSignals={
                        dealers.find((dealer) => dealer.id === dealerId)?.role === 'manager'
                      }
                    />
                  )}
                  <section>
                    <h3>{en ? 'Saved files' : 'Archivos conservados'}</h3>
                    <p>
                      {
                        threadMessages
                          .flatMap((message) => message.attachments ?? [])
                          .filter((file) => file.storageState === 'stored').length
                      }{' '}
                      {en ? 'in the loaded history' : 'en el historial cargado'}
                    </p>
                    <small>
                      {en
                        ? 'Open or download each file from its message.'
                        : 'Abre o descarga cada archivo desde su mensaje.'}
                    </small>
                  </section>
                </div>
              </aside>
            </>
          )}
        </div>
      )}
      {showInventoryProposal && selected && selectedConversation?.id === selected.id && (
        <SavedProposal
          dealerId={dealerId}
          conversationId={selected.id}
          agentId={
            assistance.context && !assistance.context.blockReason
              ? selectedAgentId || conversationAgents[0]?.id
              : undefined
          }
          responseLanguage={
            assistance.context?.preferredLanguage || selectedContact?.preferredLanguage
          }
          messages={threadMessages}
          onClose={() => setShowInventoryProposal(false)}
          onSelect={(unit, content) => {
            setReplyDraft(content)
            setProposalProof(unit.proof)
            setReplyError('')
            setReplyNotice(
              'Propuesta lista para revisar. La disponibilidad se comprobará al enviar.',
            )
            replyRequestId.current = null
            setShowInventoryProposal(false)
          }}
        />
      )}
      {showAgentDraft && selected && (
        <div
          className="overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !agentDraftLoading) closeAgentDraft()
          }}
        >
          <section
            className="dialog inbox-agent-draft-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inbox-agent-draft-title"
          >
            <header>
              <span className="dialog-icon">
                <Icon name="brain" size={17} />
              </span>
              <button
                className="icon-button"
                aria-label="Cerrar"
                onClick={closeAgentDraft}
                disabled={agentDraftLoading}
              >
                <Icon name="close" />
              </button>
            </header>
            <h2 id="inbox-agent-draft-title">Crear borrador con IA</h2>
            <p>
              Se enviarán a OpenAI los últimos mensajes, los hechos activos, la configuración de
              SofIA para este dealer y las instrucciones y base aprobada del agente. La política y
              clasificación A/B/C de SofIA se mantienen como base. No se enviará ningún mensaje
              automáticamente.
            </p>
            <label>
              Agente de SofIA
              <select
                value={selectedAgentId}
                onChange={(event) => setSelectedAgentId(event.target.value)}
              >
                {conversationAgents.map((agent) => (
                  <option key={agent.id} value={agent.id}>
                    {agent.name} · {agent.model}
                  </option>
                ))}
              </select>
            </label>
            <label className="inbox-agent-consent">
              <input
                type="checkbox"
                checked={confirmAgentProcessing}
                onChange={(event) => setConfirmAgentProcessing(event.target.checked)}
              />
              <span>
                Confirmo que quiero enviar este contexto a OpenAI para preparar un borrador.
              </span>
            </label>
            {agentReviewDraft && (
              <div className="inbox-agent-review">
                <label htmlFor="sofia-reviewed-draft">
                  {en ? 'Review and edit the draft' : 'Revisa y edita el borrador'}
                </label>
                <textarea
                  id="sofia-reviewed-draft"
                  translate="no"
                  maxLength={2000}
                  value={agentReviewDraft}
                  onChange={(event) => setAgentReviewDraft(event.target.value)}
                />
                {replyDraft.trim() && (
                  <label>
                    <input
                      type="checkbox"
                      checked={replaceDraftConfirmed}
                      onChange={(event) => setReplaceDraftConfirmed(event.target.checked)}
                    />
                    {en
                      ? 'Replace my current text draft with this reviewed version.'
                      : 'Reemplazar mi borrador actual con esta versión revisada.'}
                  </label>
                )}
                <button
                  type="button"
                  className="primary"
                  disabled={
                    agentDraftLoading ||
                    !agentReviewDraft.trim() ||
                    Boolean(replyDraft.trim() && !replaceDraftConfirmed)
                  }
                  onClick={() => void applyAgentDraft()}
                >
                  {en ? 'Use reviewed draft' : 'Usar borrador revisado'}
                </button>
              </div>
            )}
            {agentDraftError && (
              <p className="conversation-agents-error" role="alert">
                {agentDraftError}
              </p>
            )}
            <footer>
              <button
                type="button"
                className="secondary"
                onClick={closeAgentDraft}
                disabled={agentDraftLoading}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => void generateAgentDraft()}
                disabled={!confirmAgentProcessing || !selectedAgentId || agentDraftLoading}
              >
                {agentDraftLoading ? 'Generando…' : 'Generar borrador'}
              </button>
            </footer>
          </section>
        </div>
      )}
    </section>
  )
}
