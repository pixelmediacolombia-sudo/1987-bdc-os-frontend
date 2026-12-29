import { uiLocale } from '../../i18n/ui-locale'
import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useMemo, useState } from 'react'
import type { HomeDashboardData } from '../../../domain/opportunity/opportunity'
import type { ContactDealer } from '../../../domain/contact/contact'
import { appServices } from '../../../core/container'
import Icon from '../../components/Icon'
import { formatCurrencyCents } from '../../formatting/currency'
import type { IconName } from '../../app/navigation'
import { formatCurrentDate } from '../../app/current-date'
import { bdcPlan } from '../../../domain/bdc/bdc-priority'

type Props = {
  search: string
  onNavigate: (
    section: 'Bandeja' | 'Oportunidades',
    dealerId?: string,
    options?: { preserveSearch?: boolean },
  ) => void
  onOpenConversation: (conversationId: string, dealerId: string) => void
}
type Filter = 'Todo' | 'Prioridad'
const relativeTime = (value: string) => {
  const elapsed = Math.max(0, Date.now() - new Date(value).getTime())
  const minutes = Math.floor(elapsed / 60_000)
  if (minutes < 1) return 'ahora'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'ayer' : `hace ${days} días`
}
const deadlineLabel = (dueAt?: string | null) => {
  if (!dueAt) return 'Sin plazo configurado'
  const remaining = Date.parse(dueAt) - Date.now()
  if (!Number.isFinite(remaining)) return 'Sin plazo configurado'
  if (remaining >= 0) return `Vence en ${Math.ceil(remaining / 60_000)} min`
  const overdueMinutes = Math.floor(-remaining / 60_000)
  return overdueMinutes < 1 ? 'Venció hace menos de 1 min' : `Venció hace ${overdueMinutes} min`
}
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'CO'
const currency = (cents: string, code: string) =>
  formatCurrencyCents(cents, { currency: code, locale: uiLocale() })
const channelName = (channel: string) =>
  ({ whatsapp: 'WhatsApp', messenger: 'Messenger', facebook: 'Facebook', instagram: 'Instagram' })[
    channel.toLowerCase()
  ] ?? channel
const appointmentLabel = (status?: string | null, priorNoShowAt?: string | null) =>
  priorNoShowAt && (status === 'scheduled' || status === 'confirmed')
    ? 'Nueva cita tras ausencia'
    : ({ scheduled: 'Cita programada', confirmed: 'Cita confirmada', no_show: 'Ausencia en cita' }[
        status ?? ''
      ] ?? '')

export default function HomeDashboard({ search, onNavigate, onOpenConversation }: Props) {
  const [dealers, setDealers] = useState<ContactDealer[]>([])
  const [dealersLoaded, setDealersLoaded] = useState(false)
  const [dealerId, setDealerId] = useState('')
  const [data, setData] = useState<HomeDashboardData | null>(null)
  const [dataDealerId, setDataDealerId] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retryCount, setRetryCount] = useState(0)
  const [refreshCount, setRefreshCount] = useState(0)
  const [loadedAt, setLoadedAt] = useState<number | null>(null)
  const [filter, setFilter] = useState<Filter>('Todo')
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    let active = true
    setLoading(true)
    setDealersLoaded(false)
    setError('')
    appServices.opportunities
      .listDealers()
      .then(requireSingleDealer)
      .then((items) => {
        if (!active) return
        setDealers(items)
        setDealersLoaded(true)
        setDealerId((current) =>
          items.some((item) => item.id === current) ? current : (items[0]?.id ?? ''),
        )
        if (!items.length) {
          setData({
            metrics: {
              unreadConversations: 0,
              newContacts: 0,
              activeOpportunities: 0,
              pipelineByCurrency: [],
            },
            attention: [],
            activities: [],
          })
          setLoading(false)
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setDealersLoaded(true)
          setError(
            cause instanceof Error ? cause.message : 'No pudimos cargar los dealers asociados.',
          )
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [retryCount])
  useEffect(() => {
    if (!dealersLoaded || !dealerId || !dealers.some((dealer) => dealer.id === dealerId)) return
    let active = true
    setLoading(true)
    setError('')
    setData(null)
    setLoadedAt(null)
    appServices.opportunities
      .dashboard(dealerId)
      .then((result) => {
        if (active) {
          setData(result)
          setDataDealerId(dealerId)
          setLoadedAt(Date.now())
        }
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : 'No pudimos cargar la información del dealer.',
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [dealerId, dealers, dealersLoaded, refreshCount])
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(timer)
  }, [])

  const currentData = !loading && dataDealerId === dealerId ? data : null
  const displayLoading = loading || (!error && Boolean(dealerId && dataDealerId !== dealerId))
  const visible = useMemo(
    () =>
      (currentData?.attention ?? [])
        .map((item) => ({ item, plan: bdcPlan(item, now) }))
        .filter(({ item, plan }) => {
          const matchesSearch =
            !search.trim() ||
            `${item.name} ${item.summary ?? ''} ${channelName(item.channel)}`
              .toLocaleLowerCase('es')
              .includes(search.trim().toLocaleLowerCase('es'))
          const matchesFilter = filter !== 'Prioridad' || plan.rank <= 3
          return matchesSearch && matchesFilter
        })
        .sort(
          (a, b) =>
            a.plan.rank - b.plan.rank ||
            Date.parse(a.item.waitingSince ?? a.item.lastActivity) -
              Date.parse(b.item.waitingSince ?? b.item.lastActivity),
        ),
    [currentData, filter, search, now],
  )
  const metrics = currentData?.metrics
  const pendingResponses = metrics?.pendingResponses ?? currentData?.attention.length ?? 0
  const previewCount = currentData?.attention.length ?? 0
  const hasMorePending = pendingResponses > previewCount
  const searchTerm = search.trim()
  const openInbox = () => onNavigate('Bandeja', dealerId, { preserveSearch: Boolean(searchTerm) })

  return (
    <div className="home-dashboard">
      <div className="page-heading">
        <div>
          <p className="eyebrow">{formatCurrentDate()}</p>
          <h1>Resumen de hoy</h1>
          <p className="subtitle">
            Prioriza los mensajes que esperan respuesta humana. Leerlos no detiene la espera.
          </p>
          <p className="home-data-status" role="status">
            {displayLoading
              ? 'Consultando datos del dealer…'
              : loadedAt && currentData
                ? `Consultado a las ${new Date(loadedAt).toLocaleTimeString(uiLocale(), { hour: '2-digit', minute: '2-digit' })}`
                : 'Sin consulta reciente'}
          </p>
        </div>
        <div className="home-heading-actions">
          <button
            className="secondary home-refresh"
            disabled={displayLoading || !dealerId}
            onClick={() => setRefreshCount((count) => count + 1)}
          >
            Actualizar datos
          </button>
          <button className="primary" onClick={() => onNavigate('Oportunidades')}>
            <Icon name="plus" size={16} /> Nueva oportunidad
          </button>
        </div>
      </div>
      {error && (
        <div className="home-data-error" role="alert">
          <span>{error}</span>
          <button className="secondary" onClick={() => setRetryCount((count) => count + 1)}>
            Reintentar
          </button>
        </div>
      )}
      <section className="metrics" aria-label="Indicadores del dealer">
        <article className="metric metric-feature">
          <span className="metric-icon">
            <Icon name="inbox" size={16} />
          </span>
          <strong className="small-number">{displayLoading ? '—' : pendingResponses}</strong>
          <b className="metric-title">Pendientes de respuesta</b>
          <small>
            {displayLoading
              ? 'Consultando estado de lectura'
              : `${metrics?.unreadConversations ?? 0} sin leer · la lectura no cierra la espera`}
          </small>
        </article>
        <article className="metric">
          <span className="metric-icon">
            <Icon name="users" size={16} />
          </span>
          <strong className="small-number">
            {displayLoading ? '—' : (metrics?.newContacts ?? 0)}
          </strong>
          <b className="metric-title">Contactos nuevos</b>
          <small>Este mes</small>
        </article>
        <article className="metric">
          <span className="metric-icon">
            <Icon name="target" size={16} />
          </span>
          <strong className="small-number">
            {displayLoading ? '—' : (metrics?.activeOpportunities ?? 0)}
          </strong>
          <b className="metric-title">Oportunidades abiertas</b>
          <small>En seguimiento</small>
        </article>
        <article className="metric pipeline-metric">
          <span className="metric-icon">
            <Icon name="pipeline" size={16} />
          </span>
          <strong className="small-number">
            {displayLoading
              ? '—'
              : (
                  metrics?.pipelineByCurrency ?? [
                    { currency: 'COP', amountCents: metrics?.pipelineValueCents ?? '0' },
                  ]
                )
                  .map((total) => currency(total.amountCents, total.currency))
                  .join(' · ') || '—'}
          </strong>
          <b className="metric-title">Valor de oportunidades</b>
          <small>Suma estimada de las abiertas</small>
        </article>
      </section>
      <div className="content-grid">
        <section className="panel queue" aria-labelledby="queue-title">
          <div className="panel-heading">
            <div>
              <div className="title-count">
                <h2 id="queue-title">
                  {searchTerm
                    ? 'Coincidencias en este resumen'
                    : filter === 'Prioridad'
                      ? 'Conversaciones prioritarias'
                      : 'Conversaciones por responder'}
                </h2>
                <b>
                  {displayLoading
                    ? '—'
                    : filter === 'Todo' && !searchTerm
                      ? pendingResponses
                      : visible.length}
                </b>
              </div>
              <p>Una lectura no cierra la espera del cliente.</p>
            </div>
            <button className="link-button" onClick={openInbox}>
              {searchTerm ? 'Buscar en Bandeja' : 'Abrir bandeja'} <Icon name="arrow" size={14} />
            </button>
          </div>
          <div className="filter-row">
            <div className="filters" role="group" aria-label="Filtrar conversaciones">
              {(['Todo', 'Prioridad'] as const).map((item) => (
                <button
                  key={item}
                  className={filter === item ? 'selected' : ''}
                  aria-pressed={filter === item}
                  onClick={() => setFilter(item)}
                >
                  {item}
                  {item === 'Prioridad' && <i />}
                </button>
              ))}
            </div>
          </div>
          <div className="lead-list">
            {displayLoading ? (
              <div className="empty">
                <strong>Cargando conversaciones…</strong>
              </div>
            ) : visible.length ? (
              visible.slice(0, 8).map(({ item, plan }, index) => (
                <button
                  className="lead-row"
                  key={item.id}
                  onClick={() => onOpenConversation(item.id, dealerId)}
                >
                  <span className={`lead-avatar ${index % 2 ? 'neutral' : 'warm'}`}>
                    {initials(item.name)}
                  </span>
                  <span className="lead-copy">
                    <span className="lead-name">
                      <strong translate="no">{item.name}</strong>
                      <em
                        className={`status ${plan.level === 'urgent' || plan.level === 'high' ? 'status-prioridad' : 'status-seguimiento'}`}
                      >
                        <i />
                        {plan.level === 'blocked'
                          ? 'Envío bloqueado'
                          : plan.level === 'urgent'
                            ? 'Vencida'
                            : plan.level === 'high'
                              ? 'Atención'
                              : 'Pendiente'}
                      </em>
                    </span>
                    <span className="lead-summary" translate="no">
                      {item.summary || 'Sin mensaje de texto disponible.'}
                    </span>
                    <span className="lead-meta">
                      {channelName(item.channel)}
                      <i />
                      Sin respuesta desde {relativeTime(item.waitingSince ?? item.lastActivity)}
                      <i />
                      Último entrante {relativeTime(item.lastInboundAt ?? item.lastActivity)}
                      <i />
                      {item.assignedUserName ?? 'Sin asignar'}
                      <i />
                      {deadlineLabel(item.dueAt)}
                      {item.appointmentStatus && (
                        <>
                          {' '}
                          <i />
                          {appointmentLabel(item.appointmentStatus, item.priorNoShowAt)}
                        </>
                      )}
                    </span>
                    <span className="lead-next-action">
                      <strong>{plan.reason}</strong> · Siguiente: {plan.nextAction}
                    </span>
                  </span>
                  <span className="row-arrow">
                    <Icon name="arrow" size={15} />
                  </span>
                </button>
              ))
            ) : (
              <div className="empty">
                <Icon name="inbox" size={18} />
                <strong>
                  {searchTerm
                    ? 'Sin coincidencias en este resumen'
                    : filter === 'Prioridad' && pendingResponses
                      ? 'Sin casos de prioridad en este resumen'
                      : 'No hay conversaciones pendientes'}
                </strong>
                <span>
                  {searchTerm
                    ? 'Busca en Bandeja para revisar todas las conversaciones del dealer.'
                    : filter === 'Prioridad' && pendingResponses
                      ? 'Cambia a Todo para ver las conversaciones de este resumen.'
                      : 'No hay mensajes de clientes pendientes de respuesta humana.'}
                </span>
                {searchTerm && (
                  <button className="secondary" onClick={openInbox}>
                    Buscar en Bandeja
                  </button>
                )}
              </div>
            )}
          </div>
          {!displayLoading && hasMorePending && (
            <p className="home-queue-scope">
              Se muestran las primeras {previewCount} de {pendingResponses} conversaciones
              pendientes. La búsqueda de este resumen solo revisa esas {previewCount}.
            </p>
          )}
        </section>
        <aside className="side-column">
          <section className="panel activity">
            <div className="panel-heading compact">
              <div>
                <h2>Actividad reciente</h2>
                <p>Cambios guardados en este dealer</p>
              </div>
            </div>
            <div className="activity-list">
              {(currentData?.activities ?? []).length ? (
                currentData!.activities.map((activity) => (
                  <Activity
                    key={activity.id}
                    icon={activity.category === 'opportunities' ? 'pipeline' : 'users'}
                    title={
                      activity.category === 'opportunities'
                        ? 'Oportunidad actualizada'
                        : 'Contacto actualizado'
                    }
                    text={activity.summary}
                    time={relativeTime(activity.createdAt)}
                  />
                ))
              ) : (
                <div className="activity-empty">La actividad registrada aparecerá aquí.</div>
              )}
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}

function Activity({
  icon,
  title,
  text,
  time,
}: {
  icon: IconName
  title: string
  text: string
  time: string
}) {
  return (
    <div className="activity-item">
      <span>
        <Icon name={icon} size={14} />
      </span>
      <p>
        <strong>{title}</strong>
        <small translate="no">{text}</small>
        <small>{time}</small>
      </p>
    </div>
  )
}
