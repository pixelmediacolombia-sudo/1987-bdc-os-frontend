import { useCallback, useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type {
  AutomationMessageDeliveryStatus,
  AutomationRun,
  AutomationRunStatus,
  AutomationRunStep,
} from '../../../domain/automation/workflow'
import AutomationWebhookHistory from './AutomationWebhookHistory'
import AutomationWebhookSettings from './AutomationWebhookSettings'

type Props = { dealerId: string; workflowId: string }
type Action = 'cancel' | 'retry' | 'replay' | 'retry_delivery' | 'close_delivery'

const STATUS_LABELS: Record<AutomationRunStatus, string> = {
  queued: 'En cola',
  running: 'Procesando',
  waiting: 'En espera',
  succeeded: 'Completada',
  failed: 'Fallida',
  dead_letter: 'Dead-letter',
  cancelled: 'Cancelada',
}
const STEP_LABELS: Record<AutomationRunStep['status'], string> = {
  running: 'Procesando',
  succeeded: 'Completado',
  failed: 'Fallido',
  cancelled: 'Cancelado',
}
const NODE_LABELS: Record<AutomationRunStep['nodeType'], string> = {
  'trigger.event': 'Trigger de evento',
  'condition.if': 'Condición IF',
  'condition.switch': 'Condición Switch',
  'conversation.evaluate_messages': 'Evaluar mensajes',
  'conversation.classify_intent': 'Clasificar intención con IA',
  'flow.wait': 'Esperar',
  'opportunity.update_stage': 'Cambiar etapa',
  'opportunity.assign': 'Asignar oportunidad',
  'appointment.update_status': 'Cambiar estado de cita',
  'contact.manage_tag': 'Gestionar etiqueta',
  'contact.update_field': 'Actualizar campo',
  'task.create': 'Crear tarea',
  'conversation.assign': 'Asignar conversación',
  'conversation.assign_round_robin': 'Asignar en ronda',
  'conversation.update_read_status': 'Cambiar estado de lectura',
  'notification.create': 'Aviso interno',
  'message.send': 'Enviar mensaje',
  'flow.end': 'Fin de ruta',
}
const DELIVERY_STATUS_LABELS = {
  pending: 'En cola',
  processing: 'Procesando entrega',
  sent: 'Enviado',
  uncertain: 'Entrega sin confirmar',
  failed: 'No enviado',
  suppressed: 'Omitido por política',
} as const
const DELIVERY_CHANNEL_LABELS = {
  messenger: 'Messenger',
  instagram: 'Instagram',
  whatsapp: 'WhatsApp',
} as const
const PROVIDER_STATUS_LABELS: Record<string, string> = {
  accepted: 'Aceptado',
  sent: 'Enviado',
  delivered: 'Entregado',
  read: 'Leído',
  failed: 'Fallido',
  undelivered: 'No entregado',
  local_recorded: 'Registro local guardado',
  local_closed_unconfirmed: 'Cerrada sin entrega confirmada',
}

export default function AutomationRunHistory({ dealerId, workflowId }: Props) {
  const [historyTab, setHistoryTab] = useState<'runs' | 'webhooks' | 'settings'>('runs')
  const [runs, setRuns] = useState<AutomationRun[]>([])
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionBusy, setActionBusy] = useState(false)
  const [pendingAction, setPendingAction] = useState<Action | null>(null)
  const [pendingDeliveryId, setPendingDeliveryId] = useState<string | null>(null)
  const selectedRun = runs.find((run) => run.id === selectedId) ?? runs[0] ?? null

  const refresh = useCallback(
    async (preferredId?: string, initialLoad = false) => {
      if (!initialLoad) {
        setLoading(true)
        setError('')
      }
      try {
        const nextRuns = await appServices.automationWorkflows.listRuns(dealerId, workflowId)
        setRuns(nextRuns)
        setSelectedId((current) =>
          preferredId && nextRuns.some((run) => run.id === preferredId)
            ? preferredId
            : current && nextRuns.some((run) => run.id === current)
              ? current
              : (nextRuns[0]?.id ?? null),
        )
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : 'No pudimos cargar el historial de ejecuciones.',
        )
      } finally {
        setLoading(false)
      }
    },
    [dealerId, workflowId],
  )

  useEffect(() => {
    const request = window.setTimeout(() => {
      void refresh(undefined, true)
    }, 0)
    return () => window.clearTimeout(request)
  }, [refresh])

  async function runAction() {
    if (!pendingAction || !selectedRun) return
    setActionBusy(true)
    setActionError('')
    try {
      if (pendingAction === 'retry_delivery' || pendingAction === 'close_delivery') {
        if (!pendingDeliveryId) return
        if (pendingAction === 'retry_delivery')
          await appServices.automationWorkflows.retryDelivery(dealerId, pendingDeliveryId)
        else await appServices.automationWorkflows.resolveDelivery(dealerId, pendingDeliveryId)
        setPendingAction(null)
        setPendingDeliveryId(null)
        await refresh(selectedRun.id)
        return
      }
      let result: { run: { id: string } }
      if (pendingAction === 'cancel')
        result = await appServices.automationWorkflows.cancelRun(dealerId, selectedRun.id)
      else if (pendingAction === 'retry')
        result = await appServices.automationWorkflows.retryRun(dealerId, selectedRun.id)
      else
        result = await appServices.automationWorkflows.replayRun(
          dealerId,
          selectedRun.id,
          crypto.randomUUID(),
        )
      setPendingAction(null)
      await refresh(result.run.id)
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'No pudimos completar la acción.')
      setPendingAction(null)
    } finally {
      setActionBusy(false)
    }
  }

  const canCancel = selectedRun
    ? ['queued', 'running', 'waiting'].includes(selectedRun.status)
    : false
  const canRetry = selectedRun ? ['failed', 'dead_letter'].includes(selectedRun.status) : false

  return (
    <>
      <nav className="automation-history-tabs" aria-label="Historial de automatizaciones">
        <button
          className={historyTab === 'runs' ? 'is-active' : ''}
          aria-pressed={historyTab === 'runs'}
          onClick={() => setHistoryTab('runs')}
        >
          Ejecuciones
        </button>
        <button
          className={historyTab === 'webhooks' ? 'is-active' : ''}
          aria-pressed={historyTab === 'webhooks'}
          onClick={() => setHistoryTab('webhooks')}
        >
          Webhooks salientes
        </button>
        <button
          className={historyTab === 'settings' ? 'is-active' : ''}
          aria-pressed={historyTab === 'settings'}
          onClick={() => setHistoryTab('settings')}
        >
          Configuración local
        </button>
      </nav>
      {historyTab === 'settings' ? (
        <AutomationWebhookSettings dealerId={dealerId} />
      ) : historyTab === 'webhooks' ? (
        <AutomationWebhookHistory dealerId={dealerId} />
      ) : (
        <section className="automation-runs" aria-label="Historial de ejecuciones">
          <aside className="automation-runs-list">
            <div className="automation-runs-heading">
              <div>
                <p className="eyebrow">HISTORIAL</p>
                <h2>Ejecuciones</h2>
              </div>
              <button
                className="secondary"
                onClick={() => void refresh()}
                disabled={loading}
                aria-label="Actualizar historial"
              >
                ↻ Actualizar
              </button>
            </div>
            {loading && !runs.length ? (
              <p className="automation-runs-message" role="status">
                Cargando ejecuciones…
              </p>
            ) : error ? (
              <div className="automation-runs-message">
                <p role="alert">{error}</p>
                <button className="secondary" onClick={() => void refresh()}>
                  Reintentar
                </button>
              </div>
            ) : runs.length ? (
              <div className="automation-run-cards">
                {runs.map((run) => (
                  <button
                    key={run.id}
                    className={`automation-run-card${selectedRun?.id === run.id ? ' is-selected' : ''}`}
                    onClick={() => setSelectedId(run.id)}
                    aria-pressed={selectedRun?.id === run.id}
                  >
                    <span className={`automation-run-status status--${run.status}`}>
                      {STATUS_LABELS[run.status]}
                    </span>
                    <strong>{run.eventType}</strong>
                    <span>
                      Generación {run.generation} · {run.steps.length} pasos
                    </span>
                    <time dateTime={run.createdAt}>{formatDate(run.createdAt)}</time>
                  </button>
                ))}
              </div>
            ) : (
              <div className="automation-runs-empty">
                <span>◷</span>
                <strong>Aún no hay ejecuciones</strong>
                <p>Cuando un workflow genere actividad, aparecerá aquí.</p>
              </div>
            )}
          </aside>

          <div className="automation-run-detail">
            {actionError && (
              <p className="automation-run-error" role="alert">
                {actionError}
              </p>
            )}
            {selectedRun ? (
              <>
                <header className="automation-run-detail-heading">
                  <div>
                    <p className="eyebrow">DETALLE DE EJECUCIÓN</p>
                    <h2>{selectedRun.eventType}</h2>
                    <p>
                      Generación {selectedRun.generation} · Workflow v{selectedRun.workflowRevision}
                    </p>
                  </div>
                  <span className={`automation-run-status status--${selectedRun.status}`}>
                    {STATUS_LABELS[selectedRun.status]}
                  </span>
                </header>
                <div className="automation-run-facts">
                  <div>
                    <span>Creada</span>
                    <strong>{formatDate(selectedRun.createdAt)}</strong>
                  </div>
                  <div>
                    <span>Inició</span>
                    <strong>{formatDate(selectedRun.startedAt)}</strong>
                  </div>
                  <div>
                    <span>Próxima ejecución</span>
                    <strong>
                      {selectedRun.status === 'queued' || selectedRun.status === 'waiting'
                        ? formatDate(selectedRun.availableAt)
                        : '—'}
                    </strong>
                  </div>
                  <div>
                    <span>Intentos</span>
                    <strong>{selectedRun.attempts}</strong>
                  </div>
                </div>
                {selectedRun.lastError && (
                  <div className="automation-run-last-error">
                    <strong>Último error</strong>
                    <p>{selectedRun.lastError}</p>
                  </div>
                )}
                <div className="automation-run-steps-heading">
                  <h3>Pasos</h3>
                  <span>{selectedRun.steps.length}</span>
                </div>
                {selectedRun.steps.length ? (
                  <ol className="automation-run-steps">
                    {selectedRun.steps.map((step, index) => (
                      <li
                        key={`${step.nodeId}-${index}`}
                        className={`automation-run-step step--${step.status}`}
                      >
                        <span className="automation-run-step-marker">{index + 1}</span>
                        <div className="automation-run-step-body">
                          <div className="automation-run-step-title">
                            <strong>{NODE_LABELS[step.nodeType]}</strong>
                            <span>{STEP_LABELS[step.status]}</span>
                          </div>
                          <small>
                            {formatDate(step.startedAt)}
                            {step.finishedAt ? ` · ${formatDate(step.finishedAt)}` : ''} ·{' '}
                            {step.attempts} intentos
                          </small>
                          {step.error && <p className="automation-run-step-error">{step.error}</p>}
                          {step.nodeType === 'message.send' ? (
                            <div
                              className="automation-delivery-status"
                              aria-label="Estado de entrega"
                            >
                              <div>
                                <span>Entrega</span>
                                <strong
                                  className={`automation-delivery-badge delivery--${step.delivery?.status ?? (messageOutputStatus(step.output) === 'suppressed' ? 'suppressed' : 'missing')}`}
                                >
                                  {step.delivery
                                    ? deliveryStatusLabel(
                                        step.delivery.status,
                                        step.delivery.providerStatus,
                                      )
                                    : messageOutputStatus(step.output) === 'suppressed'
                                      ? 'Omitido por política'
                                      : 'Sin registro local'}
                                </strong>
                              </div>
                              {step.delivery ? (
                                <>
                                  <small>
                                    {DELIVERY_CHANNEL_LABELS[step.delivery.channel] ??
                                      step.delivery.channel}{' '}
                                    · {step.delivery.attempts} intentos · Actualizada{' '}
                                    {formatDate(step.delivery.updatedAt)}
                                  </small>
                                  {step.delivery.providerStatus && (
                                    <small>
                                      {step.delivery.providerStatus === 'local_recorded'
                                        ? PROVIDER_STATUS_LABELS.local_recorded
                                        : `Estado del proveedor: ${PROVIDER_STATUS_LABELS[step.delivery.providerStatus] ?? step.delivery.providerStatus}`}
                                    </small>
                                  )}
                                  {step.delivery.lastError && (
                                    <p className="automation-run-step-error">
                                      {step.delivery.lastError}
                                    </p>
                                  )}
                                  {step.delivery.canResolveLocally &&
                                    step.delivery.attempts < 5 &&
                                    ['failed', 'uncertain'].includes(step.delivery.status) && (
                                      <div className="automation-delivery-actions">
                                        <button
                                          className="secondary"
                                          onClick={() => {
                                            setPendingDeliveryId(step.delivery!.id)
                                            setPendingAction('retry_delivery')
                                          }}
                                        >
                                          {step.delivery.status === 'uncertain'
                                            ? 'Reintentar localmente'
                                            : 'Reintentar entrega local'}
                                        </button>
                                        {step.delivery.status === 'uncertain' && (
                                          <button
                                            className="secondary"
                                            onClick={() => {
                                              setPendingDeliveryId(step.delivery!.id)
                                              setPendingAction('close_delivery')
                                            }}
                                          >
                                            Cerrar como no entregada
                                          </button>
                                        )}
                                      </div>
                                    )}
                                </>
                              ) : (
                                <small>
                                  {messageOutputStatus(step.output) === 'suppressed'
                                    ? suppressionReasonLabel(step.output)
                                    : 'Esta ejecución no conserva un registro de entrega.'}
                                </small>
                              )}
                            </div>
                          ) : (
                            step.output !== null &&
                            step.output !== undefined && (
                              <details className="automation-run-output">
                                <summary>Ver salida</summary>
                                <pre>{formatOutput(step.output)}</pre>
                              </details>
                            )
                          )}
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="automation-runs-message">
                    Esta ejecución todavía no tiene pasos registrados.
                  </p>
                )}
                <footer className="automation-run-actions">
                  {canCancel && (
                    <button className="secondary" onClick={() => setPendingAction('cancel')}>
                      Cancelar ejecución
                    </button>
                  )}
                  {canRetry && (
                    <button className="primary" onClick={() => setPendingAction('retry')}>
                      Reintentar
                    </button>
                  )}
                  <button className="secondary" onClick={() => setPendingAction('replay')}>
                    Reproducir desde el inicio
                  </button>
                </footer>
              </>
            ) : !loading && !error ? (
              <div className="automation-runs-empty automation-runs-empty--detail">
                <span>◷</span>
                <strong>Selecciona una ejecución</strong>
                <p>Verás el estado, los pasos y las acciones disponibles.</p>
              </div>
            ) : null}
          </div>

          {pendingAction && selectedRun && (
            <div className="automation-modal-backdrop" role="presentation">
              <section
                className="automation-run-confirm"
                role="dialog"
                aria-modal="true"
                aria-labelledby="automation-run-confirm-title"
              >
                <p className="eyebrow">CONFIRMAR ACCIÓN</p>
                <h2 id="automation-run-confirm-title">{actionTitle(pendingAction)}</h2>
                <p>
                  {pendingAction === 'retry_delivery'
                    ? 'Se pondrá en cola la misma entrega del outbox local (máximo cinco intentos). No se contactará a Meta.'
                    : pendingAction === 'close_delivery'
                      ? 'La entrega incierta se cerrará como fallida en el registro local. No se volverá a enviar.'
                      : pendingAction === 'replay'
                        ? 'Esto crea una nueva ejecución desde el trigger y puede volver a ejecutar acciones CRM.'
                        : pendingAction === 'retry'
                          ? 'La ejecución fallida volverá a la cola para procesarse.'
                          : 'La ejecución en curso se marcará como cancelada.'}
                </p>
                <div>
                  <button
                    className="secondary"
                    onClick={() => {
                      setPendingAction(null)
                      setPendingDeliveryId(null)
                    }}
                    disabled={actionBusy}
                  >
                    Volver
                  </button>
                  <button
                    className="primary"
                    onClick={() => void runAction()}
                    disabled={actionBusy}
                  >
                    {actionBusy ? 'Procesando…' : 'Confirmar'}
                  </button>
                </div>
              </section>
            </div>
          )}
        </section>
      )}
    </>
  )
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function formatOutput(value: unknown): string {
  try {
    const serialized = JSON.stringify(value, null, 2)
    return serialized.length > 1600 ? `${serialized.slice(0, 1600)}\n…` : serialized
  } catch {
    return 'La salida no se pudo mostrar.'
  }
}

function deliveryStatusLabel(
  status: AutomationMessageDeliveryStatus,
  providerStatus: string | null,
): string {
  if (status === 'sent' && providerStatus === 'local_recorded') return 'Registrado localmente'
  return (
    DELIVERY_STATUS_LABELS[status as keyof typeof DELIVERY_STATUS_LABELS] ?? 'Estado no disponible'
  )
}

function messageOutputStatus(value: unknown): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const status = (value as Record<string, unknown>).status
  return typeof status === 'string' ? status : null
}

function suppressionReasonLabel(value: unknown): string {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    return 'La política de entrega detuvo este mensaje.'
  const reason = (value as Record<string, unknown>).reason
  const labels: Record<string, string> = {
    consent_not_granted: 'Falta el consentimiento del contacto.',
    opt_out: 'El contacto pidió no recibir más mensajes.',
    messaging_window_expired: 'Venció la ventana permitida para responder.',
    client_replied_after_trigger: 'El contacto respondió después de activar el flujo.',
    provider_delivery_disabled: 'La entrega está desactivada en este entorno.',
  }
  return typeof reason === 'string'
    ? (labels[reason] ?? 'La política de entrega detuvo este mensaje.')
    : 'La política de entrega detuvo este mensaje.'
}

function actionTitle(action: Action): string {
  return action === 'cancel'
    ? '¿Cancelar esta ejecución?'
    : action === 'retry'
      ? '¿Reintentar esta ejecución?'
      : action === 'replay'
        ? '¿Reproducir esta ejecución?'
        : action === 'retry_delivery'
          ? '¿Reintentar la entrega local?'
          : '¿Cerrar la entrega incierta?'
}
