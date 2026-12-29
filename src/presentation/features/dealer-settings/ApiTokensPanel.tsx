import { useEffect, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type { ApiAccessToken, ApiTokenScope } from '../../../domain/api-token/access-token'
import type { Language } from '../../i18n/strings'

type Props = { dealerId: string; language: Language }
type CreationStep = 'list' | 'name' | 'scopes'
const scopeOptions: {
  scope: ApiTokenScope
  es: string
  en: string
  descriptionEs: string
  descriptionEn: string
}[] = [
  {
    scope: 'contacts:read',
    es: 'Leer contactos',
    en: 'Read contacts',
    descriptionEs:
      'Consulta los datos y el estado de consentimiento de los contactos de este dealer.',
    descriptionEn: 'Read contact details and consent status for this dealer.',
  },
  {
    scope: 'contacts:write',
    es: 'Crear y editar contactos',
    en: 'Create and update contacts',
    descriptionEs:
      'Permite crear y editar nombre, teléfono, correo e idioma preferido. No permite borrar contactos ni cambiar el consentimiento.',
    descriptionEn:
      'Create and update name, phone, email, and preferred language. It cannot delete contacts or change consent.',
  },
  {
    scope: 'conversations:read',
    es: 'Leer conversaciones',
    en: 'Read conversations',
    descriptionEs:
      'Consulta conversaciones, su canal y su estado. No permite responder ni enviar mensajes.',
    descriptionEn:
      'Read conversations, their channel, and status. It cannot reply or send messages.',
  },
  {
    scope: 'opportunities:read',
    es: 'Leer oportunidades',
    en: 'Read opportunities',
    descriptionEs: 'Consulta oportunidades, etapas y valores del pipeline.',
    descriptionEn: 'Read opportunities, stages, and pipeline amounts.',
  },
  {
    scope: 'tasks:read',
    es: 'Leer tareas',
    en: 'Read tasks',
    descriptionEs: 'Consulta las tareas del dealer y sus fechas de seguimiento.',
    descriptionEn: 'Read dealer tasks and their follow-up dates.',
  },
  {
    scope: 'appointments:read',
    es: 'Leer citas',
    en: 'Read appointments',
    descriptionEs: 'Consulta las citas programadas y la información básica asociada.',
    descriptionEn: 'Read scheduled appointments and their basic details.',
  },
  {
    scope: 'reports:read',
    es: 'Leer reportes',
    en: 'Read reports',
    descriptionEs: 'Consulta métricas e informes de contactos del dealer.',
    descriptionEn: 'Read contact metrics and reports for this dealer.',
  },
  {
    scope: 'notifications:read',
    es: 'Leer notificaciones',
    en: 'Read notifications',
    descriptionEs: 'Consulta las notificaciones de tu cuenta dentro de este dealer.',
    descriptionEn: 'Read your account notifications for this dealer.',
  },
  {
    scope: 'webhooks:read',
    es: 'Consultar webhooks',
    en: 'Read webhooks',
    descriptionEs:
      'Consulta el estado de configuración de webhooks. No revela secretos ni permite modificarlos.',
    descriptionEn:
      'Read webhook configuration status. It does not reveal secrets or allow changes.',
  },
  {
    scope: 'automations:read',
    es: 'Leer automatizaciones',
    en: 'Read automations',
    descriptionEs: 'Consulta los flujos de automatización y su configuración visible.',
    descriptionEn: 'Read automation workflows and their visible configuration.',
  },
  {
    scope: 'agents:read',
    es: 'Leer agentes de SofIA',
    en: 'Read SofIA agents',
    descriptionEs:
      'Consulta los agentes de borrador y sus datos descriptivos. No permite ejecutarlos ni editarlos.',
    descriptionEn: 'Read draft agents and their descriptive details. It cannot run or edit them.',
  },
  {
    scope: 'settings:profile:read',
    es: 'Leer perfil comercial',
    en: 'Read business profile',
    descriptionEs: 'Consulta los datos comerciales y las preferencias regionales del dealer.',
    descriptionEn: 'Read dealer business details and regional preferences.',
  },
  {
    scope: 'meta:connection:read',
    es: 'Consultar estado de Meta',
    en: 'Read Meta connection status',
    descriptionEs:
      'Consulta si la conexión administrada por el administrador está activa, simulada o desactivada.',
    descriptionEn: 'Read whether the admin-managed connection is active, simulated, or disabled.',
  },
  {
    scope: 'meta:capi:read',
    es: 'Consultar estado de CAPI',
    en: 'Read CAPI status',
    descriptionEs:
      'Consulta el estado de CAPI. No permite enviar eventos ni acceder a credenciales.',
    descriptionEn: 'Read CAPI status. It cannot send events or access credentials.',
  },
]

export default function ApiTokensPanel({ dealerId, language }: Props) {
  const en = language === 'en'
  const [tokens, setTokens] = useState<ApiAccessToken[]>([])
  const [name, setName] = useState('')
  const [scopes, setScopes] = useState<ApiTokenScope[]>([])
  const [expiresInDays, setExpiresInDays] = useState<30 | 90 | 365>(90)
  const [secret, setSecret] = useState('')
  const [secretIsRotated, setSecretIsRotated] = useState(false)
  const [step, setStep] = useState<CreationStep>('list')
  const [deleteTarget, setDeleteTarget] = useState<ApiAccessToken | null>(null)
  const [rotateTarget, setRotateTarget] = useState<ApiAccessToken | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      setTokens((await appServices.apiTokens.list(dealerId)).tokens)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not load API tokens.'
            : 'No pudimos cargar los tokens API.',
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [dealerId])

  function startCreation() {
    setName('')
    setScopes([])
    setExpiresInDays(90)
    setError('')
    setNotice('')
    setStep('name')
  }

  function continueToScopes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!name.trim()) {
      setError(en ? 'Enter a name for this token.' : 'Escribe un nombre para este token.')
      return
    }
    setError('')
    setStep('scopes')
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (scopes.length === 0) {
      setError(
        en
          ? 'Select at least one scope to continue.'
          : 'Selecciona al menos un scope para continuar.',
      )
      return
    }
    setSaving(true)
    try {
      const result = await appServices.apiTokens.create({
        dealerId,
        name: name.trim(),
        scopes,
        expiresInDays,
      })
      setSecret(result.secret)
      setSecretIsRotated(false)
      setName('')
      setScopes([])
      setStep('list')
      await load()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not create token.'
            : 'No pudimos crear el token.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function rotateToken() {
    if (!rotateTarget) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await appServices.apiTokens.rotate(dealerId, rotateTarget.id)
      setSecret(result.secret)
      setSecretIsRotated(true)
      setRotateTarget(null)
      await load()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not rotate token.'
            : 'No pudimos rotar el token.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function removeToken() {
    if (!deleteTarget) return
    setSaving(true)
    setError('')
    try {
      await appServices.apiTokens.revoke(dealerId, deleteTarget.id)
      setTokens((current) => current.filter((token) => token.id !== deleteTarget.id))
      setNotice(
        en
          ? 'The token was revoked and permanently deleted.'
          : 'El token se revocó y se eliminó permanentemente.',
      )
      setDeleteTarget(null)
      await load()
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not delete token.'
            : 'No pudimos eliminar el token.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function copySecret() {
    try {
      await navigator.clipboard.writeText(secret)
      setNotice(en ? 'Token copied to clipboard.' : 'Token copiado al portapapeles.')
    } catch {
      setNotice(
        en ? 'Select and copy the token manually.' : 'Selecciona y copia el token manualmente.',
      )
    }
  }

  return (
    <div className="dealer-settings-section-content">
      <section className="dealer-settings-card api-tokens-card" aria-labelledby="api-tokens-title">
        <div className="dealer-settings-section-heading">
          <div>
            <h2 id="api-tokens-title">{en ? 'API integration' : 'Integración API'}</h2>
            <p>
              {en
                ? 'Create API tokens with only the selected permissions.'
                : 'Crea tokens API con los permisos que selecciones.'}
            </p>
          </div>
          {step === 'list' && (
            <button type="button" className="primary" onClick={startCreation}>
              {en ? 'Create token' : 'Crear token'}
            </button>
          )}
        </div>

        {step === 'name' && (
          <section className="api-token-wizard" aria-labelledby="api-token-name-title">
            <div className="api-token-wizard-progress">
              <span>{en ? 'STEP 1 OF 2' : 'PASO 1 DE 2'}</span>
              <strong>{en ? 'Token details' : 'Datos del token'}</strong>
            </div>
            <h3 id="api-token-name-title">{en ? 'Name this token' : 'Ponle nombre al token'}</h3>
            <p>
              {en
                ? 'Choose a name that tells you where you use it, such as “Monthly reports”.'
                : 'Elige un nombre que te recuerde dónde lo usarás, por ejemplo “Reportes mensuales”.'}
            </p>
            <form onSubmit={continueToScopes}>
              <label>
                {en ? 'Token name' : 'Nombre del token'}
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  maxLength={80}
                  required
                />
              </label>
              <label>
                {en ? 'Expires in' : 'Vence en'}
                <select
                  value={expiresInDays}
                  onChange={(event) =>
                    setExpiresInDays(Number(event.target.value) as 30 | 90 | 365)
                  }
                >
                  <option value={30}>{en ? '30 days' : '30 días'}</option>
                  <option value={90}>{en ? '90 days' : '90 días'}</option>
                  <option value={365}>{en ? '365 days' : '365 días'}</option>
                </select>
              </label>
              <div className="api-token-wizard-actions">
                <button type="button" className="secondary" onClick={() => setStep('list')}>
                  {en ? 'Cancel' : 'Cancelar'}
                </button>
                <button className="primary" type="submit">
                  {en ? 'Continue' : 'Continuar'}
                </button>
              </div>
            </form>
          </section>
        )}

        {step === 'scopes' && (
          <section className="api-token-wizard" aria-labelledby="api-token-scopes-title">
            <div className="api-token-wizard-progress">
              <span>{en ? 'STEP 2 OF 2' : 'PASO 2 DE 2'}</span>
              <strong>{en ? 'Permissions' : 'Permisos'}</strong>
            </div>
            <h3 id="api-token-scopes-title">
              {en ? 'Choose what this token can access' : 'Define a qué puede acceder este token'}
            </h3>
            <p>
              {en
                ? 'Read permissions are separate. Contact write access only allows creating and updating contacts; it cannot delete records, change consent, or send messages.'
                : 'Los permisos de lectura son independientes. El acceso para escribir solo permite crear y editar contactos; no permite borrarlos, cambiar el consentimiento ni enviar mensajes.'}
            </p>
            <form onSubmit={(event) => void create(event)}>
              <div className="api-token-scope-grid">
                {scopeOptions.map((item) => (
                  <label key={item.scope} className="api-token-scope">
                    <input
                      type="checkbox"
                      checked={scopes.includes(item.scope)}
                      onChange={(event) =>
                        setScopes((current) =>
                          event.target.checked
                            ? [...current, item.scope]
                            : current.filter((scope) => scope !== item.scope),
                        )
                      }
                    />
                    <span>
                      <strong>{en ? item.en : item.es}</strong>
                      <code>{item.scope}</code>
                      <small>{en ? item.descriptionEn : item.descriptionEs}</small>
                    </span>
                  </label>
                ))}
              </div>
              <div className="api-token-wizard-summary">
                <strong>{name.trim()}</strong>
                <span>
                  {en ? `Expires in ${expiresInDays} days` : `Vence en ${expiresInDays} días`}
                </span>
              </div>
              <div className="api-token-wizard-actions">
                <button type="button" className="secondary" onClick={() => setStep('name')}>
                  {en ? 'Back' : 'Atrás'}
                </button>
                <button className="primary" type="submit" disabled={saving}>
                  {saving ? (en ? 'Creating…' : 'Creando…') : en ? 'Create token' : 'Crear token'}
                </button>
              </div>
            </form>
          </section>
        )}

        {error && (
          <p className="dealer-settings-message is-error" role="alert">
            {error}
          </p>
        )}
        {notice && step === 'list' && !secret && (
          <p className="dealer-settings-message is-success" role="status">
            {notice}
          </p>
        )}

        {step === 'list' && (
          <section className="api-token-list" aria-labelledby="api-token-list-title">
            <div className="dealer-settings-section-heading">
              <div>
                <h3 id="api-token-list-title">{en ? 'All your tokens' : 'Todos tus tokens'}</h3>
                <p>
                  {en
                    ? 'Rotate to replace a token immediately, or revoke it permanently.'
                    : 'Rota un token para reemplazarlo de inmediato o revócalo permanentemente.'}
                </p>
              </div>
              <button
                type="button"
                className="secondary"
                onClick={() => void load()}
                disabled={loading}
              >
                {en ? 'Refresh' : 'Actualizar'}
              </button>
            </div>
            {loading ? (
              <p className="dealer-settings-loading" role="status">
                {en ? 'Loading tokens…' : 'Cargando tokens…'}
              </p>
            ) : tokens.length === 0 ? (
              <p className="api-token-empty">
                {en ? 'No API tokens have been created.' : 'Aún no has creado tokens API.'}
              </p>
            ) : (
              <ul className="api-token-list-items">
                {tokens.map((token) => (
                  <li key={token.id}>
                    <div className="api-token-list-main">
                      <strong>{token.name}</strong>
                      <code>{token.prefix}…</code>
                      <small>
                        {en ? 'Expires' : 'Vence'}{' '}
                        {new Date(token.expiresAt).toLocaleDateString(en ? 'en-US' : 'es-CO')} ·{' '}
                        {token.lastUsedAt
                          ? `${en ? 'Last used' : 'Último uso'} ${new Date(token.lastUsedAt).toLocaleString(en ? 'en-US' : 'es-CO')}`
                          : en
                            ? 'Not used yet'
                            : 'Aún no se usa'}
                      </small>
                    </div>
                    <div className="api-token-list-controls">
                      <div className={`api-token-state is-${token.status}`}>
                        {token.status === 'active'
                          ? en
                            ? 'Active'
                            : 'Activo'
                          : en
                            ? 'Expired'
                            : 'Vencido'}
                      </div>
                      <div className="api-token-list-actions">
                        {token.status === 'active' && (
                          <button
                            type="button"
                            className="secondary"
                            onClick={() => setRotateTarget(token)}
                            disabled={saving || loading}
                          >
                            {en ? 'Rotate' : 'Rotar'}
                          </button>
                        )}
                        <button
                          type="button"
                          className="secondary danger"
                          onClick={() => setDeleteTarget(token)}
                        >
                          {token.status === 'active'
                            ? en
                              ? 'Revoke'
                              : 'Revocar'
                            : en
                              ? 'Delete'
                              : 'Eliminar'}
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}
      </section>

      {secret && (
        <div
          className="overlay api-token-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSecret('')
          }}
        >
          <section
            className="dialog api-token-secret-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="api-token-secret-title"
          >
            <h2 id="api-token-secret-title">
              {secretIsRotated
                ? en
                  ? 'Copy your new token now'
                  : 'Copia ahora tu token nuevo'
                : en
                  ? 'Copy your token now'
                  : 'Copia tu token ahora'}
            </h2>
            <p>
              {secretIsRotated
                ? en
                  ? 'The previous token has already stopped working. This new secret is shown once; save it securely before closing.'
                  : 'El token anterior ya dejó de funcionar. Este secreto nuevo se muestra una sola vez; guárdalo antes de cerrar.'
                : en
                  ? 'For security, this secret will only be shown once. Save it in a secure place before closing.'
                  : 'Por seguridad, este secreto solo se muestra una vez. Guárdalo en un lugar seguro antes de cerrar.'}
            </p>
            <div className="api-token-secret-label">{en ? 'API token' : 'Token API'}</div>
            <div className="api-token-secret-value">
              <code>{secret}</code>
            </div>
            <div className="api-token-wizard-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setSecret('')
                  setNotice('')
                }}
              >
                {en ? 'Close' : 'Cerrar'}
              </button>
              <button autoFocus type="button" className="primary" onClick={() => void copySecret()}>
                {en ? 'Copy token' : 'Copiar token'}
              </button>
            </div>
            {notice && (
              <p className="dealer-settings-message is-success" role="status">
                {notice}
              </p>
            )}
          </section>
        </div>
      )}

      {deleteTarget && (
        <div
          className="overlay api-token-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setDeleteTarget(null)
          }}
        >
          <section
            className="dialog api-token-delete-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="api-token-delete-title"
          >
            <h2 id="api-token-delete-title">
              {en ? 'Permanently remove this token?' : '¿Eliminar este token para siempre?'}
            </h2>
            <p>
              {en
                ? `“${deleteTarget.name}” will stop working immediately and its token record will be permanently removed. This cannot be undone.`
                : `“${deleteTarget.name}” dejará de funcionar de inmediato y su registro se eliminará permanentemente. Esta acción no se puede deshacer.`}
            </p>
            <div className="api-token-wizard-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={saving}
              >
                {en ? 'Cancel' : 'Cancelar'}
              </button>
              <button
                type="button"
                className="primary danger"
                onClick={() => void removeToken()}
                disabled={saving}
              >
                {saving
                  ? en
                    ? 'Removing…'
                    : 'Eliminando…'
                  : en
                    ? 'Revoke and delete'
                    : 'Revocar y eliminar'}
              </button>
            </div>
          </section>
        </div>
      )}

      {rotateTarget && (
        <div
          className="overlay api-token-modal-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setRotateTarget(null)
          }}
        >
          <section
            className="dialog api-token-delete-dialog"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="api-token-rotate-title"
          >
            <h2 id="api-token-rotate-title">
              {en ? 'Replace this token?' : '¿Reemplazar este token?'}
            </h2>
            <p>
              {en
                ? `“${rotateTarget.name}” will be replaced now. Its current secret will stop working immediately, and the new secret will only be shown once.`
                : `“${rotateTarget.name}” se reemplazará ahora. El secreto actual dejará de funcionar de inmediato y el nuevo solo se mostrará una vez.`}
            </p>
            <div className="api-token-wizard-actions">
              <button
                type="button"
                className="secondary"
                onClick={() => setRotateTarget(null)}
                disabled={saving}
              >
                {en ? 'Cancel' : 'Cancelar'}
              </button>
              <button
                type="button"
                className="primary"
                onClick={() => void rotateToken()}
                disabled={saving}
              >
                {saving
                  ? en
                    ? 'Rotating…'
                    : 'Rotando…'
                  : en
                    ? 'Replace token'
                    : 'Reemplazar token'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}
