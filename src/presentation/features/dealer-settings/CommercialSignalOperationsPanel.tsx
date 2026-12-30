import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type {
  CommercialSignalChannel,
  CommercialSignalEmitter,
} from '../../../domain/dealer/commercial-signal-route'
import type {
  SignalReviewItem,
  SignalReviewOutcome,
  SignalReviewPage,
  SignalRouteHistory,
  SignalRouteHistoryItem,
} from '../../../domain/dealer/commercial-signal-operations'
import type { Language } from '../../i18n/strings'
import './commercial-signal-operations.css'

const emitterLabel = (value: CommercialSignalEmitter | null, english: boolean) =>
  value === 'ghl'
    ? 'GHL'
    : value === 'hgs_direct'
      ? english
        ? 'Direct HGS'
        : 'HGS directo'
      : english
        ? 'No selection'
        : 'Sin selección'

export function CommercialSignalOperationsPanel({
  dealerId,
  channel,
  language,
  onChanged,
  onLockChange,
}: {
  dealerId: string
  channel: CommercialSignalChannel
  language: Language
  onChanged: () => void
  onLockChange: (locked: boolean) => void
}) {
  const english = language === 'en'
  const [data, setData] = useState<SignalReviewPage | null>(null)
  const [history, setHistory] = useState<SignalRouteHistory | null>(null)
  const [selected, setSelected] = useState<SignalReviewItem | null>(null)
  const [outcome, setOutcome] = useState<SignalReviewOutcome>('hold')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  const [rollbackTarget, setRollbackTarget] = useState<SignalRouteHistoryItem | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const sequence = useRef(0)
  const alive = useRef(true)
  const rollbackOpener = useRef<HTMLButtonElement | null>(null)
  const historyHeading = useRef<HTMLHeadingElement | null>(null)
  const headingId = useId()
  const outcomes: Record<SignalReviewOutcome, string> = {
    hold: english ? 'Keep under review' : 'Mantener en revisión',
    delivered: english ? 'Delivery evidenced' : 'Entrega con evidencia',
    not_delivered: english ? 'Non-delivery evidenced' : 'No entrega con evidencia',
  }

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      sequence.current += 1
    }
  }, [])

  useEffect(() => {
    onLockChange(busy || Boolean(selected) || Boolean(rollbackTarget))
    return () => onLockChange(false)
  }, [busy, selected, rollbackTarget, onLockChange])

  const current = (ticket: number) => alive.current && ticket === sequence.current

  async function run(action: (ticket: number) => Promise<void>) {
    const ticket = ++sequence.current
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action(ticket)
    } catch (cause) {
      if (current(ticket))
        setError(
          cause instanceof Error
            ? cause.message
            : english
              ? 'Could not complete the operation. Refresh its state before retrying.'
              : 'No pudimos completar la operación. Actualiza su estado antes de repetirla.',
        )
    } finally {
      if (current(ticket)) setBusy(false)
    }
  }

  async function loadReviews(offset = 0) {
    await run(async (ticket) => {
      const result = await appServices.commercialSignalOperations.reviews(dealerId, channel, offset)
      if (current(ticket)) {
        setData(result)
        setSelected(null)
      }
    })
  }

  async function loadHistory() {
    await run(async (ticket) => {
      const result = await appServices.commercialSignalOperations.history(dealerId, channel)
      if (current(ticket)) setHistory(result)
    })
  }

  function select(item: SignalReviewItem) {
    setSelected(item)
    setOutcome('hold')
    setReference('')
    setNote('')
    setConfirmed(false)
    setError('')
    setNotice('')
  }

  async function saveReview(event: FormEvent) {
    event.preventDefault()
    if (!selected || !confirmed || busy || !selected.allowedOutcomes.includes(outcome)) return
    const command = {
      dealerId,
      channel,
      source: selected.source,
      recordId: selected.recordId,
      expectedFingerprint: selected.fingerprint,
      expectedReviewId: selected.review?.id ?? null,
      outcome,
      reference: reference.trim(),
      note: note.trim(),
      confirm: true as const,
    }
    await run(async (ticket) => {
      await appServices.commercialSignalOperations.review(command)
      const result = await appServices.commercialSignalOperations.reviews(
        dealerId,
        channel,
        data?.offset ?? 0,
      )
      if (current(ticket)) {
        setData(result)
        setSelected(null)
        setNotice(
          english
            ? 'Review recorded. Event identity and original emitter preserved; no retry was triggered.'
            : 'Revisión registrada. Se conservaron la identidad y el emisor original; no se inició ningún reintento.',
        )
        onChanged()
      }
    })
  }

  async function restore(note: string) {
    if (!rollbackTarget || !history?.route || busy) return
    const command = {
      dealerId,
      channel,
      historyId: rollbackTarget.id,
      expectedVersion: history.route.version,
      note,
      confirm: true as const,
    }
    await run(async (ticket) => {
      await appServices.commercialSignalOperations.rollback(command)
      const result = await appServices.commercialSignalOperations.history(dealerId, channel)
      if (current(ticket)) {
        setHistory(result)
        closeRollback()
        setNotice(
          english
            ? 'Previous selection restored. Delivery remains disabled.'
            : 'Selección anterior restaurada. Los envíos siguen desactivados.',
        )
        onChanged()
      }
    })
  }

  function closeRollback() {
    setRollbackTarget(null)
    window.setTimeout(() => {
      if (!alive.current) return
      const opener = rollbackOpener.current
      if (opener?.isConnected && !opener.disabled) opener.focus()
      else historyHeading.current?.focus()
    }, 0)
  }

  return (
    <section className="commercial-operations" aria-labelledby={headingId} aria-busy={busy}>
      <h3 id={headingId}>{english ? 'Operational reconciliation' : 'Conciliación operativa'}</h3>
      <p>
        {english
          ? 'Review evidence before preparing another emitter. A review preserves the event and blocks automatic retries. An uncertain real outcome stays under review.'
          : 'Revisa la evidencia antes de preparar otro emisor. La revisión conserva el evento y bloquea reintentos automáticos. Un resultado real incierto permanece en revisión.'}
      </p>
      <div className="commercial-operations-actions">
        <button
          type="button"
          className="secondary"
          disabled={busy || Boolean(selected)}
          onClick={() => void loadReviews()}
        >
          {english ? 'Load pending events' : 'Consultar pendientes'}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={busy || Boolean(selected)}
          onClick={() => void loadHistory()}
        >
          {english ? 'Load selection history' : 'Consultar historial de selección'}
        </button>
      </div>
      {busy && (
        <p role="status">
          {english ? 'Checking event state…' : 'Consultando el estado del evento…'}
        </p>
      )}
      {error && !rollbackTarget && (
        <p role="alert" className="dealer-settings-message is-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="dealer-settings-message is-success">
          {notice}
        </p>
      )}
      {data && (
        <>
          <p>
            {english ? 'Events in this channel' : 'Eventos de este canal'}: {data.total} ·{' '}
            {english ? 'Awaiting reconciliation' : 'Pendientes de conciliación'}: {data.unresolved}
          </p>
          {!data.items.length && (
            <p>
              {english
                ? 'No reviewable events on this page.'
                : 'No hay eventos para revisar en esta página.'}
            </p>
          )}
          {Boolean(data.items.length) && (
            <div
              className="commercial-operations-table"
              tabIndex={0}
              role="region"
              aria-label={english ? 'Reviewable events' : 'Eventos para conciliar'}
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">{english ? 'Event and origin' : 'Evento y origen'}</th>
                    <th scope="col">{english ? 'Evidence' : 'Evidencia'}</th>
                    <th scope="col">{english ? 'Review' : 'Revisión'}</th>
                    <th scope="col">{english ? 'Action' : 'Acción'}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={`${item.source}:${item.recordId}`}>
                      <td>
                        <strong translate="no">{item.label}</strong>
                        <span translate="no">{item.eventId}</span>
                        <small>
                          {item.source === 'legacy'
                            ? english
                              ? 'Legacy CAPI'
                              : 'CAPI anterior'
                            : 'LeadSubmitted'}{' '}
                          · {emitterLabel(item.emitter, english)}
                        </small>
                      </td>
                      <td>
                        {item.isQa
                          ? english
                            ? 'Synthetic QA · no real delivery'
                            : 'QA sintética · sin entrega real'
                          : english
                            ? 'Real event record'
                            : 'Registro de evento real'}
                        <small>
                          {item.inFlight
                            ? english
                              ? 'Request in flight'
                              : 'Solicitud en curso'
                            : item.status}
                        </small>
                        {item.ackId && !item.isQa && <span translate="no">{item.ackId}</span>}
                      </td>
                      <td>
                        {item.reconciled
                          ? english
                            ? 'Reconciled for emitter preparation'
                            : 'Conciliado para preparar emisor'
                          : english
                            ? 'Still blocks the change'
                            : 'Aún bloquea el cambio'}
                        <small>
                          {item.frozen
                            ? english
                              ? 'Automatic retries blocked'
                              : 'Reintentos automáticos bloqueados'
                            : ''}
                        </small>
                        {item.stale && (
                          <small>
                            {english
                              ? 'Record changed after its review'
                              : 'El registro cambió después de la revisión'}
                          </small>
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="secondary"
                          disabled={busy || Boolean(selected)}
                          onClick={() => select(item)}
                          aria-label={`${english ? 'Review event' : 'Revisar evento'} ${item.label}`}
                        >
                          {english ? 'Review' : 'Revisar'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="commercial-operations-actions">
            <button
              type="button"
              className="secondary"
              disabled={busy || Boolean(selected) || data.offset === 0}
              onClick={() => void loadReviews(Math.max(0, data.offset - data.limit))}
            >
              {english ? 'Previous events' : 'Eventos anteriores'}
            </button>
            <span>
              {english ? 'Page' : 'Página'} {Math.floor(data.offset / data.limit) + 1}
            </span>
            <button
              type="button"
              className="secondary"
              disabled={
                busy || Boolean(selected) || !data.hasMore || data.offset + data.limit > 10000
              }
              onClick={() => void loadReviews(data.offset + data.limit)}
            >
              {english ? 'Next events' : 'Eventos siguientes'}
            </button>
          </div>
          {Boolean(data.history.length) && (
            <details>
              <summary>
                {english
                  ? 'Reconciliation history · latest 50'
                  : 'Historial de conciliación · últimas 50'}
              </summary>
              <ol>
                {data.history.map((item) => (
                  <li key={item.id}>
                    <strong>{outcomes[item.outcome]}</strong> ·{' '}
                    <span translate="no">
                      {item.actorName} · {item.reference}
                    </span>
                    <p translate="no">{item.note}</p>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </>
      )}
      {selected && (
        <form
          className="commercial-operations-form"
          onSubmit={(event) => void saveReview(event)}
          aria-label={english ? 'Record reconciliation' : 'Registrar conciliación'}
        >
          <h4 translate="no">{selected.label}</h4>
          {selected.isQa && (
            <p>
              {english
                ? 'Synthetic evidence: use a reference starting with qa:. It will never count as a real provider acknowledgment.'
                : 'Evidencia sintética: utiliza una referencia que comience por qa:. Nunca contará como un acuse real del proveedor.'}
            </p>
          )}
          <label>
            {english ? 'Review outcome' : 'Resultado de revisión'}
            <select
              value={outcome}
              disabled={busy}
              onChange={(event) => setOutcome(event.target.value as SignalReviewOutcome)}
            >
              {Object.entries(outcomes).map(([value, label]) => (
                <option
                  key={value}
                  value={value}
                  disabled={!selected.allowedOutcomes.includes(value as SignalReviewOutcome)}
                >
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label>
            {english ? 'Evidence reference' : 'Referencia de evidencia'}
            <input
              translate="no"
              value={reference}
              minLength={5}
              maxLength={300}
              required
              disabled={busy}
              onChange={(event) => setReference(event.target.value)}
            />
          </label>
          <label className="commercial-operations-wide">
            {english ? 'Review note' : 'Nota de revisión'}
            <textarea
              translate="no"
              value={note}
              minLength={10}
              maxLength={1000}
              required
              disabled={busy}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
          <label className="commercial-operations-confirm commercial-operations-wide">
            <input
              type="checkbox"
              checked={confirmed}
              disabled={busy}
              onChange={(event) => setConfirmed(event.target.checked)}
            />
            <span>
              {english
                ? 'I reviewed the evidence and will preserve this event without resending it.'
                : 'Revisé la evidencia y conservaré este evento sin reenviarlo.'}
            </span>
          </label>
          <div className="commercial-operations-actions commercial-operations-wide">
            <button
              type="submit"
              className="primary"
              disabled={
                busy ||
                !confirmed ||
                reference.trim().length < 5 ||
                note.trim().length < 10 ||
                (selected.isQa && outcome !== 'hold' && !reference.trim().startsWith('qa:'))
              }
            >
              {english ? 'Record review' : 'Registrar revisión'}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => setSelected(null)}
            >
              {english ? 'Cancel review' : 'Cancelar revisión'}
            </button>
          </div>
        </form>
      )}
      {history && (
        <section
          aria-label={english ? 'Emitter selection history' : 'Historial de selección de emisor'}
          className="commercial-operations-history"
        >
          <h4 ref={historyHeading} tabIndex={-1}>
            {english ? 'Emitter selection history' : 'Historial de selección de emisor'}
          </h4>
          <p>
            {english ? 'Current preparation' : 'Preparación vigente'}:{' '}
            {emitterLabel(history.route?.selectedEmitter ?? null, english)} ·{' '}
            {english ? 'Delivery disabled' : 'Envío desactivado'}
          </p>
          {!history.items.length && (
            <p>
              {english
                ? 'No selection changes recorded yet.'
                : 'Aún no hay cambios de selección registrados.'}
            </p>
          )}
          <ol>
            {history.items.map((item) => (
              <li key={item.id}>
                <strong>
                  v{item.version} · {emitterLabel(item.previousEmitter, english)} →{' '}
                  {emitterLabel(item.selectedEmitter, english)}
                </strong>
                <span translate="no">
                  {item.actorName} · {item.createdAt}
                </span>
                <p translate="no">{item.note}</p>
                {item.canRollback && (
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy || Boolean(selected)}
                    onClick={(event) => {
                      rollbackOpener.current = event.currentTarget
                      setError('')
                      setRollbackTarget(item)
                    }}
                  >
                    {english ? 'Restore previous selection' : 'Restaurar selección anterior'}
                  </button>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      {rollbackTarget && (
        <RollbackConfirmation
          item={rollbackTarget}
          english={english}
          busy={busy}
          error={error}
          onClose={closeRollback}
          onConfirm={(note) => void restore(note)}
        />
      )}
    </section>
  )
}

function RollbackConfirmation({
  item,
  english,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  item: SignalRouteHistoryItem
  english: boolean
  busy: boolean
  error: string
  onClose: () => void
  onConfirm: (note: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  const [note, setNote] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => element?.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby={title}
      className="commercial-operations-dialog"
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.stopPropagation()
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          if (!busy && confirmed && note.trim().length >= 10) onConfirm(note.trim())
        }}
      >
        <h3 id={title}>
          {english
            ? 'Restore previous emitter selection'
            : 'Restaurar selección anterior de emisor'}
        </h3>
        <p>
          {emitterLabel(item.selectedEmitter, english)} →{' '}
          {emitterLabel(item.previousEmitter, english)}
        </p>
        <p>
          {english
            ? 'Pending events will be checked again. Event identities and original emitters are preserved. This does not enable delivery.'
            : 'Se volverán a comprobar los pendientes. Se conservan las identidades y los emisores originales. Esto no habilita envíos.'}
        </p>
        {error && (
          <p role="alert" className="dealer-settings-message is-error">
            {error}
          </p>
        )}
        <label>
          {english ? 'Restoration reason' : 'Motivo del retorno'}
          <textarea
            autoFocus
            translate="no"
            value={note}
            required
            minLength={10}
            maxLength={1000}
            disabled={busy}
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
        <label className="commercial-operations-confirm">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={busy}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          <span>
            {english
              ? 'Restore only the preparation and keep delivery disabled.'
              : 'Restaurar solo la preparación y mantener los envíos desactivados.'}
          </span>
        </label>
        <div className="commercial-operations-actions">
          <button
            type="submit"
            className="primary"
            disabled={busy || !confirmed || note.trim().length < 10}
          >
            {english ? 'Confirm restoration' : 'Confirmar retorno'}
          </button>
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>
            {english ? 'Cancel' : 'Cancelar'}
          </button>
        </div>
      </form>
    </dialog>
  )
}
