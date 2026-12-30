import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type { PilotDetails, PilotRun } from '../../../domain/dealer/pilot-rehearsal'
import type { Language } from '../../i18n/strings'
import { useUnsavedWorkspaceChanges } from '../../app/WorkspaceNavigation'
import './pilot-rehearsal.css'

const checkLabels: Record<string, [string, string]> = {
  records_preserved: [
    'Registros completos y sin diferencias',
    'Complete records without differences',
  ],
  same_buyer: ['Un mismo comprador en todo el recorrido', 'The same buyer throughout the journey'],
  ad_b_origin: ['Origen conservado en el anuncio B', 'Ad B source preserved'],
  assigned_advisor: [
    'Responsable coherente en BDC, oportunidad y citas',
    'Consistent owner across BDC, opportunity and appointments',
  ],
  human_takeover: ['Atención humana; SofIA no envía', 'Human handling; SofIA does not send'],
  human_reply_qa_history: [
    'Respuesta humana de historial QA, sin acuse real',
    'Historical QA human reply without a real receipt',
  ],
  commercial_qualification: [
    'Calificación QA revisada con origen B',
    'Reviewed QA qualification with ad B source',
  ],
  inventory_alternative: [
    'VIN de origen y alternativa identificados',
    'Source VIN and alternative identified',
  ],
  single_frozen_signal: [
    'Una señal estable y bloqueada para envío',
    'One stable signal blocked from delivery',
  ],
  original_routes_preserved: [
    'Selecciones de emisor anteriores conservadas',
    'Previous emitter selections preserved',
  ],
  no_external_activity: [
    'Sin salidas adicionales ni actividad pendiente',
    'No additional outgoing or pending activity',
  ],
  arrival_is_not_sale: [
    'La llegada por sí sola no acredita venta',
    'Arrival alone does not prove a sale',
  ],
  alternative_sale_qa: [
    'Venta sintética de la alternativa vinculada',
    'Linked synthetic sale of the alternative',
  ],
}
const kindLabels: Record<string, [string, string]> = {
  contact: ['Contacto', 'Contact'],
  conversation: ['Conversación', 'Conversation'],
  message: ['Mensaje de historial QA', 'QA history message'],
  touchpoint: ['Origen publicitario', 'Advertising source'],
  inventory: ['Unidad de inventario QA', 'QA inventory unit'],
  inventorySource: ['Fuente de inventario QA', 'QA inventory source'],
  assistance: ['Atención humana', 'Human handling'],
  qualification: ['Calificación comercial', 'Commercial qualification'],
  qualificationHistory: ['Historial de calificación', 'Qualification history'],
  opportunity: ['Oportunidad', 'Opportunity'],
  appointment: ['Cita', 'Appointment'],
  evidence: ['Llegada / venta QA', 'Arrival / QA sale'],
  task: ['Tarea', 'Task'],
  signal: ['Señal comercial QA', 'QA commercial signal'],
}

export default function PilotRehearsalPanel({
  dealerId,
  language = 'es',
}: {
  dealerId: string
  language?: Language
}) {
  const en = language === 'en'
  const t = (es: string, english: string) => (en ? english : es)
  const headingId = useId()
  const [items, setItems] = useState<PilotRun[]>([])
  const [canManage, setCanManage] = useState(false)
  const [details, setDetails] = useState<PilotDetails | null>(null)
  const [caseKey, setCaseKey] = useState('qa-p01-permanent')
  const [title, setTitle] = useState('APX-P01 QA-018 · piloto integral')
  const [dirty, setDirty] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [confirmation, setConfirmation] = useState<'prepare' | 'verify' | 'return' | null>(null)
  const sequence = useRef(0)
  const opener = useRef<HTMLElement | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const states: Record<string, string> = {
    prepared: t('Caso QA preparado', 'QA case prepared'),
    verified: t('Conciliado en QA', 'Reconciled in QA'),
    needs_review: t('Requiere revisión', 'Needs review'),
    returned: t('Retorno QA registrado', 'QA return recorded'),
  }
  const gates = [
    t('Datos propios', 'Owned data'),
    t('Operación desde APEX', 'Operations from APEX'),
    t('Canales y eventos directos', 'Direct channels and events'),
    t('Piloto y retorno', 'Pilot and return'),
  ]
  const pending = [
    t(
      'Inventario real del dealer y restauración completa pendientes.',
      'Real dealer inventory and full restoration remain pending.',
    ),
    t(
      'Aceptación operativa, modelo/proveedores y conciliación DMS pendientes.',
      'Operating acceptance, model/providers and DMS reconciliation remain pending.',
    ),
    t(
      'Activos, credenciales y acuses reales por canal pendientes.',
      'Assets, credentials and real channel receipts remain pending.',
    ),
    t(
      'Corte autorizado, operación real y reversión real pendientes.',
      'Authorized cutover, real operation and real rollback remain pending.',
    ),
  ]

  useEffect(() => {
    const ticket = ++sequence.current
    setItems([])
    setCanManage(false)
    setDetails(null)
    setConfirmation(null)
    setError('')
    setNotice('')
    setBusy(false)
    setDirty(false)
    setLoading(true)
    void appServices.pilotRehearsals
      .list(dealerId)
      .then((data) => {
        if (ticket !== sequence.current) return
        setItems(data.items)
        setCanManage(data.canManage)
      })
      .catch(() => {
        if (ticket === sequence.current)
          setError(
            t(
              'No pudimos consultar los ensayos. Puedes reintentar.',
              'Could not load rehearsals. You can retry.',
            ),
          )
      })
      .finally(() => {
        if (ticket === sequence.current) setLoading(false)
      })
    return () => {
      sequence.current++
    }
  }, [dealerId, en])

  useUnsavedWorkspaceChanges({
    dirty: dirty || Boolean(confirmation),
    busy,
    label: t('piloto integral QA', 'integrated QA pilot'),
    discard: () => {
      setDirty(false)
      setConfirmation(null)
    },
  })

  async function run(action: (ticket: number) => Promise<void>) {
    if (busy) return
    const ticket = sequence.current
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action(ticket)
    } catch (cause) {
      if (ticket === sequence.current)
        setError(
          en
            ? 'Could not complete the QA operation. Existing records are preserved. Refresh and review the evidence before retrying.'
            : cause instanceof Error
              ? cause.message
              : 'No pudimos completar el ensayo.',
        )
    } finally {
      if (ticket === sequence.current) setBusy(false)
    }
  }

  async function refresh(ticket: number, id = details?.id) {
    const [list, selected] = await Promise.all([
      appServices.pilotRehearsals.list(dealerId),
      id ? appServices.pilotRehearsals.details(dealerId, id) : Promise.resolve(null),
    ])
    if (ticket !== sequence.current) return
    setItems(list.items)
    setCanManage(list.canManage)
    setDetails(selected)
    setLoading(false)
  }

  function confirm(action: NonNullable<typeof confirmation>, target: HTMLElement) {
    opener.current = target
    setError('')
    setConfirmation(action)
  }

  function closeConfirmation() {
    setConfirmation(null)
    const ticket = sequence.current
    window.setTimeout(() => {
      if (ticket !== sequence.current) return
      if (opener.current?.isConnected && !opener.current.matches(':disabled'))
        opener.current.focus()
      else heading.current?.focus()
    }, 0)
  }

  async function commit(note: string) {
    await run(async (ticket) => {
      let id = details?.id
      let matched = true
      if (confirmation === 'prepare') {
        id = (await appServices.pilotRehearsals.prepare(dealerId, caseKey, title)).id
      } else if (details && (confirmation === 'verify' || confirmation === 'return')) {
        matched = (await appServices.pilotRehearsals.record(dealerId, details, confirmation, note))
          .matched
      } else return
      await refresh(ticket, id)
      if (ticket !== sequence.current) return
      setDirty(false)
      closeConfirmation()
      setNotice(
        matched
          ? t(
              'Ensayo QA registrado. Se conservan los datos y los emisores; no hubo envíos reales.',
              'QA rehearsal recorded. Data and emitters are preserved; no real delivery occurred.',
            )
          : t(
              'Revisión registrada con diferencias. No se aprobó el caso ni se sobrescribieron datos.',
              'Review recorded with differences. The case was not approved and data was not overwritten.',
            ),
      )
    })
  }

  const actual = (kind: string, key?: string) =>
    details?.comparisons.find((row) => row.kind === kind && row.key === key)?.actual
  const show = (value: unknown) => (value === null || value === undefined ? '—' : String(value))
  return (
    <section className="pilot-rehearsal" aria-labelledby={headingId} aria-busy={busy || loading}>
      <h3 id={headingId} ref={heading} tabIndex={-1}>
        {t('Piloto integral', 'Integrated pilot')}
      </h3>
      <p>
        {t(
          'Ensayo local del recorrido anuncio → conversación → calificación → cita → llegada → venta QA. No autoriza corte, retiro de GHL ni operación productiva.',
          'Local rehearsal of ad → conversation → qualification → appointment → arrival → QA sale. It does not authorize cutover, GHL removal or production operation.',
        )}
      </p>
      {!loading && !canManage && (
        <p role="note">
          {t(
            'Consulta del gestor. El administrador global prepara, concilia y registra el retorno QA.',
            'Manager read-only access. The global administrator prepares, reconciles and records the QA return.',
          )}
        </p>
      )}
      {loading && <p role="status">{t('Consultando ensayos…', 'Loading rehearsals…')}</p>}
      <div className="pilot-actions">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => void run((ticket) => refresh(ticket))}
        >
          {t('Actualizar expediente', 'Refresh dossier')}
        </button>
      </div>
      {error && !confirmation && (
        <p role="alert" className="pilot-message is-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="pilot-message">
          {notice}
        </p>
      )}
      {canManage && (
        <form
          className="pilot-prepare"
          aria-label={t('Preparar piloto QA', 'Prepare QA pilot')}
          onSubmit={(event) => {
            event.preventDefault()
            confirm(
              'prepare',
              event.currentTarget.querySelector('button[type="submit"]') as HTMLElement,
            )
          }}
        >
          <p>
            {t(
              'La preparación agrega un caso sintético propio. Repetir su clave conserva el mismo caso y cualquier cambio manual; no reinicia sus datos.',
              'Preparation adds an owned synthetic case. Repeating its key preserves the same case and manual changes; it does not reset data.',
            )}
          </p>
          <label>
            {t('Clave del caso QA', 'QA case key')}
            <input
              value={caseKey}
              required
              maxLength={80}
              pattern="qa-p01-[a-z0-9-]+"
              translate="no"
              disabled={busy}
              onChange={(event) => {
                setCaseKey(event.target.value)
                setDirty(true)
              }}
            />
          </label>
          <label>
            {t('Nombre del caso QA', 'QA case name')}
            <input
              value={title}
              required
              maxLength={100}
              pattern="APX-P01 QA.*"
              translate="no"
              disabled={busy}
              onChange={(event) => {
                setTitle(event.target.value)
                setDirty(true)
              }}
            />
          </label>
          <button type="submit" className="primary" disabled={busy}>
            {t('Revisar preparación QA', 'Review QA preparation')}
          </button>
        </form>
      )}
      {!loading && !items.length && (
        <p>{t('Aún no hay ensayos del piloto.', 'No pilot rehearsals yet.')}</p>
      )}
      <div className="pilot-runs">
        {items.map((item) => (
          <article key={item.id}>
            <div>
              <strong translate="no">{item.title}</strong>
              <p>
                {states[item.state]} · v{item.version} · QA
              </p>
              <small translate="no">{item.caseKey}</small>
            </div>
            <button
              type="button"
              className="secondary"
              disabled={busy || dirty}
              onClick={() => void run((ticket) => refresh(ticket, item.id))}
            >
              {t('Ver expediente', 'View dossier')}
            </button>
          </article>
        ))}
      </div>
      {details && (
        <section className="pilot-detail">
          <h4 translate="no">{details.title}</h4>
          <p>
            {states[details.state]} · v{details.version} ·{' '}
            {details.matched
              ? t('Evidencia QA coincidente', 'Matching QA evidence')
              : t('Evidencia con diferencias', 'Evidence has differences')}
          </p>
          <p className="pilot-scope">
            {t(
              'Producción: pendiente. La respuesta humana archivada y el folio son sintéticos. No acreditan entrega, venta DMS ni retorno real de un proveedor.',
              'Production: pending. The archived human reply and sale reference are synthetic. They do not prove delivery, a DMS sale or a real provider rollback.',
            )}
          </p>
          <div className="pilot-journey">
            <article>
              <h5>{t('Anuncio B y comprador', 'Ad B and buyer')}</h5>
              <p translate="no">{show(actual('contact', details.refs.contact)?.display_name)}</p>
              <p translate="no">{show(actual('touchpoint', details.refs.touchpointB)?.ad_id)}</p>
              <p>
                VIN B:{' '}
                <span translate="no">
                  {show(actual('touchpoint', details.refs.touchpointB)?.advertised_vehicle_vin)}
                </span>
              </p>
            </article>
            <article>
              <h5>{t('Conversación y operación', 'Conversation and operation')}</h5>
              <p>
                {actual('assistance', details.refs.conversation)?.mode === 'human'
                  ? t(
                      'Atención humana; historial de revisión QA.',
                      'Human handling; historical QA review.',
                    )
                  : t(
                      'La atención cambió o falta; revisar.',
                      'Handling changed or is missing; review required.',
                    )}
              </p>
              <p>
                {t('Calificación', 'Qualification')}:{' '}
                <span translate="no">
                  {show(actual('qualification', details.refs.contact)?.status)}
                </span>
              </p>
              <p>
                {t('Etapa', 'Stage')}:{' '}
                <span translate="no">
                  {show(actual('opportunity', details.refs.opportunity)?.stage)}
                </span>
              </p>
            </article>
            <article>
              <h5>{t('Llegada y alternativa', 'Arrival and alternative')}</h5>
              <p>
                {t(
                  'Dos citas; la primera registra solo llegada.',
                  'Two appointments; the first records arrival only.',
                )}
              </p>
              <p>
                VIN:{' '}
                <span translate="no">
                  {show(actual('appointment', details.refs.saleAppointment)?.vehicle_vin)}
                </span>
              </p>
              <p translate="no">
                {show(actual('evidence', details.refs.saleAppointment)?.sale_folio)}
              </p>
            </article>
            <article>
              <h5>{t('Señal y emisor', 'Signal and emitter')}</h5>
              <p translate="no">{show(actual('signal', details.refs.signal)?.emitter)}</p>
              <p>
                {actual('signal', details.refs.signal)?.delivery_review_required === true &&
                !actual('signal', details.refs.signal)?.provider_ack_id
                  ? t('Señal QA congelada; sin acuse real.', 'Frozen QA signal; no real receipt.')
                  : t(
                      'El bloqueo o la evidencia de señal cambió; revisar.',
                      'The signal hold or evidence changed; review required.',
                    )}
              </p>
              <p>
                {t('Rutas anteriores', 'Previous routes')}:{' '}
                {details.routesMatch
                  ? t('Conservadas', 'Preserved')
                  : t('Cambiaron; revisar', 'Changed; review required')}
              </p>
            </article>
          </div>
          <h4>{t('Cuatro puertas del piloto', 'Four pilot gates')}</h4>
          <div className="pilot-gates">
            {gates.map((gate, index) => {
              const checks = details.checks.filter((entry) => entry.gate === index + 1)
              const passed = checks.every((entry) => entry.passed)
              return (
                <article key={gate}>
                  <h5>
                    {index + 1}. {gate}
                  </h5>
                  <p>
                    {passed
                      ? t('Criterios del caso QA coincidentes', 'Matching QA case criteria')
                      : t('Revisar diferencias del caso QA', 'Review QA case differences')}
                    {index === 3 && details.state !== 'returned'
                      ? t(' · Retorno QA aún no registrado', ' · QA return not yet recorded')
                      : ''}
                  </p>
                  <ul>
                    {checks.map((entry) => (
                      <li key={entry.code}>
                        <span className={entry.passed ? 'pilot-pass' : 'pilot-fail'}>
                          {entry.passed ? t('Cumple QA', 'QA pass') : t('No cumple QA', 'QA fail')}
                        </span>{' '}
                        · {checkLabels[entry.code]?.[en ? 1 : 0] ?? entry.code}
                      </li>
                    ))}
                  </ul>
                  <p className="pilot-real-pending">{pending[index]}</p>
                </article>
              )
            })}
          </div>
          <h4>{t('Conciliación de registros', 'Record reconciliation')}</h4>
          <p>
            {t('Coincidentes', 'Matching')}:{' '}
            {details.comparisons.filter((row) => row.matches).length} ·{' '}
            {t('Diferencias', 'Differences')}:{' '}
            {details.comparisons.filter((row) => !row.matches).length}
          </p>
          <div className="pilot-records">
            {details.comparisons.map((row) => (
              <details key={`${row.kind}:${row.key}`}>
                <summary>
                  {kindLabels[row.kind]?.[en ? 1 : 0] ?? row.kind} ·{' '}
                  {row.matches ? t('Coincidente', 'Matching') : t('Diferencias', 'Differences')} ·{' '}
                  <span translate="no">{row.key}</span>
                </summary>
                {!row.matches && <p translate="no">{row.changedFields.join(', ')}</p>}
                <div className="pilot-json">
                  <div>
                    <h5>{t('Preparado originalmente', 'Originally prepared')}</h5>
                    <pre translate="no">{JSON.stringify(row.snapshot, null, 2)}</pre>
                  </div>
                  <div>
                    <h5>{t('Registro actual', 'Current record')}</h5>
                    <pre translate="no">{JSON.stringify(row.actual, null, 2)}</pre>
                  </div>
                </div>
              </details>
            ))}
          </div>
          <h4>{t('Actividad del caso', 'Case activity')}</h4>
          <dl className="pilot-safety">
            <dt>{t('Salidas adicionales al historial QA', 'Outgoing beyond QA history')}</dt>
            <dd>{details.safety.outboundMessages}</dd>
            <dt>{t('Acuses reales registrados', 'Recorded real receipts')}</dt>
            <dd>{details.safety.providerReceipts}</dd>
            <dt>{t('Eventos de automatización', 'Automation events')}</dt>
            <dd>{details.safety.automationEvents}</dd>
            <dt>{t('Eventos CAPI anteriores', 'Legacy CAPI events')}</dt>
            <dd>{details.safety.legacyEvents}</dd>
            <dt>{t('Recordatorios activos', 'Active reminders')}</dt>
            <dd>{details.safety.activeReminders}</dd>
            <dt>{t('Señales / vínculos adicionales', 'Signals / additional links')}</dt>
            <dd>
              {details.safety.signals} / {details.safety.unexpectedLinks}
            </dd>
          </dl>
          {canManage && (
            <div className="pilot-actions">
              <button
                type="button"
                className="primary"
                disabled={busy || details.state === 'returned'}
                onClick={(event) => confirm('verify', event.currentTarget)}
              >
                {t('Registrar conciliación QA', 'Record QA reconciliation')}
              </button>
              <button
                type="button"
                className="secondary"
                disabled={busy || !details.canReturn}
                onClick={(event) => confirm('return', event.currentTarget)}
              >
                {t('Registrar retorno QA', 'Record QA return')}
              </button>
            </div>
          )}
          <h4>{t('Historial del ensayo · últimas 50', 'Rehearsal history · latest 50')}</h4>
          <ol className="pilot-history">
            {details.events.map((entry) => (
              <li key={entry.id}>
                <strong>
                  v{entry.version} ·{' '}
                  {entry.action === 'prepare'
                    ? t('Preparación QA', 'QA preparation')
                    : entry.action === 'verify'
                      ? t('Conciliación QA', 'QA reconciliation')
                      : t('Retorno QA del expediente', 'QA dossier return')}
                </strong>
                <p translate="no">
                  {entry.actor} · {new Date(entry.createdAt).toLocaleString(en ? 'en-US' : 'es-CO')}
                </p>
                <p translate="no">{entry.note}</p>
                <p>
                  {entry.matched
                    ? t('Evidencia coincidente en ese momento.', 'Evidence matched at that time.')
                    : t(
                        'Diferencias registradas; no aprobado.',
                        'Differences recorded; not approved.',
                      )}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}
      {confirmation && (
        <PilotConfirmation
          action={confirmation}
          en={en}
          busy={busy}
          error={error}
          onClose={closeConfirmation}
          onConfirm={(note) => void commit(note)}
        />
      )}
    </section>
  )
}

function PilotConfirmation({
  action,
  en,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  action: 'prepare' | 'verify' | 'return'
  en: boolean
  busy: boolean
  error: string
  onClose: () => void
  onConfirm: (note: string) => void
}) {
  const t = (es: string, english: string) => (en ? english : es)
  const title = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [note, setNote] = useState('')
  const [confirmed, setConfirmed] = useState(false)
  useEffect(() => {
    const current = dialog.current
    current?.showModal()
    return () => current?.close()
  }, [])
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!busy && confirmed && (action === 'prepare' || note.trim().length >= 10))
      onConfirm(note.trim())
  }
  return (
    <dialog
      ref={dialog}
      className="pilot-dialog"
      aria-labelledby={title}
      onKeyDown={(event) => {
        if (event.key === 'Escape') event.stopPropagation()
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <form onSubmit={submit}>
        <h3 id={title}>
          {action === 'prepare'
            ? t('Preparar caso integral QA', 'Prepare integrated QA case')
            : action === 'verify'
              ? t('Conciliar expediente QA', 'Reconcile QA dossier')
              : t('Registrar retorno local QA', 'Record local QA return')}
        </h3>
        <p>
          {t(
            'La evidencia se volverá a comprobar. No se sobrescriben registros ni se cambian rutas o emisores. El retorno registra el cierre local del expediente y conserva el caso; no acredita una reversión real de proveedor.',
            'Evidence will be checked again. Records are not overwritten and routes or emitters are not changed. The return records local dossier closure and preserves the case; it does not prove a real provider rollback.',
          )}
        </p>
        {error && (
          <p role="alert" className="pilot-message is-error">
            {error}
          </p>
        )}
        {action !== 'prepare' && (
          <label>
            {t('Motivo y observaciones QA', 'QA reason and notes')}
            <textarea
              autoFocus
              value={note}
              required
              minLength={10}
              maxLength={1000}
              translate="no"
              disabled={busy}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        )}
        <label className="pilot-check">
          <input
            type="checkbox"
            checked={confirmed}
            disabled={busy}
            onChange={(event) => setConfirmed(event.target.checked)}
          />
          <span>
            {t(
              'Confirmo el ensayo local sin corte ni envíos a proveedores.',
              'I confirm the local rehearsal without cutover or provider delivery.',
            )}
          </span>
        </label>
        <div className="pilot-actions">
          <button
            type="submit"
            className="primary"
            disabled={busy || !confirmed || (action !== 'prepare' && note.trim().length < 10)}
          >
            {t('Confirmar operación QA', 'Confirm QA operation')}
          </button>
          <button type="button" className="secondary" disabled={busy} onClick={onClose}>
            {t('Cancelar', 'Cancel')}
          </button>
        </div>
      </form>
    </dialog>
  )
}
