import { useEffect, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type { DealerInvitation } from '../../../domain/dealer/dealer'
import type { Language } from '../../i18n/strings'

export function DealerAdvisorInvitePanel({
  dealerId,
  language,
}: {
  dealerId: string
  language: Language
}) {
  const [canInvite, setCanInvite] = useState(false)
  const [loading, setLoading] = useState(true)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [invitation, setInvitation] = useState<DealerInvitation | null>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setInvitation(null)
    setError('')
    appServices.dealerPolicy
      .get(dealerId, 'dealer')
      .then((policy) => {
        if (active) setCanInvite(policy.canEdit === true)
      })
      .catch(() => {
        if (active)
          setError(
            language === 'en'
              ? 'Could not check team permissions.'
              : 'No pudimos verificar el permiso del equipo.',
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [dealerId, language])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setWorking(true)
    setError('')
    try {
      setInvitation(
        await appServices.dealers.inviteAdvisor({
          dealerId,
          displayName: name.trim(),
          email: email.trim(),
        }),
      )
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : language === 'en'
            ? 'Could not invite advisor.'
            : 'No pudimos invitar al asesor.',
      )
    } finally {
      setWorking(false)
    }
  }

  return (
    <section
      className="dealer-settings-card"
      aria-label={language === 'en' ? 'Dealer advisors' : 'Asesores del dealer'}
    >
      <div className="dealer-settings-section-heading">
        <div>
          <h2>{language === 'en' ? 'Advisor access' : 'Acceso de asesores'}</h2>
          <p>
            {language === 'en'
              ? 'Dealer managers invite advisors and assign conversations.'
              : 'El usuario gestor invita asesores y les asigna conversaciones.'}
          </p>
        </div>
      </div>
      {loading ? (
        <p role="status">{language === 'en' ? 'Checking access…' : 'Verificando acceso…'}</p>
      ) : canInvite ? (
        <>
          {invitation ? (
            <div role="status">
              <strong>
                {language === 'en' ? 'Advisor invitation created' : 'Invitación de asesor creada'}
              </strong>
              <p>{invitation.email}</p>
              {invitation.url && (
                <input
                  aria-label={
                    language === 'en'
                      ? 'Advisor invitation link'
                      : 'Enlace de invitación del asesor'
                  }
                  readOnly
                  value={invitation.url}
                  onFocus={(event) => event.currentTarget.select()}
                />
              )}
            </div>
          ) : (
            <form className="dealer-settings-form" onSubmit={(event) => void submit(event)}>
              <div className="dealer-settings-row">
                <label>
                  {language === 'en' ? 'Advisor name' : 'Nombre del asesor'}
                  <input
                    required
                    maxLength={160}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </label>
                <label>
                  {language === 'en' ? 'Advisor email' : 'Correo del asesor'}
                  <input
                    required
                    type="email"
                    maxLength={254}
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
              </div>
              <div className="dealer-settings-actions">
                <button className="primary" disabled={working}>
                  {working
                    ? language === 'en'
                      ? 'Inviting…'
                      : 'Invitando…'
                    : language === 'en'
                      ? 'Invite advisor'
                      : 'Invitar asesor'}
                </button>
              </div>
            </form>
          )}
        </>
      ) : (
        <p>
          {language === 'en'
            ? 'Only a dealer manager can invite advisors.'
            : 'Solo el usuario gestor puede invitar asesores.'}
        </p>
      )}
      {error && (
        <p className="dealer-settings-message is-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}
