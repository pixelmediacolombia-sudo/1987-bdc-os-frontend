import { useCallback, useEffect, useMemo, useState } from 'react'
import { appServices } from '../../../core/container'
import type { AutomationWebhookSettingsResult } from '../../../domain/automation/workflow'
import AutomationInboundWebhookSettings from './AutomationInboundWebhookSettings'

type Props = { dealerId: string }
type EventGroup = { title: string; events: Array<{ value: string; label: string }> }

const EVENT_GROUPS: EventGroup[] = [
  {
    title: 'Contactos',
    events: [
      { value: 'contact.created', label: 'Nuevo contacto' },
      { value: 'contact.updated', label: 'Contacto actualizado' },
    ],
  },
  {
    title: 'Mensajes',
    events: [
      { value: 'message.received', label: 'Mensaje recibido' },
      { value: 'message.sent', label: 'Mensaje enviado' },
    ],
  },
  {
    title: 'Conversaciones',
    events: [
      { value: 'conversation.assigned', label: 'Conversación asignada' },
      { value: 'conversation.status_changed', label: 'Estado cambiado' },
    ],
  },
  {
    title: 'Oportunidades',
    events: [
      { value: 'opportunity.created', label: 'Oportunidad creada' },
      { value: 'opportunity.stage_changed', label: 'Etapa cambiada' },
      { value: 'opportunity.assigned', label: 'Oportunidad asignada' },
      { value: 'opportunity.archived', label: 'Oportunidad archivada' },
      { value: 'opportunity.restored', label: 'Oportunidad restaurada' },
      { value: 'opportunity.next_action_changed', label: 'Próxima acción cambiada' },
    ],
  },
  {
    title: 'Citas',
    events: [
      { value: 'appointment.created', label: 'Cita creada' },
      { value: 'appointment.updated', label: 'Cita actualizada' },
      { value: 'appointment.status_changed', label: 'Estado de cita cambiado' },
      { value: 'appointment.rescheduled', label: 'Cita reprogramada' },
    ],
  },
]

export default function AutomationWebhookSettings({ dealerId }: Props) {
  const [result, setResult] = useState<AutomationWebhookSettingsResult | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [receiverUrl, setReceiverUrl] = useState('')
  const [eventTypes, setEventTypes] = useState<string[]>([])
  const [signingSecret, setSigningSecret] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const next = await appServices.automationWorkflows.getWebhookSettings(dealerId)
      setResult(next)
      setEnabled(next.settings.enabled)
      setReceiverUrl(next.settings.receiverUrl)
      setEventTypes(next.settings.eventTypes)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos cargar la configuración local.')
    } finally {
      setLoading(false)
    }
  }, [dealerId])

  useEffect(() => {
    void load()
  }, [load])

  const availableEventTypes = useMemo(() => new Set(result?.availableEventTypes ?? []), [result])

  async function save() {
    if (saving || !receiverUrl) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const next = await appServices.automationWorkflows.saveWebhookSettings(dealerId, {
        enabled,
        receiverUrl,
        eventTypes,
        signingSecret,
      })
      setResult(next)
      setEnabled(next.settings.enabled)
      setReceiverUrl(next.settings.receiverUrl)
      setEventTypes(next.settings.eventTypes)
      setSigningSecret('')
      setNotice('Configuración local guardada.')
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'No pudimos guardar la configuración local.',
      )
    } finally {
      setSaving(false)
    }
  }

  function toggleEvent(value: string) {
    setEventTypes((current) =>
      current.includes(value)
        ? current.filter((eventType) => eventType !== value)
        : [...current, value],
    )
  }

  function generateSecret() {
    const bytes = window.crypto.getRandomValues(new Uint8Array(32))
    setSigningSecret(Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(''))
    setNotice(
      'Se generó un secreto nuevo en este navegador. Guarda la configuración para aplicarlo.',
    )
  }

  if (loading && !result)
    return (
      <section className="automation-webhook-settings" aria-label="Configuración local de webhooks">
        <p role="status">Cargando configuración…</p>
      </section>
    )

  return (
    <section className="automation-webhook-settings" aria-label="Configuración local de webhooks">
      <header className="automation-webhook-settings-heading">
        <div>
          <p className="eyebrow">POR DEALER · ENTORNO LOCAL</p>
          <h2>Configuración de webhooks</h2>
          <p>Elige qué eventos enviar al receptor de Docker de este entorno.</p>
        </div>
        <span className={`automation-webhook-settings-state${enabled ? ' is-enabled' : ''}`}>
          {enabled ? 'Activos' : 'Desactivados'}
        </span>
      </header>
      {error && (
        <p className="automation-webhook-settings-message is-error" role="alert">
          {error}
        </p>
      )}
      {notice && !error && (
        <p className="automation-webhook-settings-message" role="status">
          {notice}
        </p>
      )}
      <div className="automation-webhook-settings-form">
        <label className="automation-webhook-enable">
          <input
            type="checkbox"
            checked={enabled}
            onChange={(event) => setEnabled(event.target.checked)}
          />
          <span>
            <strong>Activar entregas locales</strong>
            <small>Solo publica eventos en el contenedor webhook-receiver.</small>
          </span>
        </label>
        <label className="automation-webhook-url">
          <span>Destino local</span>
          <input
            value={receiverUrl}
            onChange={(event) => setReceiverUrl(event.target.value)}
            aria-label="Destino local"
            autoComplete="off"
            spellCheck={false}
          />
          <small>
            Por seguridad, el backend rechaza cualquier destino fuera de Docker o loopback.
          </small>
        </label>
        <div className="automation-webhook-secret-field">
          <label htmlFor="automation-webhook-secret">Secreto de firma HMAC-SHA256</label>
          <div>
            <input
              id="automation-webhook-secret"
              type="password"
              value={signingSecret}
              onChange={(event) => setSigningSecret(event.target.value)}
              autoComplete="new-password"
              placeholder={
                result?.settings.secretConfigured
                  ? 'Configurado · vacío conserva el actual'
                  : 'Pega o genera un secreto de 32 bytes'
              }
            />
            <button type="button" className="secondary" onClick={generateSecret}>
              Generar secreto
            </button>
          </div>
          <small>
            {result?.settings.secretConfigured
              ? 'Secreto guardado cifrado. No se vuelve a mostrar.'
              : 'Aún no hay secreto guardado. Se requiere para activar las entregas.'}
          </small>
        </div>
        <fieldset className="automation-webhook-events">
          <legend>Eventos que enviará este dealer</legend>
          <p>Los eventos sin marcar no se publican en el receptor local.</p>
          {EVENT_GROUPS.map((group) => (
            <div className="automation-webhook-event-group" key={group.title}>
              <h3>{group.title}</h3>
              <div>
                {group.events
                  .filter((item) => availableEventTypes.has(item.value))
                  .map((item) => (
                    <label key={item.value}>
                      <input
                        type="checkbox"
                        checked={eventTypes.includes(item.value)}
                        onChange={() => toggleEvent(item.value)}
                      />
                      <span>{item.label}</span>
                      <code>{item.value}</code>
                    </label>
                  ))}
              </div>
            </div>
          ))}
        </fieldset>
        <footer className="automation-webhook-settings-footer">
          <span>{eventTypes.length} eventos seleccionados</span>
          <button type="button" className="primary" onClick={() => void save()} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar configuración'}
          </button>
        </footer>
      </div>
      <AutomationInboundWebhookSettings dealerId={dealerId} />
    </section>
  )
}
