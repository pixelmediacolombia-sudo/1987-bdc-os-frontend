import { useEffect, useState } from 'react'
import type { ContactMessage } from '../../../domain/contact/contact'
import { backendUrl } from '../../../infrastructure/http/backend-url'

type Attachment = NonNullable<ContactMessage['attachments']>[number]

export default function AttachmentPreview({
  attachment,
  en,
}: {
  attachment: Attachment
  en: boolean
}) {
  const { kind, downloadUrl, mimeType, filename } = attachment
  const [requested, setRequested] = useState(kind === 'image')
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!requested) return
    const controller = new AbortController()
    let objectUrl = ''
    setLoading(true)
    setError(false)
    setUrl('')
    void (async () => {
      try {
        const response = await fetch(backendUrl(downloadUrl), {
          credentials: 'same-origin',
          signal: controller.signal,
        })
        const responseType = response.headers
          .get('content-type')
          ?.split(';')[0]
          ?.trim()
          .toLowerCase()
        // Secure downloads use octet-stream; metadata supplies the validated MIME.
        const mediaType =
          responseType === 'application/octet-stream'
            ? mimeType?.split(';')[0]?.trim().toLowerCase()
            : responseType
        if (
          !response.ok ||
          !mediaType?.startsWith(`${kind}/`) ||
          ![
            'image/png',
            'image/jpeg',
            'audio/ogg',
            'audio/mpeg',
            'audio/mp4',
            'audio/aac',
            'audio/amr',
          ].includes(mediaType)
        )
          throw new Error('unavailable')
        const blob = await response.blob()
        if (controller.signal.aborted) return
        if (blob.size > 10 * 1024 * 1024) throw new Error('too-large')
        objectUrl = URL.createObjectURL(new Blob([blob], { type: mediaType }))
        setUrl(objectUrl)
      } catch {
        if (!controller.signal.aborted) setError(true)
      } finally {
        if (!controller.signal.aborted) setLoading(false)
      }
    })()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [requested, attempt, kind, downloadUrl, mimeType])

  return (
    <div className={`inbox-file-preview ${kind === 'image' ? 'is-image' : ''}`}>
      {kind === 'audio' && (
        <button
          type="button"
          className="inbox-tool-button"
          aria-expanded={requested}
          onClick={() => setRequested((value) => !value)}
        >
          {requested ? (en ? 'Hide' : 'Ocultar') : en ? 'Preview' : 'Ver'}
        </button>
      )}
      {requested && (
        <>
          {loading && (
            <span className="inbox-preview-loading" role="status">
              {en ? 'Loading preview…' : 'Cargando vista previa…'}
            </span>
          )}
          {error ? (
            <div className="inbox-preview-error">
              <small role="status">
                {en
                  ? 'Preview unavailable. You can download the file.'
                  : 'Vista previa no disponible. Puedes descargar el archivo.'}
              </small>
              <button
                className="inbox-tool-button"
                type="button"
                onClick={() => setAttempt((value) => value + 1)}
              >
                {en ? 'Retry preview' : 'Reintentar vista previa'}
              </button>
            </div>
          ) : (
            url &&
            (kind === 'image' ? (
              <img
                src={url}
                alt={filename || (en ? 'Attached image' : 'Imagen adjunta')}
                onError={() => setError(true)}
              />
            ) : (
              <audio
                src={url}
                controls
                preload="metadata"
                aria-label={filename || (en ? 'Attached audio' : 'Audio adjunto')}
                onError={() => setError(true)}
              />
            ))
          )}
        </>
      )}
    </div>
  )
}
