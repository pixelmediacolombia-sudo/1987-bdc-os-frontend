// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import NotificationCenter from './NotificationCenter'
import { appServices } from '../../core/container'

const fetchMock = vi.fn()
const response = (payload: unknown, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => payload,
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})
const notice = (id: string) => ({
  id,
  dealerId: 'dealer-1',
  dealerName: 'Dealer QA',
  title: `Aviso ${id}`,
  body: 'Texto original / English',
  createdAt: '2026-12-29T16:00:00Z',
  readAt: null,
})

describe('NotificationCenter', () => {
  it('shows pending notices on entry once per recipient and remembers them across remounts', async () => {
    vi.spyOn(appServices.notifications, 'list').mockResolvedValue([notice('pending')])
    const read = vi.spyOn(appServices.notifications, 'markRead').mockResolvedValue(undefined)
    const first = render(<NotificationCenter recipientId="manager" />)
    expect((await screen.findByRole('status')).textContent).toContain('Aviso pending')
    fireEvent.click(screen.getByRole('button', { name: 'Descartar aviso' }))
    first.unmount()
    const second = render(<NotificationCenter recipientId="manager" />)
    await screen.findByRole('button', { name: 'Notificaciones, 1 sin leer' })
    expect(screen.queryByRole('status')).toBeNull()
    expect(read).not.toHaveBeenCalled()
    second.unmount()
    render(<NotificationCenter recipientId="advisor" />)
    expect((await screen.findByRole('status')).textContent).toContain('Aviso pending')
    expect(localStorage.getItem('hgs:notification-toasts:manager')).not.toContain('Texto original')
  })

  it('does not consume an arriving notice while the document is hidden', async () => {
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    vi.spyOn(appServices.notifications, 'list').mockResolvedValue([notice('hidden')])
    render(<NotificationCenter recipientId="manager" />)
    await screen.findByRole('button', { name: 'Notificaciones, 1 sin leer' })
    expect(screen.queryByRole('status')).toBeNull()
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('visible')
    fireEvent(document, new Event('visibilitychange'))
    expect((await screen.findByRole('status')).textContent).toContain('Aviso hidden')
  })

  it('coalesces overlapping focus polls so a slow response can still produce a toast', async () => {
    let resolve!: (items: ReturnType<typeof notice>[]) => void
    const list = vi.spyOn(appServices.notifications, 'list').mockImplementation(
      () =>
        new Promise((done) => {
          resolve = done
        }),
    )
    render(<NotificationCenter />)
    await waitFor(() => expect(list).toHaveBeenCalledTimes(1))
    fireEvent.focus(window)
    fireEvent.focus(window)
    expect(list).toHaveBeenCalledTimes(1)
    resolve([notice('slow')])
    expect((await screen.findByRole('status')).textContent).toContain('Aviso slow')
  })

  it('marks a loaded dealer notification as read when the panel opens', async () => {
    const notification = {
      id: 'notice-1',
      dealerId: 'dealer-1',
      dealerName: 'Dealer Uno',
      title: 'Lead necesita atención',
      body: 'Revisa la nueva consulta.',
      createdAt: '2026-11-30T16:00:00.000Z',
      readAt: null,
    }
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/auth/notifications'))
        return Promise.resolve(response({ notifications: [notification] }))
      if (
        url.includes('/auth/notifications/notice-1/read?dealerId=dealer-1') &&
        init?.method === 'PATCH'
      )
        return Promise.resolve(
          response({ notification: { id: 'notice-1', readAt: '2026-11-30T16:01:00.000Z' } }),
        )
      return Promise.resolve(response({}, 404))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<NotificationCenter />)
    const trigger = screen.getByRole('button', { name: /Notificaciones/ })
    fireEvent.click(trigger)
    expect(await screen.findByText('Lead necesita atención')).toBeTruthy()
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/backend/auth/notifications/notice-1/read?dealerId=dealer-1',
        expect.objectContaining({ method: 'PATCH', credentials: 'include' }),
      ),
    )
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Notificaciones' }).getAttribute('aria-label'),
      ).toBe('Notificaciones'),
    )
  })

  it('clears the count for all loaded unread notices and skips already read items', async () => {
    vi.spyOn(appServices.notifications, 'list').mockResolvedValue([
      notice('one'),
      notice('two'),
      { ...notice('old'), readAt: '2026-12-29T15:00:00Z' },
    ])
    const read = vi.spyOn(appServices.notifications, 'markRead').mockResolvedValue(undefined)
    render(<NotificationCenter />)
    fireEvent.click(await screen.findByRole('button', { name: 'Notificaciones, 2 sin leer' }))
    await waitFor(() => expect(read).toHaveBeenCalledTimes(2))
    expect(read.mock.calls.map(([item]) => item.id).sort()).toEqual(['one', 'two'])
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notificaciones' })).toBeTruthy())
    expect(screen.getByText('Todo al día')).toBeTruthy()
  })

  it('shows each arriving notice once; dismissing a toast preserves unread state and opening clears it', async () => {
    const list = vi.spyOn(appServices.notifications, 'list').mockResolvedValue([])
    const read = vi.spyOn(appServices.notifications, 'markRead').mockResolvedValue(undefined)
    const view = render(<NotificationCenter />)
    await waitFor(() => expect(list).toHaveBeenCalledTimes(1))
    list.mockResolvedValue([notice('new')])
    fireEvent.focus(window)
    expect((await screen.findByRole('status')).textContent).toContain('Aviso new')
    fireEvent.click(screen.getByRole('button', { name: 'Descartar aviso' }))
    expect(read).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Notificaciones, 1 sin leer' })).toBeTruthy()
    fireEvent.focus(window)
    await waitFor(() => expect(list).toHaveBeenCalledTimes(3))
    expect(view.container.querySelectorAll('.notification-toast')).toHaveLength(0)
    fireEvent.click(screen.getByRole('button', { name: 'Notificaciones, 1 sin leer' }))
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1))
    // The mocked GET deliberately remains stale; a confirmed read must win.
    fireEvent.focus(window)
    await waitFor(() => expect(list).toHaveBeenCalledTimes(5))
    expect(view.container.querySelector('.notification-count')).toBeNull()
  })

  it('marks arrivals as read while the panel is open, without an overlapping toast', async () => {
    const list = vi.spyOn(appServices.notifications, 'list').mockResolvedValue([])
    const read = vi.spyOn(appServices.notifications, 'markRead').mockResolvedValue(undefined)
    const view = render(<NotificationCenter />)
    fireEvent.click(screen.getByRole('button', { name: 'Notificaciones' }))
    await screen.findByText('Todavía no tienes notificaciones.')
    list.mockResolvedValue([notice('visible')])
    fireEvent.focus(window)
    await screen.findByText('Aviso visible')
    await waitFor(() => expect(read).toHaveBeenCalledTimes(1))
    expect(view.container.querySelector('.notification-toast')).toBeNull()
    expect(view.container.querySelector('.notification-count')).toBeNull()
  })

  it('restores the count if persisting a read fails and supports an explicit retry', async () => {
    vi.spyOn(appServices.notifications, 'list').mockResolvedValue([notice('offline')])
    const read = vi
      .spyOn(appServices.notifications, 'markRead')
      .mockRejectedValue(new Error('Sin conexión QA'))
    render(<NotificationCenter />)
    fireEvent.click(await screen.findByRole('button', { name: 'Notificaciones, 1 sin leer' }))
    await screen.findByRole('alert')
    await screen.findByRole('button', { name: 'Notificaciones, 1 sin leer' })
    read.mockResolvedValue(undefined)
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notificaciones' })).toBeTruthy())
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    fetchMock.mockResolvedValue(response({ notifications: [] }))
    vi.stubGlobal('fetch', fetchMock)
    render(<NotificationCenter />)
    const trigger = screen.getByRole('button', { name: /Notificaciones/ })
    fireEvent.click(trigger)
    expect(await screen.findByRole('dialog', { name: 'Notificaciones' })).toBeTruthy()
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Notificaciones' })).toBeNull())
    expect(document.activeElement).toBe(trigger)
  })
})
