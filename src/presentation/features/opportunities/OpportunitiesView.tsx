import OpportunityDrawer from './OpportunityDrawer'
import OpportunityBoard from './OpportunityBoard'
import type { RecordLink, RecordScope } from '../../../domain/contact/record-scope'
import RecordContextBar from '../../components/RecordContextBar'
import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Opportunity, OpportunityStageConfig } from '../../../domain/opportunity/opportunity'
import type {
  ContactDealer,
  ContactDetail,
  ContactSummary,
  InboxAssignee,
} from '../../../domain/contact/contact'
import { contactLabel } from '../../../domain/contact/contact'
import { appServices } from '../../../core/container'
import Icon from '../../components/Icon'
import { formatCurrencyCents } from '../../formatting/currency'
import './opportunities.css'
import './opportunity-contact-link.css'
import './opportunity-compact.css'

const defaultStages: OpportunityStageConfig[] = [
  { stageKey: 'new', label: 'Nuevo', position: 0 },
  { stageKey: 'working', label: 'En proceso', position: 1 },
  { stageKey: 'closing', label: 'Cierre', position: 2 },
  { stageKey: 'won', label: 'Ganada', position: 3 },
  { stageKey: 'lost', label: 'Perdida', position: 4 },
]
const money = (cents: string, currency: string) =>
  formatCurrencyCents(cents, { currency, locale: 'es-CO' })
type Props = {
  search: string
  scope?: RecordScope | null
  onClearScope?: () => void
  onOpenContact?: (record: RecordLink) => void
  onOpenTasks?: (scope: RecordScope) => void
}

export default function OpportunitiesView({
  search,
  scope,
  onClearScope,
  onOpenContact,
  onOpenTasks,
}: Props) {
  const [dealers, setDealers] = useState<ContactDealer[]>([])
  const [dealerId, setDealerId] = useState('')
  const selectedDealerRef = useRef('')
  const requestVersion = useRef(0)
  const [dealerCurrency, setDealerCurrency] = useState('COP')
  const [items, setItems] = useState<Opportunity[]>([])
  const [stages, setStages] = useState<OpportunityStageConfig[]>(defaultStages)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [creating, setCreating] = useState(false)
  const [saving, setSaving] = useState(false)
  const [assignees, setAssignees] = useState<InboxAssignee[]>([])
  const [contactChoices, setContactChoices] = useState<ContactSummary[]>([])
  const [contactSearch, setContactSearch] = useState('')
  const [selectedContactId, setSelectedContactId] = useState('')
  const [contextContact, setContextContact] = useState<ContactDetail | null>(null)
  const [bindingContact, setBindingContact] = useState(false)
  const [loadingContacts, setLoadingContacts] = useState(false)
  const [contactLoadError, setContactLoadError] = useState('')
  const [selectedId, setSelectedId] = useState<string | null>(scope?.opportunityId ?? null)
  const [createdFocusId, setCreatedFocusId] = useState<string | undefined>()
  const [showArchived, setShowArchived] = useState(Boolean(scope?.opportunityId))
  const [configuringStages, setConfiguringStages] = useState(false)
  const [stageDraft, setStageDraft] = useState<OpportunityStageConfig[]>(defaultStages)
  const canManage = Boolean(
    dealers.find((dealer) => dealer.id === dealerId && dealer.role !== 'advisor'),
  )

  useEffect(() => {
    let active = true
    appServices.opportunities
      .listDealers()
      .then(requireSingleDealer)
      .then((items) => {
        if (!active) return
        setDealers(items)
        if (scope && scope.dealerId !== items[0]?.id)
          throw new Error('El registro no pertenece al dealer de tu cuenta.')
        selectedDealerRef.current = items[0]?.id ?? ''
        setDealerId(selectedDealerRef.current)
        if (!items.length) setLoading(false)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'No pudimos cargar los dealers.')
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  async function load(id = dealerId) {
    if (!id) return
    const version = ++requestVersion.current
    setLoading(true)
    setError('')
    setItems([])
    try {
      const [opportunities, availableAssignees, configuredStages, profile] = await Promise.all([
        appServices.opportunities.list(id, showArchived, scope ?? undefined),
        appServices.contacts.listConversationAssignees(id),
        appServices.opportunities.stages(id),
        appServices.dealerProfile.get(id).catch(() => null),
      ])
      if (version !== requestVersion.current || selectedDealerRef.current !== id) return
      setItems(opportunities)
      setAssignees(availableAssignees)
      setStages(configuredStages.sort((a, b) => a.position - b.position))
      setDealerCurrency(profile?.currency ?? 'COP')
    } catch (cause) {
      if (version === requestVersion.current && selectedDealerRef.current === id)
        setError(cause instanceof Error ? cause.message : 'No pudimos cargar las oportunidades.')
    } finally {
      if (version === requestVersion.current && selectedDealerRef.current === id) setLoading(false)
    }
  }

  useEffect(() => {
    void load(dealerId)
    return () => {
      requestVersion.current++
    }
  }, [dealerId, showArchived])

  useEffect(() => {
    if (!creating || !dealerId) return
    let active = true
    setLoadingContacts(true)
    setContactLoadError('')
    const timer = window.setTimeout(
      () => {
        appServices.contacts
          .list(dealerId, {
            search: contactSearch,
            channel: '',
            consentState: '',
            sort: 'name',
            limit: 25,
            offset: 0,
          })
          .then((result) => {
            if (active) setContactChoices(result.contacts)
          })
          .catch(() => {
            if (active)
              setContactLoadError(
                'No pudimos cargar contactos para vincular. Puedes continuar sin vínculo.',
              )
          })
          .finally(() => {
            if (active) setLoadingContacts(false)
          })
      },
      contactSearch ? 180 : 0,
    )
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [creating, dealerId, contactSearch])

  const visible = useMemo(
    () =>
      items
        .filter(
          (item) =>
            (showArchived || !item.archivedAt) &&
            (!scope?.contactId || item.contactId === scope.contactId) &&
            (!scope?.opportunityId || item.id === scope.opportunityId),
        )
        .filter((item) =>
          `${item.title} ${item.contactName} ${item.assignedUserName ?? ''}`
            .toLocaleLowerCase('es')
            .includes(search.trim().toLocaleLowerCase('es')),
        ),
    [items, search, showArchived, scope],
  )
  const activeCount = visible.filter((item) => !item.archivedAt).length
  const openValueByCurrency = visible
    .filter((item) => !item.archivedAt && ['new', 'working', 'closing'].includes(item.stage))
    .reduce<Record<string, number>>(
      (totals, item) => ({
        ...totals,
        [item.currency ?? 'COP']: (totals[item.currency ?? 'COP'] ?? 0) + Number(item.amountCents),
      }),
      {},
    )
  const openValue = Object.entries(openValueByCurrency)
    .map(([code, cents]) => money(String(cents), code))
    .join(' · ')

  async function update(
    item: Opportunity,
    input: Parameters<typeof appServices.opportunities.update>[2],
  ) {
    const id = dealerId
    const updated = await appServices.opportunities.update(id, item.id, input)
    if (selectedDealerRef.current !== id)
      throw new Error('El espacio de trabajo cambió. Vuelve a abrir la oportunidad.')
    setItems((current) =>
      current.map((candidate) => (candidate.id === item.id ? updated : candidate)),
    )
    return updated
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dealerId) return
    const id = dealerId
    const form = new FormData(event.currentTarget)
    const amount = Number(String(form.get('amount') ?? '0').replace(/[^\d]/g, ''))
    const contact = [...contactChoices, ...(contextContact ? [contextContact] : [])].find(
      (candidate) => candidate.id === String(form.get('contactId') ?? ''),
    )
    setSaving(true)
    setError('')
    try {
      const created = await appServices.opportunities.create({
        dealerId: id,
        title: String(form.get('title') ?? '').trim(),
        contactId: contact?.id ?? null,
        contactName: contact ? contactLabel(contact) : String(form.get('contactName') ?? '').trim(),
        contactPhone: contact
          ? contact.phone
          : String(form.get('contactPhone') ?? '').trim() || null,
        amountCents: amount * 100,
        stage: 'new',
        nextAction: String(form.get('nextAction') ?? '').trim() || null,
        nextActionAt: String(form.get('nextActionAt') ?? '') || null,
        notes: String(form.get('notes') ?? '').trim() || null,
      })
      if (selectedDealerRef.current === id) {
        setItems((current) => [created, ...current])
        setCreatedFocusId(created.id)
        setCreating(false)
        if (scope?.opportunityId) onClearScope?.()
      }
    } catch (cause) {
      if (selectedDealerRef.current === id)
        setError(cause instanceof Error ? cause.message : 'No pudimos guardar la oportunidad.')
    } finally {
      setSaving(false)
    }
  }

  async function saveStageConfig(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canManage) return
    setSaving(true)
    const id = dealerId
    try {
      const saved = await appServices.opportunities.saveStages(id, stageDraft)
      if (selectedDealerRef.current === id) {
        setStages(saved.sort((a, b) => a.position - b.position))
        setConfiguringStages(false)
      }
    } catch (cause) {
      if (selectedDealerRef.current === id)
        setError(cause instanceof Error ? cause.message : 'No pudimos guardar las etapas.')
    } finally {
      setSaving(false)
    }
  }

  function openCreate() {
    setContactSearch('')
    setContactChoices([])
    setSelectedContactId('')
    setContextContact(null)
    setContactLoadError('')
    setBindingContact(Boolean(scope?.contactId))
    setCreating(true)
  }

  useEffect(() => {
    if (!creating || !scope?.contactId || !dealerId) return
    let active = true
    setBindingContact(true)
    appServices.contacts
      .get(dealerId, scope.contactId)
      .then((contact) => {
        if (active) {
          setContextContact(contact)
          setSelectedContactId(contact.id)
        }
      })
      .catch(() => {
        if (active)
          setContactLoadError('No pudimos vincular el contacto. Reintenta desde su ficha.')
      })
      .finally(() => {
        if (active) setBindingContact(false)
      })
    return () => {
      active = false
    }
  }, [creating, scope?.contactId, dealerId])

  const selected = items.find((item) => item.id === selectedId)
  return (
    <section className="opportunities-view">
      <header className="opportunities-heading">
        <div>
          <p className="eyebrow">VENTAS DEL DEALER</p>
          <h1>Oportunidades</h1>
          <p>Gestiona el seguimiento comercial por etapa.</p>
        </div>
        <div className="opportunities-toolbar">
          {canManage && (
            <button
              className="secondary"
              onClick={() => {
                setStageDraft(stages.map((stage) => ({ ...stage })))
                setConfiguringStages(true)
              }}
            >
              Configurar etapas
            </button>
          )}
          <button className="primary" onClick={openCreate}>
            <Icon name="plus" size={16} /> Nueva oportunidad
          </button>
        </div>
      </header>
      <RecordContextBar
        scope={
          scope
            ? {
                ...scope,
                label: items.find((item) => item.id === scope.opportunityId)?.title ?? scope.label,
              }
            : null
        }
        onClear={onClearScope}
      />
      <section className="opportunities-summary">
        <span>
          <strong>{activeCount}</strong> oportunidades activas
        </span>
        <span>
          <strong>{openValue || '—'}</strong> valor abierto
        </span>
        <label className="archived-filter">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(event) => setShowArchived(event.target.checked)}
          />{' '}
          Incluir archivadas
        </label>
        <button
          className="icon-button"
          onClick={() => void load()}
          aria-label="Actualizar oportunidades"
        >
          <Icon name="clock" size={16} />
        </button>
      </section>
      {error && (
        <div className="opportunities-error" role="alert">
          {error}
          <button onClick={() => void load()}>Reintentar</button>
        </div>
      )}
      {loading ? (
        <div className="opportunities-loading">Cargando oportunidades…</div>
      ) : (
        <OpportunityBoard
          columns={stages.length}
          focusId={createdFocusId ?? scope?.opportunityId}
          focusFirst={Boolean(scope)}
        >
          {stages.map((lane) => {
            const records = visible.filter((item) => item.stage === lane.stageKey)
            return (
              <section className={`opportunity-lane lane-${lane.stageKey}`} key={lane.stageKey}>
                <header>
                  <h2>{lane.label}</h2>
                  <span>{records.length}</span>
                </header>
                <div className="opportunity-cards">
                  {records.map((item) => (
                    <article
                      className={`opportunity-card ${item.archivedAt ? 'is-archived' : ''} ${scope?.opportunityId === item.id ? 'is-record-focus' : ''}`}
                      key={item.id}
                      data-opportunity-id={item.id}
                    >
                      <button
                        className="opportunity-card-open"
                        aria-label={`Abrir oportunidad: ${item.title}`}
                        onClick={() => setSelectedId(item.id)}
                      >
                        <span className="opportunity-card-top">
                          <strong translate="no">{item.title}</strong>
                          <Icon name="arrow" size={14} />
                        </span>
                        <span className="opportunity-card-contact">{item.contactName}</span>
                        <span className="opportunity-card-meta">
                          <b>{money(item.amountCents, item.currency ?? 'COP')}</b>
                          <span title={item.assignedUserName ?? 'Sin responsable'}>
                            {item.assignedUserName ?? 'Sin responsable'}
                          </span>
                        </span>
                        {(item.nextAction || item.nextActionAt) && (
                          <span className="opportunity-card-next">
                            <Icon name="clock" size={13} />
                            <span>
                              {item.nextAction || 'Acción pendiente de definir'}
                              {item.nextActionAt ? ` · ${item.nextActionAt}` : ''}
                            </span>
                          </span>
                        )}
                        {item.archivedAt && (
                          <span className="opportunity-card-archived">Archivada</span>
                        )}
                      </button>
                    </article>
                  ))}
                  {records.length === 0 && <p className="lane-empty">Sin oportunidades</p>}
                </div>
              </section>
            )
          })}
        </OpportunityBoard>
      )}
      {!loading && visible.length === 0 && (
        <div className="opportunities-empty">
          <span className="preview-icon">
            <Icon name="pipeline" size={22} />
          </span>
          <strong>
            {search ? 'Sin resultados para esta búsqueda' : 'El pipeline está listo para empezar'}
          </strong>
          <p>
            {search
              ? 'Prueba con otro nombre o título.'
              : 'Al crear oportunidades, aparecerán aquí agrupadas por etapa.'}
          </p>
          {!search && (
            <button className="secondary" onClick={openCreate}>
              Crear primera oportunidad
            </button>
          )}
        </div>
      )}

      {selected && (
        <OpportunityDrawer
          key={selected.id}
          opportunity={selected}
          stages={stages}
          assignees={assignees}
          canManage={canManage}
          onSave={(input) => update(selected, input)}
          onClose={() => setSelectedId(null)}
          onOpenContact={
            selected.contactId && onOpenContact
              ? () =>
                  onOpenContact({
                    id: selected.contactId!,
                    dealerId: selected.dealerId,
                    label: selected.contactName,
                  })
              : undefined
          }
          onOpenTasks={
            onOpenTasks
              ? () =>
                  onOpenTasks({
                    opportunityId: selected.id,
                    dealerId: selected.dealerId,
                    label: selected.title,
                  })
              : undefined
          }
        />
      )}

      {configuringStages && (
        <div
          className="overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setConfiguringStages(false)
          }}
        >
          <section
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="opportunity-stages-title"
          >
            <header>
              <span className="dialog-icon">
                <Icon name="pipeline" size={16} />
              </span>
              <button
                className="icon-button"
                aria-label="Cerrar"
                onClick={() => setConfiguringStages(false)}
              >
                <Icon name="close" />
              </button>
            </header>
            <h2 id="opportunity-stages-title">Configurar pipeline</h2>
            <p>Ajusta los nombres y el orden de las etapas para este dealer.</p>
            <form onSubmit={(event) => void saveStageConfig(event)} className="stage-config-form">
              {stageDraft.map((stage) => (
                <div className="stage-config-row" key={stage.stageKey}>
                  <label>
                    Nombre
                    <input
                      required
                      maxLength={60}
                      value={stage.label}
                      onChange={(event) =>
                        setStageDraft((current) =>
                          current.map((candidate) =>
                            candidate.stageKey === stage.stageKey
                              ? { ...candidate, label: event.target.value }
                              : candidate,
                          ),
                        )
                      }
                    />
                  </label>
                  <label>
                    Orden
                    <select
                      value={stage.position}
                      onChange={(event) => {
                        const position = Number(event.target.value)
                        setStageDraft((current) =>
                          current.map((candidate) =>
                            candidate.stageKey === stage.stageKey
                              ? { ...candidate, position }
                              : candidate,
                          ),
                        )
                      }}
                    >
                      {stages.map((_, index) => (
                        <option key={index} value={index}>
                          {index + 1}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              ))}
              <div className="dialog-actions">
                <button
                  type="button"
                  className="secondary"
                  onClick={() => setConfiguringStages(false)}
                >
                  Cancelar
                </button>
                <button className="primary" disabled={saving}>
                  {saving ? 'Guardando…' : 'Guardar etapas'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {creating && (
        <div
          className="overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCreating(false)
          }}
        >
          <section
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="opportunity-create-title"
          >
            <header>
              <span className="dialog-icon">
                <Icon name="plus" size={16} />
              </span>
              <button
                className="icon-button"
                aria-label="Cerrar"
                onClick={() => setCreating(false)}
              >
                <Icon name="close" />
              </button>
            </header>
            <h2 id="opportunity-create-title">Nueva oportunidad</h2>
            <p>Se guardará en el pipeline del dealer actual.</p>
            <form onSubmit={(event) => void create(event)}>
              <label>
                Nombre de la oportunidad
                <input
                  autoFocus
                  name="title"
                  required
                  minLength={2}
                  maxLength={120}
                  placeholder="Ej. SUV familiar"
                />
              </label>
              <input type="hidden" name="contactId" value={selectedContactId} />
              <div className="opportunity-contact-picker">
                <label>
                  Buscar contacto existente
                  <input
                    aria-label="Buscar contacto existente"
                    value={contactSearch}
                    onChange={(event) => setContactSearch(event.target.value)}
                    placeholder="Nombre, teléfono o correo"
                    disabled={Boolean(selectedContactId)}
                  />
                </label>
                {loadingContacts ? (
                  <p className="opportunity-contact-loading" role="status">
                    Buscando contactos…
                  </p>
                ) : (
                  <label>
                    Vincular contacto existente
                    <select
                      aria-label="Vincular contacto existente"
                      value={selectedContactId}
                      onChange={(event) => setSelectedContactId(event.target.value)}
                      disabled={Boolean(selectedContactId)}
                    >
                      <option value="">Sin vincular</option>
                      {[
                        ...contactChoices,
                        ...(contextContact &&
                        !contactChoices.some((item) => item.id === contextContact.id)
                          ? [contextContact]
                          : []),
                      ].map((contact) => (
                        <option value={contact.id} key={contact.id}>
                          {contactLabel(contact)}
                          {contact.phone
                            ? ` · ${contact.phone}`
                            : contact.email
                              ? ` · ${contact.email}`
                              : ''}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
                {contactLoadError && (
                  <p className="opportunity-contact-error" role="status">
                    {contactLoadError}
                  </p>
                )}
              </div>
              {selectedContactId ? (
                <p className="opportunity-contact-linked">
                  Se asociará al contacto seleccionado.{' '}
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => setSelectedContactId('')}
                  >
                    Quitar vínculo
                  </button>
                </p>
              ) : (
                <>
                  <label>
                    Nombre del contacto
                    <input
                      name="contactName"
                      required
                      maxLength={120}
                      placeholder="Nombre del contacto"
                    />
                  </label>
                  <label>
                    Teléfono
                    <input name="contactPhone" type="tel" placeholder="Opcional" />
                  </label>
                </>
              )}
              <label>
                Valor estimado ({dealerCurrency})
                <input name="amount" type="number" min="0" step="1" defaultValue="0" />
              </label>
              <label>
                Próxima acción
                <input name="nextAction" maxLength={500} placeholder="Ej. Llamar para confirmar" />
              </label>
              <label>
                Fecha de próxima acción
                <input name="nextActionAt" type="date" />
              </label>
              <label>
                Notas
                <textarea
                  name="notes"
                  rows={3}
                  maxLength={2000}
                  placeholder="Detalles para el seguimiento"
                />
              </label>
              <div className="dialog-actions">
                <button type="button" className="secondary" onClick={() => setCreating(false)}>
                  Cancelar
                </button>
                <button
                  className="primary"
                  disabled={
                    saving || bindingContact || Boolean(scope?.contactId && !contextContact)
                  }
                >
                  {saving
                    ? 'Guardando…'
                    : bindingContact
                      ? 'Vinculando contacto…'
                      : 'Crear oportunidad'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  )
}
