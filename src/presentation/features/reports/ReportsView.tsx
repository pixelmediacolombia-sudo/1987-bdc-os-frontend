import { useEffect, useMemo, useState } from 'react'
import type { ContactReport } from '../../../domain/reports/contact-report'
import type { ContactDealer } from '../../../domain/contact/contact'
import { appServices } from '../../../core/container'
import CohortReportPanel from './CohortReportPanel'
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
  return new Intl.NumberFormat('es-CO').format(value)
}

function shortDate(value: string): string {
  return new Intl.DateTimeFormat('es-CO', { day: '2-digit', month: 'short', timeZone: 'UTC' }).format(new Date(`${value}T12:00:00Z`))
}

function chartDay(value: string): string {
  return value.slice(-2)
}

const channelNames: Record<string, string> = { messenger: 'Messenger', facebook: 'Facebook', instagram: 'Instagram', whatsapp: 'WhatsApp' }

export default function ReportsView() {
  const initialRange = useMemo(dateRange, [])
  const [dealers, setDealers] = useState<ContactDealer[]>([])
  const [dealerId, setDealerId] = useState('')
  const [from, setFrom] = useState(initialRange.from)
  const [to, setTo] = useState(initialRange.to)
  const [channel, setChannel] = useState('')
  const [assignedUserId, setAssignedUserId] = useState('')
  const [report, setReport] = useState<ContactReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retryCount, setRetryCount] = useState(0)

  useEffect(() => {
    let mounted = true
    appServices.reports.listContactDealers().then((result) => {
      if (!mounted) return
      setDealers(result)
      setDealerId(result[0]?.id ?? '')
    }).catch((cause: unknown) => {
      if (mounted) setError(cause instanceof Error ? cause.message : 'No pudimos cargar tus dealers.')
    })
    return () => { mounted = false }
  }, [])

  useEffect(() => {
    if (!dealerId || !from || !to) { setLoading(false); setReport(null); return }
    let mounted = true
    setLoading(true)
    setError('')
    appServices.reports.contacts({ dealerId, from, to, channel, assignedUserId }).then((result) => {
      if (mounted) setReport(result)
    }).catch((cause: unknown) => {
      if (mounted) { setReport(null); setError(cause instanceof Error ? cause.message : 'No pudimos cargar los reportes.') }
    }).finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [dealerId, from, to, channel, assignedUserId, retryCount])

  const maxDaily = Math.max(1, ...(report?.daily.map((day) => day.contacts) ?? []))
  const delta = report ? report.summary.newContacts - report.summary.previousPeriodContacts : 0
  const deltaLabel = delta === 0 ? 'Sin cambio frente al período anterior' : `${delta > 0 ? '+' : '−'}${number(Math.abs(delta))} frente al período anterior`
  const invalidRange = from > to

  return <main className="reports-view">
    <header className="reports-heading">
      <div><p className="eyebrow">ANÁLISIS DEL DEALER</p><h1>Reportes</h1><p>Revisa la captación y el seguimiento de tus contactos.</p></div>
      <span className="reports-timezone">Zona horaria: {report?.period.timeZone ?? 'del dealer'}</span>
    </header>

    <section className={`reports-filters${dealers.length <= 1 ? ' reports-filters--single-dealer' : ''}`} aria-label="Filtros del reporte">
      {dealers.length > 1 && <label>Dealer<select aria-label="Dealer del reporte" value={dealerId} onChange={(event) => { setDealerId(event.target.value); setAssignedUserId('') }}>
        {dealers.map((dealer) => <option key={dealer.id} value={dealer.id}>{dealer.name || 'Dealer sin nombre'}</option>)}
      </select></label>}
      <label>Desde<input aria-label="Desde" type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} /></label>
      <label>Hasta<input aria-label="Hasta" type="date" value={to} min={from} onChange={(event) => setTo(event.target.value)} /></label>
      <label>Canal<select aria-label="Filtrar por canal" value={channel} onChange={(event) => setChannel(event.target.value)}>
        <option value="">Todos los canales</option><option value="messenger">Messenger</option><option value="instagram">Instagram</option><option value="whatsapp">WhatsApp</option>
      </select></label>
      <label>Responsable<select aria-label="Filtrar por responsable" value={assignedUserId} onChange={(event) => setAssignedUserId(event.target.value)}>
        <option value="">Todos los responsables</option>{report?.assignees.map((assignee) => <option key={assignee.id} value={assignee.id}>{assignee.name}</option>)}
      </select></label>
    </section>

    {invalidRange && <p className="reports-error" role="alert">La fecha inicial debe ser anterior a la fecha final.</p>}
    {error && <div className="reports-error" role="alert"><span>{error}</span><button className="secondary" onClick={() => setRetryCount((value) => value + 1)}>Reintentar</button></div>}
    {!error && !dealers.length && !loading && <div className="reports-empty"><h2>No hay dealers disponibles</h2><p>Tu usuario todavía no tiene acceso a un dealer para consultar.</p></div>}
    {loading && <div className="reports-loading" aria-live="polite">Cargando datos del período…</div>}
    {dealerId && !invalidRange && <CohortReportPanel filters={{ dealerId, from, to, channel, assignedUserId }} />}
    {!loading && !error && report && <>
      <section className="reports-summary" aria-label="Resumen de contactos">
        <article className="reports-hero"><span>Contactos nuevos</span><strong>{number(report.summary.newContacts)}</strong><small>{deltaLabel} · período anterior: {number(report.summary.previousPeriodContacts)}</small></article>
        <article className="reports-stat"><span>Con conversación</span><strong>{number(report.summary.withConversation)}</strong><small>Contactos que ya iniciaron una conversación</small></article>
        <article className="reports-stat"><span>Con dato de contacto</span><strong>{number(report.summary.reachable)}</strong><small>Con teléfono o correo registrado</small></article>
        <article className="reports-stat"><span>Consentimiento otorgado</span><strong>{number(report.summary.consentGranted)}</strong><small>{number(report.summary.consentUnknown)} sin confirmar · {number(report.summary.consentDenied)} denegados</small></article>
      </section>

      <section className="reports-grid">
        <article className="reports-panel reports-trend"><header><div><h2>Contactos por día</h2><p>{shortDate(report.period.from)} — {shortDate(report.period.to)}</p></div><span>{number(report.summary.newContacts)} total</span></header>
          {report.daily.length ? <div className="reports-chart" role="img" aria-label={`Contactos nuevos por día, total ${report.summary.newContacts}`}>
            {report.daily.map((day) => <div className="reports-chart-day" key={day.date} title={`${shortDate(day.date)}: ${number(day.contacts)}`}><span className="reports-chart-value">{day.contacts > 0 ? number(day.contacts) : ''}</span><i className={`reports-chart-bar${day.contacts === 0 ? ' is-empty' : ''}`} style={{ height: `${Math.max(day.contacts ? 9 : 3, day.contacts / maxDaily * 100)}%` }} /><small>{chartDay(day.date)}</small></div>)}
          </div> : <p className="reports-subtle-empty">No hay contactos nuevos en este período.</p>}
        </article>
        <article className="reports-panel"><header><div><h2>Método de registro</h2><p>Meta no confirma publicidad pagada ni campaña</p></div></header>
          <Breakdown rows={report.sources.map((item) => ({ label: item.source === 'manual' ? 'Registro manual' : 'Registro por Meta', value: item.contacts }))} total={report.summary.newContacts} />
        </article>
        <article className="reports-panel"><header><div><h2>Consentimiento</h2><p>Estado registrado en el CRM</p></div></header>
          <Breakdown rows={report.consent.map((item) => ({ label: item.state === 'granted' ? 'Otorgado' : item.state === 'denied' ? 'Denegado' : 'Sin confirmar', value: item.contacts }))} total={report.summary.newContacts} />
        </article>
        <article className="reports-panel"><header><div><h2>Contactos con conversación por canal</h2><p>Contacto único por canal; puede aparecer en varios canales</p></div></header>
          {report.channels.length ? <Breakdown rows={report.channels.map((item) => ({ label: channelNames[item.channel] ?? item.channel, value: item.contacts }))} total={Math.max(1, ...report.channels.map((item) => item.contacts))} /> : <p className="reports-subtle-empty">Sin conversaciones en la selección actual.</p>}
        </article>
      </section>

      <section className="reports-panel reports-recent"><header><div><h2>Contactos recientes</h2><p>Registros más recientes del período seleccionado</p></div><span>{number(report.summary.newContacts)} contactos</span></header>
        {report.recentContacts.length ? <div className="reports-recent-list">{report.recentContacts.map((contact) => <article key={contact.id}><span className="reports-avatar">{contact.name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><div><strong>{contact.name}</strong><small>{contact.source === 'manual' ? 'Registro manual' : 'Registro por Meta'} · {contact.channels.map((item) => channelNames[item] ?? item).join(', ') || 'Sin conversación'}</small></div><time dateTime={contact.createdAt}>{new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: report.period.timeZone }).format(new Date(contact.createdAt))}</time></article>)}</div> : <p className="reports-subtle-empty">No hay contactos nuevos en este período.</p>}
      </section>
    </>}
  </main>
}

function Breakdown({ rows, total }: { rows: Array<{ label: string; value: number }>; total: number }) {
  return <div className="reports-breakdown">{rows.map((row) => <div className="reports-breakdown-row" key={row.label}><div><span>{row.label}</span><strong>{number(row.value)}</strong></div><i><b style={{ width: `${Math.min(100, row.value / Math.max(1, total) * 100)}%` }} /></i></div>)}</div>
}
