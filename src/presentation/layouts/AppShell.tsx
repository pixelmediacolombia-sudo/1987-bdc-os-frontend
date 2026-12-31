import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { AuthUser } from '../../domain/auth/auth-user'
import Icon from '../components/Icon'
import type { ConfigurationSection, NavigationItem, Section } from '../app/navigation'
import NotificationCenter from '../components/NotificationCenter'
import { sectionLabel, shellText, type Language } from '../i18n/strings'
import { useLocalizedRenderedDom } from '../i18n/localize-rendered-dom'
import { useModalAccessibility } from '../components/useModalAccessibility'
import './app-accessibility.css'

type AppShellProps = {
  user: AuthUser
  active: Section
  configurationSection: ConfigurationSection
  onConfigurationSectionChange: (section: ConfigurationSection) => void
  onConfigurationBack: () => void
  navigation: NavigationItem[]
  search: string
  isAdmin: boolean
  language: Language
  workspaceName?: string
  dealerRoles: Array<'manager' | 'advisor'>
  dealerRolesResolved: boolean
  children: ReactNode
  onNavigate: (section: Section) => void
  onSearch: (value: string) => void
  onSignOut: () => void
}

export default function AppShell({
  user,
  active,
  configurationSection,
  onConfigurationSectionChange,
  onConfigurationBack,
  navigation,
  search,
  isAdmin,
  language,
  workspaceName,
  dealerRoles,
  dealerRolesResolved,
  children,
  onNavigate,
  onSearch,
  onSignOut,
}: AppShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const [compactNavigation, setCompactNavigation] = useState(() => window.innerWidth <= 900)
  const shellRef = useRef<HTMLDivElement>(null)
  useModalAccessibility(shellRef)
  useEffect(() => {
    const resize = () => {
      const compact = window.innerWidth <= 900
      setCompactNavigation(compact)
      if (!compact) setMobileNavOpen(false)
    }
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  useEffect(() => {
    // The visual viewport also shrinks when an on-screen keyboard is opened.
    const viewport = window.visualViewport
    const resize = () =>
      shellRef.current?.style.setProperty(
        '--app-viewport-height',
        `${viewport?.height ?? window.innerHeight}px`,
      )
    resize()
    viewport?.addEventListener('resize', resize)
    window.addEventListener('resize', resize)
    return () => {
      viewport?.removeEventListener('resize', resize)
      window.removeEventListener('resize', resize)
    }
  }, [])
  const searchRef = useRef<HTMLInputElement>(null)
  const navigationRef = useRef<HTMLElement>(null)
  const shortcutLabel =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform)
      ? '⌘ K'
      : 'Ctrl K'
  useEffect(() => {
    const focusSearch = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'k' || (!event.ctrlKey && !event.metaKey) || event.altKey)
        return
      event.preventDefault()
      searchRef.current?.focus()
    }
    window.addEventListener('keydown', focusSearch)
    return () => window.removeEventListener('keydown', focusSearch)
  }, [])
  const text = shellText(language)
  const contentRef = useLocalizedRenderedDom(language)
  useLayoutEffect(() => {
    if (contentRef.current) contentRef.current.scrollTop = 0
  }, [active, configurationSection, contentRef])
  const groupLabel = (group: string) =>
    group === 'Trabajo'
      ? text.work
      : group === 'Gestión'
        ? text.management
        : group === 'Administración'
          ? text.administration
          : group === 'Plataforma'
            ? text.platform
            : group
  const searchPlaceholder = isAdmin
    ? text.globalSearch
    : active === 'Bandeja'
      ? text.conversationsSearch
      : active === 'Contactos'
        ? text.contactsSearch
        : text.search
  const inConfiguration = active === 'Configuración'
  const workspaceLabel = isAdmin ? 'HGS Apex' : workspaceName || text.workspace
  const workspaceInitials = isAdmin
    ? 'HGS'
    : workspaceName
        ?.trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase())
        .join('') || 'BD'
  const profileRole = isAdmin
    ? text.globalAdmin
    : !dealerRolesResolved
      ? text.dealerUser
      : dealerRoles[0] === 'advisor'
        ? text.dealerAdvisor
        : dealerRoles[0] === 'manager'
          ? text.dealerManager
          : user.dealerRole === 'advisor'
            ? text.dealerAdvisor
            : user.dealerRole === 'manager'
              ? text.dealerManager
              : text.dealerUser
  const configurationItems: {
    id: ConfigurationSection
    label: string
    icon: 'settings' | 'users' | 'clock' | 'checklist' | 'mail-check'
  }[] = isAdmin
    ? [
        { id: 'meta', label: 'Meta API', icon: 'settings' },
        { id: 'dealers', label: language === 'en' ? 'Dealers' : 'Dealers', icon: 'users' },
      ]
    : [
        {
          id: 'profile',
          label: language === 'en' ? 'Business profile' : 'Perfil comercial',
          icon: 'users',
        },
        {
          id: 'preferences',
          label: language === 'en' ? 'Regional preferences' : 'Preferencias regionales',
          icon: 'clock',
        },
        {
          id: 'policies',
          label: language === 'en' ? 'Dealer policies' : 'Políticas del dealer',
          icon: 'checklist',
        },
        {
          id: 'meta',
          label: language === 'en' ? 'Meta connection' : 'Conexión con Meta',
          icon: 'settings',
        },
        {
          id: 'ghl-backups',
          label: language === 'en' ? 'GHL backups' : 'Respaldo GHL',
          icon: 'checklist',
        },
        {
          id: 'tokens',
          label: language === 'en' ? 'API integration' : 'Integración API',
          icon: 'mail-check',
        },
      ]

  useLayoutEffect(() => {
    const menu = navigationRef.current
    if (!menu || compactNavigation) return
    const update = () => {
      const item = menu.querySelector<HTMLElement>('[aria-current="page"]')
      if (!item) return
      const menuBounds = menu.getBoundingClientRect()
      const itemBounds = item.getBoundingClientRect()
      const position = itemBounds.left - menuBounds.left + menu.scrollLeft
      menu.style.setProperty('--apex-active-x', `${position}px`)
      menu.style.setProperty('--apex-active-width', `${itemBounds.width}px`)
      if (itemBounds.left < menuBounds.left || itemBounds.right > menuBounds.right) {
        menu.scrollTo({
          left: position - (menu.clientWidth - itemBounds.width) / 2,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
        })
      }
    }
    update()
    const scrollMenu = (event: WheelEvent) => {
      if (
        event.ctrlKey ||
        menu.scrollWidth <= menu.clientWidth ||
        Math.abs(event.deltaX) >= Math.abs(event.deltaY)
      )
        return
      event.preventDefault()
      const distance = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY
      menu.scrollLeft += distance
    }
    menu.addEventListener('wheel', scrollMenu, { passive: false })
    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(update)
    observer?.observe(menu)
    window.addEventListener('resize', update)
    return () => {
      observer?.disconnect()
      menu.removeEventListener('wheel', scrollMenu)
      window.removeEventListener('resize', update)
    }
  }, [active, language, inConfiguration, compactNavigation, workspaceLabel])

  function navigate(section: Section) {
    if (section !== active) onSearch('')
    onNavigate(section)
    setMobileNavOpen(false)
  }

  return (
    <div
      ref={shellRef}
      className={`app-shell app-shell--top-navigation ${active === 'Inicio' ? 'app-shell--home' : ''}`}
    >
      <a
        className="app-skip-link"
        href="#workspace-content"
        onClick={() => contentRef.current?.focus()}
      >
        {language === 'en' ? 'Skip to content' : 'Saltar al contenido'}
      </a>
      {mobileNavOpen && (
        <button
          className="scrim"
          data-modal-backdrop
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside
        id="workspace-navigation"
        inert={compactNavigation && !mobileNavOpen}
        role={compactNavigation && mobileNavOpen ? 'dialog' : undefined}
        aria-modal={compactNavigation && mobileNavOpen ? true : undefined}
        aria-label={
          compactNavigation && mobileNavOpen
            ? language === 'en'
              ? 'Main navigation'
              : 'Navegación principal'
            : undefined
        }
        className={`sidebar ${mobileNavOpen ? 'sidebar--open' : ''}`}
      >
        <button
          className="mobile-nav-close"
          aria-label={language === 'en' ? 'Close navigation' : 'Cerrar navegación'}
          onClick={() => setMobileNavOpen(false)}
        >
          <Icon name="close" />
        </button>
        <a
          href="#inicio"
          className="brand"
          onClick={(event) => {
            event.preventDefault()
            navigate(isAdmin ? 'Resumen' : 'Inicio')
          }}
          aria-label="HGS Apex, inicio"
        >
          <img src={`${import.meta.env.BASE_URL}hgs-apex-light.svg`} alt="HGS Apex" />
        </a>
        <div className="workspace" title={workspaceLabel}>
          <span className="workspace-mark">{workspaceInitials}</span>
          <span>
            <strong>{workspaceLabel}</strong>
            <small>{isAdmin ? text.administration : text.workspace}</small>
          </span>
        </div>
        {inConfiguration ? (
          <div className="configuration-sidebar">
            <button
              type="button"
              className="configuration-back"
              onClick={() => {
                onConfigurationBack()
                setMobileNavOpen(false)
              }}
            >
              <Icon name="arrow-left" size={17} />
              <span>
                <strong>{language === 'en' ? 'Back' : 'Atrás'}</strong>
                <small>{language === 'en' ? 'Main menu' : 'Menú principal'}</small>
              </span>
            </button>
            <nav
              aria-label={language === 'en' ? 'Settings sections' : 'Secciones de configuración'}
            >
              <p>{language === 'en' ? 'SETTINGS' : 'CONFIGURACIÓN'}</p>
              {configurationItems.map((item) => (
                <button
                  key={item.id}
                  className={`configuration-nav-item ${configurationSection === item.id ? 'is-active' : ''}`}
                  aria-current={configurationSection === item.id ? 'page' : undefined}
                  onClick={() => {
                    onConfigurationSectionChange(item.id)
                    setMobileNavOpen(false)
                  }}
                >
                  <Icon name={item.icon} size={17} />
                  <span>{item.label}</span>
                  <Icon name="arrow" size={13} />
                </button>
              ))}
            </nav>
          </div>
        ) : (
          <nav
            ref={navigationRef}
            className="apex-primary-navigation"
            aria-label={language === 'en' ? 'Main navigation' : 'Navegación principal'}
          >
            {[...new Set(navigation.map((item) => item.group))].map((group) => (
              <div className="nav-group" key={group}>
                <p>{groupLabel(group)}</p>
                {navigation
                  .filter((item) => item.group === group)
                  .map((item) => (
                    <button
                      key={item.name}
                      className={`nav-item ${active === item.name ? 'is-active' : ''}`}
                      aria-current={active === item.name ? 'page' : undefined}
                      onClick={() => navigate(item.name)}
                    >
                      <Icon name={item.icon} />
                      <span>{sectionLabel(item.name, language)}</span>
                    </button>
                  ))}
              </div>
            ))}
            <span className="apex-nav-indicator" aria-hidden="true" />
          </nav>
        )}
        <div className="sidebar-bottom">
          <div className="team-line">
            <span className="team-faces">
              <Icon name="users" size={18} />
            </span>
            <span>
              <strong>
                {isAdmin
                  ? 'Operación HGS Apex'
                  : language === 'en'
                    ? 'Sales team'
                    : 'Equipo comercial'}
              </strong>
              <small>
                {isAdmin
                  ? language === 'en'
                    ? 'All dealers'
                    : 'Todos los dealers'
                  : text.workspace}
              </small>
            </span>
            <Icon name="dots" size={16} />
          </div>
          <button
            className="profile"
            onClick={onSignOut}
            aria-label={language === 'en' ? 'Sign out' : 'Cerrar sesión'}
            title={`${user.displayName} · ${profileRole} · ${text.signOut}`}
          >
            <span>
              <strong>{user.displayName}</strong>
              <small>{profileRole}</small>
            </span>
            <span className="logout-label">{text.signOut}</span>
          </button>
        </div>
      </aside>
      <div className="main-column">
        <header className="topbar">
          <button
            className="mobile-menu"
            aria-controls="workspace-navigation"
            aria-expanded={mobileNavOpen}
            aria-label={language === 'en' ? 'Open navigation' : 'Abrir navegación'}
            onClick={() => setMobileNavOpen(true)}
          >
            <Icon name="menu" />
          </button>
          <a
            className="mobile-apex-brand"
            href="#inicio"
            aria-label="HGS Apex, inicio"
            onClick={(event) => {
              event.preventDefault()
              navigate(isAdmin ? 'Resumen' : 'Inicio')
            }}
          >
            <img src={`${import.meta.env.BASE_URL}hgs-apex-light.svg`} alt="HGS Apex" />
          </a>
          <div className="breadcrumb">
            <span>{isAdmin ? text.administration : text.workspace}</span>
            <i>/</i>
            <strong>{sectionLabel(active, language)}</strong>
          </div>
          <label className="search">
            <Icon name="search" size={16} />
            <input
              ref={searchRef}
              value={search}
              onChange={(event) => onSearch(event.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              aria-keyshortcuts="Control+K Meta+K"
            />
            <kbd>{shortcutLabel}</kbd>
          </label>
          <NotificationCenter key={user.id} recipientId={user.id} />
        </header>
        <main
          id="workspace-content"
          ref={contentRef}
          tabIndex={-1}
          className={`content ${active === 'Inicio' ? 'content--home' : ''}`}
        >
          {children}
        </main>
      </div>
    </div>
  )
}
