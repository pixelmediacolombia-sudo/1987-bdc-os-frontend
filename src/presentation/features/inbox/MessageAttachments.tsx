import { useState } from 'react'
import type { ContactMessage } from '../../../domain/contact/contact'
import { uiLocale } from '../../i18n/ui-locale'
import AttachmentPreview from './AttachmentPreview'
import { backendUrl } from '../../../infrastructure/http/backend-url'

export default function MessageAttachments({ message }: { message: ContactMessage }) {
  const [pending, setPending] = useState<number | null>(null)
  const [error, setError] = useState('')
  const en = uiLocale() === 'en-US'

  async function download(index: number) {
    const attachment = message.attachments?.[index]
    if (!attachment || pending !== null) return
    setPending(index)
    setError('')
    try {
      const response = await fetch(backendUrl(attachment.downloadUrl), {
        credentials: 'same-origin',
      })
      if (!response.ok || response.headers.get('content-type')?.includes('application/json'))
        throw new Error('unavailable')
      const blob = await response.blob()
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = attachment.filename || (attachment.kind === 'image' ? 'image' : 'audio')
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch {
      setError(
        en
          ? 'Attachment unavailable. Refresh or reconnect the channel.'
          : 'Adjunto no disponible. Actualiza o reconecta el canal.',
      )
    } finally {
      setPending(null)
    }
  }

  if (!message.attachments?.length) return null
  return (
    <>
      <ul className="inbox-attachments">
        {message.attachments.map((attachment, index) =>
          /^\/backend\/auth\/contacts\/[0-9a-f-]+\/messages\/[0-9a-f-]+\/attachments\/\d\?dealerId=[0-9a-f-]+$/i.test(
            attachment.downloadUrl,
          ) ? (
            <li key={index}>
              <a
                href={backendUrl(attachment.downloadUrl)}
                aria-disabled={pending !== null}
                onClick={(event) => {
                  event.preventDefault()
                  void download(index)
                }}
              >
                <span className="inbox-file-kind">
                  {en
                    ? attachment.kind === 'image'
                      ? 'Download image'
                      : 'Download audio'
                    : attachment.kind === 'image'
                      ? 'Descargar imagen'
                      : 'Descargar audio'}
                </span>
                {attachment.filename && (
                  <span className="inbox-file-name" translate="no">
                    {attachment.filename}
                  </span>
                )}
              </a>
              {attachment.size ? (
                <span className="inbox-file-kind">{(attachment.size / 1024).toFixed(1)} KiB</span>
              ) : null}
              {attachment.storageState && (
                <span className="inbox-media-storage">
                  {attachment.storageState === 'stored'
                    ? en
                      ? 'Stored permanently in HGS'
                      : 'Conservado en HGS'
                    : attachment.storageState === 'failed'
                      ? en
                        ? 'Archiving pending · source unavailable'
                        : 'Archivado pendiente · origen no disponible'
                      : en
                        ? 'Archiving…'
                        : 'Archivando…'}
                </span>
              )}
              {attachment.storageState === 'stored' && (
                <AttachmentPreview key={attachment.downloadUrl} attachment={attachment} en={en} />
              )}
            </li>
          ) : null,
        )}
      </ul>
      {error && (
        <p className="inbox-attachment-error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
