import { uiLocale } from '../../i18n/ui-locale'
import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useMemo, useRef, useState } from 'react'
import { appServices } from '../../../core/container'
import type {
  AvailableInventoryResponse,
  AvailableInventoryUnit,
  InventorySourceHealth,
} from '../../../domain/inventory/inventory'
import {
  compareInventorySnapshots,
  type InventoryChange,
} from '../../../domain/inventory/compare-inventory-snapshots'
import InventoryProposal from './InventoryProposal'
import InventoryDemandPanel from './InventoryDemandPanel'
import './inventory.css'

const currency = (cents: number, code: string) =>
  new Intl.NumberFormat(uiLocale(), {
    style: 'currency',
    currency: code,
    maximumFractionDigits: 0,
  }).format(cents / 100)
const dateTime = (value: string) =>
  new Date(value).toLocaleString(uiLocale(), { dateStyle: 'short', timeStyle: 'short' })
const sourceStatus = (source: InventorySourceHealth, now: number, limitMinutes: number) => {
  if (source.status !== 'active') return source.status
  const confirmed = source.lastConfirmedAt ? Date.parse(source.lastConfirmedAt) : NaN
  return Number.isFinite(confirmed) &&
    confirmed - now <= 60_000 &&
    now - confirmed <= limitMinutes * 60_000
    ? 'active'
    : 'stale'
}

type PendingFeed = {
  dealerId: string
  sourceId: string
  units: unknown[]
  snapshotComplete?: boolean
}

export default function InventoryView({ search }: { search: string }) {
  const [dealerId, setDealerId] = useState('')
  const [canManage, setCanManage] = useState(false)
  const requestVersion = useRef(0)
  const selectedDealerRef = useRef('')
  const lastSnapshotRef = useRef<AvailableInventoryResponse | null>(null)
  const [data, setData] = useState<AvailableInventoryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())
  const [brokenPhotos, setBrokenPhotos] = useState<Record<string, boolean>>({})
  const [checking, setChecking] = useState('')
  const [checkNotice, setCheckNotice] = useState<Record<string, string>>({})
  const [changes, setChanges] = useState<InventoryChange[]>([])
  const [pendingFeed, setPendingFeed] = useState<PendingFeed | null>(null)
  const [selectedFileName, setSelectedFileName] = useState('')
  const [confirmComplete, setConfirmComplete] = useState(false)
  const [importing, setImporting] = useState(false)
  const [managerNotice, setManagerNotice] = useState('')
  const [managerError, setManagerError] = useState('')
  const [demandRevision, setDemandRevision] = useState(0)

  async function refresh(id = dealerId) {
    if (!id || selectedDealerRef.current !== id) return
    const version = ++requestVersion.current
    try {
      const result = await appServices.inventory.available(id)
      if (version === requestVersion.current && selectedDealerRef.current === id) {
        if (lastSnapshotRef.current) {
          const detected = compareInventorySnapshots(lastSnapshotRef.current, result)
          if (detected.length)
            setChanges((current) =>
              [
                ...detected,
                ...current.filter((item) => !detected.some((fresh) => fresh.key === item.key)),
              ].slice(0, 10),
            )
        }
        lastSnapshotRef.current = result
        setData(result)
        setError('')
        setNow(Date.now())
      }
    } catch (cause) {
      if (version === requestVersion.current && selectedDealerRef.current === id) {
        setData(null)
        lastSnapshotRef.current = null
        setChanges([])
        setError(cause instanceof Error ? cause.message : 'No pudimos consultar el inventario.')
      }
    } finally {
      if (version === requestVersion.current && selectedDealerRef.current === id) setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    appServices.contacts
      .listDealers()
      .then(requireSingleDealer)
      .then((dealers) => {
        if (!active) return
        const id = dealers[0]?.id ?? ''
        selectedDealerRef.current = id
        setDealerId(id)
        if (!id) setLoading(false)
      })
      .catch((cause: unknown) => {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'No pudimos consultar el inventario.')
          setLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [])
  useEffect(() => {
    if (!dealerId) return
    void refresh(dealerId)
    const clock = window.setInterval(() => setNow(Date.now()), 1000)
    const poll = window.setInterval(() => {
      void refresh(dealerId)
    }, 15_000)
    return () => {
      requestVersion.current++
      window.clearInterval(clock)
      window.clearInterval(poll)
    }
  }, [dealerId])
  useEffect(() => {
    let active = true
    if (dealerId)
      void appServices.dealerPolicy
        .get(dealerId, 'dealer')
        .then((policy) => {
          if (active) setCanManage(policy.canEdit === true)
        })
        .catch(() => {
          if (active) setCanManage(false)
        })
    return () => {
      active = false
    }
  }, [dealerId])

  const visible = useMemo(
    () =>
      (data?.items ?? []).filter((item) => {
        if (
          item.proof.vin !== item.vin ||
          item.proof.priceCents !== item.priceCents ||
          item.proof.currency !== item.currency
        )
          return false
        const confirmed = Date.parse(item.lastConfirmedAt)
        if (
          !Number.isFinite(confirmed) ||
          now - confirmed > (data?.confirmationLimitMinutes ?? 30) * 60_000 ||
          confirmed - now > 60_000
        )
          return false
        const source = data?.sources.find((entry) => entry.sourceId === item.proof.sourceId)
        if (!source || sourceStatus(source, now, data?.confirmationLimitMinutes ?? 30) !== 'active')
          return false
        const term = search.trim().toLocaleLowerCase('es')
        return (
          !term ||
          `${item.year} ${item.make} ${item.model} ${item.trim ?? ''} ${item.stockNumber} ${item.vin}`
            .toLocaleLowerCase('es')
            .includes(term)
        )
      }),
    [data, now, search],
  )
  const sourceCounts = useMemo(
    () => ({
      active:
        data?.sources.filter(
          (source) => sourceStatus(source, now, data.confirmationLimitMinutes) === 'active',
        ).length ?? 0,
      unavailable:
        data?.sources.filter(
          (source) => sourceStatus(source, now, data.confirmationLimitMinutes) !== 'active',
        ).length ?? 0,
    }),
    [data, now],
  )

  async function verify(item: AvailableInventoryUnit) {
    const id = dealerId
    setChecking(item.vin)
    try {
      const { check } = await appServices.inventory.revalidate(id, item.proof)
      if (selectedDealerRef.current !== id) return
      setCheckNotice((current) => ({
        ...current,
        [item.vin]: check.valid
          ? 'Disponibilidad y precio comprobados ahora. Revalida de nuevo antes de enviar una oferta.'
          : 'La unidad cambió o ya no tiene disponibilidad verificada. Actualiza la ficha.',
      }))
      if (!check.valid) await refresh(id)
    } catch {
      if (selectedDealerRef.current === id)
        setCheckNotice((current) => ({
          ...current,
          [item.vin]: 'No pudimos comprobar la unidad. No la ofrezcas todavía.',
        }))
    } finally {
      if (selectedDealerRef.current === id) setChecking('')
    }
  }

  async function selectFile(file: File | undefined) {
    setPendingFeed(null)
    setConfirmComplete(false)
    setManagerNotice('')
    setManagerError('')
    setSelectedFileName(file?.name ?? '')
    if (!file) return
    if (file.size > 3_500_000) {
      setManagerError('El archivo supera el tamaño permitido para la carga web.')
      return
    }
    try {
      const parsed = JSON.parse(await file.text()) as Record<string, unknown>
      if (
        parsed.dealerId !== dealerId ||
        typeof parsed.sourceId !== 'string' ||
        !Array.isArray(parsed.units) ||
        parsed.units.length > 500 ||
        parsed.sourceStatus === 'interrupted'
      ) {
        setManagerError('El archivo debe corresponder a este dealer y contener hasta 500 unidades.')
        return
      }
      setPendingFeed({ dealerId, sourceId: parsed.sourceId, units: parsed.units })
    } catch {
      setManagerError('No pudimos leer el archivo JSON. Comprueba su formato.')
    }
  }

  async function importFile() {
    if (!canManage || !pendingFeed || importing) return
    const id = dealerId
    setImporting(true)
    setManagerError('')
    setManagerNotice('')
    try {
      const { result } = await appServices.inventory.importFile(id, {
        ...pendingFeed,
        snapshotComplete: confirmComplete,
      })
      if (selectedDealerRef.current !== id) return
      const statusLabel = result.confirmationStatus === 'confirmed' ? 'confirmado' : 'parcial'
      setManagerNotice(
        `Lote ${statusLabel}: ${result.inserted} nuevas, ${result.updated} actualizadas, ${result.unchanged} sin cambios y ${result.rejected} rechazadas.${
          result.errors.length
            ? ` Filas: ${result.errors
                .slice(0, 10)
                .map((error) => `${error.row} (${error.code})`)
                .join(', ')}.`
            : ''
        }`,
      )
      setPendingFeed(null)
      setConfirmComplete(false)
      await refresh(id)
      setDemandRevision((value) => value + 1)
    } catch (cause) {
      if (selectedDealerRef.current === id)
        setManagerError(cause instanceof Error ? cause.message : 'No pudimos importar el archivo.')
    } finally {
      setImporting(false)
    }
  }

  async function interrupt(sourceId: string) {
    if (!canManage) return
    const id = dealerId
    setImporting(true)
    setManagerError('')
    setManagerNotice('')
    try {
      await appServices.inventory.interruptSource(id, sourceId)
      if (selectedDealerRef.current !== id) return
      setManagerNotice(`Fuente ${sourceId} interrumpida. Sus unidades ya no se ofrecen.`)
      await refresh(id)
      setDemandRevision((value) => value + 1)
    } catch (cause) {
      if (selectedDealerRef.current === id)
        setManagerError(
          cause instanceof Error ? cause.message : 'No pudimos interrumpir la fuente.',
        )
    } finally {
      setImporting(false)
    }
  }

  return (
    <section className="inventory-view">
      <header className="inventory-heading">
        <div>
          <p className="eyebrow">UNIDADES DEL DEALER</p>
          <h1>Inventario</h1>
          <p>
            Se muestran sólo unidades con disponibilidad y fuente verificadas. Comprueba de nuevo
            antes de ofrecer una unidad.
          </p>
        </div>
        <button
          type="button"
          className="secondary"
          onClick={() => void refresh()}
          disabled={!dealerId}
        >
          Actualizar
        </button>
      </header>

      {!loading && !error && data && (
        <section className="inventory-overview" aria-label="Estado del inventario">
          <div>
            <small>Unidades mostradas</small>
            <strong>{visible.length}</strong>
            <span>Disponibilidad y precio sujetos a nueva comprobación antes de ofrecer.</span>
          </div>
          <div>
            <small>Fuentes vigentes</small>
            <strong>{sourceCounts.active}</strong>
            <span>{sourceCounts.unavailable} sin confirmación vigente o interrumpidas.</span>
          </div>
          <div>
            <small>Origen de la oferta</small>
            <strong>VIN</strong>
            <span>Cada ficha indica fuente, hora de confirmación y versión.</span>
          </div>
        </section>
      )}
      {canManage && (
        <section className="inventory-manager" aria-label="Administrar inventario del dealer">
          <div>
            <h2>Administrar inventario</h2>
            <p>
              Carga un archivo JSON autorizado de este dealer. Revisa el lote antes de confirmar su
              disponibilidad.
            </p>
          </div>
          <label className="inventory-file">
            Archivo JSON
            <span className="inventory-file-control">
              <span className="inventory-file-button">Seleccionar archivo</span>
              <span>{selectedFileName || 'Ningún archivo seleccionado'}</span>
            </span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(event) => void selectFile(event.target.files?.[0])}
            />
          </label>
          {pendingFeed && (
            <div className="inventory-file-preview">
              <strong>
                Fuente {pendingFeed.sourceId} · {pendingFeed.units.length} filas
              </strong>
              <label>
                <input
                  type="checkbox"
                  checked={confirmComplete}
                  onChange={(event) => setConfirmComplete(event.target.checked)}
                />{' '}
                Confirmo que el archivo representa un lote completo y vigente de la fuente
              </label>
              <small>
                Sin esta confirmación, las filas se importan pero no se ofrecen como disponibles.
              </small>
              <button
                type="button"
                className="primary"
                disabled={importing}
                onClick={() => void importFile()}
              >
                {importing ? 'Importando…' : 'Importar archivo'}
              </button>
            </div>
          )}
          {data?.sources.length ? (
            <div className="inventory-source-list">
              {data.sources.map((source) => (
                <div key={source.sourceId}>
                  <span>
                    Fuente {source.sourceId} ·{' '}
                    {sourceStatus(source, now, data.confirmationLimitMinutes) === 'active'
                      ? 'Confirmada'
                      : sourceStatus(source, now, data.confirmationLimitMinutes) === 'interrupted'
                        ? 'Interrumpida'
                        : 'Sin confirmación vigente'}
                  </span>
                  <button
                    type="button"
                    className="secondary"
                    disabled={importing || source.status === 'interrupted'}
                    onClick={() => void interrupt(source.sourceId)}
                  >
                    Interrumpir fuente
                  </button>
                </div>
              ))}
            </div>
          ) : null}
          {managerNotice && (
            <p role="status" className="inventory-manager-notice">
              {managerNotice}
            </p>
          )}
          {managerError && (
            <p role="alert" className="inventory-alert">
              {managerError}
            </p>
          )}
        </section>
      )}
      {error && (
        <p className="inventory-alert" role="alert">
          {error}
        </p>
      )}
      {changes.length > 0 && (
        <section className="inventory-changes" aria-label="Cambios de inventario detectados">
          <div>
            <h2>Cambios desde la última consulta</h2>
            <button type="button" className="secondary" onClick={() => setChanges([])}>
              Marcar revisados
            </button>
          </div>
          <p>
            Alertas de esta sesión. Confirma en la fuente antes de ofrecer una unidad o contactar al
            cliente.
          </p>
          <ul>
            {changes.map((change) => (
              <li key={change.key}>
                <strong>
                  {change.vehicle} · VIN {change.vin}
                </strong>
                <span>
                  {change.kind === 'removed' ? (
                    'Dejó de figurar entre las unidades verificadas. Comprueba stock y fuente.'
                  ) : (
                    <>
                      <span>Precio actualizado: </span>
                      {currency(change.oldPriceCents, change.oldCurrency)} →{' '}
                      {currency(change.newPriceCents, change.newCurrency)}.{' '}
                      <span>Revalida antes de usarlo.</span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {loading ? (
        <p className="inventory-empty">Cargando inventario…</p>
      ) : error ? (
        <p className="inventory-empty">
          Inventario temporalmente no disponible. Actualiza para volver a consultar la fuente.
        </p>
      ) : (
        <>
          {data?.sources.some(
            (source) => sourceStatus(source, now, data.confirmationLimitMinutes) !== 'active',
          ) && (
            <div className="inventory-alert" role="status">
              Una fuente perdió su confirmación o se interrumpió. Sus unidades no se muestran como
              disponibles.
            </div>
          )}
          {data?.sources.length ? (
            <div className="inventory-source-health" aria-label="Fuentes de inventario">
              {data.sources.map((source) => (
                <div key={source.sourceId}>
                  <strong>{source.sourceId}</strong>
                  <span>
                    {sourceStatus(source, now, data.confirmationLimitMinutes) === 'active'
                      ? 'Vigente'
                      : sourceStatus(source, now, data.confirmationLimitMinutes) === 'interrupted'
                        ? 'Interrumpida'
                        : 'Sin confirmación vigente'}
                  </span>
                  <small>
                    {source.lastConfirmedAt
                      ? `Última confirmación ${dateTime(source.lastConfirmedAt)}`
                      : 'Sin hora de confirmación'}
                  </small>
                </div>
              ))}
            </div>
          ) : null}
          {visible.length === 0 && (
            <div className="inventory-empty">
              <strong>Sin unidades verificadas para mostrar</strong>
              <span>
                {data?.sources.length
                  ? 'Comprueba la fuente, el estado del stock y la hora de confirmación.'
                  : 'Todavía no hay una fuente de inventario conectada para este dealer.'}
              </span>
            </div>
          )}
          <div className="inventory-grid">
            {visible.map((item) => {
              const photo = item.photoUrls[0]
              const showPhoto = Boolean(photo && !brokenPhotos[photo])
              return (
                <article className="inventory-card" key={item.vin}>
                  <div className="inventory-photo">
                    {showPhoto && photo ? (
                      <img
                        src={photo}
                        alt={`${item.year} ${item.make} ${item.model}`}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenPhotos((current) => ({ ...current, [photo]: true }))
                        }
                      />
                    ) : (
                      <span>Sin foto verificada</span>
                    )}
                  </div>
                  <div className="inventory-card-body">
                    <div className="inventory-card-title">
                      <div>
                        <h2>
                          {item.year} {item.make} {item.model}
                        </h2>
                        <p>
                          {item.trim || (item.condition === 'used' ? 'Usado' : 'Nuevo')} · Stock{' '}
                          {item.stockNumber}
                        </p>
                      </div>
                      <strong>{currency(item.priceCents, item.currency)}</strong>
                    </div>
                    <div className="inventory-facts">
                      <span>Sucursal {item.branchCode}</span>
                      <span>{item.mileage.toLocaleString(uiLocale())} millas</span>
                      <span>VIN {item.vin}</span>
                    </div>
                    {item.promotionalTerms && (
                      <p className="inventory-promo">{item.promotionalTerms}</p>
                    )}
                    <p className="inventory-source">
                      Fuente {item.proof.sourceId} · Confirmada {dateTime(item.lastConfirmedAt)} · v
                      {item.proof.rowVersion}
                    </p>
                    <div className="inventory-actions">
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => void verify(item)}
                        disabled={checking === item.vin}
                      >
                        {checking === item.vin ? 'Comprobando…' : 'Comprobar disponibilidad'}
                      </button>
                      {item.listingUrl && (
                        <a href={item.listingUrl} target="_blank" rel="noopener noreferrer">
                          Ver ficha de origen
                        </a>
                      )}
                    </div>
                    {checkNotice[item.vin] && (
                      <p className="inventory-check-notice" role="status">
                        {checkNotice[item.vin]}
                      </p>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}
      {dealerId && !error && <InventoryProposal key={`${dealerId}:proposal`} dealerId={dealerId} />}
      {dealerId && (
        <InventoryDemandPanel
          key={`${dealerId}:demand`}
          dealerId={dealerId}
          refreshSignal={demandRevision}
        />
      )}
    </section>
  )
}
