import { useEffect, useRef } from 'react'
import { uiLocale } from '../i18n/ui-locale'
import { notificationKey, useNotifications } from './useNotifications'
import NotificationToast from './NotificationToast'
import './notification-toasts.css'

function formatDate(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(uiLocale(), { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function NotificationCenter({ recipientId = '' }: { recipientId?: string }) {
  const { open, notifications, toasts, loading, error, show, close, load, markRead, dismissToast } =
    useNotifications(recipientId)
  const en = uiLocale() === 'en-US'
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const unreadCount = notifications.filter((item) => !item.readAt).length
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        close()
        triggerRef.current?.focus()
      }
    }
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !panelRef.current?.contains(event.target)) close()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', onPointer)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', onPointer)
    }
  }, [open, close])

  function closePanel() {
    close()
    triggerRef.current?.focus()
  }

  return (
    <>
      <div className="notification-center" ref={panelRef}>
        <button
          ref={triggerRef}
          className="notification-trigger"
          type="button"
          aria-label={
            unreadCount
              ? en
                ? `Notifications, ${unreadCount} unread`
                : `Notificaciones, ${unreadCount} sin leer`
              : en
                ? 'Notifications'
                : 'Notificaciones'
          }
          aria-expanded={open}
          aria-controls="notification-popover"
          onClick={() => {
            if (open) close()
            else show()
          }}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" />
          </svg>
          {unreadCount > 0 && (
            <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>
          )}
        </button>
        {open && (
          <div
            id="notification-popover"
            className="notification-popover"
            role="dialog"
            aria-label={en ? 'Notifications' : 'Notificaciones'}
            aria-busy={loading}
          >
            <header>
              <div>
                <strong>{en ? 'Notifications' : 'Notificaciones'}</strong>
                <span>
                  {unreadCount
                    ? en
                      ? `${unreadCount} unread`
                      : `${unreadCount} sin leer`
                    : en
                      ? 'All caught up'
                      : 'Todo al día'}
                </span>
              </div>
              <button
                type="button"
                aria-label={en ? 'Close notifications' : 'Cerrar notificaciones'}
                onClick={closePanel}
              >
                ×
              </button>
            </header>
            {error && (
              <p className="notification-error" role="alert">
                {error}
                <button type="button" onClick={() => void load()}>
                  {en ? 'Retry' : 'Reintentar'}
                </button>
              </p>
            )}
            {loading && notifications.length === 0 ? (
              <p className="notification-state" role="status">
                {en ? 'Loading notifications…' : 'Cargando avisos…'}
              </p>
            ) : notifications.length === 0 ? (
              <p className="notification-state">
                {en ? 'You have no notifications yet.' : 'Todavía no tienes notificaciones.'}
              </p>
            ) : (
              <ul>
                {notifications.map((item) => (
                  <li key={notificationKey(item)} className={item.readAt ? '' : 'is-unread'}>
                    <button
                      type="button"
                      onClick={() => void markRead([item])}
                      aria-label={`${item.readAt ? (en ? 'Read' : 'Leída') : en ? 'Mark read' : 'Marcar como leída'}: ${item.title}`}
                    >
                      <span className="notification-item-heading">
                        <strong translate="no">{item.title}</strong>
                        {!item.readAt && <i aria-label={en ? 'Unread' : 'Sin leer'} />}
                      </span>
                      <span translate="no">{item.body}</span>
                      <small>
                        <span translate="no">{item.dealerName}</span> · {formatDate(item.createdAt)}
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <div className="notification-toasts" aria-label={en ? 'New notifications' : 'Avisos nuevos'}>
        {toasts.map((item) => (
          <NotificationToast
            key={notificationKey(item)}
            notification={item}
            en={en}
            onOpen={() => {
              show()
              triggerRef.current?.focus()
            }}
            onDismiss={dismissToast}
          />
        ))}
      </div>
    </>
  )
}
