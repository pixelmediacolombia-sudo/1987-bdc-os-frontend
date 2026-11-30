// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import NotificationCenter from './NotificationCenter'

const fetchMock = vi.fn()
const response = (payload: unknown, status = 200) => ({ ok: status < 400, status, json: async () => payload })

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.clearAllMocks() })

describe('NotificationCenter', () => {
  it('shows a dealer notification and marks only that item as read', async () => {
    const notification = { id: 'notice-1', dealerId: 'dealer-1', dealerName: 'Dealer Uno', title: 'Lead necesita atención', body: 'Revisa la nueva consulta.', createdAt: '2026-11-30T16:00:00.000Z', readAt: null }
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input)
      if (url.endsWith('/auth/notifications')) return Promise.resolve(response({ notifications: [notification] }))
      if (url.includes('/auth/notifications/notice-1/read?dealerId=dealer-1') && init?.method === 'PATCH') return Promise.resolve(response({ notification: { id: 'notice-1', readAt: '2026-11-30T16:01:00.000Z' } }))
      return Promise.resolve(response({}, 404))
    })
    vi.stubGlobal('fetch', fetchMock)
    render(<NotificationCenter />)
    const trigger = screen.getByRole('button', { name: /Notificaciones/ })
    fireEvent.click(trigger)
    expect(await screen.findByText('Lead necesita atención')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como leída: Lead necesita atención' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/backend/auth/notifications/notice-1/read?dealerId=dealer-1', expect.objectContaining({ method: 'PATCH', credentials: 'include' })))
    await waitFor(() => expect(screen.getByRole('button', { name: 'Notificaciones' }).getAttribute('aria-label')).toBe('Notificaciones'))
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
