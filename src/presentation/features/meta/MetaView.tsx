import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type { ContactDealer } from '../../../domain/contact/contact'
import type {
  MetaSignalFilters,
  MetaSignalItem,
  MetaSignalsReport,
} from '../../../domain/reports/meta-signals'
import { reportTimestamp } from '../reports/report-timestamp'
import { CommercialSignalRoutesPanel } from '../dealer-settings/CommercialSignalRoutesPanel'
import '../reports/reports.css'
import './meta.css'

const channels = ['whatsapp', 'messenger', 'instagram']
const channelName = (value: string | null) =>
  value === 'whatsapp'
    ? 'WhatsApp'
    : value === 'messenger'
      ? 'Messenger'
      : value === 'instagram'
        ? 'Instagram'
        : 'Sin canal registrado'
const emitterName = (value: string | null) =>
  value === 'ghl' ? 'GHL' : value === 'hgs_direct' ? 'HGS directo' : 'Sin emisor registrado'
const states: Record<string, string> = {
  excluded: 'Excluida',
  pending: 'Pendiente',
  compared: 'Comparada',
  sent: 'Envío registrado',
  confirmed: 'Confirmada en ledger',
  failed: 'Fallida',
}
const appointmentStates: Record<string, string> = {
  scheduled: 'Programada',
  confirmed: 'Confirmada',
  cancelled: 'Cancelada',
  completed: 'Atendida',
  no_show: 'No asistió',
}
const acknowledged = (item: MetaSignalItem) =>
  Boolean(
    !item.isQa &&
    item.deliveryError !== 'delivery_outcome_unknown' &&
    item.providerAckId?.trim() &&
    item.emitter &&
    ['sent', 'confirmed'].includes(item.status) &&
    item.deliveredAt &&
    Number.isFinite(Date.parse(item.deliveredAt)),
  )

type Props = {
  onOpenConversation?: (conversationId: string, dealerId: string) => void
  dealer?: { id: string; name: string }
}

export default function MetaView({ onOpenConversation, dealer }: Props) {
  const scopeId = dealer?.id
  const scopeName = dealer?.name
  const [dealers, setDealers] = useState<ContactDealer[]>([])
  const [dealerId, setDealerId] = useState('')
  const [channel, setChannel] = useState('')
  const [status, setStatus] = useState('')
  const [offset, setOffset] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [dealersRetry, setDealersRetry] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  useEffect(() => {
    if (scopeId && scopeName) {
      setDealers([{ id: scopeId, name: scopeName, role: 'manager' }])
      setDealerId(scopeId)
      setLoading(false)
      setError('')
      setOffset(0)
      return
    }
    let active = true
    setLoading(true)
    setError('')
    appServices.contacts
      .listDealers()
      .then(requireSingleDealer)
      .then((items) => {
        if (active) {
          setDealers(items)
          setDealerId(items[0]?.id ?? '')
          setOffset(0)
        }
      })
      .catch((cause: unknown) => {
        if (active)
          setError(cause instanceof Error ? cause.message : 'No pudimos cargar tus dealers.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [dealersRetry, scopeId, scopeName])
  const filters = { dealerId, channel, status, offset }

  return (
    <section className="reports-view meta-view">
      <header className="reports-heading">
        <div>
          <p className="eyebrow">SEÑALES COMERCIALES</p>
          <h1>Meta</h1>
          <p>Origen, emisor y evidencia de cada señal.</p>
        </div>
        <button
          className="secondary"
          disabled={!dealerId || loading || Boolean(error)}
          onClick={() => setRefresh((value) => value + 1)}
        >
          Actualizar señales
        </button>
      </header>
      {!loading && !error && dealerId && (
        <p className="meta-dealer-context" aria-label="Dealer actual">
          {dealers[0]?.name || 'Dealer de tu cuenta'}
        </p>
      )}
      <section className="meta-filters" aria-label="Filtros de señales Meta">
        <label>
          Canal
          <select
            aria-label="Canal de señales"
            value={channel}
            onChange={(event) => {
              setChannel(event.target.value)
              setOffset(0)
            }}
          >
            <option value="">Todos los canales</option>
            {channels.map((value) => (
              <option key={value} value={value}>
                {channelName(value)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Estado
          <select
            aria-label="Estado de señales"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value)
              setOffset(0)
            }}
          >
            <option value="">Todos los estados</option>
            {Object.entries(states).map(([value, name]) => (
              <option key={value} value={value}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </section>
      {loading && (
        <p className="meta-state" role="status">
          Cargando dealer…
        </p>
      )}
      {error && (
        <div className="reports-error" role="alert">
          <span>{error}</span>
          <button className="secondary" onClick={() => setDealersRetry((value) => value + 1)}>
            Reintentar acceso
          </button>
        </div>
      )}
      {!loading && !error && !dealers.length && (
        <div className="meta-state">
          <h2>No tienes un dealer disponible</h2>
          <p>Tu usuario no tiene un dealer activo para consultar señales.</p>
        </div>
      )}
      {!loading && !error && dealerId && (
        <MetaQuery
          key={JSON.stringify([filters, refresh])}
          filters={filters}
          onRetry={() => setRefresh((value) => value + 1)}
          onPage={setOffset}
          onOpenConversation={onOpenConversation}
        />
      )}
    </section>
  )
}

function MetaQuery({
  filters,
  onRetry,
  onPage,
  onOpenConversation,
}: { filters: MetaSignalFilters; onRetry: () => void; onPage: (value: number) => void } & Props) {
  const [data, setData] = useState<MetaSignalsReport | null>(null)
  const [error, setError] = useState('')
  const [selectedId, setSelectedId] = useState('')
  useEffect(() => {
    let active = true
    appServices.metaSignals
      .get(filters)
      .then((result) => {
        if (active) setData(result)
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : 'No pudimos consultar las señales de Meta.',
          )
      })
    return () => {
      active = false
    }
  }, [filters])
  if (error)
    return (
      <div className="reports-error" role="alert">
        <span>{error}</span>
        <button className="secondary" onClick={onRetry}>
          Reintentar señales
        </button>
      </div>
    )
  if (!data)
    return (
      <p className="meta-state" role="status">
        Consultando señales y procedencia…
      </p>
    )
  const selected = data.items.find((item) => item.id === selectedId) ?? data.items[0]
  return (
    <>
      <section className="meta-provenance" aria-label="Procedencia de señales">
        <strong>Consulta de señales HGS CRM</strong>
        <span>Fuente: registro de señales, atribución de mensajes, oportunidades y citas.</span>
        <span>
          Consulta generada: {reportTimestamp(data.generatedAt, data.timeZone)} · {data.timeZone}.
          Estados vigentes al consultar.
        </span>
        <span>
          Esta vista consulta registros. Un envío o acuse no acredita una venta ni una conversión
          conciliada.
        </span>
      </section>
      {data.summary && (
        <section className="meta-summary meta-routes" aria-label="Conciliación de señales">
          <header>
            <div>
              <h2>Conciliación de señales</h2>
              <p>Todos los registros con estos filtros, independientemente de la página.</p>
            </div>
          </header>
          <dl className="meta-summary-grid">
            {[
              ['Señales registradas', data.summary.totalSignals],
              ['Contactos únicos', data.summary.contacts],
              ['Conversaciones únicas', data.summary.conversations],
              ['Oportunidades únicas', data.summary.opportunities],
              ['Señales QA · sin entrega real', data.summary.qaSignals],
              ['Acuses registrados · excluye QA', data.summary.acknowledgedSignals],
              ['Pendientes de conciliación', data.summary.unresolvedSignals],
              ['Conciliadas para preparar emisor', data.summary.reconciledSignals ?? 0],
              ['Resultados inciertos registrados', data.summary.uncertainSignals],
              ['Citas vinculadas', data.summary.appointments],
              ['Llegadas registradas · sin verificar', data.summary.arrivalsRecorded],
              ['Folios declarados · pendientes de DMS', data.summary.salesDeclared],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p className="meta-note">
            Cada conteo usa IDs únicos de su entidad. Las citas, llegadas y folios incluyen QA y
            declaraciones manuales; no acreditan ventas verificadas. Un resultado incierto requiere
            conciliación antes de reintentar o cambiar de emisor. Gasto y costo por venta: sin
            fuente.
          </p>
        </section>
      )}
      <section className="meta-routes" aria-label="Configuración vigente de emisores">
        <header>
          <h2>Emisores por canal</h2>
          <p>
            Configuración vigente del dealer. Puede diferir del emisor registrado en una señal
            anterior.
          </p>
        </header>
        {data.canViewRoutes ? (
          <div className="meta-route-list">
            {channels.map((channel) => {
              const route = data.routes.find((item) => item.channel === channel)
              return (
                <article key={channel}>
                  <strong>{channelName(channel)}</strong>
                  <span>{route ? emitterName(route.selectedEmitter) : 'Sin seleccionar'}</span>
                  <small>
                    {route
                      ? `Versión ${route.version} · Entrega ${route.deliveryEnabled ? 'habilitada' : 'desactivada'}`
                      : 'Sin ruta configurada'}
                  </small>
                </article>
              )
            })}
          </div>
        ) : (
          <p className="meta-note">
            La configuración global de emisores es visible solo para el gestor. Aquí puedes
            consultar tus señales asignadas.
          </p>
        )}
      </section>
      <section className="meta-signals" aria-label="Señales registradas">
        <header>
          <h2>Señales registradas</h2>
          <p>
            {data.items.length} {data.items.length === 1 ? 'señal' : 'señales'} en esta página ·
            orden por fecha de comparación · evento LeadSubmitted
          </p>
        </header>
        {!data.items.length ? (
          <p className="meta-state">No hay señales para este dealer y los filtros elegidos.</p>
        ) : (
          <div className="meta-table-wrap">
            <table className="meta-table">
              <thead>
                <tr>
                  <th scope="col">Contacto y oportunidad</th>
                  <th scope="col">Origen</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Emisor registrado</th>
                  <th scope="col">Acuse</th>
                  <th scope="col">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((item) => (
                  <tr key={item.id} className={item.id === selected?.id ? 'is-selected' : ''}>
                    <td>
                      <strong>{item.contact.name}</strong>
                      <span>{item.opportunity.title}</span>
                    </td>
                    <td data-label="Origen">
                      {item.origin?.adId || 'Sin anuncio comprobado'}
                      <small>{channelName(item.channel)}</small>
                    </td>
                    <td data-label="Estado">
                      {states[item.status] ?? item.status}
                      {item.isQa && <small>QA local · sin entrega real</small>}
                      {item.deliveryError === 'delivery_outcome_unknown' && (
                        <small>Resultado incierto · conciliar antes de reintentar</small>
                      )}
                      {item.deliveryError && <small>{item.deliveryError}</small>}
                    </td>
                    <td data-label="Emisor registrado">
                      {emitterName(item.emitter)}
                      <small>
                        {item.routeVersion ? `Versión ${item.routeVersion}` : 'Versión pendiente'}
                      </small>
                    </td>
                    <td data-label="Acuse">
                      {item.isQa
                        ? 'Referencia QA · sin acuse real'
                        : acknowledged(item)
                          ? 'Acuse registrado'
                          : 'Sin acuse conciliado'}
                    </td>
                    <td>
                      <button
                        className="secondary"
                        aria-label={`Ver trazabilidad de ${item.opportunity.title}`}
                        aria-pressed={item.id === selected?.id}
                        onClick={() => setSelectedId(item.id)}
                      >
                        Ver trazabilidad
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="meta-pagination">
          <button
            className="secondary"
            disabled={!filters.offset}
            onClick={() => onPage(Math.max(0, (filters.offset ?? 0) - data.limit))}
          >
            Anterior
          </button>
          <span>Página {Math.floor((filters.offset ?? 0) / data.limit) + 1}</span>
          <button
            className="secondary"
            disabled={!data.hasMore || (filters.offset ?? 0) + data.limit > 10000}
            onClick={() => onPage((filters.offset ?? 0) + data.limit)}
          >
            Siguiente
          </button>
        </div>
      </section>
      {selected && (
        <SignalTrace
          key={selected.id}
          item={selected}
          dealerId={filters.dealerId}
          timeZone={data.timeZone}
          onOpenConversation={onOpenConversation}
        />
      )}
      <p className="meta-note">
        El gasto y costo por resultado siguen pendientes de fuente y denominador conciliados. Los
        registros sin respaldo no se convierten en cifras verificadas.
      </p>
      {data.canViewRoutes && (
        <CommercialSignalRoutesPanel
          dealerId={filters.dealerId}
          language={document.documentElement.lang === 'en' ? 'en' : 'es'}
        />
      )}
    </>
  )
}

function SignalTrace({
  item,
  dealerId,
  timeZone,
  onOpenConversation,
}: { item: MetaSignalItem; dealerId: string; timeZone: string } & Props) {
  return (
    <section className="meta-trace" aria-label="Trazabilidad de la señal">
      <header>
        <div>
          <h2>Trazabilidad de la señal</h2>
          <p>{item.opportunity.title}</p>
        </div>
        {onOpenConversation && item.origin?.conversationId && (
          <button
            className="secondary"
            onClick={() => onOpenConversation(item.origin!.conversationId, dealerId)}
          >
            Abrir conversación
          </button>
        )}
      </header>
      <div className="meta-trace-grid">
        <section>
          <h3>Entrada del anuncio</h3>
          <dl>
            <dt>Anuncio de origen</dt>
            <dd>{item.origin?.adId || 'Sin atribución comprobada'}</dd>
            <dt>Campaña</dt>
            <dd>{item.origin?.campaignId || 'Sin dato comprobado'}</dd>
            <dt>Mensaje de origen</dt>
            <dd>{item.origin?.messageId || 'Sin mensaje vinculado'}</dd>
            <dt>Recibido</dt>
            <dd>{reportTimestamp(item.origin?.receivedAt, timeZone)}</dd>
            <dt>Procedencia</dt>
            <dd>{item.origin?.provenance || 'Pendiente de fuente'}</dd>
            <dt>Vehículo anunciado</dt>
            <dd>
              {item.origin?.advertisedVehicle
                ? `${item.origin.advertisedVehicle.vin} · ${item.origin.advertisedVehicle.reference}`
                : 'Pendiente de fuente: la atribución no registra su VIN.'}
            </dd>
            {item.origin?.advertisedVehicle && (
              <>
                <dt>Evidencia del vehículo anunciado</dt>
                <dd>
                  {item.origin.advertisedVehicle.evidenceKind === 'qa'
                    ? 'QA sintética · sin verificación externa'
                    : 'Referencia declarada · pendiente de verificación'}
                </dd>
              </>
            )}
          </dl>
        </section>
        <section>
          <h3>Contacto y oportunidad</h3>
          <dl>
            <dt>Contacto</dt>
            <dd>{item.contact.name}</dd>
            <dt>ID de contacto</dt>
            <dd>{item.contact.id}</dd>
            <dt>Oportunidad</dt>
            <dd>{item.opportunity.title}</dd>
            <dt>ID de oportunidad</dt>
            <dd>{item.opportunity.id}</dd>
            <dt>Señal</dt>
            <dd>{item.id}</dd>
            <dt>Comparación</dt>
            <dd>{reportTimestamp(item.comparedAt, timeZone)}</dd>
          </dl>
        </section>
        <section>
          <h3>Registro de entrega</h3>
          <dl>
            <dt>Estado</dt>
            <dd>{states[item.status] ?? item.status}</dd>
            <dt>Emisor de esta señal</dt>
            <dd>{emitterName(item.emitter)}</dd>
            <dt>Versión de ruta registrada</dt>
            <dd>{item.routeVersion ?? 'Pendiente'}</dd>
            <dt>Acuse del emisor</dt>
            <dd>
              {acknowledged(item)
                ? item.providerAckId
                : item.isQa
                  ? 'Referencia QA · sin acuse real'
                  : 'Sin acuse conciliado con emisor, estado y fecha'}
            </dd>
            <dt>Fecha registrada de envío</dt>
            <dd>{reportTimestamp(item.deliveredAt ?? undefined, timeZone)}</dd>
            <dt>Motivo o error</dt>
            <dd>{item.deliveryError || item.reasonCode}</dd>
          </dl>
        </section>
      </div>
      <section className="meta-visits" aria-label="Citas y evidencia vinculadas">
        <h3>Citas y evidencia vinculadas</h3>
        {!item.appointments.length && (
          <p className="meta-note">No hay citas vinculadas visibles para tu usuario.</p>
        )}
        {item.appointments.map((appointment) => (
          <article key={appointment.id}>
            <div>
              <h4>{appointment.title}</h4>
              <p>
                {reportTimestamp(appointment.startsAt, timeZone)} ·{' '}
                {appointmentStates[appointment.status] ?? appointment.status}
              </p>
            </div>
            <dl>
              <dt>VIN de la cita</dt>
              <dd>{appointment.vehicleVin || 'Sin VIN vinculado'}</dd>
              <dt>Llegada registrada</dt>
              <dd>
                {appointment.arrivalAt
                  ? `${reportTimestamp(appointment.arrivalAt, timeZone)} · Fuente: ${appointment.arrivalSource ?? 'Sin fuente'} · Pendiente de verificación`
                  : 'Sin llegada registrada'}
              </dd>
              <dt>Folio de venta declarado</dt>
              <dd>
                {appointment.saleFolio
                  ? `${appointment.saleFolio} · Fuente: ${appointment.saleSource ?? 'Sin fuente'} · Pendiente de conciliación DMS`
                  : 'Sin folio declarado'}
              </dd>
            </dl>
            <p className="meta-note">
              {item.origin?.advertisedVehicle &&
              appointment.vehicleVin &&
              item.origin.advertisedVehicle.vin !== appointment.vehicleVin
                ? 'El VIN de la cita difiere del anunciado. Alternativa registrada; venta pendiente de conciliación DMS.'
                : 'El VIN de la cita es independiente del anuncio. Sin VIN anunciado y venta DMS conciliada no se puede acreditar un vehículo alternativo vendido.'}
            </p>
          </article>
        ))}
        {item.appointmentsTruncated && (
          <p className="meta-note">
            Se muestran las diez citas más recientes visibles de esta oportunidad.
          </p>
        )}
      </section>
    </section>
  )
}
