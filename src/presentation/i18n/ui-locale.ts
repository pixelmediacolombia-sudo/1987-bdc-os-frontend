export function uiLocale(): 'es-CO' | 'en-US' {
  return typeof document !== 'undefined' && document.documentElement.lang === 'en'
    ? 'en-US'
    : 'es-CO'
}
