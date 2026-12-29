import { useEffect, useState } from 'react'
import { appServices } from '../../../core/container'

export type MetaSimulatorSettings = { appId: string; callbackUrl: string; scopes: string[] }
export type MetaSimulatorResponse = {
  mode: 'simulated'
  enabled: boolean
  settings: { app_id: string; callback_url: string; scopes: string[]; updated_at: string } | null
  secretConfigured: false
  externalCallsEnabled: false
}
export type MetaSimulatorRun = {
  mode: 'simulated'
  status: 'passed'
  externalRequests: 0
  dealerFixtures: string[]
  assets: {
    pages: { id: string; name: string; instagramBusinessId: string }[]
    whatsapp: { displayNumber: string; phoneNumberId: string }
  }
  scenarios: { id: string; status: string; detail: string }[]
}

const catalog = [
  ['pages_show_list', 'Ver páginas disponibles'],
  ['pages_messaging', 'Mensajería de Facebook'],
  ['instagram_basic', 'Consultar Instagram'],
  ['instagram_manage_messages', 'Mensajería de Instagram'],
  ['whatsapp_business_messaging', 'Mensajería de WhatsApp'],
] as const
const initial: MetaSimulatorSettings = {
  appId: 'local-meta-app',
  callbackUrl: 'http://localhost:3000/oauth/meta/callback',
  scopes: catalog.map(([scope]) => scope),
}

export function AdminMetaSimulatorPanel() {
  const [settings, setSettings] = useState(initial)
  const [run, setRun] = useState<MetaSimulatorRun | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const response = await appServices.adminMetaSimulator.get()
      if (response.settings)
        setSettings({
          appId: response.settings.app_id,
          callbackUrl: response.settings.callback_url,
          scopes: response.settings.scopes,
        })
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : 'No pudimos cargar la configuración del simulador.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function save() {
    setBusy(true)
    setError('')
    setNotice('')
    setRun(null)
    try {
      const response = await appServices.adminMetaSimulator.save(settings)
      if (response.settings)
        setSettings({
          appId: response.settings.app_id,
          callbackUrl: response.settings.callback_url,
          scopes: response.settings.scopes,
        })
      setNotice('Configuración del simulador guardada en la base de datos.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos guardar la configuración.')
    } finally {
      setBusy(false)
    }
  }

  async function simulate() {
    setBusy(true)
    setError('')
    setNotice('')
    setRun(null)
    try {
      setRun(await appServices.adminMetaSimulator.run())
      setNotice('Simulación completada: 0 solicitudes externas.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos ejecutar la simulación.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="admin-meta-simulator" aria-labelledby="meta-simulator-title">
      <header>
        <div>
          <p className="eyebrow">INTEGRACIONES · SOLO LOCAL</p>
          <h2 id="meta-simulator-title">Meta API · Simulador</h2>
          <p>
            Configura el flujo sintético OAuth/Graph y revisa páginas, Instagram y un número de
            prueba por dealer.
          </p>
        </div>
        <span className="meta-simulator-mode">SIMULADO</span>
      </header>
      <div className="meta-simulator-safety">
        <strong>Sin conexión externa</strong>
        <span>
          Este panel no solicita ni guarda App Secret, no inicia OAuth real y no contacta Meta. El
          callback debe permanecer en localhost.
        </span>
      </div>
      {loading ? (
        <p role="status">Cargando configuración…</p>
      ) : (
        <>
          {error && (
            <p className="admin-error" role="alert">
              {error}
            </p>
          )}
          {notice && (
            <p className="admin-success" role="status">
              {notice}
            </p>
          )}
          <div className="meta-simulator-form">
            <label>
              ID de aplicación simulado
              <input
                value={settings.appId}
                maxLength={100}
                onChange={(event) =>
                  setSettings((value) => ({ ...value, appId: event.target.value }))
                }
              />
            </label>
            <label>
              Callback local
              <input
                value={settings.callbackUrl}
                onChange={(event) =>
                  setSettings((value) => ({ ...value, callbackUrl: event.target.value }))
                }
              />
            </label>
          </div>
          <fieldset className="meta-simulator-scopes">
            <legend>Permisos incluidos en la simulación</legend>
            {catalog.map(([scope, label]) => (
              <label key={scope}>
                <input
                  type="checkbox"
                  checked={settings.scopes.includes(scope)}
                  onChange={(event) =>
                    setSettings((current) => ({
                      ...current,
                      scopes: event.target.checked
                        ? [...current.scopes, scope]
                        : current.scopes.filter((item) => item !== scope),
                    }))
                  }
                />
                <span>{label}</span>
                <code>{scope}</code>
              </label>
            ))}
          </fieldset>
          <div className="meta-simulator-actions">
            <button className="primary" onClick={() => void save()} disabled={busy}>
              Guardar simulación
            </button>
            <button className="secondary" onClick={() => void simulate()} disabled={busy}>
              Ejecutar prueba local
            </button>
          </div>
          {run && (
            <div className="meta-simulator-results" aria-live="polite">
              <h3>Resultado: {run.status === 'passed' ? 'completado' : run.status}</h3>
              <p>
                {run.externalRequests} solicitudes externas · datos sintéticos para{' '}
                {run.dealerFixtures.length} dealers aislados
              </p>
              <ul>
                {run.scenarios.map((scenario) => (
                  <li key={scenario.id}>
                    <span>{scenario.id.replaceAll('_', ' ')}</span>
                    <strong>{scenario.status}</strong>
                    <small>{scenario.detail}</small>
                  </li>
                ))}
              </ul>
              <h4>Activos ficticios</h4>
              <p>
                {run.assets.pages
                  .map((page) => `${page.name} (${page.id}; IG ${page.instagramBusinessId})`)
                  .join(' · ')}
              </p>
              <p>
                WhatsApp de prueba {run.assets.whatsapp.displayNumber} · ID{' '}
                {run.assets.whatsapp.phoneNumberId}
              </p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
