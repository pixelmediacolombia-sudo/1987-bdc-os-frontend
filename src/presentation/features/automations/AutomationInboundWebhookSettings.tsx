import { useCallback, useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type { CrmInboundWebhookSettingsResult } from '../../../domain/automation/workflow'

type Props = { dealerId: string }

export default function AutomationInboundWebhookSettings({ dealerId }: Props) {
  const [result, setResult] = useState<CrmInboundWebhookSettingsResult | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [token, setToken] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const next = await appServices.automationWorkflows.getCrmInboundWebhookSettings(dealerId)
      setResult(next)
      setEnabled(next.settings.enabled)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos cargar el webhook de entrada.')
    } finally {
      setLoading(false)
    }
  }, [dealerId])

  useEffect(() => {
    void load()
  }, [load])

  function generateToken() {
    const bytes = window.crypto.getRandomValues(new Uint8Array(32))
    setToken(Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(''))
    setNotice('Token nuevo generado. Guárdalo y cópialo antes de salir; no se volverá a mostrar.')
    setError('')
  }

  async function copyToken() {
    if (!token) return
    try {
      await navigator.clipboard.writeText(token)
      setNotice('Token copiado al portapapeles.')
    } catch {
      setError('El navegador no permitió copiarlo. Selecciona el token y cópialo manualmente.')
    }
  }

  async function save() {
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const next = await appServices.automationWorkflows.saveCrmInboundWebhookSettings(dealerId, {
        enabled,
        token,
      })
      setResult(next)
      setEnabled(next.settings.enabled)
      setNotice(
        token
          ? 'Webhook guardado. Copia el token; por seguridad no se puede recuperar después.'
          : 'Configuración del webhook de entrada guardada.',
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos guardar el webhook de entrada.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="automation-inbound-webhook" aria-label="Webhook de entrada al CRM">
      <header className="automation-inbound-webhook-heading">
        <div>
          <p className="eyebrow">ENTRADA · ENTORNO LOCAL</p>
          <h2>Recibir contactos por webhook</h2>
          <p>
            Un formulario o sistema de prueba puede crear o actualizar contactos. El CRM publicará
            el evento al receptor local.
          </p>
        </div>
        <span className={`automation-webhook-settings-state${enabled ? ' is-enabled' : ''}`}>
          {enabled ? 'Activo' : 'Desactivado'}
        </span>
      </header>
      {loading && !result ? (
        <p role="status">Cargando configuración de entrada…</p>
      ) : (
        <>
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
          <div className="automation-inbound-webhook-form">
            <label className="automation-webhook-enable">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(event) => setEnabled(event.target.checked)}
              />
              <span>
                <strong>Activar webhook de entrada local</strong>
                <small>
                  Solo está disponible en este entorno local; en producción el backend lo rechaza.
                </small>
              </span>
            </label>
            <label className="automation-webhook-url">
              <span>URL de entrada</span>
              <input
                readOnly
                value={
                  result?.settings.endpointUrl ??
                  `http://localhost:3000/webhooks/inbound/${dealerId}/contacts`
                }
                aria-label="URL de entrada"
              />
              <small>El backend local publica el puerto 3000 solo en localhost.</small>
            </label>
            <div className="automation-webhook-secret-field">
              <label htmlFor="crm-inbound-webhook-token">Token Bearer por dealer</label>
              <div>
                <input
                  id="crm-inbound-webhook-token"
                  type="password"
                  value={token}
                  onChange={(event) => setToken(event.target.value)}
                  autoComplete="new-password"
                  placeholder={
                    result?.settings.tokenConfigured
                      ? 'Configurado · genera uno nuevo para rotarlo'
                      : 'Genera un token de 32 bytes'
                  }
                />
                <button type="button" className="secondary" onClick={generateToken}>
                  Generar token
                </button>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => void copyToken()}
                  disabled={!token}
                >
                  Copiar
                </button>
              </div>
              <small>
                {result?.settings.tokenConfigured
                  ? 'El token anterior se guarda como hash y nunca se devuelve al navegador.'
                  : 'Primero genera y guarda un token para poder activar la entrada.'}
              </small>
            </div>
            <div className="automation-inbound-webhook-example">
              <strong>Contrato JSON</strong>
              <p>
                Envía teléfono o correo y el nombre del contacto. Usa una clave idempotente única
                por evento.
              </p>
              <pre>
                {
                  '{\n  "source": "website-form",\n  "externalId": "lead-123",\n  "contact": {\n    "name": "Ana Pérez",\n    "phone": "+1 202 555 0100",\n    "email": "ana@example.test",\n    "preferredLanguage": "es"\n  }\n}'
                }
              </pre>
              <small>
                Encabezados: <code>Authorization: Bearer &lt;token&gt;</code>,{' '}
                <code>Idempotency-Key: &lt;id-unico&gt;</code> y{' '}
                <code>Content-Type: application/json</code>. Si el teléfono o correo ya existe en
                este dealer, actualiza ese contacto.
              </small>
            </div>
            <footer className="automation-webhook-settings-footer">
              <span>{result?.settings.tokenConfigured ? 'Token configurado' : 'Falta token'}</span>
              <button
                type="button"
                className="primary"
                onClick={() => void save()}
                disabled={saving}
              >
                {saving ? 'Guardando…' : 'Guardar entrada'}
              </button>
            </footer>
          </div>
        </>
      )}
    </section>
  )
}
