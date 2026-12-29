import type { ConfigurationSection, Section } from '../app/navigation'
import type { Language } from '../i18n/strings'
import './dealer-management-links.css'

export type ManagementDestination =
  | { section: 'SofIA' | 'Automatizaciones' }
  | { section: 'Configuración'; configurationSection: ConfigurationSection }

export default function DealerManagementLinks({
  active,
  onOpen,
  language = 'es',
}: {
  active: Section
  onOpen?: (destination: ManagementDestination) => void
  language?: Language
}) {
  if (!onOpen) return null
  const links: Array<{ label: string; destination: ManagementDestination }> = [
    { label: 'SofIA', destination: { section: 'SofIA' } },
    {
      label: language === 'en' ? 'Automations' : 'Automatizaciones',
      destination: { section: 'Automatizaciones' },
    },
    {
      label: language === 'en' ? 'Dealer policies' : 'Políticas del dealer',
      destination: { section: 'Configuración', configurationSection: 'policies' },
    },
  ]
  return (
    <nav
      className="dealer-management-links"
      aria-label={language === 'en' ? 'Dealer tools' : 'Herramientas del dealer'}
    >
      <span>{language === 'en' ? 'Connected tools' : 'Herramientas vinculadas'}</span>
      {links
        .filter((link) => link.destination.section !== active)
        .map((link) => (
          <button
            key={link.destination.section}
            className="secondary"
            onClick={() => onOpen(link.destination)}
          >
            {link.label}
          </button>
        ))}
    </nav>
  )
}
