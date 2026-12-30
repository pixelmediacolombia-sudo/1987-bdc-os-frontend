import { useEffect, useState } from 'react'
import type { NotificationRecord } from '../../domain/notification/notification'
import { notificationKey } from './useNotifications'

export default function NotificationToast({
  notification,
  en,
  onOpen,
  onDismiss,
}: {
  notification: NotificationRecord
  en: boolean
  onOpen: () => void
  onDismiss: (key: string) => void
}) {
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden')
  const key = notificationKey(notification)
  useEffect(() => {
    const updateVisibility = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', updateVisibility)
    return () => document.removeEventListener('visibilitychange', updateVisibility)
  }, [])
  useEffect(() => {
    if (hovered || focused || !visible) return
    const timer = window.setTimeout(() => onDismiss(key), 8000)
    return () => window.clearTimeout(timer)
  }, [key, hovered, focused, visible, onDismiss])
  return (
    <section
      className="notification-toast"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false)
      }}
    >
      <div className="notification-toast-content">
        <span className="notification-toast-label">{en ? 'Notification' : 'Notificación'}</span>
        <strong translate="no">{notification.title}</strong>
        <p translate="no">{notification.body}</p>
        <small translate="no">{notification.dealerName}</small>
        <button type="button" className="notification-toast-open" onClick={onOpen}>
          {en ? 'View notifications' : 'Ver notificaciones'} <span aria-hidden="true">→</span>
        </button>
      </div>
      <button
        type="button"
        className="notification-toast-dismiss"
        aria-label={en ? 'Dismiss notification' : 'Descartar aviso'}
        onClick={() => onDismiss(key)}
      >
        ×
      </button>
    </section>
  )
}
