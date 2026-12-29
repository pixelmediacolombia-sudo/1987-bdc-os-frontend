import { useEffect, useId, useRef, useState } from 'react'
import { appServices } from '../../../core/container'
import { HttpError } from '../../../infrastructure/http/http-client'
import { uiLocale } from '../../i18n/ui-locale'
import Icon from '../../components/Icon'
import type { AttachmentDraftCache } from './inbox-drafts'

export default function AttachmentComposer({
  dealerId,
  conversationId,
  disabled,
  onChanged,
  onBusy,
  draftCache,
}: {
  dealerId: string
  conversationId: string
  disabled: boolean
  onChanged: () => Promise<void>
  onBusy: (value: boolean) => void
  draftCache?: AttachmentDraftCache
}) {
  const en = uiLocale() === 'en-US'
  const inputId = useId()
  const initial = useRef(draftCache?.read())
  const input = useRef<HTMLInputElement>(null)
  const requestId = useRef<string | null>(initial.current?.requestId ?? null)
  const uploadedId = useRef<string | null>(initial.current?.uploadedId ?? null)
  const [file, setFile] = useState<File | null>(initial.current?.file ?? null)
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(initial.current?.blocked ?? false)
  const [error, setError] = useState(initial.current?.error ?? '')
  const [notice, setNotice] = useState(initial.current?.notice ?? '')

  useEffect(() => {
    draftCache?.write({
      file,
      requestId: requestId.current,
      uploadedId: uploadedId.current,
      blocked,
      error,
      notice,
    })
  }, [file, busy, blocked, error, notice, draftCache])

  function choose(next: File | null) {
    setError('')
    setNotice('')
    requestId.current = null
    uploadedId.current = null
    if (
      next &&
      (![
        'image/png',
        'image/jpeg',
        'audio/ogg',
        'audio/mpeg',
        'audio/mp4',
        'audio/aac',
        'audio/amr',
      ].includes(next.type.split(';')[0]!) ||
        next.size === 0 ||
        next.size > (next.type.startsWith('image/') ? 5 : 10) * 1024 * 1024)
    ) {
      setFile(null)
      if (input.current) input.current.value = ''
      setError(
        en
          ? 'Use a supported image up to 5 MiB or audio up to 10 MiB.'
          : 'Usa una imagen admitida de hasta 5 MiB o audio de hasta 10 MiB.',
      )
      return
    }
    setFile(next)
  }

  async function send() {
    if (!file || disabled || busy || blocked) return
    const id = requestId.current ?? crypto.randomUUID()
    requestId.current = id
    setBusy(true)
    onBusy(true)
    setError('')
    setNotice('')
    let sending = false
    try {
      if (!uploadedId.current) {
        const result = await appServices.contacts.uploadConversationAttachment(
          dealerId,
          conversationId,
          id,
          file,
        )
        uploadedId.current = result.attachment.id
      }
      sending = true
      const result = await appServices.contacts.sendConversationMessage(dealerId, conversationId, {
        clientMessageId: id,
        content: '',
        attachmentId: uploadedId.current,
      })
      if (result.message.status !== 'sent') {
        setBlocked(true)
        setError(
          en
            ? 'Delivery is unconfirmed. Refresh the conversation before sending again.'
            : 'Entrega sin confirmar. Actualiza la conversación antes de volver a enviar.',
        )
      } else {
        setNotice(
          en
            ? 'File stored in HGS and accepted by Meta. Delivery is pending confirmation.'
            : 'Archivo conservado en HGS y aceptado por Meta. La entrega está pendiente de confirmar.',
        )
        setFile(null)
        requestId.current = null
        uploadedId.current = null
        if (input.current) input.current.value = ''
      }
      await onChanged()
    } catch (cause) {
      const saved =
        cause instanceof HttpError
          ? (cause.payload.message as { status?: string } | undefined)
          : undefined
      const uncertain =
        sending &&
        (!(cause instanceof HttpError) ||
          !saved ||
          ['pending', 'uncertain'].includes(saved.status ?? ''))
      setBlocked(uncertain)
      setError(
        !sending
          ? en
            ? 'Could not confirm the upload. Check the file and conversation before retrying.'
            : 'No pudimos confirmar la carga. Revisa el archivo y la conversación antes de reintentar.'
          : uncertain
            ? en
              ? 'Delivery is unconfirmed. Refresh the conversation before sending again.'
              : 'Entrega sin confirmar. Actualiza la conversación antes de volver a enviar.'
            : en
              ? 'The attachment was not sent. You can retry; the stored file is preserved.'
              : 'El adjunto no se envió. Puedes reintentar; el archivo conservado se mantiene.',
      )
      if (sending) await onChanged()
    } finally {
      setBusy(false)
      onBusy(false)
    }
  }

  return (
    <section
      className="inbox-attachment-composer"
      aria-label={en ? 'Send an attachment' : 'Enviar un adjunto'}
    >
      <label className="inbox-screen-title" htmlFor={inputId}>
        {en ? 'Attach image or audio' : 'Adjuntar imagen o audio'}
      </label>
      <input
        className="inbox-file-input"
        id={inputId}
        ref={input}
        type="file"
        tabIndex={-1}
        accept="image/png,image/jpeg,audio/ogg,audio/mpeg,audio/mp4,audio/aac,audio/amr"
        disabled={disabled || busy || blocked}
        onChange={(event) => choose(event.target.files?.[0] ?? null)}
      />
      <button
        type="button"
        className="inbox-tool-button"
        title={
          en
            ? 'PNG/JPEG up to 5 MiB; audio up to 10 MiB'
            : 'PNG/JPEG hasta 5 MiB; audio hasta 10 MiB'
        }
        disabled={disabled || busy || blocked}
        onClick={() => input.current?.click()}
      >
        <Icon name="paperclip" size={16} />
        <span>{en ? 'Attach' : 'Adjuntar'}</span>
      </button>
      {file && (
        <small>
          {en
            ? 'PNG/JPEG: 5 MiB. Audio: 10 MiB. Sent as a separate message; your text draft stays intact.'
            : 'PNG/JPEG: 5 MiB. Audio: 10 MiB. Se envía como un mensaje separado y conserva tu borrador de texto.'}
        </small>
      )}
      {file && (
        <div className="inbox-attachment-selection">
          <span translate="no">
            {file.name} · {(file.size / 1024).toFixed(1)} KiB
          </span>
          <button
            type="button"
            className="secondary"
            disabled={busy || blocked}
            onClick={() => {
              choose(null)
              if (input.current) input.current.value = ''
            }}
          >
            {en ? 'Remove' : 'Quitar'}
          </button>
          <button
            type="button"
            className="primary"
            disabled={disabled || busy || blocked}
            onClick={() => void send()}
          >
            {busy
              ? en
                ? 'Sending attachment…'
                : 'Enviando adjunto…'
              : en
                ? 'Send attachment'
                : 'Enviar adjunto'}
          </button>
        </div>
      )}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </section>
  )
}
