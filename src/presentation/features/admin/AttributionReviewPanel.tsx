import { useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type {
  AttributionReview,
  AttributionReviewDecision,
} from '../../../domain/dealer/attribution-review'
import type { Language } from '../../i18n/strings'
import './attribution-review.css'

const reasonLabel: Record<string, { es: string; en: string }> = {
  source_missing: { es: 'Sin mensaje de origen', en: 'Source message missing' },
  source_message_missing: { es: 'Mensaje de origen no encontrado', en: 'Source message not found' },
  source_ambiguous: { es: 'Más de un mensaje coincide', en: 'More than one message matches' },
  legacy_event_without_message_link: {
    es: 'Señal anterior sin vínculo',
    en: 'Older signal without a message link',
  },
}

export function AttributionReviewPanel({
  dealerId,
  language = 'es',
}: {
  dealerId: string
  language?: Language
}) {
  const [reviews, setReviews] = useState<AttributionReview[]>([])
  const [loading, setLoading] = useState(true)
  const [refresh, setRefresh] = useState(0)
  const [selections, setSelections] = useState<Record<string, string>>({})
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [workingId, setWorkingId] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const en = language === 'en'

  useEffect(() => {
    let active = true
    appServices.attributionReviews
      .list(dealerId)
      .then((result) => {
        if (!Array.isArray(result.reviews))
          throw new Error(
            en
              ? 'Invalid attribution review response.'
              : 'La respuesta de revisiones no es válida.',
          )
        if (active) {
          setReviews(result.reviews)
          setError('')
        }
      })
      .catch((cause) => {
        if (active)
          setError(
            cause instanceof Error
              ? cause.message
              : en
                ? 'Could not load attribution reviews.'
                : 'No pudimos cargar las revisiones de origen.',
          )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [dealerId, refresh, en])

  async function resolve(review: AttributionReview) {
    const selection = selections[review.id] ?? ''
    const note = (notes[review.id] ?? '').trim()
    if (!selection || note.length < 10) return
    const decision: AttributionReviewDecision = selection.startsWith('click:')
      ? { decision: 'click', touchpointId: selection.slice(6), note }
      : { decision: 'organic', sourceMessageId: selection.slice(8), note }
    setWorkingId(review.id)
    setError('')
    setNotice('')
    try {
      await appServices.attributionReviews.resolve(dealerId, review.id, decision)
      setNotice(en ? 'Attribution review saved.' : 'Revisión de origen guardada.')
      setLoading(true)
      setRefresh((value) => value + 1)
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : en
            ? 'Could not save the review.'
            : 'No pudimos guardar la revisión.',
      )
    } finally {
      setWorkingId('')
    }
  }

  return (
    <section
      className="attribution-review-panel"
      aria-label={en ? 'Attribution reviews' : 'Revisiones de origen'}
    >
      <div className="attribution-review-heading">
        <div>
          <p className="attribution-review-kicker">META · QA-018</p>
          <h3>{en ? 'Review signal origin' : 'Revisar origen de señales'}</h3>
          <p>
            {en
              ? 'Confirm the message that caused the milestone. An approved click can enter the send queue when Meta CAPI is enabled.'
              : 'Confirma el mensaje que causó el hito. Un clic aprobado puede entrar a la cola de envío si Meta CAPI está activo.'}
          </p>
        </div>
        <strong>{loading ? '—' : reviews.length}</strong>
      </div>
      {loading && (
        <p className="attribution-review-state" role="status">
          {en ? 'Loading reviews…' : 'Cargando revisiones…'}
        </p>
      )}
      {error && (
        <p className="attribution-review-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="attribution-review-notice" role="status">
          {notice}
        </p>
      )}
      {!loading && !reviews.length && !error && (
        <p className="attribution-review-state">
          {en ? 'No signals need review.' : 'No hay señales pendientes de revisión.'}
        </p>
      )}
      {!loading &&
        reviews.map((review) => {
          const selected = selections[review.id] ?? ''
          const note = notes[review.id] ?? ''
          const organicMessages = review.messages.filter((message) => !message.hasAttribution)
          return (
            <article className="attribution-review-item" key={review.id}>
              <div className="attribution-review-item-heading">
                <strong>
                  {review.contactName || (en ? 'Unnamed contact' : 'Contacto sin nombre')}
                </strong>
                <span>
                  {reasonLabel[review.reason ?? '']?.[language] ??
                    review.reason ??
                    (en ? 'Needs review' : 'Requiere revisión')}
                </span>
              </div>
              <p className="attribution-review-id">
                {en ? 'Signal' : 'Señal'} · {review.eventId}
              </p>
              <label>
                {en ? 'Source interaction' : 'Interacción de origen'}
                <select
                  value={selected}
                  onChange={(event) =>
                    setSelections((current) => ({ ...current, [review.id]: event.target.value }))
                  }
                >
                  <option value="">
                    {en ? 'Choose a verified message' : 'Elige un mensaje verificable'}
                  </option>
                  {review.candidates.length > 0 && (
                    <optgroup label={en ? 'Ad entries' : 'Entradas publicitarias'}>
                      {review.candidates.map((candidate) => (
                        <option key={candidate.id} value={`click:${candidate.id}`}>
                          {candidate.adId || (en ? 'Ad without ID' : 'Anuncio sin ID')} ·{' '}
                          {candidate.campaignId ||
                            (en ? 'Campaign unknown' : 'Campaña desconocida')}{' '}
                          · {candidate.providerMessageId}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {organicMessages.length > 0 && (
                    <optgroup label={en ? 'Organic messages' : 'Mensajes orgánicos'}>
                      {organicMessages.map((message) => (
                        <option key={message.id} value={`organic:${message.id}`}>
                          {message.externalId || message.id} ·{' '}
                          {new Date(message.createdAt).toLocaleString(en ? 'en-US' : 'es-CO')}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>
              <label>
                {en ? 'Reason for the decision' : 'Motivo de la decisión'}
                <textarea
                  value={note}
                  onChange={(event) =>
                    setNotes((current) => ({ ...current, [review.id]: event.target.value }))
                  }
                  maxLength={500}
                  rows={2}
                  placeholder={
                    en
                      ? 'Describe the evidence checked (at least 10 characters)'
                      : 'Describe la evidencia revisada (mínimo 10 caracteres)'
                  }
                />
              </label>
              <div className="attribution-review-actions">
                <small>
                  {selected.startsWith('click:')
                    ? en
                      ? 'Ad click · may be sent when enabled'
                      : 'Clic publicitario · puede enviarse si está activo'
                    : selected.startsWith('organic:')
                      ? en
                        ? 'Organic · no Meta signal sent'
                        : 'Orgánico · no se envía señal a Meta'
                      : ''}
                </small>
                <button
                  className="primary"
                  disabled={!selected || note.trim().length < 10 || workingId === review.id}
                  onClick={() => void resolve(review)}
                >
                  {workingId === review.id
                    ? en
                      ? 'Saving…'
                      : 'Guardando…'
                    : en
                      ? 'Confirm origin'
                      : 'Confirmar origen'}
                </button>
              </div>
            </article>
          )
        })}
    </section>
  )
}
