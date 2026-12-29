import { useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type { InventoryDemandResponse } from '../../../domain/inventory/inventory'

export default function InventoryDemandPanel({
  dealerId,
  refreshSignal,
}: {
  dealerId: string
  refreshSignal: number
}) {
  const [data, setData] = useState<InventoryDemandResponse | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [created, setCreated] = useState<Record<string, boolean>>({})

  async function load() {
    setLoading(true)
    try {
      setData(await appServices.inventory.demand(dealerId))
      setError('')
    } catch (cause) {
      setData(null)
      setError(cause instanceof Error ? cause.message : 'No pudimos consultar la demanda.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [dealerId, refreshSignal])

  async function createTask(id: string) {
    setBusy(id)
    setError('')
    setNotice('')
    try {
      await appServices.inventory.createDemandTask(dealerId, id)
      setCreated((current) => ({ ...current, [id]: true }))
      setNotice('Tarea creada para el asesor. Comprueba la unidad otra vez antes de ofrecerla.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos crear la tarea.')
    } finally {
      setBusy('')
    }
  }

  return (
    <section className="inventory-demand" aria-label="Demanda no cubierta">
      <div className="inventory-demand-heading">
        <div>
          <h2>Demanda no cubierta</h2>
          <p>
            Búsquedas registradas por contacto desde la propuesta de inventario. La alerta consulta
            stock verificado; no envía mensajes.
          </p>
        </div>
        <button type="button" className="secondary" onClick={() => void load()}>
          Actualizar demanda
        </button>
      </div>
      {error && (
        <p role="alert" className="inventory-alert">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="inventory-manager-notice">
          {notice}
        </p>
      )}
      {loading ? (
        <p className="inventory-demand-empty">Cargando demanda…</p>
      ) : !data ? (
        <p className="inventory-demand-empty">Demanda temporalmente no disponible.</p>
      ) : data.items.length === 0 ? (
        <p className="inventory-demand-empty">
          Aún no hay búsquedas de modelos sin unidad verificada registradas para este dealer.
        </p>
      ) : (
        <>
          <div className="inventory-demand-summary">
            {data.summary.map((item) => (
              <article key={item.model}>
                <strong>{item.model}</strong>
                <span>{item.uniqueContacts} contacto(s) único(s)</span>
                <small>
                  {item.noMatch} sin opción · {item.withAlternative} con alternativa ·{' '}
                  {item.soldAtSearch} con modelo vendido al buscar
                </small>
              </article>
            ))}
          </div>
          <div className="inventory-demand-list">
            {data.items.slice(0, 20).map((item) => (
              <article key={item.id}>
                <div>
                  <strong>{item.contactName}</strong>
                  <span>
                    Buscó {item.requestedModel} ·{' '}
                    {item.outcome === 'alternative_proposed'
                      ? 'con alternativa propuesta'
                      : 'sin opción verificada'}
                    {item.soldAtSearch ? ' · modelo vendido' : ''}
                  </span>
                </div>
                {item.stockMatch ? (
                  <div className="inventory-demand-stock">
                    <span>Stock compatible ahora: VIN {item.stockMatch.vin}</span>
                    {item.canCreateTask ? (
                      <button
                        type="button"
                        className="secondary"
                        disabled={busy === item.id || created[item.id]}
                        onClick={() => void createTask(item.id)}
                      >
                        {created[item.id]
                          ? 'Tarea registrada'
                          : busy === item.id
                            ? 'Creando…'
                            : 'Crear tarea para asesor'}
                      </button>
                    ) : (
                      <small>Requiere oportunidad abierta, permiso y asesor asignado.</small>
                    )}
                  </div>
                ) : (
                  <small>Sin stock compatible verificado ahora</small>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  )
}
