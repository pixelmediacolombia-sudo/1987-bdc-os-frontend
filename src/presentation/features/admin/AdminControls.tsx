import { useEffect, useMemo, useState } from 'react'
import { appServices } from '../../../core/container'
import { DataError, DataState } from './AdminStates'

export type ControlRules = {
  health: { warning: number; critical: number }
  webhookPending: { warningSeconds: number; criticalSeconds: number }
  webhookDeadLetter: { criticalCount: number }
  automationDeadLetter: { criticalCount: number }
  automationPending: { warningSeconds: number; criticalSeconds: number }
  outboundPerMinute: { warningCount: number; criticalCount: number }
}
type Metric = {
  metric: keyof ControlRules
  severity: 'warning' | 'critical'
  value: number
  message: string
  owner: string
}
type ControlEvent = Metric & {
  status: string
  opened_at: string
  updated_at: string
  resolved_at: string | null
}
export type ControlPreview = { metrics: AdminControlsResponse['metrics']; alerts: Metric[] }
export type AdminControlsResponse = {
  rules: ControlRules
  version: number
  metrics: {
    checkedAt: string
    redisAvailable: boolean
    webhookPendingAgeSeconds: number
    webhookDeadLetter: number
    automationDeadLetter: number
    automationPendingAgeSeconds: number
    outboundPerMinuteMax: number
  }
  alerts: Metric[]
  events: ControlEvent[]
  redisFailures: number
}

const initialRules: ControlRules = {
  health: { warning: 1, critical: 3 },
  webhookPending: { warningSeconds: 60, criticalSeconds: 300 },
  webhookDeadLetter: { criticalCount: 1 },
  automationDeadLetter: { criticalCount: 1 },
  automationPending: { warningSeconds: 120, criticalSeconds: 300 },
  outboundPerMinute: { warningCount: 16, criticalCount: 20 },
}

export function AdminControls() {
  const [data, setData] = useState<AdminControlsResponse | null>(null)
  const [rules, setRules] = useState<ControlRules>(initialRules)
  const [preview, setPreview] = useState<ControlPreview | null>(null)
  const [busyAction, setBusyAction] = useState<'' | 'load' | 'preview' | 'save' | 'rollback'>('')
  const busy = Boolean(busyAction)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const previewDraft = useMemo(() => ({ current: '' }), [])
  const draftKey = JSON.stringify(rules)
  const previewMatches = useMemo(
    () => Boolean(preview && JSON.stringify(rules) === previewDraft.current),
    [preview, draftKey],
  )

  async function load() {
    setBusyAction('load')
    setError('')
    try {
      const value = await appServices.adminControls.get()
      setData(value)
      setRules(value.rules)
      setPreview(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos consultar los controles.')
    } finally {
      setBusyAction('')
    }
  }

  useEffect(() => {
    void load()
  }, [])

  function setValue(
    path:
      | 'webhookPending'
      | 'automationPending'
      | 'outboundPerMinute'
      | 'health'
      | 'webhookDeadLetter'
      | 'automationDeadLetter',
    key: string,
    value: number,
  ) {
    setRules(
      (current) => ({ ...current, [path]: { ...current[path], [key]: value } }) as ControlRules,
    )
    setPreview(null)
    setNotice('')
  }

  async function doPreview() {
    setBusyAction('preview')
    setError('')
    setNotice('')
    try {
      const result = await appServices.adminControls.preview(rules)
      previewDraft.current = draftKey
      setPreview(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos preparar la vista previa.')
    } finally {
      setBusyAction('')
    }
  }

  async function save() {
    setBusyAction('save')
    setError('')
    setNotice('')
    try {
      await appServices.adminControls.save(rules)
      setNotice('Reglas guardadas y auditadas.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos guardar las reglas.')
    } finally {
      setBusyAction('')
    }
  }

  async function rollback() {
    setBusyAction('rollback')
    setError('')
    setNotice('')
    try {
      await appServices.adminControls.rollback()
      setNotice('Se restauró la versión previa; la acción quedó auditada.')
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos restaurar las reglas.')
    } finally {
      setBusyAction('')
    }
  }

  return (
    <section
      className="admin-view admin-controls-view"
      aria-label="Controles y alertas de plataforma"
    >
      <div className="page-heading admin-page-heading">
        <div>
          <p className="eyebrow">PLATAFORMA · SOLO LOCAL</p>
          <h1>Controles y alertas</h1>
          <p className="subtitle">
            Señales agregadas, reglas con vista previa y cambios auditados. No se envían avisos
            fuera del panel.
          </p>
        </div>
        <div className="admin-heading-actions">
          <button className="secondary" onClick={() => void load()} disabled={busy}>
            {busyAction === 'load' ? 'Actualizando…' : 'Actualizar métricas'}
          </button>
        </div>
      </div>
      {error && <DataError message={error} onRetry={() => void load()} />}
      {!data && !error && <DataState>Consultando métricas agregadas…</DataState>}
      {notice && (
        <p className="controls-notice" role="status">
          {notice}
        </p>
      )}
      {data && (
        <>
          <section className="controls-summary" aria-label="Resumen de señales">
            <article className="controls-hero">
              <span>Alertas activas</span>
              <strong>{data.alerts.length}</strong>
              <small>
                {data.alerts.some((alert) => alert.severity === 'critical')
                  ? 'Hay señales críticas que requieren atención.'
                  : 'Vista local; se actualiza al consultar.'}
              </small>
            </article>
            <article>
              <span>Estado de Redis</span>
              <strong>{data.metrics.redisAvailable ? 'Disponible' : 'Sin conexión'}</strong>
              <small>{data.redisFailures} fallas en los últimos 90 segundos</small>
            </article>
            <article>
              <span>Dead-letter</span>
              <strong>{data.metrics.webhookDeadLetter + data.metrics.automationDeadLetter}</strong>
              <small>Webhooks y automatizaciones</small>
            </article>
            <article>
              <span>Entregas por minuto</span>
              <strong>{data.metrics.outboundPerMinuteMax} / 20</strong>
              <small>Máximo agregado entre dealers</small>
            </article>
          </section>

          <section className="controls-alerts-panel">
            <div className="controls-section-heading">
              <div>
                <h2>Señales actuales</h2>
                <p>Solo conteos y edades; sin identificadores ni contenido.</p>
              </div>
              <span>{data.alerts.length ? `${data.alerts.length} activas` : 'Sin alertas'}</span>
            </div>
            {data.alerts.length ? (
              <div className="controls-alert-list">
                {data.alerts.map((alert) => (
                  <article className={`controls-alert ${alert.severity}`} key={alert.metric}>
                    <span className="controls-alert-dot" aria-hidden="true" />
                    <div>
                      <strong>{alert.message}</strong>
                      <small>
                        {alert.owner} · {alert.severity === 'critical' ? 'Crítica' : 'Advertencia'}{' '}
                        · valor {alert.value}
                      </small>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="controls-empty">No hay alertas activas con las reglas actuales.</p>
            )}
          </section>

          <div className="controls-columns">
            <section className="controls-rules-panel">
              <div className="controls-section-heading">
                <div>
                  <h2>Reglas globales</h2>
                  <p>Versión activa {data.version || 'inicial'} · editar requiere previsualizar.</p>
                </div>
              </div>
              <div className="controls-rules-grid">
                <ThresholdGroup
                  title="Cola de webhooks"
                  note="Antigüedad del elemento pendiente más antiguo"
                  fields={[
                    {
                      label: 'Advertencia (segundos)',
                      value: rules.webhookPending.warningSeconds,
                      min: 15,
                      max: 3600,
                      onChange: (v: number) => setValue('webhookPending', 'warningSeconds', v),
                    },
                    {
                      label: 'Crítico (segundos)',
                      value: rules.webhookPending.criticalSeconds,
                      min: 60,
                      max: 86400,
                      onChange: (v: number) => setValue('webhookPending', 'criticalSeconds', v),
                    },
                  ]}
                />
                <ThresholdGroup
                  title="Automatizaciones pendientes"
                  note="Antigüedad de ejecuciones vencidas"
                  fields={[
                    {
                      label: 'Advertencia (segundos)',
                      value: rules.automationPending.warningSeconds,
                      min: 30,
                      max: 3600,
                      onChange: (v: number) => setValue('automationPending', 'warningSeconds', v),
                    },
                    {
                      label: 'Crítico (segundos)',
                      value: rules.automationPending.criticalSeconds,
                      min: 60,
                      max: 86400,
                      onChange: (v: number) => setValue('automationPending', 'criticalSeconds', v),
                    },
                  ]}
                />
                <ThresholdGroup
                  title="Dead-letter"
                  note="Cantidad global para alertar"
                  fields={[
                    {
                      label: 'Webhooks (unidades)',
                      value: rules.webhookDeadLetter.criticalCount,
                      min: 1,
                      max: 1000,
                      onChange: (v: number) => setValue('webhookDeadLetter', 'criticalCount', v),
                    },
                    {
                      label: 'Automatizaciones (unidades)',
                      value: rules.automationDeadLetter.criticalCount,
                      min: 1,
                      max: 1000,
                      onChange: (v: number) => setValue('automationDeadLetter', 'criticalCount', v),
                    },
                  ]}
                />
                <ThresholdGroup
                  title="Entregas salientes"
                  note="Límite duro existente: 20 por minuto y dealer"
                  fields={[
                    {
                      label: 'Advertencia agregada',
                      value: rules.outboundPerMinute.warningCount,
                      min: 1,
                      max: 19,
                      onChange: (v: number) => setValue('outboundPerMinute', 'warningCount', v),
                    },
                    {
                      label: 'Crítico (límite fijo)',
                      value: rules.outboundPerMinute.criticalCount,
                      min: 20,
                      max: 20,
                      onChange: (v: number) => setValue('outboundPerMinute', 'criticalCount', v),
                    },
                  ]}
                />
              </div>
              <div className="controls-actions">
                <button
                  className="secondary"
                  onClick={() => void rollback()}
                  disabled={busy || data.version < 2}
                >
                  Restaurar versión anterior
                </button>
                <button className="secondary" onClick={() => void doPreview()} disabled={busy}>
                  {busyAction === 'preview' ? 'Calculando…' : 'Previsualizar cambios'}
                </button>
                <button
                  className="primary"
                  onClick={() => void save()}
                  disabled={busy || !previewMatches}
                >
                  {busyAction === 'save' ? 'Guardando…' : 'Guardar reglas'}
                </button>
              </div>
              {preview && (
                <div className="controls-preview" role="status">
                  <strong>Vista previa</strong>
                  <span>
                    {preview.alerts.length
                      ? `${preview.alerts.length} alerta(s) quedarían activas con estas reglas.`
                      : 'No se activarían alertas.'}
                  </span>
                </div>
              )}
            </section>
            <section className="controls-events-panel">
              <div className="controls-section-heading">
                <div>
                  <h2>Historial de alertas</h2>
                  <p>Inicio, cambios de nivel y resolución.</p>
                </div>
              </div>
              {data.events.length ? (
                <ol className="controls-event-list">
                  {data.events.map((event, index) => (
                    <li key={`${event.metric}-${event.opened_at}-${index}`}>
                      <span className={`controls-event-mark ${event.status}`} aria-hidden="true" />
                      <div>
                        <strong>
                          {metricLabel(event.metric)} ·{' '}
                          {event.severity === 'critical' ? 'crítica' : 'advertencia'} ({event.value}
                          )
                        </strong>
                        <small>
                          {event.status === 'open'
                            ? 'Activa'
                            : `Resuelta · ${formatDate(event.resolved_at)}`}{' '}
                          · inició {formatDate(event.opened_at)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="controls-empty">
                  El historial aparecerá cuando una señal cruce su umbral.
                </p>
              )}
            </section>
          </div>
          <p className="controls-footnote">
            La consulta manual de disponibilidad se mantiene en “Salud”. Las notificaciones
            externas, los envíos y la modificación de límites de ejecución están fuera de este
            control.
          </p>
        </>
      )}
    </section>
  )
}

function ThresholdGroup({
  title,
  note,
  fields,
}: {
  title: string
  note: string
  fields: Array<{
    label: string
    value: number
    min: number
    max: number
    onChange: (value: number) => void
  }>
}) {
  return (
    <fieldset className="controls-rule-group">
      <legend>{title}</legend>
      <p>{note}</p>
      {fields.map((field) => (
        <label key={field.label}>
          {field.label}
          <input
            type="number"
            min={field.min}
            max={field.max}
            step="1"
            value={field.value}
            onChange={(event) => field.onChange(Number(event.target.value))}
          />
        </label>
      ))}
    </fieldset>
  )
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function metricLabel(metric: keyof ControlRules): string {
  return {
    health: 'Disponibilidad de Redis',
    webhookPending: 'Antigüedad de webhooks',
    webhookDeadLetter: 'Webhooks en dead-letter',
    automationDeadLetter: 'Automatizaciones en dead-letter',
    automationPending: 'Antigüedad de automatizaciones',
    outboundPerMinute: 'Entregas salientes',
  }[metric]
}
