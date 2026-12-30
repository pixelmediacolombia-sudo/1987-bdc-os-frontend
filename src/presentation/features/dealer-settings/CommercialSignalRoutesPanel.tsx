import { useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type {
  CommercialSignalChannel,
  CommercialSignalEmitter,
  CommercialSignalRoute,
  CommercialSignalRoutePreview,
} from '../../../domain/dealer/commercial-signal-route'
import type { Language } from '../../i18n/strings'
import { CommercialSignalOperationsPanel } from './CommercialSignalOperationsPanel'

const channels: CommercialSignalChannel[] = ['whatsapp', 'messenger', 'instagram']
const label = (emitter: CommercialSignalEmitter) => (emitter === 'ghl' ? 'GHL' : 'HGS directo')

export function CommercialSignalRoutesPanel({
  dealerId,
  language,
}: {
  dealerId: string
  language: Language
}) {
  const [routes, setRoutes] = useState<CommercialSignalRoute[]>([])
  const [channel, setChannel] = useState<CommercialSignalChannel>('whatsapp')
  const [emitter, setEmitter] = useState<CommercialSignalEmitter>('ghl')
  const [preview, setPreview] = useState<CommercialSignalRoutePreview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)
  const [loading, setLoading] = useState(true)
  const [operationsLocked, setOperationsLocked] = useState(false)
  const [operationRevision, setOperationRevision] = useState(0)
  const current = routes.find((route) => route.channel === channel)
  const english = language === 'en'

  useEffect(() => {
    let active = true
    setRoutes([])
    setPreview(null)
    setError('')
    setNotice('')
    setLoading(true)
    if (dealerId)
      appServices.commercialSignalRoutes
        .list(dealerId)
        .then((result) => {
          if (!Array.isArray(result.routes)) throw new Error('Invalid route response')
          if (active) setRoutes(result.routes)
        })
        .finally(() => {
          if (active) setLoading(false)
        })
        .catch(() => {
          if (active)
            setError(
              english ? 'Could not load signal routes.' : 'No pudimos cargar las rutas de señal.',
            )
        })
    return () => {
      active = false
    }
  }, [dealerId, english, reload])

  async function inspect() {
    setBusy(true)
    setError('')
    setNotice('')
    setPreview(null)
    try {
      const result = await appServices.commercialSignalRoutes.preview({
        dealerId,
        channel,
        emitter,
        expectedVersion: current?.version ?? 0,
      })
      if (result.currentVersion !== (current?.version ?? 0)) {
        setError(
          english
            ? 'The selection changed. Reload it before continuing.'
            : 'La selección cambió. Vuelve a cargarla antes de continuar.',
        )
        return
      }
      setPreview(result)
    } catch {
      setError(english ? 'Could not prepare the preview.' : 'No pudimos preparar la vista previa.')
    } finally {
      setBusy(false)
    }
  }

  async function stage() {
    if (!preview || preview.blockers.length || preview.currentVersion !== (current?.version ?? 0))
      return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await appServices.commercialSignalRoutes.stage({
        dealerId,
        channel,
        emitter,
        expectedVersion: preview.currentVersion,
      })
      setRoutes((items) => [...items.filter((item) => item.channel !== channel), result.route])
      setOperationRevision((value) => value + 1)
      setPreview(null)
      setNotice(
        english
          ? 'Selection prepared. Delivery remains disabled.'
          : 'Selección preparada. Los envíos siguen desactivados.',
      )
    } catch {
      setPreview(null)
      setError(
        english
          ? 'Could not save. Review the route again.'
          : 'No pudimos guardar. Revisa de nuevo la ruta.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className="dealer-settings-card commercial-routes-card"
      aria-labelledby="commercial-routes-title"
    >
      <div className="dealer-settings-section-heading">
        <div>
          <h2 id="commercial-routes-title">
            {english ? 'Commercial signal emitter' : 'Emisor de señal comercial'}
          </h2>
          <p>
            {english
              ? 'Prepare one emitter per dealer, channel and event. This does not activate delivery.'
              : 'Prepara un solo emisor por dealer, canal y evento. Esto no activa envíos.'}
          </p>
        </div>
      </div>
      <div className="commercial-routes-grid">
        <label>
          {english ? 'Channel' : 'Canal'}
          <select
            value={channel}
            disabled={busy || operationsLocked || loading}
            onChange={(event) => {
              setChannel(event.target.value as CommercialSignalChannel)
              setPreview(null)
            }}
          >
            {channels.map((item) => (
              <option key={item} value={item}>
                {item === 'whatsapp'
                  ? 'WhatsApp'
                  : item === 'messenger'
                    ? 'Messenger'
                    : 'Instagram'}
              </option>
            ))}
          </select>
        </label>
        <label>
          {english ? 'Proposed emitter' : 'Emisor propuesto'}
          <select
            value={emitter}
            disabled={busy || operationsLocked || loading}
            onChange={(event) => {
              setEmitter(event.target.value as CommercialSignalEmitter)
              setPreview(null)
            }}
          >
            <option value="ghl">GHL</option>
            <option value="hgs_direct">HGS directo</option>
          </select>
        </label>
      </div>
      <p className="commercial-routes-current">
        LeadSubmitted · {english ? 'Prepared' : 'Preparado'}:{' '}
        {current
          ? `${label(current.selectedEmitter)} · v${current.version}`
          : english
            ? 'None'
            : 'Ninguno'}{' '}
        · {english ? 'Delivery disabled' : 'Envío desactivado'}
      </p>
      <div className="commercial-routes-actions">
        <button
          type="button"
          className="secondary"
          disabled={busy || operationsLocked || loading || Boolean(error)}
          onClick={() => void inspect()}
        >
          {english ? 'Preview change' : 'Vista previa del cambio'}
        </button>
      </div>
      {preview && (
        <div className="commercial-routes-preview" role="status">
          <strong>{english ? 'Cutover review' : 'Revisión del cambio'}</strong>
          <span>
            {english ? 'Current' : 'Actual'}:{' '}
            {preview.currentEmitter ? label(preview.currentEmitter) : english ? 'None' : 'Ninguno'}{' '}
            → {label(preview.requestedEmitter)}
          </span>
          <span>
            {english ? 'Signals requiring reconciliation' : 'Señales que requieren conciliación'}:{' '}
            {preview.comparedSignals} ·{' '}
            {english ? 'Unresolved legacy events' : 'Eventos anteriores pendientes'}:{' '}
            {preview.unresolvedLegacy} · {english ? 'Previously sent' : 'Enviados antes'}:{' '}
            {preview.sentLegacy}
          </span>
          <span>
            {english
              ? 'Provider contract pending. No Meta or GHL delivery.'
              : 'Contrato del proveedor pendiente. Sin entrega a Meta ni GHL.'}
          </span>
          {preview.blockers.length > 0 && (
            <span>
              {english
                ? 'Resolve and reconcile pending events before changing emitter.'
                : 'Resuelve y concilia los eventos pendientes antes de cambiar de emisor.'}
            </span>
          )}
          <button
            type="button"
            className="primary"
            disabled={
              busy ||
              operationsLocked ||
              preview.blockers.length > 0 ||
              preview.currentVersion !== (current?.version ?? 0)
            }
            onClick={() => void stage()}
          >
            {english ? 'Prepare selection' : 'Preparar selección'}
          </button>
        </div>
      )}
      {error && (
        <div>
          <p className="dealer-settings-message is-error" role="alert">
            {error}
          </p>
          <button
            type="button"
            className="secondary"
            disabled={busy || operationsLocked}
            onClick={() => setReload((value) => value + 1)}
          >
            {english ? 'Reload selection' : 'Volver a cargar selección'}
          </button>
        </div>
      )}
      {notice && (
        <p className="dealer-settings-message is-success" role="status">
          {notice}
        </p>
      )}
      <CommercialSignalOperationsPanel
        key={`${dealerId}:${channel}:${operationRevision}`}
        dealerId={dealerId}
        channel={channel}
        language={language}
        onChanged={() => setReload((value) => value + 1)}
        onLockChange={setOperationsLocked}
      />
    </section>
  )
}
