const prefix = 'hgs:notification-toasts:'
const limit = 500

export function notificationToastHistory(recipientId: string): Set<string> {
  if (!recipientId) return new Set()
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(prefix + recipientId) ?? '[]')
    return new Set(
      Array.isArray(stored)
        ? stored.filter((value): value is string => typeof value === 'string').slice(-limit)
        : [],
    )
  } catch {
    return new Set()
  }
}

export function rememberNotificationToasts(recipientId: string, keys: Set<string>): void {
  if (!recipientId) return
  try {
    // Store identifiers only, scoped to the recipient. Notice text stays on the server.
    localStorage.setItem(prefix + recipientId, JSON.stringify([...keys].slice(-limit)))
  } catch {
    // In-memory deduplication still works if browser storage is unavailable.
  }
}
