import { useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type { CohortReport } from '../../../domain/reports/cohort-report'
import type { ContactReportFilters } from '../../../domain/reports/contact-report'

const count = (value: number) => new Intl.NumberFormat('es-CO').format(value)

export default function CohortReportPanel({ filters }: { filters: ContactReportFilters }) {
  const [data, setData] = useState<CohortReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    setLoading(true); setError('')
    appServices.reports.cohorts(filters).then(result => { if (active) setData(result) })
      .catch((cause: unknown) => { if (active) { setData(null); setError(cause instanceof Error ? cause.message : 'No pudimos cargar las cohortes.') } })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [filters.dealerId, filters.from, filters.to, filters.channel, filters.assignedUserId, retry])

  return <section className="reports-cohorts" aria-label="Cohortes comerciales">
    <header><div><h2>Cohortes comerciales</h2><p>Entradas por semana y anuncio de cada mensaje; calificación y cita vinculadas a su mensaje de origen.</p></div>
      {data && <small>Corte: {new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: data.period.timeZone }).format(new Date(data.cutoffAt))} · {data.period.timeZone}</small>}
    </header>
    {loading && <p className="reports-cohorts-state">Cargando cohortes…</p>}
    {error && <div className="reports-error" role="alert"><span>{error}</span><button className="secondary" onClick={() => setRetry(value => value + 1)}>Reintentar</button></div>}
    {!loading && data && <>
      <div className="reports-cohort-metrics">
        <article><span>Mensajes entrantes</span><strong>{count(data.summary.messages)}</strong><small>Cada mensaje recibido cuenta una vez</small></article>
        <article><span>Chats únicos</span><strong>{count(data.summary.uniqueChats)}</strong><small>Una conversación cuenta una vez en el total</small></article>
        <article><span>Contactos calificados</span><strong>{count(data.summary.qualifiedContacts)}</strong><small>Revisión BDC vigente ligada al mensaje</small></article>
        <article><span>Citas vinculadas</span><strong>{count(data.summary.linkedAppointments)}</strong><small>Citas no canceladas con oportunidad y origen comprobados</small></article>
      </div>
      {data.cohorts.length ? <div className="reports-cohort-table-wrap"><table className="reports-cohort-table"><thead><tr><th>Semana</th><th>Campaña</th><th>Anuncio</th><th>Mensajes</th><th>Chats</th><th>Calificados</th><th>Citas</th></tr></thead><tbody>
        {data.cohorts.map((row, index) => <tr key={`${row.weekStart}:${row.campaignId ?? ''}:${row.adId ?? ''}:${index}`}><td>{row.weekStart}</td><td>{row.campaignId || 'Sin dato'}</td><td>{row.adId || 'Sin atribución'}</td><td data-label="Mensajes">{count(row.messages)}</td><td data-label="Chats">{count(row.uniqueChats)}</td><td data-label="Calificados">{count(row.qualifiedContacts)}</td><td data-label="Citas">{count(row.linkedAppointments)}</td></tr>)}
      </tbody></table></div> : <p className="reports-cohorts-state">No hay mensajes entrantes en el período seleccionado.</p>}
      <p className="reports-cohort-note">Un chat puede aparecer en varios anuncios si tuvo entradas distintas; el total de chats únicos no se obtiene sumando filas. Las entradas sin referencia comprobada quedan sin atribución.</p>
      {data.truncated && <p className="reports-cohort-note">Se muestran las primeras 100 cohortes. Acota los filtros para ver otras.</p>}
      <div className="reports-evidence-gate"><strong>Visitas y ventas pendientes de verificación</strong><span>Falta la fuente de llegada y el folio DMS vinculados al VIN (D-02). La inversión publicitaria se consulta aparte; no se calcula costo por visita ni por venta sin esos datos.</span></div>
    </>}
  </section>
}
