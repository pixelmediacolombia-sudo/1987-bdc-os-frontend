import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import type { Opportunity, OpportunityStage, OpportunityStageConfig } from '../../../domain/opportunity/opportunity'
import type { ContactDealer, ContactSummary, InboxAssignee } from '../../../domain/contact/contact'
import { contactLabel } from '../../../domain/contact/contact'
import { appServices } from '../../../core/container'
import Icon from '../../components/Icon'
import { formatCurrencyCents } from '../../formatting/currency'
import './opportunities.css'
import './opportunity-contact-link.css'

const defaultStages: OpportunityStageConfig[] = [
  { stageKey: 'new', label: 'Nuevo', position: 0 }, { stageKey: 'working', label: 'En proceso', position: 1 },
  { stageKey: 'closing', label: 'Cierre', position: 2 }, { stageKey: 'won', label: 'Ganada', position: 3 }, { stageKey: 'lost', label: 'Perdida', position: 4 },
]
const money = (cents: string, currency: string) => formatCurrencyCents(cents, { currency, locale: 'es-CO' })
type Props = { search: string }

export default function OpportunitiesView({ search }: Props) {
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
  const [loadingContacts, setLoadingContacts] = useState(false)
  const [contactLoadError, setContactLoadError] = useState('')
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [actionEditingId, setActionEditingId] = useState<string | null>(null)
  const [history, setHistory] = useState<Record<string, Array<{ id: string; summary: string; actorName: string; createdAt: string }>>>({})
  const [showArchived, setShowArchived] = useState(false)
  const [configuringStages, setConfiguringStages] = useState(false)
  const [stageDraft, setStageDraft] = useState<OpportunityStageConfig[]>(defaultStages)
  const canManage = Boolean(dealers.find((dealer) => dealer.id === dealerId && dealer.role !== 'advisor'))

  useEffect(() => {
    let active = true
    appServices.opportunities.listDealers().then((items) => {
      if (!active) return
      setDealers(items)
      selectedDealerRef.current = items[0]?.id ?? ''
      setDealerId(selectedDealerRef.current)
      if (!items.length) setLoading(false)
    }).catch((cause: unknown) => { if (active) { setError(cause instanceof Error ? cause.message : 'No pudimos cargar los dealers.'); setLoading(false) } })
    return () => { active = false }
  }, [])

  async function load(id = dealerId) {
    if (!id) return
    const version = ++requestVersion.current
    setLoading(true); setError('')
    setItems([])
    try {
      const [opportunities, availableAssignees, configuredStages, profile] = await Promise.all([
        appServices.opportunities.list(id, showArchived), appServices.contacts.listConversationAssignees(id), appServices.opportunities.stages(id), appServices.dealerProfile.get(id).catch(() => null),
      ])
      if (version !== requestVersion.current || selectedDealerRef.current !== id) return
      setItems(opportunities); setAssignees(availableAssignees); setStages(configuredStages.sort((a, b) => a.position - b.position)); setDealerCurrency(profile?.currency ?? 'COP')
    } catch (cause) { if (version === requestVersion.current && selectedDealerRef.current === id) setError(cause instanceof Error ? cause.message : 'No pudimos cargar las oportunidades.') }
    finally { if (version === requestVersion.current && selectedDealerRef.current === id) setLoading(false) }
  }
  useEffect(() => { void load(dealerId); return () => { requestVersion.current++ } }, [dealerId, showArchived])

  useEffect(() => {
    if (!creating || !dealerId) return
    let active = true
    setLoadingContacts(true); setContactLoadError('')
    const timer = window.setTimeout(() => {
      appServices.contacts.list(dealerId, { search: contactSearch, channel: '', consentState: '', sort: 'name', limit: 25, offset: 0 }).then((result) => { if (active) setContactChoices(result.contacts) }).catch(() => { if (active) setContactLoadError('No pudimos cargar contactos para vincular. Puedes continuar sin vínculo.') }).finally(() => { if (active) setLoadingContacts(false) })
    }, contactSearch ? 180 : 0)
    return () => { active = false; window.clearTimeout(timer) }
  }, [creating, dealerId, contactSearch])

  const visible = useMemo(() => items.filter((item) => `${item.title} ${item.contactName} ${item.assignedUserName ?? ''}`.toLocaleLowerCase('es').includes(search.trim().toLocaleLowerCase('es'))), [items, search])
  const activeCount = visible.filter((item) => !item.archivedAt).length
  const openValueByCurrency = visible.filter((item) => !item.archivedAt && ['new', 'working', 'closing'].includes(item.stage)).reduce<Record<string, number>>((totals, item) => ({ ...totals, [item.currency ?? 'COP']: (totals[item.currency ?? 'COP'] ?? 0) + Number(item.amountCents) }), {})
  const openValue = Object.entries(openValueByCurrency).map(([code, cents]) => money(String(cents), code)).join(' · ')

  async function update(item: Opportunity, input: Parameters<typeof appServices.opportunities.update>[2]) {
    const id = dealerId
    try {
      const updated = await appServices.opportunities.update(id, item.id, input)
      if (selectedDealerRef.current !== id) return
      setItems((current) => current.map((candidate) => candidate.id === item.id ? updated : candidate))
      setActionEditingId(null)
      if (expandedId === item.id) await loadActivity(item.id)
    } catch (cause) { if (selectedDealerRef.current === id) setError(cause instanceof Error ? cause.message : 'No pudimos guardar el cambio.') }
  }
  async function loadActivity(id: string) {
    const currentDealer = dealerId
    try { const result = await appServices.opportunities.activity(currentDealer, id); if (selectedDealerRef.current === currentDealer) setHistory((current) => ({ ...current, [id]: result })) }
    catch (cause) { if (selectedDealerRef.current === currentDealer) setError(cause instanceof Error ? cause.message : 'No pudimos cargar el historial.') }
  }
  async function toggleActivity(id: string) {
    if (expandedId === id) { setExpandedId(null); return }
    setExpandedId(id); await loadActivity(id)
  }
  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!dealerId) return
    const id = dealerId
    const form = new FormData(event.currentTarget)
    const amount = Number(String(form.get('amount') ?? '0').replace(/[^\d]/g, ''))
    const contact = contactChoices.find((candidate) => candidate.id === String(form.get('contactId') ?? ''))
    setSaving(true); setError('')
    try {
      const created = await appServices.opportunities.create({ dealerId: id, title: String(form.get('title') ?? '').trim(), contactId: contact?.id ?? null, contactName: contact ? contactLabel(contact) : String(form.get('contactName') ?? '').trim(), contactPhone: contact ? contact.phone : String(form.get('contactPhone') ?? '').trim() || null, amountCents: amount * 100, stage: 'new', nextAction: String(form.get('nextAction') ?? '').trim() || null, nextActionAt: String(form.get('nextActionAt') ?? '') || null, notes: String(form.get('notes') ?? '').trim() || null })
      if (selectedDealerRef.current === id) { setItems((current) => [created, ...current]); setCreating(false) }
    } catch (cause) { if (selectedDealerRef.current === id) setError(cause instanceof Error ? cause.message : 'No pudimos guardar la oportunidad.') }
    finally { setSaving(false) }
  }
  async function saveStageConfig(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (!canManage) return; setSaving(true)
    const id = dealerId
    try { const saved = await appServices.opportunities.saveStages(id, stageDraft); if (selectedDealerRef.current === id) { setStages(saved.sort((a, b) => a.position - b.position)); setConfiguringStages(false) } }
    catch (cause) { if (selectedDealerRef.current === id) setError(cause instanceof Error ? cause.message : 'No pudimos guardar las etapas.') }
    finally { setSaving(false) }
  }
  function openCreate() { setContactSearch(''); setContactChoices([]); setSelectedContactId(''); setContactLoadError(''); setCreating(true) }
  return <section className="opportunities-view">
    <header className="opportunities-heading"><div><p className="eyebrow">VENTAS DEL DEALER</p><h1>Oportunidades</h1><p>Da seguimiento a cada oportunidad y conserva su historial en este dealer.</p></div><div className="opportunities-toolbar">{dealers.length > 1 && <label className="opportunities-dealer-select">Dealer<select aria-label="Dealer de Oportunidades" value={dealerId} onChange={(event) => { const id = event.target.value; selectedDealerRef.current = id; requestVersion.current++; setDealerId(id); setLoading(true); setItems([]); setAssignees([]); setExpandedId(null); setHistory({}); setCreating(false); setConfiguringStages(false); setActionEditingId(null) }}>{dealers.map((dealer) => <option key={dealer.id} value={dealer.id}>{dealer.name ?? dealer.id}</option>)}</select></label>}{canManage && <button className="secondary" onClick={() => { setStageDraft(stages.map((stage) => ({ ...stage }))); setConfiguringStages(true) }}>Configurar etapas</button>}<button className="primary" onClick={openCreate}><Icon name="plus" size={16} /> Nueva oportunidad</button></div></header>
    <section className="opportunities-summary"><span><strong>{activeCount}</strong> oportunidades activas</span><span><strong>{openValue || '—'}</strong> valor abierto</span><span>Pipeline del dealer</span><label className="archived-filter"><input type="checkbox" checked={showArchived} onChange={(event) => setShowArchived(event.target.checked)} /> Incluir archivadas</label><button className="icon-button" onClick={() => void load()} aria-label="Actualizar oportunidades"><Icon name="clock" size={16} /></button></section>
    {error && <div className="opportunities-error" role="alert">{error}<button onClick={() => void load()}>Reintentar</button></div>}
    {loading ? <div className="opportunities-loading">Cargando oportunidades…</div> : <div className="opportunity-board" style={{ gridTemplateColumns: `repeat(${stages.length}, minmax(190px, 1fr))` }}>{stages.map((lane) => {
      const records = visible.filter((item) => item.stage === lane.stageKey)
      return <section className={`opportunity-lane lane-${lane.stageKey}`} key={lane.stageKey}><header><h2>{lane.label}</h2><span>{records.length}</span></header><div className="opportunity-cards">{records.map((item) => <article className={`opportunity-card ${item.archivedAt ? 'is-archived' : ''}`} key={item.id}>
        <div className="opportunity-card-title"><strong>{item.title}</strong><button className="history-toggle" aria-expanded={expandedId === item.id} onClick={() => void toggleActivity(item.id)}>{expandedId === item.id ? 'Ocultar historial' : 'Historial'}</button></div>
        <p>{item.contactName}{item.contactPhone ? ` · ${item.contactPhone}` : ''}</p><b>{money(item.amountCents, item.currency ?? 'COP')}</b>{item.expectedCloseDate && <small>Cierre estimado · {item.expectedCloseDate}</small>}{item.notes && <small>{item.notes}</small>}
        {item.nextAction && <small className="next-action-summary"><strong>Próxima acción:</strong> {item.nextAction}{item.nextActionAt ? ` · ${item.nextActionAt}` : ''}</small>}
        {!item.archivedAt && <><label className="stage-control">Etapa<select value={item.stage} onChange={(event) => void update(item, { stage: event.target.value as OpportunityStage })} aria-label={`Etapa de ${item.title}`}>{stages.map((option) => <option value={option.stageKey} key={option.stageKey}>{option.label}</option>)}</select></label>{canManage && <label className="stage-control">Responsable<select value={item.assignedUserId ?? ''} onChange={(event) => void update(item, { assignedUserId: event.target.value || null })} aria-label={`Responsable de ${item.title}`}><option value="">Sin asignar</option>{assignees.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.displayName}</option>)}</select></label>}
          <button className="history-toggle" onClick={() => setActionEditingId(actionEditingId === item.id ? null : item.id)}>{actionEditingId === item.id ? 'Cancelar próxima acción' : 'Editar próxima acción'}</button>
          {actionEditingId === item.id && <form className="next-action-form" onSubmit={(event) => { event.preventDefault(); const form = new FormData(event.currentTarget); void update(item, { nextAction: String(form.get('nextAction') ?? '').trim() || null, nextActionAt: String(form.get('nextActionAt') ?? '') || null }) }}><label>Acción<input name="nextAction" maxLength={500} defaultValue={item.nextAction ?? ''} placeholder="Ej. Llamar para confirmar" /></label><label>Fecha<input type="date" name="nextActionAt" defaultValue={item.nextActionAt ?? ''} /></label><button className="secondary">Guardar</button></form>}
        </>}
        {item.archivedAt ? <button className="history-toggle" onClick={() => void update(item, { archived: false })}>Restaurar oportunidad</button> : <button className="history-toggle archive-action" onClick={() => void update(item, { archived: true })}>Archivar</button>}
        {expandedId === item.id && <div className="opportunity-history" aria-label={`Historial de ${item.title}`}>{history[item.id]?.length ? history[item.id].map((entry) => <div key={entry.id}><p>{entry.summary}</p><small>{entry.actorName} · {new Date(entry.createdAt).toLocaleString('es-CO')}</small></div>) : <small>Sin cambios registrados todavía.</small>}</div>}
      </article>)}</div>{records.length === 0 && <div className="lane-empty">Sin oportunidades</div>}</section>
    })}</div>}
    {!loading && visible.length === 0 && <div className="opportunities-empty"><span className="preview-icon"><Icon name="pipeline" size={22} /></span><strong>{search ? 'Sin resultados para esta búsqueda' : 'El pipeline está listo para empezar'}</strong><p>{search ? 'Prueba con otro nombre o título.' : 'Al crear oportunidades, aparecerán aquí agrupadas por etapa.'}</p>{!search && <button className="secondary" onClick={openCreate}>Crear primera oportunidad</button>}</div>}

    {configuringStages && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setConfiguringStages(false) }}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="opportunity-stages-title"><header><span className="dialog-icon"><Icon name="pipeline" size={16} /></span><button className="icon-button" aria-label="Cerrar" onClick={() => setConfiguringStages(false)}><Icon name="close" /></button></header><h2 id="opportunity-stages-title">Configurar pipeline</h2><p>Ajusta los nombres y el orden de las etapas para este dealer.</p><form onSubmit={(event) => void saveStageConfig(event)} className="stage-config-form">{stageDraft.map((stage) => <div className="stage-config-row" key={stage.stageKey}><label>Nombre<input required maxLength={60} value={stage.label} onChange={(event) => setStageDraft((current) => current.map((candidate) => candidate.stageKey === stage.stageKey ? { ...candidate, label: event.target.value } : candidate))} /></label><label>Orden<select value={stage.position} onChange={(event) => { const position = Number(event.target.value); setStageDraft((current) => current.map((candidate) => candidate.stageKey === stage.stageKey ? { ...candidate, position } : candidate)) }}>{stages.map((_, index) => <option key={index} value={index}>{index + 1}</option>)}</select></label></div>)}<div className="dialog-actions"><button type="button" className="secondary" onClick={() => setConfiguringStages(false)}>Cancelar</button><button className="primary" disabled={saving}>{saving ? 'Guardando…' : 'Guardar etapas'}</button></div></form></section></div>}

    {creating && <div className="overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreating(false) }}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="opportunity-create-title"><header><span className="dialog-icon"><Icon name="plus" size={16} /></span><button className="icon-button" aria-label="Cerrar" onClick={() => setCreating(false)}><Icon name="close" /></button></header><h2 id="opportunity-create-title">Nueva oportunidad</h2><p>Se guardará en el pipeline del dealer actual.</p><form onSubmit={(event) => void create(event)}><label>Nombre de la oportunidad<input autoFocus name="title" required minLength={2} maxLength={120} placeholder="Ej. SUV familiar" /></label><input type="hidden" name="contactId" value={selectedContactId} /><div className="opportunity-contact-picker"><label>Buscar contacto existente<input aria-label="Buscar contacto existente" value={contactSearch} onChange={(event) => setContactSearch(event.target.value)} placeholder="Nombre, teléfono o correo" disabled={Boolean(selectedContactId)} /></label>{loadingContacts ? <p className="opportunity-contact-loading" role="status">Buscando contactos…</p> : <label>Vincular contacto existente<select aria-label="Vincular contacto existente" value={selectedContactId} onChange={(event) => setSelectedContactId(event.target.value)} disabled={Boolean(selectedContactId)}><option value="">Sin vincular</option>{contactChoices.map((contact) => <option value={contact.id} key={contact.id}>{contactLabel(contact)}{contact.phone ? ` · ${contact.phone}` : contact.email ? ` · ${contact.email}` : ''}</option>)}</select></label>}{contactLoadError && <p className="opportunity-contact-error" role="status">{contactLoadError}</p>}</div>{selectedContactId ? <p className="opportunity-contact-linked">Se asociará al contacto seleccionado. <button type="button" className="secondary" onClick={() => setSelectedContactId('')}>Quitar vínculo</button></p> : <><label>Nombre del contacto<input name="contactName" required maxLength={120} placeholder="Nombre del contacto" /></label><label>Teléfono<input name="contactPhone" type="tel" placeholder="Opcional" /></label></>}<label>Valor estimado ({dealerCurrency})<input name="amount" type="number" min="0" step="1" defaultValue="0" /></label><label>Próxima acción<input name="nextAction" maxLength={500} placeholder="Ej. Llamar para confirmar" /></label><label>Fecha de próxima acción<input name="nextActionAt" type="date" /></label><label>Notas<textarea name="notes" rows={3} maxLength={2000} placeholder="Detalles para el seguimiento" /></label><div className="dialog-actions"><button type="button" className="secondary" onClick={() => setCreating(false)}>Cancelar</button><button className="primary" disabled={saving}>{saving ? 'Guardando…' : 'Crear oportunidad'}</button></div></form></section></div>}
  </section>
}
