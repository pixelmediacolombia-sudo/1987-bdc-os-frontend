import { useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type { CohortReport } from '../../../domain/reports/cohort-report'
import type { ContactReportFilters } from '../../../domain/reports/contact-report'
import { reportTimestamp } from './report-timestamp'

const count = (value: number) => new Intl.NumberFormat('es-CO').format(value)

export default function CohortReportPanel({ filters }: { filters: ContactReportFilters }) {
  const [data, setData] = useState<CohortReport | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    setData(null)
    appServices.reports
      .cohorts(filters)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((cause: unknown) => {
        if (active) {
          setData(null)
          setError(cause instanceof Error ? cause.message : 'No pudimos cargar las cohortes.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [filters.dealerId, filters.from, filters.to, filters.channel, filters.assignedUserId, retry])

  return (
    <section className="reports-cohorts" aria-label="Cohortes comerciales">
      <header>
        <div>
          <h2>Cohortes comerciales</h2>
          <p>
            Entradas por semana y anuncio de cada mensaje; calificación y cita vinculadas a su
            mensaje de origen.
          </p>
        </div>
        {!loading && data && (
          <small>
            Corte de entradas: {reportTimestamp(data.cutoffAt, data.period.timeZone)} ·{' '}
            {data.period.timeZone}
          </small>
        )}
      </header>
      {loading && <p className="reports-cohorts-state">Cargando cohortes…</p>}
      {error && (
        <div className="reports-error" role="alert">
          <span>{error}</span>
          <button className="secondary" onClick={() => setRetry((value) => value + 1)}>
            Reintentar
          </button>
        </div>
      )}
      {!loading && data && (
        <>
          <p className="reports-cohort-note">
            Fuente: mensajes recibidos, referencias de anuncio, revisión BDC y citas HGS CRM. Base:
            entradas del período y filtros elegidos. Los estados de calificación y cita son los
            vigentes al consultar.
          </p>
          <div className="reports-cohort-metrics">
            <article>
              <span>Mensajes entrantes</span>
              <strong>{count(data.summary.messages)}</strong>
              <small>Cada mensaje recibido cuenta una vez</small>
            </article>
            <article>
              <span>Chats únicos</span>
              <strong>{count(data.summary.uniqueChats)}</strong>
              <small>Una conversación cuenta una vez en el total</small>
            </article>
            <article>
              <span>Contactos calificados</span>
              <strong>{count(data.summary.qualifiedContacts)}</strong>
              <small>Revisión BDC vigente ligada al mensaje</small>
            </article>
            <article>
              <span>Citas vinculadas</span>
              <strong>{count(data.summary.linkedAppointments)}</strong>
              <small>Citas no canceladas con oportunidad y origen comprobados</small>
            </article>
          </div>
          {data.cohorts.length ? (
            <div className="reports-cohort-table-wrap">
              <table className="reports-cohort-table">
                <thead>
                  <tr>
                    <th>Semana</th>
                    <th>Campaña</th>
                    <th>Anuncio</th>
                    <th>Mensajes</th>
                    <th>Chats</th>
                    <th>Calificados</th>
                    <th>Citas</th>
                  </tr>
                </thead>
                <tbody>
                  {data.cohorts.map((row, index) => (
                    <tr key={`${row.weekStart}:${row.campaignId ?? ''}:${row.adId ?? ''}:${index}`}>
                      <td>{row.weekStart}</td>
                      <td>{row.campaignId || 'Sin dato'}</td>
                      <td>{row.adId || 'Sin atribución'}</td>
                      <td data-label="Mensajes">{count(row.messages)}</td>
                      <td data-label="Chats">{count(row.uniqueChats)}</td>
                      <td data-label="Calificados">{count(row.qualifiedContacts)}</td>
                      <td data-label="Citas">{count(row.linkedAppointments)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="reports-cohorts-state">
              No hay mensajes entrantes en el período seleccionado.
            </p>
          )}
          <p className="reports-cohort-note">
            Un chat puede aparecer en varios anuncios si tuvo entradas distintas; el total de chats
            únicos no se obtiene sumando filas. Las entradas sin referencia comprobada quedan sin
            atribución.
          </p>
          <p className="reports-cohort-note">
            Son conteos de mensajes, conversaciones, contactos y citas, con unidades distintas. No
            se calcula una tasa de conversión entre ellos sin un denominador conciliado.
          </p>
          {data.truncated && (
            <p className="reports-cohort-note">
              Se muestran las primeras 100 cohortes. Acota los filtros para ver otras.
            </p>
          )}
          <section className="reports-evidence-gate" aria-label="Resultados pendientes de fuente">
            <strong>Visitas y ventas pendientes de verificación</strong>
            <dl>
              <div>
                <dt>Llegadas verificadas</dt>
                <dd>Pendiente de fuente de check-in</dd>
              </div>
              <div>
                <dt>Ventas conciliadas</dt>
                <dd>Pendiente de DMS y VIN</dd>
              </div>
              <div>
                <dt>Gasto y costo por resultado</dt>
                <dd>Pendiente de gasto, moneda y denominador conciliados</dd>
              </div>
              <div>
                <dt>Entrega a Meta</dt>
                <dd>Pendiente de consultar emisor y acuse</dd>
              </div>
            </dl>
            <span>
              Una cita atendida, llegada manual o folio declarado no acredita venta. Estos
              pendientes no equivalen a cero resultados. La entrega de señales se verificará con el
              emisor seleccionado.
            </span>
          </section>
        </>
      )}
    </section>
  )
}
