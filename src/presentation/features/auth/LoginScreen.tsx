import { useState, type FormEvent } from 'react'
import { translateUiText } from '../../i18n/localize-rendered-dom'

type LoginScreenProps = {
  error: string
  language?: 'es' | 'en'
  onSubmit: (email: string, password: string) => Promise<void>
}

export default function LoginScreen({ error, language = 'es', onSubmit }: LoginScreenProps) {
  const english = language === 'en'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitting(true)
    try {
      await onSubmit(email, password)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <main className="login-screen">
      <section className="login-panel">
        <a className="login-brand" href="#login" aria-label="HGS Apex">
          <img src={`${import.meta.env.BASE_URL}hgs-apex-dark.svg`} alt="HGS Apex" />
        </a>
        <div className="login-heading">
          <span className="login-kicker">1987 Marketing &amp; Films</span>
          <h1>{english ? 'Sign in' : 'Inicia sesión'}</h1>
          <p>
            {english
              ? 'Access your HGS Apex workspace.'
              : 'Accede al espacio de trabajo de HGS Apex.'}
          </p>
        </div>
        <form className="login-form" onSubmit={submit}>
          <label>
            {english ? 'Email address' : 'Correo electrónico'}
            <input
              type="email"
              name="email"
              autoComplete="username"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder={english ? 'name@company.com' : 'nombre@empresa.com'}
            />
          </label>
          <label>
            {english ? 'Password' : 'Contraseña'}
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={english ? 'Enter your password' : 'Ingresa tu contraseña'}
            />
          </label>
          {error && (
            <p className="login-error" role="alert">
              {translateUiText(error, language)}
            </p>
          )}
          <button className="login-submit" type="submit" disabled={submitting}>
            {submitting ? (english ? 'Checking…' : 'Validando…') : english ? 'Sign in' : 'Entrar'}
            <span aria-hidden="true">→</span>
          </button>
        </form>
        <footer>
          HGS Apex <span>·</span> 1987 Marketing &amp; Films
        </footer>
      </section>
      <aside className="login-side">
        <img
          className="login-side-mark"
          src={`${import.meta.env.BASE_URL}hgs-apex-light.svg`}
          alt="HGS Apex"
        />
        <div className="login-side-copy">
          <p>
            {english
              ? 'Every contact deserves a timely response.'
              : 'Cada contacto merece una respuesta a tiempo.'}
          </p>
          <span>
            {english
              ? 'Organize follow-up and keep every opportunity moving.'
              : 'Organiza el seguimiento y mantén cada oportunidad en movimiento.'}
          </span>
        </div>
        <span className="login-side-index">1987 Marketing &amp; Films</span>
      </aside>
    </main>
  )
}
