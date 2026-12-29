import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import AttachmentComposer from './AttachmentComposer'
import { appServices } from '../../../core/container'
import { HttpError } from '../../../infrastructure/http/http-client'
import type { AttachmentDraft } from './inbox-drafts'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})
const file = () =>
  new File([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])], 'photo.png', { type: 'image/png' })
const mount = () =>
  render(
    <AttachmentComposer
      dealerId="d"
      conversationId="c"
      disabled={false}
      onChanged={vi.fn().mockResolvedValue(undefined)}
      onBusy={vi.fn()}
    />,
  )
it('stores and sends a separate attachment without sending the text draft', async () => {
  const upload = vi.spyOn(appServices.contacts, 'uploadConversationAttachment').mockResolvedValue({
    attachment: { id: 'stored', filename: 'photo.png', size: 8, sha256: 'hash' },
  })
  const send = vi.spyOn(appServices.contacts, 'sendConversationMessage').mockResolvedValue({
    message: {
      id: 'm',
      status: 'sent',
      content: '',
      direction: 'outbound',
      senderType: 'agent',
      createdAt: '',
    },
    replayed: false,
  })
  mount()
  fireEvent.change(screen.getByLabelText('Adjuntar imagen o audio'), {
    target: { files: [file()] },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar adjunto' }))
  expect((await screen.findByRole('status')).textContent).toContain('conservado en HGS')
  expect(upload).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0]?.[2]).toMatchObject({ content: '', attachmentId: 'stored' })
})
it('retains a stored file and request ID for a known rejection', async () => {
  const upload = vi.spyOn(appServices.contacts, 'uploadConversationAttachment').mockResolvedValue({
    attachment: { id: 'stored', filename: 'photo.png', size: 8, sha256: 'hash' },
  })
  const send = vi
    .spyOn(appServices.contacts, 'sendConversationMessage')
    .mockRejectedValue(new HttpError('rejected', 502, { message: { status: 'failed' } }))
  mount()
  fireEvent.change(screen.getByLabelText('Adjuntar imagen o audio'), {
    target: { files: [file()] },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar adjunto' }))
  await screen.findByRole('alert')
  fireEvent.click(screen.getByRole('button', { name: 'Enviar adjunto' }))
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
  expect(upload).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0]?.[2].clientMessageId).toBe(send.mock.calls[1]?.[2].clientMessageId)
})
it('blocks repeated sends when the provider outcome is uncertain', async () => {
  vi.spyOn(appServices.contacts, 'uploadConversationAttachment').mockResolvedValue({
    attachment: { id: 'stored', filename: 'photo.png', size: 8, sha256: 'hash' },
  })
  const send = vi
    .spyOn(appServices.contacts, 'sendConversationMessage')
    .mockRejectedValue(new TypeError('network'))
  mount()
  fireEvent.change(screen.getByLabelText('Adjuntar imagen o audio'), {
    target: { files: [file()] },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar adjunto' }))
  expect((await screen.findByRole('alert')).textContent).toContain('sin confirmar')
  expect(
    (screen.getByRole('button', { name: 'Enviar adjunto' }) as HTMLButtonElement).disabled,
  ).toBe(true)
  expect(send).toHaveBeenCalledTimes(1)
})
it('rejects unsupported files before uploading them', () => {
  const upload = vi.spyOn(appServices.contacts, 'uploadConversationAttachment')
  mount()
  fireEvent.change(screen.getByLabelText('Adjuntar imagen o audio'), {
    target: { files: [new File(['<script/>'], 'x.svg', { type: 'image/svg+xml' })] },
  })
  expect(screen.getByRole('alert').textContent).toContain('imagen admitida')
  expect(upload).not.toHaveBeenCalled()
})
it('does not claim the file is stored when upload confirmation fails', async () => {
  vi.spyOn(appServices.contacts, 'uploadConversationAttachment').mockRejectedValue(
    new HttpError('closed', 409, {}),
  )
  const send = vi.spyOn(appServices.contacts, 'sendConversationMessage')
  mount()
  fireEvent.change(screen.getByLabelText('Adjuntar imagen o audio'), {
    target: { files: [file()] },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar adjunto' }))
  expect((await screen.findByRole('alert')).textContent).toContain('confirmar la carga')
  expect(send).not.toHaveBeenCalled()
})
it('keeps the selected file, stored upload and idempotency ID across conversation remounts', async () => {
  let snapshot: AttachmentDraft | undefined
  const cache = {
    read: () => snapshot,
    write: (draft: AttachmentDraft) => {
      snapshot = draft
    },
  }
  const props = {
    dealerId: 'd',
    conversationId: 'c',
    disabled: false,
    onChanged: vi.fn().mockResolvedValue(undefined),
    onBusy: vi.fn(),
    draftCache: cache,
  }
  const upload = vi.spyOn(appServices.contacts, 'uploadConversationAttachment').mockResolvedValue({
    attachment: { id: 'stored', filename: 'photo.png', size: 8, sha256: 'hash' },
  })
  const send = vi
    .spyOn(appServices.contacts, 'sendConversationMessage')
    .mockRejectedValue(new HttpError('rejected', 502, { message: { status: 'failed' } }))
  const first = render(<AttachmentComposer {...props} />)
  fireEvent.change(screen.getByLabelText('Adjuntar imagen o audio'), {
    target: { files: [file()] },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Enviar adjunto' }))
  await screen.findByRole('alert')
  first.unmount()
  render(<AttachmentComposer {...props} />)
  expect(screen.getByText(/photo.png/)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Enviar adjunto' }))
  await vi.waitFor(() => expect(send).toHaveBeenCalledTimes(2))
  expect(upload).toHaveBeenCalledTimes(1)
  expect(send.mock.calls[0]?.[2].clientMessageId).toBe(send.mock.calls[1]?.[2].clientMessageId)
})
