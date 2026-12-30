import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import MessageAttachments from './MessageAttachments'
import type { ContactMessage } from '../../../domain/contact/contact'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.history.replaceState(null, '', '/')
})

it('uses the same-origin API for private downloads inside the public app path', async () => {
  window.history.replaceState(null, '', '/hgs-apex/')
  const request = vi.fn().mockResolvedValue({ ok: false })
  vi.stubGlobal('fetch', request)
  render(
    <MessageAttachments
      message={{
        ...message,
        attachments: [
          {
            kind: 'audio',
            downloadUrl: '/backend/auth/contacts/aaa/messages/bbb/attachments/0?dealerId=ccc',
          },
        ],
      }}
    />,
  )
  const link = screen.getByRole('link', { name: 'Descargar audio' })
  expect(link.getAttribute('href')).toBe(
    '/auth/contacts/aaa/messages/bbb/attachments/0?dealerId=ccc',
  )
  fireEvent.click(link)
  await screen.findByRole('alert')
  expect(request).toHaveBeenCalledWith(
    '/auth/contacts/aaa/messages/bbb/attachments/0?dealerId=ccc',
    { credentials: 'same-origin' },
  )
})
const message: ContactMessage = {
  id: 'm',
  direction: 'inbound',
  senderType: 'client',
  content: 'Literal',
  createdAt: '2026-12-29T12:00:00Z',
}
it('never links directly to remote attachment URLs', () => {
  render(
    <MessageAttachments
      message={{
        ...message,
        attachments: [{ kind: 'image', downloadUrl: 'https://external.example/private' }],
      }}
    />,
  )
  expect(screen.queryByRole('link')).toBeNull()
})
it('shows an actionable error instead of downloading a provider error response', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false }))
  render(
    <MessageAttachments
      message={{
        ...message,
        attachments: [
          {
            kind: 'image',
            downloadUrl: '/backend/auth/contacts/aaa/messages/bbb/attachments/0?dealerId=ccc',
          },
        ],
      }}
    />,
  )
  fireEvent.click(screen.getByRole('link', { name: 'Descargar imagen' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Adjunto no disponible')
})
it('loads stored image thumbnails automatically and releases their local URLs on unmount', async () => {
  const fetch = vi.fn().mockResolvedValue({
    ok: true,
    headers: new Headers({ 'content-type': 'application/octet-stream' }),
    blob: async () => new Blob(['image']),
  })
  const revoke = vi.fn()
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn().mockReturnValueOnce('blob:first').mockReturnValueOnce('blob:second'),
    revokeObjectURL: revoke,
  })
  const view = render(
    <MessageAttachments
      message={{
        ...message,
        attachments: [
          {
            kind: 'image',
            filename: 'cliente.png',
            mimeType: 'image/png',
            storageState: 'stored',
            downloadUrl: '/backend/auth/contacts/aaa/messages/bbb/attachments/0?dealerId=ccc',
          },
        ],
      }}
    />,
  )
  expect((await screen.findByRole('img')).getAttribute('src')).toBe('blob:first')
  expect(fetch.mock.calls[0]?.[1]).toMatchObject({ credentials: 'same-origin' })
  expect(screen.queryByRole('button', { name: 'Ver' })).toBeNull()
  view.unmount()
  expect(revoke).toHaveBeenCalledWith('blob:first')
})
it('offers audio controls without autoplay and refuses an unexpected preview response', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ 'content-type': 'audio/ogg' }),
      blob: async () => new Blob(['audio'], { type: 'audio/ogg' }),
    })
    .mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
    })
  vi.stubGlobal('fetch', fetch)
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn().mockReturnValue('blob:audio'),
    revokeObjectURL: vi.fn(),
  })
  render(
    <MessageAttachments
      message={{
        ...message,
        attachments: [
          {
            kind: 'audio',
            filename: 'cliente.ogg',
            storageState: 'stored',
            downloadUrl: '/backend/auth/contacts/aaa/messages/bbb/attachments/0?dealerId=ccc',
          },
        ],
      }}
    />,
  )
  expect(fetch).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Ver' }))
  const audio = (await screen.findByLabelText('cliente.ogg')) as HTMLAudioElement
  expect(audio.controls).toBe(true)
  expect(audio.autoplay).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: 'Ocultar' }))
  fireEvent.click(screen.getByRole('button', { name: 'Ver' }))
  expect(
    (await screen.findByText('Vista previa no disponible. Puedes descargar el archivo.'))
      .textContent,
  ).toContain('Vista previa no disponible')
})
it('keeps downloads available when automatic image decoding fails', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ 'content-type': 'image/png' }),
      blob: async () => new Blob(['image']),
    }),
  )
  vi.stubGlobal('URL', {
    createObjectURL: vi.fn().mockReturnValue('blob:invalid-image'),
    revokeObjectURL: vi.fn(),
  })
  render(
    <MessageAttachments
      message={{
        ...message,
        attachments: [
          {
            kind: 'image',
            filename: 'cliente.png',
            storageState: 'stored',
            downloadUrl: '/backend/auth/contacts/aaa/messages/bbb/attachments/0?dealerId=ccc',
          },
        ],
      }}
    />,
  )
  fireEvent.error(await screen.findByRole('img'))
  expect(screen.getByRole('status').textContent).toContain('Vista previa no disponible')
  expect(screen.getByRole('link', { name: /Descargar imagen/ })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Reintentar vista previa' })).toBeTruthy()
})
