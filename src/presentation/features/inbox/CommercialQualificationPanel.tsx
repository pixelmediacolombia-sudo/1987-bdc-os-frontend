import { useEffect, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type {
  CommercialQualificationDetail,
  CommercialQualificationInput,
  CommercialSignal,
  ContactMessage,
} from '../../../domain/contact/contact'
import type { Opportunity } from '../../../domain/opportunity/opportunity'

const STATUS: Record<string, string> = {
  unclassified: 'Aún sin clasificar',
  high_potential: 'Alto potencial',
  ready_to_advance: 'Listo para avanzar',
  not_potential: 'No potencial',
}
const REASON: Record<string, string> = {
  contact_unverified: 'Falta una forma de contacto',
  request_missing: 'Falta una petición concreta',
  purchase_window_missing: 'Falta el plazo de compra',
  intent_unconfirmed: 'Falta confirmar la intención',
  awaiting_bdc_review: 'Pendiente de revisión BDC',
  bdc_confirmed: 'Intención y revisión confirmadas',
  policy_review_not_required: 'Intención confirmada; este dealer no exige revisión BDC',
  buyer_declined: 'El comprador desistió',
  not_in_market: 'No está buscando comprar',
  invalid_request: 'La petición no corresponde a una venta',
}
const empty: CommercialQualificationInput = {
  sourceMessageId: '',
  specificRequest: '',
  purchaseWindow: 'unknown',
  intentConfirmed: false,
  bdcReviewed: false,
  rejectionReason: null,
}
const SIGNAL_REASON: Record<string, string> = {
  opportunity_lost: 'Oportunidad perdida',
  qualification_not_ready: 'La calificación aún no está lista',
  duplicate_qualified_lead: 'Ya existe una señal QualifiedLead para este paso',
  consent_denied: 'El contacto rechazó el consentimiento',
  consent_unconfirmed: 'Falta confirmar el consentimiento',
  source_unverified: 'Falta un clic publicitario comprobado',
  identifier_missing: 'Falta un identificador del contacto',
  meta_permission_missing: 'Faltan permisos o configuración Meta del dealer',
  eligible_for_comparison: 'Condiciones verificadas para comparación',
}
const SIGNAL_STATUS: Record<CommercialSignal['status'], string> = {
  excluded: 'Excluida',
  pending: 'Pendiente',
  compared: 'Comparada',
  sent: 'Acuse técnico de Meta',
  confirmed: 'Confirmada',
  failed: 'Falló el envío',
}
const DELIVERY_ERROR: Record<string, string> = {
  meta_http_400: 'Meta rechazó el evento',
  meta_http_401: 'Meta rechazó la credencial',
  meta_http_403: 'Meta rechazó los permisos',
  meta_http_429: 'Meta limitó las solicitudes',
  meta_http_500: 'Meta no estuvo disponible',
  meta_http_502: 'Meta no confirmó la recepción',
  meta_http_503: 'Meta no estuvo disponible',
  delivery_outcome_unknown: 'Resultado incierto · conciliar antes de reintentar',
  unknown: 'No se pudo completar el envío',
}

export default function CommercialQualificationPanel({
  dealerId,
  conversationId,
  contactId,
  messages,
  canReviewSignals = false,
}: {
  dealerId: string
  conversationId: string
  contactId: string
  messages: ContactMessage[]
  canReviewSignals?: boolean
}) {
  const [detail, setDetail] = useState<CommercialQualificationDetail | null>(null)
  const [draft, setDraft] = useState<CommercialQualificationInput>(empty)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [open, setOpen] = useState(false)
  const [opportunities, setOpportunities] = useState<Opportunity[] | null>(null)
  const [signalLoading, setSignalLoading] = useState(false)
  const [signalSaving, setSignalSaving] = useState('')
  const [signalError, setSignalError] = useState('')
  const [signals, setSignals] = useState<Record<string, CommercialSignal>>({})
  const inbound = messages.filter((message) => message.direction === 'inbound')
  const sourceMessageId = draft.sourceMessageId || inbound.at(-1)?.id || ''

  useEffect(() => {
    let active = true
    setLoading(true)
    setDetail(null)
    setDraft(empty)
    setError('')
    setNotice('')
    setOpen(false)
    setOpportunities(null)
    setSignals({})
    setSignalError('')
    appServices.contacts
      .getCommercialQualification(dealerId, conversationId)
      .then((result) => {
        if (!active) return
        setDetail(result)
        if (result.qualification) {
          const q = result.qualification
          setDraft({
            sourceMessageId: q.sourceMessageId,
            specificRequest: q.specificRequest,
            purchaseWindow: q.purchaseWindow,
            intentConfirmed: q.intentConfirmed,
            bdcReviewed: Boolean(q.bdcReviewedBy),
            rejectionReason: q.rejectionReason,
          })
        }
      })
      .catch((cause: unknown) => {
        if (active)
          setError(cause instanceof Error ? cause.message : 'No pudimos cargar la calificación.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [dealerId, conversationId])

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!sourceMessageId || saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const result = await appServices.contacts.updateCommercialQualification(
        dealerId,
        conversationId,
        { ...draft, sourceMessageId },
      )
      const refreshed = await appServices.contacts.getCommercialQualification(
        dealerId,
        conversationId,
      )
      setDetail(refreshed)
      setNotice(
        result.replayed
          ? 'La calificación ya estaba guardada.'
          : 'Calificación comercial guardada.',
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No pudimos guardar la calificación.')
    } finally {
      setSaving(false)
    }
  }

  async function loadOpportunities() {
    if (!canReviewSignals || opportunities !== null || signalLoading) return
    setSignalLoading(true)
    setSignalError('')
    try {
      const [items, currentSignals] = await Promise.all([
        appServices.opportunities.list(dealerId),
        appServices.contacts.listCommercialSignals(dealerId, conversationId),
      ])
      setOpportunities(items.filter((item) => item.contactId === contactId && !item.archivedAt))
      setSignals(Object.fromEntries(currentSignals.map((signal) => [signal.opportunityId, signal])))
    } catch (cause) {
      setSignalError(
        cause instanceof Error ? cause.message : 'No pudimos cargar las oportunidades.',
      )
    } finally {
      setSignalLoading(false)
    }
  }

  async function compare(opportunityId: string) {
    if (!canReviewSignals) return
    setSignalSaving(opportunityId)
    setSignalError('')
    try {
      const result = await appServices.contacts.compareCommercialSignal(
        dealerId,
        conversationId,
        opportunityId,
      )
      setSignals((current) => ({ ...current, [opportunityId]: result.signal }))
    } catch (cause) {
      setSignalError(cause instanceof Error ? cause.message : 'No pudimos comparar la señal.')
    } finally {
      setSignalSaving('')
    }
  }

  return (
    <>
      <div className="inbox-commercial-launch">
        <div>
          <span className="eyebrow">CALIFICACIÓN COMERCIAL</span>
          <strong
            className={`inbox-commercial-status is-${detail?.qualification?.status ?? 'unclassified'}`}
          >
            {STATUS[detail?.qualification?.status ?? 'unclassified']}
          </strong>
        </div>
        <button type="button" className="secondary" onClick={() => setOpen(true)}>
          Revisar caso
        </button>
      </div>
      {open && (
        <div
          className="overlay inbox-commercial-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !saving) setOpen(false)
          }}
        >
          <section
            className="inbox-commercial-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="inbox-commercial-title"
          >
            <header className="inbox-commercial-modal-header">
              <div>
                <span className="eyebrow">REVISIÓN COMERCIAL · PO-M02</span>
                <h2 id="inbox-commercial-title">Calificación comercial</h2>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Cerrar calificación comercial"
                onClick={() => setOpen(false)}
                disabled={saving}
              >
                ×
              </button>
            </header>
            <strong
              className={`inbox-commercial-status is-${detail?.qualification?.status ?? 'unclassified'}`}
            >
              {STATUS[detail?.qualification?.status ?? 'unclassified']}
            </strong>
            {loading ? (
              <p>Cargando calificación…</p>
            ) : (
              <>
                {detail && (
                  <div className="inbox-commercial-explanation">
                    <p className="inbox-commercial-reason">
                      {detail.qualification
                        ? (REASON[detail.qualification.reasonCode] ??
                          detail.qualification.reasonCode)
                        : 'Sin evaluación guardada.'}
                    </p>
                    <small>
                      Regla {detail.qualification?.ruleVersion ?? 'commercial_qualification_v1'} ·
                      Política {detail.qualification?.policyVersion ?? detail.policy.version}
                    </small>
                  </div>
                )}
                {error && (
                  <p role="alert" className="inbox-action-error">
                    {error}
                  </p>
                )}
                {notice && (
                  <p role="status" className="inbox-reply-success">
                    {notice}
                  </p>
                )}
                {detail && (
                  <form onSubmit={(event) => void save(event)}>
                    <div className="inbox-commercial-fields">
                      <label>
                        Mensaje de origen
                        <select
                          aria-label="Mensaje de origen comercial"
                          value={sourceMessageId}
                          onChange={(event) =>
                            setDraft({ ...draft, sourceMessageId: event.target.value })
                          }
                          required
                        >
                          <option value="">Selecciona un mensaje</option>
                          {inbound.map((message) => (
                            <option key={message.id} value={message.id} translate="no">
                              {new Date(message.createdAt).toLocaleString('es-CO')} ·{' '}
                              {message.content.slice(0, 76)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Petición concreta
                        <input
                          aria-label="Petición concreta"
                          maxLength={160}
                          value={draft.specificRequest}
                          onChange={(event) =>
                            setDraft({ ...draft, specificRequest: event.target.value })
                          }
                          placeholder="Ej. Pregunta por modelo y disponibilidad"
                        />
                      </label>
                      <label>
                        Plazo de compra
                        <select
                          aria-label="Plazo de compra"
                          value={draft.purchaseWindow}
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              purchaseWindow: event.target
                                .value as CommercialQualificationInput['purchaseWindow'],
                            })
                          }
                        >
                          <option value="unknown">Sin confirmar</option>
                          <option value="this_week">Esta semana</option>
                          <option value="this_month">Este mes</option>
                          <option value="later">Más adelante</option>
                        </select>
                      </label>
                      <label>
                        Decisión BDC
                        <select
                          aria-label="Decisión BDC"
                          value={draft.rejectionReason ?? 'none'}
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              rejectionReason:
                                event.target.value === 'none'
                                  ? null
                                  : (event.target.value as NonNullable<
                                      CommercialQualificationInput['rejectionReason']
                                    >),
                              bdcReviewed: event.target.value === 'none' ? draft.bdcReviewed : true,
                            })
                          }
                        >
                          <option value="none">Sin descarte</option>
                          <option value="buyer_declined">El comprador desistió</option>
                          <option value="not_in_market">No está buscando comprar</option>
                          <option value="invalid_request">No corresponde a una venta</option>
                        </select>
                      </label>
                    </div>
                    <div className="inbox-commercial-checks">
                      <label>
                        <input
                          type="checkbox"
                          checked={draft.intentConfirmed}
                          onChange={(event) =>
                            setDraft({ ...draft, intentConfirmed: event.target.checked })
                          }
                        />{' '}
                        Intención de compra confirmada
                      </label>
                      <label>
                        <input
                          type="checkbox"
                          checked={draft.bdcReviewed}
                          onChange={(event) =>
                            setDraft({
                              ...draft,
                              bdcReviewed: event.target.checked,
                              rejectionReason: event.target.checked ? draft.rejectionReason : null,
                            })
                          }
                        />{' '}
                        Revisado por BDC
                      </label>
                    </div>
                    <footer>
                      <small>
                        {detail.policy.requireBdcReview
                          ? 'Para marcar listo se requiere revisión BDC y respuesta humana enviada.'
                          : 'Este dealer no exige revisión BDC para marcar listo.'}{' '}
                        {detail.contactReachable ? '' : 'Falta una forma de contacto.'}
                      </small>
                      <button
                        className="primary"
                        type="submit"
                        disabled={saving || !sourceMessageId}
                      >
                        {saving ? 'Guardando…' : 'Guardar calificación'}
                      </button>
                    </footer>
                  </form>
                )}
                {detail && detail.history.length > 0 && (
                  <details>
                    <summary>Historial de calificación ({detail.history.length})</summary>
                    <ol>
                      {detail.history.map((entry) => (
                        <li key={entry.revision}>
                          v{entry.revision} · {STATUS[entry.status] ?? entry.status} ·{' '}
                          {REASON[entry.reasonCode] ?? entry.reasonCode} ·{' '}
                          {entry.actorName ?? 'Equipo'} ·{' '}
                          {new Date(entry.createdAt).toLocaleString('es-CO')}
                        </li>
                      ))}
                    </ol>
                  </details>
                )}
                {detail && canReviewSignals && (
                  <details
                    className="inbox-commercial-signals"
                    onToggle={(event) => {
                      if (event.currentTarget.open) void loadOpportunities()
                    }}
                  >
                    <summary>Revisar señal comercial por oportunidad</summary>
                    <p>
                      Esta revisión no envía eventos. La entrega, si se habilita, ocurre por
                      separado.
                    </p>
                    {signalLoading && <p>Cargando oportunidades…</p>}
                    {signalError && (
                      <p role="alert" className="inbox-action-error">
                        {signalError}
                      </p>
                    )}
                    {opportunities?.length === 0 && (
                      <p>Este contacto no tiene oportunidades vinculadas.</p>
                    )}
                    {opportunities?.map((opportunity) => {
                      const signal = signals[opportunity.id]
                      const isQa =
                        signal && ['local_qa_fixture', 'apx_g08_qa'].includes(signal.reasonCode)
                      return (
                        <div className="inbox-commercial-signal-row" key={opportunity.id}>
                          <div>
                            <strong>{opportunity.title}</strong>
                            <small>
                              {signal
                                ? isQa
                                  ? 'QA local · sin entrega real'
                                  : `${SIGNAL_STATUS[signal.status]} · ${SIGNAL_REASON[signal.reasonCode] ?? signal.reasonCode}`
                                : 'Sin comparar'}
                            </small>
                            {signal?.deliveryError && (
                              <small>
                                {DELIVERY_ERROR[signal.deliveryError] ?? signal.deliveryError}
                              </small>
                            )}
                            {signal?.providerAckId && !isQa && (
                              <small>Acuse técnico recibido · ID {signal.providerAckId}</small>
                            )}
                            {signal?.emitter && (
                              <small>
                                Emisor: {signal.emitter === 'hgs_direct' ? 'HGS directo' : 'GHL'} ·
                                v{signal.routeVersion ?? '—'}
                              </small>
                            )}
                          </div>
                          <button
                            type="button"
                            className="secondary"
                            disabled={Boolean(signalSaving)}
                            onClick={() => void compare(opportunity.id)}
                          >
                            {signalSaving === opportunity.id ? 'Comparando…' : 'Comparar'}
                          </button>
                        </div>
                      )
                    })}
                  </details>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </>
  )
}
