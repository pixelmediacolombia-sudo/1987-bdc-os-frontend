import { uiLocale } from '../../i18n/ui-locale'

export function reportTimestamp(value: string | undefined, timeZone: string): string {
  if (!value || !Number.isFinite(Date.parse(value))) return 'Pendiente de fuente'
  try {
    return new Intl.DateTimeFormat(uiLocale(), {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone,
    }).format(new Date(value))
  } catch {
    return 'Pendiente de fuente'
  }
}
