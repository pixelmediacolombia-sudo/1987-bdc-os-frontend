import { useCallback, useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type {
  AutomationWebhookDelivery,
  AutomationWebhookDeliveryStatus,
} from '../../../domain/automation/workflow'

type Props = { dealerId: string }

const STATUS_LABELS: Record<AutomationWebhookDeliveryStatus, string> = {
  pending: 'En cola',
  processing: 'Procesando',
  sent: 'Entregado',
  failed: 'Fallido',
  suppressed: 'Omitido',
}
const ORIGIN_LABELS: Record<string, string> = {
  crm: 'CRM',
  meta_webhook: 'Webhook entrante',
  scheduler: 'Programado',
  system: 'Sistema',
}
const ENTITY_LABELS: Record<string, string> = {
  contact: 'Contacto',
  message: 'Mensaje',
  conversation: 'Conversación',
  opportunity: 'Oportunidad',
  appointment: 'Cita',
}

export default function AutomationWebhookHistory({ dealerId }: Props) {
  const [deliveries, setDeliveries] = useState<AutomationWebhookDelivery[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const refresh = useCallback(
    async (initial = false) => {
      if (!initial) {
        setLoading(true)
        setError('')
      }
      try {
        setDeliveries(await appServices.automationWorkflows.listWebhookDeliveries(dealerId))
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : 'No pudimos cargar las entregas de webhooks.',
        )
      } finally {
        setLoading(false)
      }
    },
    [dealerId],
  )

  useEffect(() => {
    const request = window.setTimeout(() => {
      void refresh(true)
    }, 0)
    return () => window.clearTimeout(request)
  }, [refresh])

  return (
    <section className="automation-webhook-history" aria-label="Historial de webhooks salientes">
      <header className="automation-webhook-history-heading">
        <div>
          <p className="eyebrow">ENTREGAS DEL DEALER</p>
          <h2>Webhooks salientes</h2>
          <p>Eventos enviados al receptor configurado para este entorno.</p>
        </div>
        <button
          className="secondary"
          onClick={() => void refresh()}
          disabled={loading}
          aria-label="Actualizar webhooks"
        >
          ↻ Actualizar
        </button>
      </header>
      {error ? (
        <div className="automation-runs-message">
          <p role="alert">{error}</p>
          <button className="secondary" onClick={() => void refresh()}>
            Reintentar
          </button>
        </div>
      ) : loading && !deliveries.length ? (
        <p className="automation-runs-message" role="status">
          Cargando entregas…
        </p>
      ) : deliveries.length ? (
        <div className="automation-webhook-list">
          {deliveries.map((delivery) => (
            <article className="automation-webhook-card" key={delivery.id}>
              <div className="automation-webhook-card-heading">
                <div>
                  <strong>{delivery.eventType}</strong>
                  <small>
                    {ENTITY_LABELS[delivery.entityType] ?? delivery.entityType} ·{' '}
                    {ORIGIN_LABELS[delivery.origin] ?? delivery.origin}
                  </small>
                </div>
                <span className={`automation-run-status webhook-status--${delivery.status}`}>
                  {STATUS_LABELS[delivery.status]}
                </span>
              </div>
              <dl className="automation-webhook-facts">
                <div>
                  <dt>Intentos</dt>
                  <dd>{delivery.attempts}</dd>
                </div>
                <div>
                  <dt>HTTP</dt>
                  <dd>{delivery.responseStatus ?? '—'}</dd>
                </div>
                <div>
                  <dt>Actualizado</dt>
                  <dd>{formatDate(delivery.updatedAt)}</dd>
                </div>
              </dl>
              {delivery.lastError && (
                <p className="automation-webhook-error">
                  <strong>Último error</strong>
                  <span>{delivery.lastError}</span>
                </p>
              )}
            </article>
          ))}
        </div>
      ) : (
        <div className="automation-runs-empty">
          <span>↗</span>
          <strong>Aún no hay webhooks salientes</strong>
          <p>Cuando el CRM procese un evento, su entrega aparecerá aquí.</p>
        </div>
      )}
    </section>
  )
}

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
