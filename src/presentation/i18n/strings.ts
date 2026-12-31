import type { Section } from '../app/navigation'

export type Language = 'es' | 'en'

const sectionLabels: Record<Language, Partial<Record<Section, string>>> = {
  es: { Calendario: 'Visitas', Reportes: 'Resultados' },
  en: {
    Resumen: 'Overview',
    Dealers: 'Dealers',
    Usuarios: 'Users',
    Actividad: 'Activity',
    Salud: 'Health',
    Controles: 'Controls',
    Inicio: 'Home',
    Bandeja: 'Inbox',
    Contactos: 'Contacts',
    Oportunidades: 'Opportunities',
    Inventario: 'Inventory',
    Tareas: 'Tasks',
    Automatizaciones: 'Automations',
    SofIA: 'SofIA',
    Calendario: 'Visits',
    Reportes: 'Results',
    Configuración: 'Settings',
  },
}

export function sectionLabel(section: Section, language: Language): string {
  return sectionLabels[language][section] ?? section
}

const shellStrings = {
  es: {
    work: 'Trabajo',
    management: 'Gestión',
    administration: 'Administración',
    platform: 'Plataforma',
    workspace: 'Espacio de trabajo',
    search: 'Buscar en el CRM',
    globalSearch: 'Buscar dealer o ID',
    conversationsSearch: 'Buscar conversaciones',
    contactsSearch: 'Buscar contactos',
    signOut: 'Cerrar sesión',
    globalAdmin: 'Administrador global',
    dealerUser: 'Usuario de dealer',
    dealerManager: 'Gestor del dealer',
    dealerAdvisor: 'Asesor',
  },
  en: {
    work: 'Work',
    management: 'Management',
    administration: 'Administration',
    platform: 'Platform',
    workspace: 'Workspace',
    search: 'Search CRM',
    globalSearch: 'Search dealers or ID',
    conversationsSearch: 'Search conversations',
    contactsSearch: 'Search contacts',
    signOut: 'Sign out',
    globalAdmin: 'Global administrator',
    dealerUser: 'Dealer user',
    dealerManager: 'Dealer manager',
    dealerAdvisor: 'Advisor',
  },
} as const

export function shellText(language: Language) {
  return shellStrings[language]
}
