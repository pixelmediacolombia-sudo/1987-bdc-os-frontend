import { useCallback, useEffect, useRef, useState } from 'react'
import { appServices } from '../../core/container'
import type { NotificationRecord } from '../../domain/notification/notification'
import { uiLocale } from '../i18n/ui-locale'

export const notificationKey = (notice: NotificationRecord) => `${notice.dealerId}:${notice.id}`

export function useNotifications() {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [toasts, setToasts] = useState<NotificationRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const alive = useRef(false)
  const opened = useRef(false)
  const snapshot = useRef<NotificationRecord[]>([])
  const initialized = useRef(false)
  const seen = useRef(new Set<string>())
  const pendingReads = useRef(new Map<string, string>())
  const confirmedReads = useRef(new Map<string, string>())
  const generation = useRef(0)
  const updateList = useCallback(
    (transform: (current: NotificationRecord[]) => NotificationRecord[]) => {
      snapshot.current = transform(snapshot.current)
      if (alive.current) setNotifications(snapshot.current)
    },
    [],
  )

  const markRead = useCallback(
    async (records: NotificationRecord[]) => {
      const unread = records.filter(
        (item) =>
          !item.readAt &&
          !pendingReads.current.has(notificationKey(item)) &&
          !confirmedReads.current.has(notificationKey(item)),
      )
      if (!unread.length || !alive.current) return
      const readAt = new Date().toISOString()
      unread.forEach((item) => pendingReads.current.set(notificationKey(item), readAt))
      updateList((current) =>
        current.map((item) =>
          pendingReads.current.has(notificationKey(item))
            ? { ...item, readAt: pendingReads.current.get(notificationKey(item))! }
            : item,
        ),
      )
      let index = 0
      // Bound writes while marking the loaded panel; deduplicate concurrent polls.
      await Promise.all(
        Array.from({ length: Math.min(4, unread.length) }, async () => {
          while (index < unread.length && alive.current) {
            const item = unread[index++]!,
              key = notificationKey(item)
            try {
              await appServices.notifications.markRead(item)
              confirmedReads.current.set(key, readAt)
            } catch (cause) {
              updateList((current) =>
                current.map((notice) =>
                  notificationKey(notice) === key && !confirmedReads.current.has(key)
                    ? { ...notice, readAt: null }
                    : notice,
                ),
              )
              if (alive.current)
                setError(
                  cause instanceof Error
                    ? cause.message
                    : uiLocale() === 'en-US'
                      ? 'Could not mark the notification as read.'
                      : 'No pudimos marcar el aviso como leído.',
                )
            } finally {
              pendingReads.current.delete(key)
            }
          }
        }),
      )
    },
    [updateList],
  )

  const load = useCallback(async () => {
    const request = ++generation.current
    setLoading(true)
    setError('')
    try {
      const records = await appServices.notifications.list()
      if (!alive.current || request !== generation.current) return
      const normalized = records.map((item) => {
        const readAt =
          item.readAt ||
          confirmedReads.current.get(notificationKey(item)) ||
          pendingReads.current.get(notificationKey(item))
        return readAt ? { ...item, readAt } : item
      })
      const fresh = normalized.filter(
        (item) => !item.readAt && !seen.current.has(notificationKey(item)),
      )
      normalized.forEach((item) => seen.current.add(notificationKey(item)))
      // History establishes the baseline; only arriving notices produce toasts.
      if (initialized.current && !opened.current && fresh.length) {
        setToasts((current) =>
          [
            ...fresh,
            ...current.filter(
              (item) => !fresh.some((next) => notificationKey(next) === notificationKey(item)),
            ),
          ].slice(0, 3),
        )
      }
      initialized.current = true
      updateList(() => normalized)
      if (opened.current) void markRead(normalized)
    } catch (cause) {
      if (alive.current && request === generation.current)
        setError(
          cause instanceof Error
            ? cause.message
            : uiLocale() === 'en-US'
              ? 'Could not load your notifications.'
              : 'No pudimos cargar tus notificaciones.',
        )
    } finally {
      if (alive.current && request === generation.current) setLoading(false)
    }
  }, [markRead, updateList])

  useEffect(() => {
    alive.current = true
    void load()
    const refresh = () => {
      if (document.visibilityState !== 'hidden') void load()
    }
    const timer = window.setInterval(refresh, 15_000)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      alive.current = false
      generation.current++
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [load])

  const show = useCallback(() => {
    opened.current = true
    setOpen(true)
    setToasts([])
    void markRead(snapshot.current)
    void load()
  }, [load, markRead])
  const close = useCallback(() => {
    opened.current = false
    setOpen(false)
  }, [])
  const dismissToast = useCallback(
    (key: string) =>
      setToasts((current) => current.filter((item) => notificationKey(item) !== key)),
    [],
  )
  return { open, notifications, toasts, loading, error, show, close, load, markRead, dismissToast }
}
