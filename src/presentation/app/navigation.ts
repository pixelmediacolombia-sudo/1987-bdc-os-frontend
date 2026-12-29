import type { AccountType } from '../../domain/auth/auth-user'

export type Section =
  | 'Resumen'
  | 'Dealers'
  | 'Usuarios'
  | 'Actividad'
  | 'Salud'
  | 'Controles'
  | 'Inicio'
  | 'Bandeja'
  | 'Contactos'
  | 'Oportunidades'
  | 'Inventario'
  | 'Tareas'
  | 'Automatizaciones'
  | 'SofIA'
  | 'Calendario'
  | 'Reportes'
  | 'Meta'
  | 'Configuración'
export type ConfigurationSection =
  'meta' | 'dealers' | 'profile' | 'preferences' | 'policies' | 'tokens' | 'ghl-backups'

export type IconName =
  | 'home'
  | 'inbox'
  | 'users'
  | 'pipeline'
  | 'target'
  | 'workflow'
  | 'calendar'
  | 'chart'
  | 'heart-pulse'
  | 'settings'
  | 'search'
  | 'plus'
  | 'arrow'
  | 'arrow-left'
  | 'clock'
  | 'phone'
  | 'mail'
  | 'dots'
  | 'chevron'
  | 'close'
  | 'menu'
  | 'spark'
  | 'checklist'
  | 'zap'
  | 'git-branch'
  | 'route'
  | 'message-search'
  | 'brain'
  | 'trending-up'
  | 'user-round'
  | 'calendar-check'
  | 'tags'
  | 'contact-edit'
  | 'list-check'
  | 'message-user'
  | 'message-rotate'
  | 'mail-check'
  | 'bell'
  | 'message-send'
  | 'stop-circle'
  | 'folder'
  | 'paperclip'
  | 'car'

export type NavigationItem = { name: Section; icon: IconName; group: string }

const dealerNavigation: NavigationItem[] = [
  { name: 'Inicio', icon: 'home', group: 'Trabajo' },
  { name: 'Bandeja', icon: 'inbox', group: 'Trabajo' },
  { name: 'Contactos', icon: 'users', group: 'Trabajo' },
  { name: 'Oportunidades', icon: 'target', group: 'Gestión' },
  { name: 'Inventario', icon: 'folder', group: 'Gestión' },
  { name: 'Tareas', icon: 'checklist', group: 'Gestión' },
  { name: 'Automatizaciones', icon: 'workflow', group: 'Gestión' },
  { name: 'SofIA', icon: 'brain', group: 'Gestión' },
  { name: 'Calendario', icon: 'calendar', group: 'Gestión' },
  { name: 'Reportes', icon: 'chart', group: 'Gestión' },
  { name: 'Meta', icon: 'route', group: 'Gestión' },
  { name: 'Configuración', icon: 'settings', group: 'Gestión' },
]

const adminNavigation: NavigationItem[] = [
  { name: 'Resumen', icon: 'home', group: 'Administración' },
  { name: 'Dealers', icon: 'users', group: 'Administración' },
  { name: 'Usuarios', icon: 'users', group: 'Plataforma' },
  { name: 'Actividad', icon: 'clock', group: 'Plataforma' },
  { name: 'Salud', icon: 'heart-pulse', group: 'Plataforma' },
  { name: 'Controles', icon: 'chart', group: 'Plataforma' },
  { name: 'Configuración', icon: 'settings', group: 'Plataforma' },
]

export const sectionTitles: Record<Section, string> = {
  Resumen: 'Administración de dealers',
  Dealers: 'Directorio de dealers',
  Usuarios: 'Usuarios de la plataforma',
  Actividad: 'Actividad de la plataforma',
  Salud: 'Salud del sistema',
  Controles: 'Controles y alertas',
  Inicio: 'Resumen de hoy',
  Bandeja: 'Bandeja',
  Contactos: 'Contactos',
  Oportunidades: 'Oportunidades',
  Inventario: 'Inventario',
  Tareas: 'Tareas',
  Automatizaciones: 'Automatizaciones',
  SofIA: 'SofIA',
  Calendario: 'Visitas',
  Reportes: 'Resultados',
  Meta: 'Meta',
  Configuración: 'Configuración',
}

export function navigationFor(
  accountType: AccountType,
  dealerRole?: 'manager' | 'advisor',
): NavigationItem[] {
  return accountType === 'admin'
    ? adminNavigation
    : dealerRole === 'advisor'
      ? dealerNavigation.filter(
          (item) =>
            !['Automatizaciones', 'SofIA', 'Configuración', 'Reportes', 'Meta'].includes(item.name),
        )
      : dealerNavigation
}
