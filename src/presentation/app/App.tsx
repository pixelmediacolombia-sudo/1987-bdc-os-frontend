import { WorkspaceNavigationProvider, useWorkspaceNavigation } from './WorkspaceNavigation'
import type { ManagementDestination } from '../components/DealerManagementLinks'
import type { RecordLink, RecordScope } from '../../domain/contact/record-scope'
import { requireSingleDealer } from '../../domain/contact/single-dealer'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import LoginScreen from '../features/auth/LoginScreen'
import AdminDealerManager from '../features/admin/AdminDealerManager'
import { AdminOverview, DealerDirectory, DealerDetails } from '../features/admin/AdminWorkspace'
import AdminActivity from '../features/admin/AdminActivity'
import AdminGlobalConfiguration from '../features/admin/AdminGlobalConfiguration'
import { AdminSystemHealth } from '../features/admin/AdminSystemHealth'
import { AdminControls } from '../features/admin/AdminControls'
import { AdminUserDirectory } from '../features/admin/AdminUserDirectory'
import ContactsView from '../features/contacts/ContactsView'
import InboxView from '../features/inbox/InboxView'
import AppShell from '../layouts/AppShell'
import Icon from '../components/Icon'
import { navigationFor, sectionTitles, type ConfigurationSection, type Section } from './navigation'
import { appServices } from '../../core/container'
import {
  filterDealers,
  type CreateDealerInput,
  type Dealer,
  type DealerStatus,
} from '../../domain/dealer/dealer'
import type { AuthUser } from '../../domain/auth/auth-user'
import type { ContactDealer } from '../../domain/contact/contact'
import '../styles/App.css'
import '../styles/viewport-shell.css'
import '../styles/home-dashboard.css'
import HomeDashboard from '../features/home/HomeDashboard'
import OpportunitiesView from '../features/opportunities/OpportunitiesView'
import InventoryView from '../features/inventory/InventoryView'
import CalendarView from '../features/calendar/CalendarView'
import AutomationWorkflowsView from '../features/automations/AutomationWorkflowsView'
import TasksView from '../features/tasks/TasksView'
import ConversationAgentsView from '../features/conversation-agents/ConversationAgentsView'
import ReportsView from '../features/reports/ReportsView'
import MetaView from '../features/meta/MetaView'
import DealerSettingsView from '../features/dealer-settings/DealerSettingsView'
import '../styles/raster.css'
import '../styles/apex-brand.css'
import '../styles/apx-responsive.css'
import '../features/inbox/inbox-layout.css'
import '../styles/apex-navigation.css'
import '../features/calendar/calendar-layout.css'
import '../styles/workspace-layout.css'
import type { Language } from '../i18n/strings'

type DealerEntry = Dealer

const ACTIVE_SECTION_KEY = 'bdc-os:active-section:'
const CONFIGURATION_SECTION_KEY = 'bdc-os:configuration-section:'

function defaultSectionFor(user: AuthUser): Section {
  return user.accountType === 'admin' ? 'Resumen' : 'Inicio'
}

function activeSectionFor(user: AuthUser): Section {
  const fallback = defaultSectionFor(user)
  try {
    const saved = window.sessionStorage.getItem(`${ACTIVE_SECTION_KEY}${user.id}`)
    if (
      saved &&
      navigationFor(user.accountType, user.dealerRole).some((item) => item.name === saved)
    )
      return saved as Section
  } catch {
    /* Keep the default section when browser storage is unavailable. */
  }
  return fallback
}

function defaultConfigurationSectionFor(user: AuthUser): ConfigurationSection {
  return user.accountType === 'admin' ? 'meta' : 'profile'
}

function configurationSectionFor(user: AuthUser): ConfigurationSection {
  const allowed: ConfigurationSection[] =
    user.accountType === 'admin'
      ? ['meta', 'dealers']
      : ['profile', 'preferences', 'policies', 'meta', 'tokens', 'ghl-backups']
  try {
    const saved = window.sessionStorage.getItem(`${CONFIGURATION_SECTION_KEY}${user.id}`)
    if (saved && allowed.includes(saved as ConfigurationSection))
      return saved as ConfigurationSection
  } catch {
    /* Keep the account-specific default when browser storage is unavailable. */
  }
  return defaultConfigurationSectionFor(user)
}

function AppContent() {
  const { request: requestNavigation } = useWorkspaceNavigation()
  const [authUser, setAuthUser] = useState<AuthUser | null>(null)
  const authUserRef = useRef<AuthUser | null>(null)
  const [authStatus, setAuthStatus] = useState<'checking' | 'signed-out' | 'signed-in'>('checking')
  const [authError, setAuthError] = useState('')
  const [active, setActive] = useState<Section>('Inicio')
  const [configurationSection, setConfigurationSection] = useState<ConfigurationSection>('profile')
  const [returnSection, setReturnSection] = useState<Section>('Inicio')
  const [dealerStatusFilter, setDealerStatusFilter] = useState<'Todos' | DealerStatus>('Todos')
  const [search, setSearch] = useState('')
  const [contactFocus, setContactFocus] = useState<RecordLink | null>(null)
  const [opportunityScope, setOpportunityScope] = useState<RecordScope | null>(null)
  const [taskScope, setTaskScope] = useState<RecordScope | null>(null)
  useEffect(() => {
    setContactFocus(null)
    setOpportunityScope(null)
    setTaskScope(null)
  }, [authUser?.id])
  const [inboxFocusId, setInboxFocusId] = useState('')
  const [inboxFocusDealerId, setInboxFocusDealerId] = useState('')
  const [dealers, setDealers] = useState<DealerEntry[]>([])
  const [workspaceName, setWorkspaceName] = useState<string | undefined>()
  const [dealerRoles, setDealerRoles] = useState<Array<'manager' | 'advisor'>>([])
  const [dealerRolesResolved, setDealerRolesResolved] = useState(false)
  const [adminLoading, setAdminLoading] = useState(true)
  const [adminError, setAdminError] = useState('')
  const [adminRetryCount, setAdminRetryCount] = useState(0)
  const [selectedDealer, setSelectedDealer] = useState<DealerEntry | null>(null)
  const [creatingDealer, setCreatingDealer] = useState(false)
  const [language, setLanguage] = useState<Language>(() => {
    try {
      return window.localStorage.getItem('bdc-os:dealer-language') === 'en' ? 'en' : 'es'
    } catch {
      return 'es'
    }
  })
  const changeLanguage = useCallback((next: Language) => {
    setLanguage(next)
    try {
      window.localStorage.setItem('bdc-os:dealer-language', next)
    } catch {
      /* Keep the current session language when storage is unavailable. */
    }
  }, [])
  useEffect(() => {
    document.documentElement.lang = language === 'en' ? 'en' : 'es'
  }, [language])
  authUserRef.current = authUser

  function retryAdminLoad() {
    setAdminLoading(true)
    setAdminError('')
    setAdminRetryCount((count) => count + 1)
  }

  useEffect(() => {
    let mounted = true
    appServices.auth.getCurrentSession
      .execute()
      .then((user) => {
        if (!mounted) return
        if (user) {
          authUserRef.current = user
          setAuthUser(user)
          setActive(activeSectionFor(user))
          setReturnSection(defaultSectionFor(user))
          setConfigurationSection(configurationSectionFor(user))
          setAuthStatus('signed-in')
        } else setAuthStatus('signed-out')
      })
      .catch(() => {
        if (mounted) {
          setAuthError(
            'No pudimos conectar con el servicio de acceso. Revisa tu conexión e inténtalo de nuevo.',
          )
          setAuthStatus('signed-out')
        }
      })
    return () => {
      mounted = false
    }
  }, [])
  useEffect(() => {
    appServices.auth.setUnauthorizedHandler(() => {
      const user = authUserRef.current
      if (!user) return
      try {
        window.sessionStorage.removeItem(`${ACTIVE_SECTION_KEY}${user.id}`)
      } catch {
        /* Ignore unavailable browser storage. */
      }
      try {
        window.sessionStorage.removeItem(`${CONFIGURATION_SECTION_KEY}${user.id}`)
      } catch {
        /* Ignore unavailable browser storage. */
      }
      authUserRef.current = null
      setAuthUser(null)
      setDealerRoles([])
      setDealerRolesResolved(false)

      setWorkspaceName(undefined)
      setAuthStatus('signed-out')
      setAuthError('Tu sesión expiró. Inicia sesión nuevamente.')
      setActive('Inicio')
      setAdminLoading(true)
      setAdminError('')
      void appServices.auth.signOut.execute()
    })
    return () => appServices.auth.setUnauthorizedHandler(null)
  }, [])
  useEffect(() => {
    if (!authUser) return
    const allowed = navigationFor(authUser.accountType, authUser.dealerRole).some(
      (item) => item.name === active,
    )
    if (!allowed) {
      setActive(defaultSectionFor(authUser))
      return
    }
    try {
      window.sessionStorage.setItem(`${ACTIVE_SECTION_KEY}${authUser.id}`, active)
    } catch {
      /* Navigation still works without browser storage. */
    }
  }, [authUser, active])
  useEffect(() => {
    if (!authUser) return
    const allowed: ConfigurationSection[] =
      authUser.accountType === 'admin'
        ? ['meta', 'dealers']
        : ['profile', 'preferences', 'policies', 'meta', 'tokens', 'ghl-backups']
    if (!allowed.includes(configurationSection)) {
      setConfigurationSection(defaultConfigurationSectionFor(authUser))
      return
    }
    try {
      window.sessionStorage.setItem(
        `${CONFIGURATION_SECTION_KEY}${authUser.id}`,
        configurationSection,
      )
    } catch {
      /* Configuration navigation still works without browser storage. */
    }
  }, [authUser, configurationSection])
  useEffect(() => {
    if (authUser?.accountType !== 'admin') return
    let mounted = true
    appServices.dealers.list
      .execute()
      .then((result) => {
        if (mounted) setDealers(result)
      })
      .catch((cause: unknown) => {
        if (mounted)
          setAdminError(cause instanceof Error ? cause.message : 'No pudimos conectar con HGS CRM.')
      })
      .finally(() => {
        if (mounted) setAdminLoading(false)
      })
    return () => {
      mounted = false
    }
  }, [authUser, adminRetryCount])
  useEffect(() => {
    if (authUser?.accountType !== 'user') return
    let mounted = true
    setDealerRoles([])
    setDealerRolesResolved(false)
    setLanguage('es')
    setWorkspaceName(undefined)

    appServices.contacts
      .listDealers()
      .then(requireSingleDealer)
      .then((items: ContactDealer[]) => {
        if (mounted) {
          setWorkspaceName(items[0]?.name?.trim() || undefined)

          setDealerRoles(
            items.every((item) => item.role === 'manager' || item.role === 'advisor')
              ? items.map((item) => item.role as 'manager' | 'advisor')
              : [],
          )
          setDealerRolesResolved(true)
        }
        const dealerId = items[0]?.id
        if (!dealerId) return undefined
        return appServices.dealerProfile.getPreferences(dealerId)
      })
      .then((profile) => {
        if (mounted && profile) setLanguage(profile.language)
      })
      .catch(() => {
        /* Keep the Spanish fallback if regional preferences are unavailable. */
      })
    return () => {
      mounted = false
    }
  }, [authUser])
  useEffect(() => {
    if (authUser?.accountType !== 'admin' || adminLoading) return
    const params = new URLSearchParams(window.location.search)
    if (!['connected', 'error'].includes(params.get('meta_connection') ?? '')) return
    const dealerId = params.get('dealer_id')
    const dealer = dealerId ? dealers.find((item) => item.id === dealerId) : undefined
    if (!dealer) return
    setActive('Dealers')
    setSelectedDealer(dealer)
  }, [authUser, adminLoading, dealers])
  const visibleDealers = useMemo(
    () => filterDealers(dealers, { status: dealerStatusFilter, query: search }),
    [dealers, dealerStatusFilter, search],
  )

  async function signIn(email: string, password: string) {
    setAuthError('')
    try {
      const user = await appServices.auth.signIn.execute(email, password)
      authUserRef.current = user
      setDealerRoles([])
      setDealerRolesResolved(false)

      setWorkspaceName(undefined)
      setAuthUser(user)
      setActive(activeSectionFor(user))
      setReturnSection(defaultSectionFor(user))
      setConfigurationSection(configurationSectionFor(user))
      setAuthStatus('signed-in')
    } catch (cause) {
      setAuthError(
        cause instanceof Error
          ? cause.message
          : 'No pudimos conectar con el servicio de acceso. Revisa tu conexión e inténtalo de nuevo.',
      )
    }
  }

  async function signOut() {
    const user = authUserRef.current
    if (user) {
      try {
        window.sessionStorage.removeItem(`${ACTIVE_SECTION_KEY}${user.id}`)
      } catch {
        /* Ignore unavailable browser storage. */
      }
      try {
        window.sessionStorage.removeItem(`${CONFIGURATION_SECTION_KEY}${user.id}`)
      } catch {
        /* Ignore unavailable browser storage. */
      }
    }
    authUserRef.current = null
    setAuthUser(null)
    setDealerRoles([])
    setDealerRolesResolved(false)

    setWorkspaceName(undefined)
    setAuthStatus('signed-out')
    setAuthError('')
    setActive('Inicio')
    setAdminLoading(true)
    setAdminError('')
    await appServices.auth.signOut.execute()
  }

  if (authStatus === 'checking')
    return (
      <main className="auth-loading" aria-live="polite">
        <img
          className="auth-logo"
          src={`${import.meta.env.BASE_URL}hgs-apex-dark.svg`}
          alt="HGS Apex"
        />
        <span>{language === 'en' ? 'Checking your access…' : 'Verificando tu acceso…'}</span>
      </main>
    )
  if (authStatus !== 'signed-in' || !authUser)
    return <LoginScreen error={authError} language={language} onSubmit={signIn} />
  const isAdmin = authUser.accountType === 'admin'
  const nav = navigationFor(authUser.accountType, authUser.dealerRole)

  function commitNavigate(
    section: Section,
    dealerId?: string,
    options?: { preserveSearch?: boolean },
  ) {
    if (!nav.some((item) => item.name === section)) return
    if (section === 'Contactos') setContactFocus(null)
    if (section === 'Oportunidades') setOpportunityScope(null)
    if (section === 'Tareas') setTaskScope(null)
    if (section === 'Bandeja') {
      setInboxFocusId('')
      setInboxFocusDealerId(dealerId ?? '')
    }
    if (section === 'Configuración' && active !== 'Configuración') {
      setReturnSection(active)
      setConfigurationSection(isAdmin ? 'meta' : 'profile')
    }
    if (section !== active && !options?.preserveSearch) setSearch('')
    setActive(section)
  }

  function navigate(section: Section, dealerId?: string, options?: { preserveSearch?: boolean }) {
    if (section === active && ['SofIA', 'Automatizaciones', 'Configuración'].includes(section))
      return
    requestNavigation(() => commitNavigate(section, dealerId, options))
  }

  function openManagement(destination: ManagementDestination) {
    if (!nav.some((item) => item.name === destination.section)) return
    requestNavigation(() => {
      commitNavigate(destination.section)
      if (destination.section === 'Configuración')
        setConfigurationSection(destination.configurationSection)
    })
  }

  function openContactRecord(record: RecordLink) {
    setSearch('')
    setContactFocus(record)
    setActive('Contactos')
  }

  function openOpportunityRecord(record: RecordLink) {
    setSearch('')
    setOpportunityScope({
      dealerId: record.dealerId,
      opportunityId: record.id,
      label: record.label,
    })
    setActive('Oportunidades')
  }

  function openContactOpportunities(record: RecordLink) {
    setSearch('')
    setOpportunityScope({ dealerId: record.dealerId, contactId: record.id, label: record.label })
    setActive('Oportunidades')
  }

  function openRecordTasks(scope: RecordScope) {
    setSearch('')
    setTaskScope(scope)
    setActive('Tareas')
  }

  function openConversation(conversationId: string, dealerId: string) {
    setSearch('')
    setInboxFocusId(conversationId)
    setInboxFocusDealerId(dealerId)
    setActive('Bandeja')
  }

  function backFromConfiguration() {
    setSearch('')
    setActive(
      nav.some((item) => item.name === returnSection)
        ? returnSection
        : isAdmin
          ? 'Resumen'
          : 'Inicio',
    )
  }

  return (
    <AppShell
      user={authUser}
      active={active}
      configurationSection={configurationSection}
      onConfigurationSectionChange={(section) => {
        if (section !== configurationSection)
          requestNavigation(() => setConfigurationSection(section))
      }}
      onConfigurationBack={() => requestNavigation(backFromConfiguration)}
      navigation={nav}
      search={search}
      isAdmin={isAdmin}
      language={language}
      workspaceName={workspaceName}
      dealerRoles={dealerRoles}
      dealerRolesResolved={dealerRolesResolved}
      onNavigate={navigate}
      onSearch={setSearch}
      onSignOut={() => requestNavigation(() => void signOut())}
    >
      {isAdmin ? (
        active === 'Resumen' ? (
          <AdminOverview
            dealers={dealers}
            loading={adminLoading}
            error={adminError}
            onRetry={retryAdminLoad}
            onCreateDealer={() => setCreatingDealer(true)}
            onViewAll={() => {
              setSearch('')
              setDealerStatusFilter('Todos')
              setActive('Dealers')
            }}
            onSelectDealer={setSelectedDealer}
          />
        ) : active === 'Dealers' ? (
          <DealerDirectory
            key={JSON.stringify([dealerStatusFilter, search])}
            dealers={visibleDealers}
            total={dealers.length}
            loading={adminLoading}
            error={adminError}
            onRetry={retryAdminLoad}
            status={dealerStatusFilter}
            onStatusChange={setDealerStatusFilter}
            onCreateDealer={() => setCreatingDealer(true)}
            onSelectDealer={setSelectedDealer}
          />
        ) : active === 'Usuarios' ? (
          <AdminUserDirectory dealers={dealers} />
        ) : active === 'Actividad' ? (
          <AdminActivity dealers={dealers} />
        ) : active === 'Salud' ? (
          <AdminSystemHealth />
        ) : active === 'Controles' ? (
          <AdminControls />
        ) : active === 'Configuración' ? (
          <AdminGlobalConfiguration
            section={configurationSection}
            dealers={filterDealers(dealers, { status: 'Todos', query: search })}
            loading={adminLoading}
            error={adminError}
            search={search}
            onRetry={retryAdminLoad}
            onSelectDealer={setSelectedDealer}
          />
        ) : (
          <section className="module-preview">
            <span className="preview-icon">
              <Icon name={nav.find((item) => item.name === active)?.icon ?? 'home'} size={21} />
            </span>
            <p className="eyebrow">ADMINISTRACIÓN HGS CRM</p>
            <h1>{sectionTitles[active]}</h1>
            <p>Esta vista se habilitará al conectar los servicios de administración del backend.</p>
            <button className="secondary" onClick={() => setActive('Resumen')}>
              Volver al resumen
            </button>
          </section>
        )
      ) : active === 'Inicio' ? (
        <HomeDashboard
          search={search}
          onNavigate={navigate}
          onOpenConversation={openConversation}
        />
      ) : active === 'Bandeja' ? (
        <InboxView
          search={search}
          onSearch={setSearch}
          focusConversationId={inboxFocusId}
          focusDealerId={inboxFocusDealerId}
          onShowAll={() => {
            setInboxFocusId('')
            setInboxFocusDealerId('')
          }}
        />
      ) : active === 'Contactos' ? (
        <ContactsView
          key={contactFocus?.id ?? 'directory'}
          search={search}
          focus={contactFocus}
          onOpenOpportunity={openOpportunityRecord}
          onOpenOpportunities={openContactOpportunities}
          onOpenTasks={openRecordTasks}
          onOpenConversation={openConversation}
        />
      ) : active === 'Oportunidades' ? (
        <OpportunitiesView
          key={JSON.stringify(opportunityScope)}
          search={search}
          scope={opportunityScope}
          onClearScope={() => setOpportunityScope(null)}
          onOpenContact={openContactRecord}
          onOpenTasks={openRecordTasks}
        />
      ) : active === 'Inventario' ? (
        <InventoryView search={search} />
      ) : active === 'Tareas' ? (
        <TasksView
          key={JSON.stringify(taskScope)}
          search={search}
          scope={taskScope}
          onClearScope={() => setTaskScope(null)}
          onOpenContact={openContactRecord}
          onOpenOpportunity={openOpportunityRecord}
        />
      ) : active === 'Calendario' ? (
        <CalendarView search={search} />
      ) : active === 'Automatizaciones' ? (
        <AutomationWorkflowsView search={search} onOpenManagement={openManagement} />
      ) : active === 'SofIA' ? (
        <ConversationAgentsView
          language={language}
          search={search}
          onOpenManagement={openManagement}
          onOpenInbox={() => navigate('Bandeja')}
        />
      ) : active === 'Reportes' ? (
        <ReportsView />
      ) : active === 'Meta' ? (
        <MetaView onOpenConversation={openConversation} />
      ) : active === 'Configuración' ? (
        <DealerSettingsView
          onOpenManagement={openManagement}
          language={language}
          onLanguageChange={changeLanguage}
          section={
            ['preferences', 'meta', 'policies', 'tokens', 'ghl-backups'].includes(
              configurationSection,
            )
              ? (configurationSection as
                  'preferences' | 'meta' | 'policies' | 'tokens' | 'ghl-backups')
              : 'profile'
          }
        />
      ) : (
        <section className="module-preview">
          <span className="preview-icon">
            <Icon name={nav.find((item) => item.name === active)?.icon ?? 'home'} size={21} />
          </span>
          <p className="eyebrow">HGS CRM · PRIMERA ENTREGA</p>
          <h1>{sectionTitles[active]}</h1>
          <p>
            Esta sección se construirá por etapas, según los requerimientos de cada flujo y su
            contrato con el backend.
          </p>
          <button className="secondary" onClick={() => navigate('Inicio')}>
            Volver al inicio
          </button>
        </section>
      )}
      {isAdmin && creatingDealer && (
        <AdminDealerManager
          onClose={() => setCreatingDealer(false)}
          onCreate={(input: CreateDealerInput) =>
            appServices.dealers.createWithInvitation.execute(input)
          }
          onCreated={({ dealer }) => {
            setDealers((items) => [dealer, ...items])
            retryAdminLoad()
          }}
        />
      )}
      {isAdmin && selectedDealer && (
        <DealerDetails
          dealer={selectedDealer}
          onClose={() => setSelectedDealer(null)}
          onInviteMember={(displayName, email) =>
            appServices.dealers.inviteMember.execute({
              dealerId: selectedDealer.id,
              displayName,
              email,
            })
          }
          onInvited={() => {
            setSelectedDealer((dealer) =>
              dealer ? { ...dealer, pendingInvitations: dealer.pendingInvitations + 1 } : dealer,
            )
            retryAdminLoad()
          }}
          onRename={async (name) => {
            await appServices.dealers.rename.execute(selectedDealer.id, name)
            const updated = {
              ...selectedDealer,
              name,
              initials:
                name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0]?.toUpperCase())
                  .join('') || 'BD',
            }
            setDealers((items) =>
              items.map((dealer) => (dealer.id === updated.id ? updated : dealer)),
            )
            setSelectedDealer(updated)
          }}
          onDelete={async (dealerId) => {
            await appServices.dealers.delete.execute(dealerId)
            setDealers((items) => items.filter((dealer) => dealer.id !== dealerId))
            setSelectedDealer(null)
          }}
        />
      )}
    </AppShell>
  )
}

export default function App() {
  return (
    <WorkspaceNavigationProvider>
      <AppContent />
    </WorkspaceNavigationProvider>
  )
}
