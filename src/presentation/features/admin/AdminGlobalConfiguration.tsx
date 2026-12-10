import Icon from '../../components/Icon'
import type { Dealer } from '../../../domain/dealer/dealer'
import { DataError, DataState, DealerStatusBadge } from './AdminStates'

export default function AdminGlobalConfiguration({ dealers, loading, error, search, onRetry, onSelectDealer }: {
  dealers: Dealer[]
  loading: boolean
  error: string
  search: string
  onRetry: () => void
  onSelectDealer: (dealer: Dealer) => void
}) {
  return <section className="admin-view admin-global-config" aria-label="Configuración global">
    <div className="page-heading admin-page-heading">
      <div>
        <p className="eyebrow">PLATAFORMA HGS CRM</p>
        <h1>Configuración</h1>
        <p className="subtitle">Alcance actual de los ajustes que aparecen en el panel global.</p>
      </div>
    </div>

    <section className="admin-global-config-empty" aria-labelledby="admin-global-config-title">
      <span className="admin-global-config-icon"><Icon name="settings" size={19} /></span>
      <div>
        <p className="eyebrow">SIN CAMBIOS DESDE ESTA PANTALLA</p>
        <h2 id="admin-global-config-title">No hay ajustes globales editables</h2>
        <p>La configuración permanece informativa durante la fase local. No se modifican servicios ni opciones de los dealers desde aquí.</p>
      </div>
    </section>

    <div className="admin-global-config-grid" aria-label="Dónde se gestiona cada tipo de configuración">
      <article className="admin-global-config-card">
        <span className="admin-global-config-card-icon"><Icon name="settings" size={16} /></span>
        <div>
          <h3>Operación de plataforma</h3>
          <p>Los parámetros técnicos se gestionan en el entorno local, fuera del panel.</p>
        </div>
      </article>
      <article className="admin-global-config-card">
        <span className="admin-global-config-card-icon"><Icon name="users" size={16} /></span>
        <div>
          <h3>Configuración por dealer</h3>
          <p>Selecciona un dealer para consultar sus integraciones y funciones.</p>
        </div>
      </article>
      <article className="admin-global-config-card">
        <span className="admin-global-config-card-icon"><Icon name="chart" size={16} /></span>
        <div>
          <h3>Salud del sistema</h3>
          <p>La disponibilidad se revisa en la sección Salud, en modo de solo lectura.</p>
        </div>
      </article>
    </div>

    <section className="admin-global-config-dealers" aria-labelledby="admin-global-config-dealers-title">
      <div className="admin-global-config-dealers-heading">
        <div><p className="eyebrow">CONFIGURACIÓN AISLADA</p><h2 id="admin-global-config-dealers-title">Dealers</h2></div>
        {!loading && !error && <span>{dealers.length} {dealers.length === 1 ? 'dealer' : 'dealers'}</span>}
      </div>
      {loading ? <DataState>Consultando los dealers…</DataState> : error ? <DataError message={error} onRetry={onRetry} /> : dealers.length === 0 ? <p className="admin-global-config-dealers-empty">{search.trim() ? 'No hay dealers que coincidan con la búsqueda.' : 'Aún no hay dealers para configurar.'}</p> : <div className="admin-global-config-dealer-list">{dealers.map((dealer) => <button className="admin-global-config-dealer" key={dealer.id} onClick={() => onSelectDealer(dealer)}><span className="dealer-avatar">{dealer.initials}</span><span className="admin-global-config-dealer-name"><strong>{dealer.name}</strong><small>{dealer.users} {dealer.users === 1 ? 'miembro' : 'miembros'}</small></span><DealerStatusBadge status={dealer.status} /><span className="link-button">Ver configuración <Icon name="arrow" size={14} /></span></button>)}</div>}
    </section>
  </section>
}
