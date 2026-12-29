import { uiLocale } from '../../i18n/ui-locale'
import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useMemo, useState } from 'react'
import type { ContactReport } from '../../../domain/reports/contact-report'
import type { ContactDealer } from '../../../domain/contact/contact'
import { appServices } from '../../../core/container'
import CohortReportPanel from './CohortReportPanel'
import { reportTimestamp } from './report-timestamp'
import './reports.css'

function localDate(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function dateRange() {
  const to = new Date()
  const from = new Date(to)
  from.setDate(from.getDate() - 29)
  return { from: localDate(from), to: localDate(to) }
}

function number(value: number): string {
  return new Intl.NumberFormat(uiLocale()).format(value)
}

function shortDate(value: string): string {
  return new Intl.DateTimeFormat(uiLocale(), {
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  }).format(new Date(`${value}T12:00:00Z`))
}

function chartDay(value: string): string {
  return value.slice(-2)
}

const channelNames: Record<string, string> = {
  messenger: 'Messenger',
  facebook: 'Facebook',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
}

export default function ReportsView({ dealer }: { dealer?: { id: string; name: string } } = {}) {
  const scopeId = dealer?.id
  const scopeName = dealer?.name
  const initialRange = useMemo(dateRange, [])
  const [dealers, setDealers] = useState<ContactDealer[]>([])
  const [dealerId, setDealerId] = useState('')
  const [from, setFrom] = useState(initialRange.from)
  const [to, setTo] = useState(initialRange.to)
  const [channel, setChannel] = useState('')
  const [assignedUserId, setAssignedUserId] = useState('')
  const [dealersLoading, setDealersLoading] = useState(true)
  const [dealersError, setDealersError] = useState('')
  const [dealersRetry, setDealersRetry] = useState(0)
  const [result, setResult] = useState<{
    key: string
    report: ContactReport | null
    error: string
    loading: boolean
  } | null>(null)
  const [retryCount, setRetryCount] = useState(0)
  const requestKey = JSON.stringify([dealerId, from, to, channel, assignedUserId, retryCount])
  const rangeDays =
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000 + 1
  const invalidRange = !Number.isFinite(rangeDays) || rangeDays < 1 || rangeDays > 366
  const canQuery = Boolean(dealerId && !invalidRange && !dealersLoading && !dealersError)
  const current = result?.key === requestKey ? result : null
  const report = canQuery ? (current?.report ?? null) : null
  const loading = dealersLoading || (canQuery && (!current || current.loading))
  const error = canQuery ? (current?.error ?? '') : ''

  useEffect(() => {
    if (scopeId && scopeName) {
      setDealers([{ id: scopeId, name: scopeName, role: 'manager' }])
      setDealerId(scopeId)
      setDealersLoading(false)
      setDealersError('')
      return
    }
    let mounted = true
    setDealersLoading(true)
    setDealersError('')
    appServices.reports
      .listContactDealers()
      .then(requireSingleDealer)
      .then((result) => {
        if (!mounted) return
        setDealers(result)
        setDealerId(result[0]?.id ?? '')
      })
      .catch((cause: unknown) => {
        if (mounted)
          setDealersError(cause instanceof Error ? cause.message : 'No pudimos cargar tus dealers.')
      })
      .finally(() => {
        if (mounted) setDealersLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [dealersRetry, scopeId, scopeName])

  useEffect(() => {
    if (!canQuery) return
    let mounted = true
    setResult({ key: requestKey, report: null, error: '', loading: true })
    appServices.reports
      .contacts({ dealerId, from, to, channel, assignedUserId })
      .then((result) => {
        if (mounted) setResult({ key: requestKey, report: result, error: '', loading: false })
      })
      .catch((cause: unknown) => {
        if (mounted)
          setResult({
            key: requestKey,
            report: null,
            error: cause instanceof Error ? cause.message : 'No pudimos cargar los reportes.',
            loading: false,
          })
      })
    return () => {
      mounted = false
    }
  }, [dealerId, from, to, channel, assignedUserId, requestKey, canQuery])

  const maxDaily = Math.max(1, ...(report?.daily.map((day) => day.contacts) ?? []))
  const delta = report ? report.summary.newContacts - report.summary.previousPeriodContacts : 0
  const deltaLabel =
    delta === 0
      ? 'Sin cambio frente al período anterior'
      : `${delta > 0 ? '+' : '−'}${number(Math.abs(delta))} frente al período anterior`

  return (
    <section className="reports-view">
      <header className="reports-heading">
        <div>
          <p className="eyebrow">ANÁLISIS DEL DEALER</p>
          <h1>Resultados</h1>
          <p>Del mensaje a la cita, con origen comprobable.</p>
        </div>
        <button
          className="secondary"
          disabled={!canQuery || loading}
          onClick={() => setRetryCount((value) => value + 1)}
        >
          Actualizar resultados
        </button>
      </header>

      <section
        className="reports-filters reports-filters--single-dealer"
        aria-label="Filtros del reporte"
      >
        <label>
          Desde
          <input
            aria-label="Desde"
            type="date"
            value={from}
            max={to}
            onChange={(event) => setFrom(event.target.value)}
          />
        </label>
        <label>
          Hasta
          <input
            aria-label="Hasta"
            type="date"
            value={to}
            min={from}
            onChange={(event) => setTo(event.target.value)}
          />
        </label>
        <label>
          Canal
          <select
            aria-label="Filtrar por canal"
            value={channel}
            onChange={(event) => setChannel(event.target.value)}
          >
            <option value="">Todos los canales</option>
            <option value="messenger">Messenger</option>
            <option value="instagram">Instagram</option>
            <option value="whatsapp">WhatsApp</option>
          </select>
        </label>
        <label>
          Responsable
          <select
            aria-label="Filtrar por responsable"
            value={assignedUserId}
            onChange={(event) => setAssignedUserId(event.target.value)}
          >
            <option value="">Todos los responsables</option>
            {report?.assignees.map((assignee) => (
              <option key={assignee.id} value={assignee.id}>
                {assignee.name}
              </option>
            ))}
          </select>
        </label>
      </section>

      {invalidRange && (
        <p className="reports-error" role="alert">
          Selecciona un período de 1 a 366 días, con la fecha inicial anterior o igual a la final.
        </p>
      )}
      {dealersError && (
        <div className="reports-error" role="alert">
          <span>{dealersError}</span>
          <button className="secondary" onClick={() => setDealersRetry((value) => value + 1)}>
            Reintentar dealers
          </button>
        </div>
      )}
      {error && (
        <div className="reports-error" role="alert">
          <span>{error}</span>
          <button className="secondary" onClick={() => setRetryCount((value) => value + 1)}>
            Reintentar
          </button>
        </div>
      )}
      {!dealersError && !dealers.length && !dealersLoading && (
        <div className="reports-empty">
          <h2>No hay dealers disponibles</h2>
          <p>Tu usuario todavía no tiene acceso a un dealer para consultar.</p>
        </div>
      )}
      {loading && (
        <div className="reports-loading" aria-live="polite">
          Cargando datos del período…
        </div>
      )}
      {canQuery && (
        <CohortReportPanel
          key={requestKey}
          filters={{ dealerId, from, to, channel, assignedUserId }}
        />
      )}
      {!loading && !error && report && (
        <>
          <section className="reports-provenance" aria-label="Procedencia de contactos">
            <strong>Captación de contactos</strong>
            <span>Fuente: registros de contactos y conversaciones HGS CRM.</span>
            <span>
              Consulta generada: {reportTimestamp(report.generatedAt, report.period.timeZone)} ·{' '}
              {report.period.timeZone}
            </span>
            <span>
              Base: {number(report.summary.newContacts)} contactos creados en el período y filtros
              elegidos. El estado de seguimiento es el actual; no es una instantánea histórica.
            </span>
          </section>
          <section className="reports-summary" aria-label="Resumen de contactos">
            <article className="reports-hero">
              <span>Contactos nuevos</span>
              <strong>{number(report.summary.newContacts)}</strong>
              <small>
                {deltaLabel} · período anterior: {number(report.summary.previousPeriodContacts)}
              </small>
            </article>
            <article className="reports-stat">
              <span>Con conversación</span>
              <strong>{number(report.summary.withConversation)}</strong>
              <small>De {number(report.summary.newContacts)} contactos del período</small>
            </article>
            <article className="reports-stat">
              <span>Con dato de contacto</span>
              <strong>{number(report.summary.reachable)}</strong>
              <small>
                De {number(report.summary.newContacts)} contactos, con teléfono o correo
              </small>
            </article>
            <article className="reports-stat">
              <span>Consentimiento otorgado</span>
              <strong>{number(report.summary.consentGranted)}</strong>
              <small>
                De {number(report.summary.newContacts)} contactos ·{' '}
                {number(report.summary.consentUnknown)} sin confirmar ·{' '}
                {number(report.summary.consentDenied)} denegados
              </small>
            </article>
          </section>

          <section className="reports-grid">
            <article className="reports-panel reports-trend">
              <header>
                <div>
                  <h2>Contactos por día</h2>
                  <p>
                    {shortDate(report.period.from)} — {shortDate(report.period.to)}
                  </p>
                </div>
                <span>{number(report.summary.newContacts)} total</span>
              </header>
              {report.daily.length ? (
                <div
                  className="reports-chart"
                  role="img"
                  aria-label={`Contactos nuevos por día, total ${report.summary.newContacts}`}
                >
                  {report.daily.map((day) => (
                    <div
                      className="reports-chart-day"
                      key={day.date}
                      title={`${shortDate(day.date)}: ${number(day.contacts)}`}
                    >
                      <span className="reports-chart-value">
                        {day.contacts > 0 ? number(day.contacts) : ''}
                      </span>
                      <i
                        className={`reports-chart-bar${day.contacts === 0 ? ' is-empty' : ''}`}
                        style={{
                          height: `${Math.max(day.contacts ? 9 : 3, (day.contacts / maxDaily) * 100)}%`,
                        }}
                      />
                      <small>{chartDay(day.date)}</small>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="reports-subtle-empty">No hay contactos nuevos en este período.</p>
              )}
            </article>
            <article className="reports-panel">
              <header>
                <div>
                  <h2>Método de registro</h2>
                  <p>Meta no confirma publicidad pagada ni campaña</p>
                </div>
              </header>
              <Breakdown
                rows={report.sources.map((item) => ({
                  label: item.source === 'manual' ? 'Registro manual' : 'Registro por Meta',
                  value: item.contacts,
                }))}
                total={report.summary.newContacts}
              />
            </article>
            <article className="reports-panel">
              <header>
                <div>
                  <h2>Consentimiento</h2>
                  <p>Estado registrado en el CRM</p>
                </div>
              </header>
              <Breakdown
                rows={report.consent.map((item) => ({
                  label:
                    item.state === 'granted'
                      ? 'Otorgado'
                      : item.state === 'denied'
                        ? 'Denegado'
                        : 'Sin confirmar',
                  value: item.contacts,
                }))}
                total={report.summary.newContacts}
              />
            </article>
            <article className="reports-panel">
              <header>
                <div>
                  <h2>Contactos con conversación por canal</h2>
                  <p>Contacto único por canal; puede aparecer en varios canales</p>
                </div>
              </header>
              {report.channels.length ? (
                <Breakdown
                  rows={report.channels.map((item) => ({
                    label: channelNames[item.channel] ?? item.channel,
                    value: item.contacts,
                  }))}
                  total={Math.max(1, ...report.channels.map((item) => item.contacts))}
                />
              ) : (
                <p className="reports-subtle-empty">Sin conversaciones en la selección actual.</p>
              )}
            </article>
          </section>

          <section className="reports-panel reports-recent">
            <header>
              <div>
                <h2>Contactos recientes</h2>
                <p>Registros más recientes del período seleccionado</p>
              </div>
              <span>{number(report.summary.newContacts)} contactos</span>
            </header>
            {report.recentContacts.length ? (
              <div className="reports-recent-list">
                {report.recentContacts.map((contact) => (
                  <article key={contact.id}>
                    <span className="reports-avatar">
                      {contact.name
                        .trim()
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join('')
                        .toUpperCase()}
                    </span>
                    <div>
                      <strong>{contact.name}</strong>
                      <small>
                        {contact.source === 'manual' ? 'Registro manual' : 'Registro por Meta'} ·{' '}
                        {contact.channels.map((item) => channelNames[item] ?? item).join(', ') ||
                          'Sin conversación'}
                      </small>
                    </div>
                    <time dateTime={contact.createdAt}>
                      {new Intl.DateTimeFormat(uiLocale(), {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                        timeZone: report.period.timeZone,
                      }).format(new Date(contact.createdAt))}
                    </time>
                  </article>
                ))}
              </div>
            ) : (
              <p className="reports-subtle-empty">No hay contactos nuevos en este período.</p>
            )}
          </section>
        </>
      )}
    </section>
  )
}

function Breakdown({
  rows,
  total,
}: {
  rows: Array<{ label: string; value: number }>
  total: number
}) {
  return (
    <div className="reports-breakdown">
      {rows.map((row) => (
        <div className="reports-breakdown-row" key={row.label}>
          <div>
            <span>{row.label}</span>
            <strong>{number(row.value)}</strong>
          </div>
          <i>
            <b style={{ width: `${Math.min(100, (row.value / Math.max(1, total)) * 100)}%` }} />
          </i>
        </div>
      ))}
    </div>
  )
}
