import Icon from '../../components/Icon'
import type { ConfigurationSection } from '../../app/navigation'
import type { Dealer } from '../../../domain/dealer/dealer'
import { DataError, DataState, DealerStatusBadge } from './AdminStates'
import { AdminMetaSimulatorPanel } from './AdminMetaSimulatorPanel'

export default function AdminGlobalConfiguration({
  section,
  dealers,
  loading,
  error,
  search,
  onRetry,
  onSelectDealer,
}: {
  section: ConfigurationSection
  dealers: Dealer[]
  loading: boolean
  error: string
  search: string
  onRetry: () => void
  onSelectDealer: (dealer: Dealer) => void
}) {
  return (
    <section className="admin-view admin-global-config" aria-label="Configuración global">
      <div className="page-heading admin-page-heading">
        <div>
          <p className="eyebrow">PLATAFORMA HGS CRM</p>
          <h1>Configuración</h1>
          <p className="subtitle">Ajustes de la plataforma y configuración aislada por dealer.</p>
        </div>
      </div>
      {section === 'meta' ? (
        <div className="admin-config-section-inner">
          <div className="admin-config-section-heading">
            <div>
              <p className="eyebrow">INTEGRACIÓN DE PLATAFORMA</p>
              <h2>Meta API</h2>
              <p>
                Administra el simulador global de OAuth/Graph. Las conexiones y activos pertenecen a
                cada dealer.
              </p>
            </div>
          </div>
          <AdminMetaSimulatorPanel />
        </div>
      ) : (
        <section
          className="admin-global-config-dealers"
          aria-labelledby="admin-global-config-dealers-title"
        >
          <div className="admin-global-config-dealers-heading">
            <div>
              <p className="eyebrow">CONFIGURACIÓN AISLADA</p>
              <h2 id="admin-global-config-dealers-title">Dealers</h2>
            </div>
            {!loading && !error && (
              <span>
                {dealers.length} {dealers.length === 1 ? 'dealer' : 'dealers'}
              </span>
            )}
          </div>
          {loading ? (
            <DataState>Consultando los dealers…</DataState>
          ) : error ? (
            <DataError message={error} onRetry={onRetry} />
          ) : dealers.length === 0 ? (
            <p className="admin-global-config-dealers-empty">
              {search.trim()
                ? 'No hay dealers que coincidan con la búsqueda.'
                : 'Aún no hay dealers para configurar.'}
            </p>
          ) : (
            <div className="admin-global-config-dealer-list">
              {dealers.map((dealer) => (
                <button
                  className="admin-global-config-dealer"
                  key={dealer.id}
                  onClick={() => onSelectDealer(dealer)}
                >
                  <span className="dealer-avatar">{dealer.initials}</span>
                  <span className="admin-global-config-dealer-name">
                    <strong>{dealer.name}</strong>
                    <small>
                      {dealer.users} {dealer.users === 1 ? 'miembro' : 'miembros'}
                    </small>
                  </span>
                  <DealerStatusBadge status={dealer.status} />
                  <span className="link-button">
                    Ver configuración <Icon name="arrow" size={14} />
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </section>
  )
}
