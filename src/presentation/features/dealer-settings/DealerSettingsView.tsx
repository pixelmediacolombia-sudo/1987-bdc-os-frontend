import DealerManagementLinks, {
  type ManagementDestination,
} from '../../components/DealerManagementLinks'
import { useUnsavedWorkspaceChanges } from '../../app/WorkspaceNavigation'
import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type { ContactDealer } from '../../../domain/contact/contact'
import type {
  DealerLanguage,
  DealerProfile,
  DealerProfileUpdate,
} from '../../../domain/dealer/dealer-profile'
import type { Language } from '../../i18n/strings'
import Icon from '../../components/Icon'
import { DealerPolicyOverridesPanel } from '../admin/DealerPolicyOverridesPanel'
import { AttributionReviewPanel } from '../admin/AttributionReviewPanel'
import ApiTokensPanel from './ApiTokensPanel'
import { DealerAdvisorInvitePanel } from './DealerAdvisorInvitePanel'
import { CommercialSignalRoutesPanel } from './CommercialSignalRoutesPanel'
import GhlBackupsPanel from './GhlBackupsPanel'
import './dealer-settings.css'

type Props = {
  language: Language
  onLanguageChange: (language: Language) => void
  section?: SettingsSection
  onOpenManagement?: (destination: ManagementDestination) => void
}
type SettingsSection = 'profile' | 'preferences' | 'policies' | 'meta' | 'tokens' | 'ghl-backups'
type Copy = {
  title: string
  description: string
  dealer: string
  profile: string
  profileHint: string
  contactEmail: string
  phone: string
  address: string
  country: string
  timezone: string
  website: string
  preferences: string
  currency: string
  language: string
  spanish: string
  english: string
  save: string
  saving: string
  saved: string
  loadError: string
  saveError: string
  noDealers: string
  meta: string
  metaHint: string
  metaActive: string
  metaSimulated: string
  metaDisabled: string
  metaActiveHint: string
  metaSimulatedHint: string
  metaDisabledHint: string
  currencyHint: string
  preview: string
  previewLanguage: string
}

const copy: Record<Language, Copy> = {
  es: {
    title: 'Configuración del dealer',
    description: 'Administra los datos comerciales y las preferencias regionales de este espacio.',
    dealer: 'Dealer',
    profile: 'Perfil comercial',
    profileHint: 'Estos datos ayudan a identificar y contactar a tu negocio.',
    contactEmail: 'Correo de contacto',
    phone: 'Teléfono de contacto',
    address: 'Dirección',
    country: 'País o región',
    timezone: 'Zona horaria',
    website: 'Sitio web',
    preferences: 'Preferencias regionales',
    currency: 'Moneda del dealer',
    language: 'Idioma de la interfaz',
    spanish: 'Español',
    english: 'English',
    save: 'Guardar cambios',
    saving: 'Guardando…',
    saved: 'Cambios guardados.',
    loadError: 'No pudimos cargar esta configuración.',
    saveError: 'No pudimos guardar los cambios.',
    noDealers: 'Tu cuenta no tiene un dealer asignado.',
    meta: 'Conexión con Meta',
    metaHint:
      'La aplicación de Meta la configura el administrador de HGS CRM. Aquí podrás consultar la conexión de tu dealer.',
    metaActive: 'Activada',
    metaSimulated: 'Simulada',
    metaDisabled: 'Desactivada',
    metaActiveHint: 'La conexión de este dealer está activa y la administra HGS CRM.',
    metaSimulatedHint: 'Esta conexión usa el simulador local y no realiza solicitudes a Meta.',
    metaDisabledHint: 'El administrador de HGS CRM todavía no activó la conexión para este dealer.',
    currencyHint:
      'USD es el valor inicial para dealers nuevos. Los importes anteriores conservarán su moneda de origen.',
    preview: 'Vista previa regional',
    previewLanguage: 'Idioma de la interfaz',
  },
  en: {
    title: 'Dealer settings',
    description: 'Manage the business details and regional preferences for this workspace.',
    dealer: 'Dealer',
    profile: 'Business profile',
    profileHint: 'These details help identify and contact your business.',
    contactEmail: 'Contact email',
    phone: 'Contact phone',
    address: 'Address',
    country: 'Country or region',
    timezone: 'Time zone',
    website: 'Website',
    preferences: 'Regional preferences',
    currency: 'Dealer currency',
    language: 'Interface language',
    spanish: 'Español',
    english: 'English',
    save: 'Save changes',
    saving: 'Saving…',
    saved: 'Changes saved.',
    loadError: 'We could not load these settings.',
    saveError: 'We could not save your changes.',
    noDealers: 'Your account is not assigned to a dealer.',
    meta: 'Meta connection',
    metaHint:
      'The HGS CRM administrator configures the Meta app. Dealer connection details will appear here.',
    metaActive: 'Active',
    metaSimulated: 'Simulated',
    metaDisabled: 'Disabled',
    metaActiveHint: 'This dealer connection is active and managed by HGS CRM.',
    metaSimulatedHint: 'This connection uses the local simulator and makes no requests to Meta.',
    metaDisabledHint: 'The HGS CRM administrator has not activated a connection for this dealer.',
    currencyHint:
      'USD is the starting currency for new dealers. Existing amounts keep their original currency.',
    preview: 'Regional preview',
    previewLanguage: 'Interface language',
  },
}

const blankProfile: DealerProfileUpdate = {
  email: '',
  phone: '',
  address: '',
  countryCode: '',
  website: '',
  timezone: 'America/New_York',
  currency: 'USD',
  language: 'es',
}

export default function DealerSettingsView({
  language,
  onLanguageChange,
  section = 'profile',
  onOpenManagement,
}: Props) {
  const [retry, setRetry] = useState(0)
  const [loaded, setLoaded] = useState(false)
  const [baseline, setBaseline] = useState<DealerProfileUpdate>(blankProfile)
  const t = copy[language]
  const copyRef = useRef(t)
  copyRef.current = t
  const [dealers, setDealers] = useState<ContactDealer[]>([])
  const [dealerId, setDealerId] = useState('')
  const [profile, setProfile] = useState<DealerProfileUpdate>(blankProfile)
  const [metaConnectionStatus, setMetaConnectionStatus] = useState<
    'active' | 'simulated' | 'disabled'
  >('disabled')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const selectedDealer = useMemo(
    () => dealers.find((dealer) => dealer.id === dealerId),
    [dealers, dealerId],
  )
  const metaStatus =
    metaConnectionStatus === 'active'
      ? { key: 'active', label: t.metaActive, hint: t.metaActiveHint }
      : metaConnectionStatus === 'simulated'
        ? { key: 'simulated', label: t.metaSimulated, hint: t.metaSimulatedHint }
        : { key: 'disabled', label: t.metaDisabled, hint: t.metaDisabledHint }

  useEffect(() => {
    let active = true
    appServices.contacts
      .listDealers()
      .then(requireSingleDealer)
      .then((items) => {
        if (!active) return
        const manageable = items.filter((dealer) => dealer.role !== 'advisor')
        setDealers(manageable)
        setDealerId(manageable[0]?.id ?? '')
        if (!manageable.length && items.length)
          setError(
            language === 'en'
              ? 'No dealer grants you manager access to settings.'
              : 'No tienes permisos de gestor para configurar estos dealers.',
          )
      })
      .catch(() => {
        if (active) setError(copyRef.current.loadError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [retry])

  useEffect(() => {
    if (!dealerId) return
    let active = true
    setLoading(true)
    setLoaded(false)
    setError('')
    setNotice('')
    appServices.dealerProfile
      .get(dealerId)
      .then((result) => {
        if (!active) return
        setProfile(toUpdate(result))
        setBaseline(toUpdate(result))
        setLoaded(true)
        setMetaConnectionStatus(result.metaConnectionStatus)
        onLanguageChange(result.language)
      })
      .catch(() => {
        if (active) setError(copyRef.current.loadError)
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [dealerId, onLanguageChange, retry])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!dealerId || !loaded || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await appServices.dealerProfile.save(dealerId, profile)
      setProfile(toUpdate(result))
      setBaseline(toUpdate(result))
      onLanguageChange(result.language)
      setNotice(copy[result.language].saved)
    } catch {
      setError(t.saveError)
    } finally {
      setSaving(false)
    }
  }

  const dirty = loaded && JSON.stringify(profile) !== JSON.stringify(baseline)
  useUnsavedWorkspaceChanges({
    dirty,
    busy: saving,
    label: language === 'en' ? 'dealer settings' : 'Configuración',
    discard: () => {
      setProfile(baseline)
      setError('')
    },
  })

  function update<K extends keyof DealerProfileUpdate>(key: K, value: DealerProfileUpdate[K]) {
    setProfile((current) => ({ ...current, [key]: value }))
  }

  if (loading && dealers.length === 0)
    return (
      <section className="dealer-settings">
        <p role="status">
          {language === 'en' ? 'Loading dealer settings…' : 'Cargando configuración…'}
        </p>
      </section>
    )
  if (!loading && dealers.length === 0)
    return (
      <section className="dealer-settings">
        <h1>{t.title}</h1>
        <p role={error ? 'alert' : undefined}>{error || t.noDealers}</p>
        {error && (
          <button className="secondary" onClick={() => setRetry((value) => value + 1)}>
            {language === 'en' ? 'Retry settings' : 'Reintentar configuración'}
          </button>
        )}
      </section>
    )

  return (
    <section className="dealer-settings">
      <header className="dealer-settings-heading">
        <div>
          <p className="eyebrow">HGS CRM</p>
          <h1>{t.title}</h1>
          <p>{t.description}</p>
        </div>
        <p className="dealer-settings-section-label">
          {
            {
              profile: t.profile,
              preferences: t.preferences,
              policies: language === 'en' ? 'Dealer policies' : 'Políticas del dealer',
              meta: t.meta,
              'ghl-backups': language === 'en' ? 'GHL backups' : 'Respaldo GHL',
              tokens: language === 'en' ? 'API integration' : 'Integración API',
            }[section]
          }{' '}
          · {selectedDealer?.name}
        </p>
      </header>
      <DealerManagementLinks active="Configuración" onOpen={onOpenManagement} language={language} />

      {error && (
        <p className="dealer-settings-message is-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="dealer-settings-message is-success" role="status">
          {notice}
        </p>
      )}
      {loading ? (
        <p className="dealer-settings-loading" role="status">
          {language === 'en' ? 'Loading settings…' : 'Cargando ajustes…'}
        </p>
      ) : !loaded ? (
        <div className="dealer-settings-recovery">
          <p>{t.loadError}</p>
          <button className="secondary" onClick={() => setRetry((value) => value + 1)}>
            {language === 'en' ? 'Retry settings' : 'Reintentar configuración'}
          </button>
        </div>
      ) : (
        <div className="dealer-settings-section-content">
          {section === 'profile' && (
            <form className="dealer-settings-form" onSubmit={(event) => void save(event)}>
              <fieldset className="dealer-settings-edit-fields" disabled={saving}>
                <section className="dealer-settings-card" aria-labelledby="dealer-profile-title">
                  <div className="dealer-settings-section-heading">
                    <div>
                      <h2 id="dealer-profile-title">{t.profile}</h2>
                      <p>{t.profileHint}</p>
                    </div>
                    <Icon name="settings" size={18} />
                  </div>
                  <div className="dealer-settings-row">
                    <label>
                      {t.contactEmail}
                      <input
                        type="email"
                        name="email"
                        autoComplete="email"
                        value={profile.email}
                        onChange={(event) => update('email', event.target.value)}
                        maxLength={254}
                      />
                    </label>
                    <label>
                      {t.phone}
                      <input
                        type="tel"
                        name="phone"
                        autoComplete="tel"
                        value={profile.phone}
                        onChange={(event) => update('phone', event.target.value)}
                        maxLength={40}
                      />
                    </label>
                  </div>
                  <label>
                    {t.address}
                    <input
                      type="text"
                      name="address"
                      autoComplete="street-address"
                      value={profile.address}
                      onChange={(event) => update('address', event.target.value)}
                      maxLength={240}
                    />
                  </label>
                  <div className="dealer-settings-row">
                    <label>
                      {t.country}
                      <input
                        type="text"
                        name="countryCode"
                        autoComplete="country-name"
                        value={profile.countryCode}
                        onChange={(event) => update('countryCode', event.target.value)}
                        maxLength={80}
                      />
                    </label>
                    <label>
                      {t.timezone}
                      <input
                        type="text"
                        name="timezone"
                        value={profile.timezone}
                        onChange={(event) => update('timezone', event.target.value)}
                        maxLength={64}
                      />
                    </label>
                  </div>
                  <label>
                    {t.website}
                    <input
                      type="url"
                      name="website"
                      autoComplete="url"
                      value={profile.website}
                      onChange={(event) => update('website', event.target.value)}
                      maxLength={240}
                      placeholder="https://"
                    />
                  </label>
                  <div className="dealer-settings-actions">
                    <button type="submit" className="primary" disabled={saving || !dirty}>
                      {saving ? t.saving : t.save}
                    </button>
                  </div>
                </section>
              </fieldset>
            </form>
          )}
          {section === 'profile' && (
            <DealerAdvisorInvitePanel dealerId={dealerId} language={language} />
          )}
          {section === 'preferences' && (
            <form className="dealer-settings-form" onSubmit={(event) => void save(event)}>
              <fieldset className="dealer-settings-edit-fields" disabled={saving}>
                <section
                  className="dealer-settings-card"
                  aria-labelledby="dealer-preferences-title"
                >
                  <div className="dealer-settings-section-heading">
                    <div>
                      <h2 id="dealer-preferences-title">{t.preferences}</h2>
                      <p>{t.currencyHint}</p>
                    </div>
                    <Icon name="clock" size={18} />
                  </div>
                  <div className="dealer-settings-row">
                    <label>
                      {t.currency}
                      <select
                        name="currency"
                        value={profile.currency}
                        onChange={(event) => update('currency', event.target.value)}
                      >
                        <option value="USD">
                          USD · {language === 'en' ? 'US dollar' : 'dólar estadounidense'}
                        </option>
                        <option value="COP">
                          COP · {language === 'en' ? 'Colombian peso' : 'peso colombiano'}
                        </option>
                        <option value="MXN">
                          MXN · {language === 'en' ? 'Mexican peso' : 'peso mexicano'}
                        </option>
                        <option value="CAD">
                          CAD · {language === 'en' ? 'Canadian dollar' : 'dólar canadiense'}
                        </option>
                        <option value="EUR">EUR · {language === 'en' ? 'Euro' : 'euro'}</option>
                      </select>
                    </label>
                    <label>
                      {t.language}
                      <select
                        name="language"
                        value={profile.language}
                        onChange={(event) =>
                          update('language', event.target.value as DealerLanguage)
                        }
                      >
                        <option value="es">{t.spanish}</option>
                        <option value="en">{t.english}</option>
                      </select>
                    </label>
                  </div>
                  <div className="dealer-settings-actions">
                    <button type="submit" className="primary" disabled={saving || !dirty}>
                      {saving ? t.saving : t.save}
                    </button>
                  </div>
                </section>
                <section
                  className="dealer-settings-card dealer-settings-preview"
                  aria-labelledby="dealer-preview-title"
                >
                  <p className="eyebrow">{t.preview}</p>
                  <h2 id="dealer-preview-title">{selectedDealer?.name || t.dealer}</h2>
                  <strong>
                    {new Intl.NumberFormat(profile.language === 'en' ? 'en-US' : 'es-CO', {
                      style: 'currency',
                      currency: profile.currency,
                      maximumFractionDigits: 0,
                    }).format(12345)}
                  </strong>
                  <span>
                    {t.previewLanguage}: {profile.language === 'en' ? t.english : t.spanish}
                  </span>
                </section>
              </fieldset>
            </form>
          )}
          {section === 'meta' && (
            <>
              <section
                className="dealer-settings-card dealer-settings-meta"
                aria-labelledby="dealer-meta-title"
              >
                <div className="dealer-settings-section-heading">
                  <div>
                    <h2 id="dealer-meta-title">{t.meta}</h2>
                    <p>{t.metaHint}</p>
                  </div>
                  <Icon name="settings" size={18} />
                </div>
                <div
                  className={`dealer-settings-meta-status is-${metaStatus.key}`}
                  role="status"
                  aria-label={`${t.meta}: ${metaStatus.label}`}
                >
                  <i />
                  <div>
                    <strong>{metaStatus.label}</strong>
                    <span>{metaStatus.hint}</span>
                  </div>
                </div>
              </section>
              <CommercialSignalRoutesPanel dealerId={dealerId} language={language} />
              <AttributionReviewPanel dealerId={dealerId} language={language} />
            </>
          )}
          {section === 'policies' && (
            <DealerPolicyOverridesPanel dealerId={dealerId} access="dealer" language={language} />
          )}
          {section === 'ghl-backups' && (
            <GhlBackupsPanel dealerId={dealerId} language={language} readOnly />
          )}
          {section === 'tokens' && <ApiTokensPanel dealerId={dealerId} language={language} />}
        </div>
      )}
    </section>
  )
}

function toUpdate(profile: DealerProfile): DealerProfileUpdate {
  return {
    email: profile.email,
    phone: profile.phone,
    address: profile.address,
    countryCode: profile.countryCode,
    website: profile.website,
    timezone: profile.timezone,
    currency: profile.currency,
    language: profile.language,
  }
}
