import { useEffect, useRef, useState } from 'react'
import { appServices } from '../../core/container'
import type { NotificationRecord } from '../../domain/notification/notification'

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export default function NotificationCenter() {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const triggerRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const unreadCount = notifications.filter((notification) => !notification.readAt).length

  async function loadNotifications() {
    setLoading(true)
    setError('')
    try { setNotifications(await appServices.notifications.list()) }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'No pudimos cargar tus notificaciones.') }
    finally { setLoading(false) }
  }

  useEffect(() => {
    void loadNotifications()
    const timer = window.setInterval(() => { void loadNotifications() }, 60_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); triggerRef.current?.focus() }
    }
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !panelRef.current?.contains(event.target) && !triggerRef.current?.contains(event.target)) setOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => { window.removeEventListener('keydown', onKeyDown); window.removeEventListener('pointerdown', onPointerDown) }
  }, [open])

  async function markRead(notification: NotificationRecord) {
    if (notification.readAt) return
    try {
      await appServices.notifications.markRead(notification)
      setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item))
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No pudimos marcar el aviso como leído.') }
  }

  return <div className="notification-center" ref={panelRef}>
    <button ref={triggerRef} className="notification-trigger" type="button" aria-label={unreadCount ? `Notificaciones, ${unreadCount} sin leer` : 'Notificaciones'} aria-expanded={open} aria-controls="notification-popover" onClick={() => { setOpen((value) => !value); if (!open) void loadNotifications() }}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></svg>
      {unreadCount > 0 && <span className="notification-count">{unreadCount > 99 ? '99+' : unreadCount}</span>}
    </button>
    {open && <div id="notification-popover" className="notification-popover" role="dialog" aria-label="Notificaciones" aria-busy={loading}>
      <header><div><strong>Notificaciones</strong><span>{unreadCount ? `${unreadCount} sin leer` : 'Todo al día'}</span></div><button type="button" aria-label="Cerrar notificaciones" onClick={() => setOpen(false)}>×</button></header>
      {error && <p className="notification-error" role="alert">{error}<button type="button" onClick={() => void loadNotifications()}>Reintentar</button></p>}
      {loading && notifications.length === 0 ? <p className="notification-state" role="status">Cargando avisos…</p> : notifications.length === 0 ? <p className="notification-state">Todavía no tienes notificaciones.</p> : <ul>{notifications.map((notification) => <li key={`${notification.dealerId}:${notification.id}`} className={notification.readAt ? '' : 'is-unread'}><button type="button" onClick={() => void markRead(notification)} aria-label={`${notification.readAt ? 'Leída' : 'Marcar como leída'}: ${notification.title}`}><span className="notification-item-heading"><strong>{notification.title}</strong>{!notification.readAt && <i aria-label="Sin leer" />}</span><span>{notification.body}</span><small>{notification.dealerName} · {formatDate(notification.createdAt)}</small></button></li>)}</ul>}
    </div>}
  </div>
}
