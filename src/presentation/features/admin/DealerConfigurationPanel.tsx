import { useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type { DealerConfiguration } from '../../../domain/dealer/dealer-configuration'
import MetaChannelReadiness from './MetaChannelReadiness'
import { backendUrl } from '../../../infrastructure/http/backend-url'

export function DealerConfigurationPanel({ dealerId }: { dealerId: string }) {
  const [configuration, setConfiguration] = useState<DealerConfiguration | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [metaConnectionNotice, setMetaConnectionNotice] = useState('')
  const [savingMetaState, setSavingMetaState] = useState(false)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const result = await appServices.configuration.getDealer.execute(dealerId)
      if (!isDealerConfiguration(result))
        throw new Error('La respuesta de configuración no es válida.')
      setConfiguration(result)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos consultar la configuración.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [dealerId])

  async function setMetaState(state: 'simulated' | 'disabled') {
    setSavingMetaState(true)
    setMetaConnectionNotice('')
    setError('')
    try {
      await appServices.configuration.setMetaConnectionState(dealerId, state)
      setMetaConnectionNotice(
        state === 'simulated'
          ? 'La simulación quedó activada para este dealer.'
          : 'La conexión quedó desactivada en HGS CRM y sus credenciales locales se borraron.',
      )
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos actualizar el estado de Meta.')
    } finally {
      setSavingMetaState(false)
    }
  }

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (
      !['connected', 'error'].includes(params.get('meta_connection') ?? '') ||
      params.get('dealer_id') !== dealerId
    )
      return
    const errorLabels: Record<string, string> = {
      dealer_not_found: 'No se encontró el dealer para completar la conexión.',
      assets_ambiguous:
        'Meta devolvió varias páginas; configura una página para este dealer e inténtalo de nuevo.',
      permissions_missing:
        'Meta no concedió permisos de mensajería compatibles. Revisa los permisos y vuelve a conectar.',
      connection_failed:
        'No se pudo completar la conexión Meta. Revisa la configuración y los activos seleccionados.',
    }
    const errorCode = params.get('meta_error') ?? ''
    setMetaConnectionNotice(
      errorCode
        ? (errorLabels[errorCode] ?? errorLabels.connection_failed!)
        : 'La conexión Meta quedó actualizada para este dealer.',
    )
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.hash}`)
  }, [dealerId])

  return (
    <section className="admin-config" aria-label="Configuración e integraciones del dealer">
      <div className="admin-config-heading">
        <div>
          <h3>Configuración e integraciones</h3>
          <p>Consulta de solo lectura</p>
        </div>
        <button className="secondary" onClick={() => void load()} disabled={loading}>
          {loading ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>
      {loading && (
        <p className="admin-config-state" role="status">
          Consultando ajustes y conexiones…
        </p>
      )}
      {error && (
        <div className="admin-config-error" role="alert">
          <span>{error}</span>
          <button className="link-button" onClick={() => void load()}>
            Reintentar
          </button>
        </div>
      )}
      {configuration && !loading && (
        <>
          <div className="admin-config-card">
            <div className="admin-config-card-heading">
              <strong>Meta CAPI · Facebook</strong>
              <ConfigStatus status={configuration.integrations.metaCapi.status} />
            </div>
            <ConfigFact
              label="Origen de credencial"
              value={
                configuration.integrations.metaCapi.credentialSource === 'none'
                  ? 'Sin configurar'
                  : configuration.integrations.metaCapi.credentialSource === 'environment'
                    ? 'Configuración del servidor'
                    : 'Configuración del dealer'
              }
            />
            <ConfigFact
              label="Dataset"
              value={configuration.integrations.metaCapi.datasetId ?? 'Sin configurar'}
            />
            <ConfigFact label="Evento" value={configuration.integrations.metaCapi.eventName} />
            <ConfigFact
              label="Código de prueba"
              value={
                configuration.integrations.metaCapi.testEventCodeConfigured
                  ? 'Configurado · valor oculto'
                  : 'No configurado'
              }
            />
            {configuration.integrations.metaCapi.lastEventStatus && (
              <ConfigFact
                label="Último evento"
                value={`${configuration.integrations.metaCapi.lastEventStatus} · ${formatConfigDate(configuration.integrations.metaCapi.lastEventAt)}`}
              />
            )}
          </div>
          <div className="admin-config-card">
            <div className="admin-config-card-heading">
              <strong>Meta · Mensajería</strong>
              <MetaConnectionStatus
                state={configuration.integrations.metaMessaging.connectionState}
              />
            </div>
            {metaConnectionNotice && (
              <p className="admin-success" role="status">
                {metaConnectionNotice}
              </p>
            )}
            <ConfigFact
              label="Página de Facebook"
              value={configuration.integrations.metaMessaging.pageId ?? 'Sin conectar'}
            />
            {configuration.integrations.metaMessaging.instagramBusinessId && (
              <ConfigFact
                label="Cuenta de Instagram"
                value={configuration.integrations.metaMessaging.instagramBusinessId}
              />
            )}
            {configuration.integrations.metaMessaging.whatsappPhoneNumberId && (
              <ConfigFact
                label="Número de WhatsApp"
                value={configuration.integrations.metaMessaging.whatsappPhoneNumberId}
              />
            )}
            <ConfigFact
              label="Permisos concedidos"
              value={
                configuration.integrations.metaMessaging.grantedScopes.length
                  ? configuration.integrations.metaMessaging.grantedScopes.join(', ')
                  : 'Ninguno'
              }
            />
            <ConfigFact
              label="Última actualización"
              value={formatConfigDate(configuration.integrations.metaMessaging.updatedAt)}
            />
            {configuration.integrations.metaMessaging.oauthConfigured ? (
              <a
                className="secondary admin-meta-connect"
                href={backendUrl(
                  `/auth/admin/dealers/${encodeURIComponent(dealerId)}/meta/connect`,
                )}
              >
                {configuration.integrations.metaMessaging.connectionState === 'active'
                  ? 'Reconectar con Meta'
                  : 'Conectar con Meta'}
              </a>
            ) : (
              <>
                <p className="admin-meta-unavailable" role="status">
                  OAuth no configurado
                </p>
                <small className="admin-config-footnote">
                  Este entorno no tiene la aplicación OAuth de Meta configurada. No se iniciará una
                  conexión externa.
                </small>
              </>
            )}
            <div className="admin-meta-state-actions">
              <button
                className="secondary"
                onClick={() => void setMetaState('simulated')}
                disabled={
                  savingMetaState ||
                  !configuration.integrations.metaMessaging.simulatorEnabled ||
                  configuration.integrations.metaMessaging.connectionState === 'simulated'
                }
              >
                {savingMetaState ? 'Guardando…' : 'Activar simulación'}
              </button>
              <button
                className="secondary"
                onClick={() => void setMetaState('disabled')}
                disabled={
                  savingMetaState ||
                  configuration.integrations.metaMessaging.connectionState === 'disabled'
                }
              >
                Desactivar
              </button>
            </div>
            {!configuration.integrations.metaMessaging.simulatorEnabled && (
              <small className="admin-config-footnote">
                El simulador está deshabilitado en este entorno.
              </small>
            )}
            <small className="admin-config-footnote">
              Los tokens permanecen ocultos. Los envíos solo usan conexiones en estado saludable.
            </small>
            <MetaChannelReadiness connection={configuration.integrations.metaMessaging} />
          </div>
          <div className="admin-config-card">
            <div className="admin-config-card-heading">
              <strong>Políticas y funciones</strong>
              <span>{configuration.policy.version ?? 'Sin versión'}</span>
            </div>
            <ConfigFact
              label="Zona horaria"
              value={configuration.dealer.timezone ?? 'Sin configurar'}
            />
            {configuration.policy.financialPolicyKeys.length > 0 && (
              <ConfigFact
                label="Reglas financieras"
                value={configuration.policy.financialPolicyKeys.join(', ')}
              />
            )}
            <ConfigFlag label="SofIA" enabled={configuration.flags.sofiaEnabled} />
            <ConfigFlag
              label="Flujo de calificación"
              enabled={configuration.flags.qualificationFlowEnabled}
            />
            <ConfigFlag
              label="Señales de calificación"
              enabled={configuration.flags.qualificationSignalEnabled}
            />
            <ConfigFlag
              label="Asistente en sombra"
              enabled={configuration.flags.conversationAiShadowEnabled}
            />
            <ConfigFlag
              label="Envío conversacional"
              enabled={configuration.flags.conversationAiSendEnabled}
            />
            <ConfigFlag
              label="Página de Facebook"
              enabled={configuration.flags.facebookPageConfigured}
            />
            <small className="admin-config-footnote">
              Las credenciales y códigos secretos nunca se muestran.
            </small>
          </div>
        </>
      )}
    </section>
  )
}

function isDealerConfiguration(value: unknown): value is DealerConfiguration {
  if (!value || typeof value !== 'object') return false
  const result = value as Partial<DealerConfiguration>
  return Boolean(
    result.dealer &&
    result.policy &&
    result.flags &&
    result.integrations?.metaCapi &&
    result.integrations?.metaMessaging,
  )
}

function ConfigFact({ label, value }: { label: string; value: string }) {
  return (
    <div className="admin-config-fact">
      <span>{label}</span>
      <strong title={value}>{value}</strong>
    </div>
  )
}

function ConfigFlag({ label, enabled }: { label: string; enabled: boolean }) {
  return <ConfigFact label={label} value={enabled ? 'Activo' : 'Inactivo'} />
}

function ConfigStatus({ status }: { status: string }) {
  const labels: Record<string, string> = {
    connected: 'Conectado',
    healthy: 'Conectado',
    degraded: 'Revisar permisos',
    revoked: 'Credencial revocada',
    unknown: 'Verificar conexión',
    not_connected: 'Sin conectar',
    disabled: 'Desactivado',
    incomplete: 'Incompleto',
    configured: 'Configurado',
  }
  return <span className={`admin-config-status ${status}`}>{labels[status] ?? status}</span>
}

function MetaConnectionStatus({ state }: { state: 'active' | 'simulated' | 'disabled' }) {
  const labels = { active: 'Activada', simulated: 'Simulada', disabled: 'Desactivada' }
  return <span className={`admin-config-status ${state}`}>{labels[state]}</span>
}

function formatConfigDate(value: string | null): string {
  if (!value) return 'Sin registro'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Sin registro'
    : new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}
