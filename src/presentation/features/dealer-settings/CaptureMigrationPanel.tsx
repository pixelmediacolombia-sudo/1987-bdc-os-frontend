import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { appServices } from '../../../core/container'
import type {
  CaptureBatch,
  CaptureCommand,
  CaptureDetails,
  CaptureInventory,
  CapturePreview,
} from '../../../domain/dealer/capture-migration'
import type { Language } from '../../i18n/strings'
import { useUnsavedWorkspaceChanges } from '../../app/WorkspaceNavigation'
import './capture-migration.css'

export default function CaptureMigrationPanel({
  dealerId,
  language = 'es',
}: {
  dealerId: string
  language?: Language
}) {
  const en = language === 'en'
  const t = (es: string, english: string) => (en ? english : es)
  const heading = useId()
  const [items, setItems] = useState<CaptureBatch[]>([])
  const [canManage, setCanManage] = useState(false)
  const [bundle, setBundle] = useState<CaptureInventory | null>(null)
  const [preview, setPreview] = useState<CapturePreview | null>(null)
  const [details, setDetails] = useState<CaptureDetails | null>(null)
  const [confirmation, setConfirmation] = useState<'register' | 'prepare' | 'return' | null>(null)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [locked, setLocked] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const generation = useRef(0)
  const file = useRef<HTMLInputElement>(null)
  const opener = useRef<HTMLElement | null>(null)
  const headingElement = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    const ticket = ++generation.current
    setItems([])
    setDetails(null)
    setBundle(null)
    setPreview(null)
    setConfirmation(null)
    setCanManage(false)
    setError('')
    setNotice('')
    setLocked(false)
    setBusy(false)
    setLoading(true)
    void appServices.captureMigrations
      .list(dealerId)
      .then((data) => {
        if (ticket !== generation.current) return
        setItems(data.items)
        setCanManage(data.canManage)
      })
      .catch(() => {
        if (ticket === generation.current)
          setError(
            t(
              'No pudimos consultar el inventario. Puedes reintentar.',
              'Could not load the inventory. You can retry.',
            ),
          )
      })
      .finally(() => {
        if (ticket === generation.current) setLoading(false)
      })
    return () => {
      generation.current++
    }
  }, [dealerId, en])

  useUnsavedWorkspaceChanges({
    dirty: Boolean(bundle) || locked,
    busy,
    label: t('formularios y páginas QA', 'QA forms and pages'),
    discard: () => {
      setBundle(null)
      setPreview(null)
      setDetails(null)
      setLocked(false)
    },
  })

  async function run(action: (ticket: number) => Promise<void>) {
    if (busy) return false
    const ticket = generation.current
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action(ticket)
      return ticket === generation.current
    } catch (cause) {
      if (ticket === generation.current)
        setError(
          cause instanceof Error
            ? cause.message
            : t('No pudimos completar el ensayo.', 'Could not complete the rehearsal.'),
        )
      return false
    } finally {
      if (ticket === generation.current) setBusy(false)
    }
  }

  async function refresh(ticket: number, id = details?.id) {
    const [list, selected] = await Promise.all([
      appServices.captureMigrations.list(dealerId),
      id ? appServices.captureMigrations.details(dealerId, id) : Promise.resolve(null),
    ])
    if (ticket !== generation.current) return
    setItems(list.items)
    setCanManage(list.canManage)
    setDetails(selected)
    setLoading(false)
  }

  async function sample() {
    await run(async (ticket) => {
      const data = await appServices.captureMigrations.demo(dealerId)
      if (ticket !== generation.current) return
      setBundle(data.bundle)
      setPreview(null)
    })
  }

  async function read(selected?: File) {
    if (!selected) return
    await run(async (ticket) => {
      if (selected.size > 100000)
        throw new Error(t('El inventario supera 100 KB.', 'The inventory exceeds 100 KB.'))
      const data = JSON.parse(await selected.text())
      if (
        !data ||
        Array.isArray(data) ||
        typeof data !== 'object' ||
        typeof data.locationName !== 'string' ||
        typeof data.locationId !== 'string'
      )
        throw new Error(
          t('Revisa la estructura del inventario QA.', 'Review the QA inventory structure.'),
        )
      if (ticket !== generation.current) return
      setBundle(data)
      setPreview(null)
    })
  }

  function confirm(action: NonNullable<typeof confirmation>, target: HTMLElement) {
    opener.current = target
    setError('')
    setConfirmation(action)
  }

  function closeConfirmation() {
    setConfirmation(null)
    const ticket = generation.current
    window.setTimeout(() => {
      if (ticket !== generation.current) return
      if (opener.current?.isConnected && !opener.current.matches(':disabled'))
        opener.current.focus()
      else headingElement.current?.focus()
    }, 0)
  }

  async function commit(note: string) {
    await run(async (ticket) => {
      let id = details?.id
      if (confirmation === 'register' && preview?.canRegister) {
        id = (await appServices.captureMigrations.register(dealerId, preview)).id
      } else if (details && (confirmation === 'prepare' || confirmation === 'return')) {
        await appServices.captureMigrations.select(dealerId, details, confirmation, note)
      } else return
      await refresh(ticket, id)
      if (ticket !== generation.current) return
      setBundle(null)
      setPreview(null)
      closeConfirmation()
      setNotice(
        t(
          'Operación QA registrada. Sin redirecciones ni envíos externos.',
          'QA operation recorded. No redirects or external delivery.',
        ),
      )
    })
  }

  const owner = (value: string) => (value === 'ghl' ? 'GHL' : t('Alternativa QA', 'QA alternative'))
  return (
    <section className="capture-migration" aria-labelledby={heading} aria-busy={busy || loading}>
      <h3 id={heading} ref={headingElement} tabIndex={-1}>
        {t('Formularios y páginas', 'Forms and pages')}
      </h3>
      <p>
        {t(
          'Inventario y ensayo de captura, campos, origen y consentimiento. Las URLs QA no se publican ni se redirigen; GHL real conserva su operación.',
          'Inventory and rehearsal of capture, fields, source and consent. QA URLs are not published or redirected; real GHL operations remain active.',
        )}
      </p>
      {!canManage && !loading && (
        <p role="note">
          {t(
            'Consulta del gestor. El administrador global opera los ensayos locales.',
            'Manager read-only access. The global administrator operates local rehearsals.',
          )}
        </p>
      )}
      {loading && <p role="status">{t('Consultando inventario…', 'Loading inventory…')}</p>}
      <div className="capture-actions">
        <button
          type="button"
          className="secondary"
          disabled={busy}
          onClick={() => void run((ticket) => refresh(ticket))}
        >
          {t('Actualizar inventario', 'Refresh inventory')}
        </button>
        {canManage && (
          <>
            <button
              type="button"
              className="secondary"
              disabled={busy || locked}
              onClick={() => void sample()}
            >
              {t('Preparar ejemplo QA', 'Prepare QA sample')}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy || locked}
              onClick={() => file.current?.click()}
            >
              {t('Cargar inventario QA', 'Load QA inventory')}
            </button>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              hidden
              aria-label={t('Archivo de inventario QA', 'QA inventory file')}
              onChange={(event) => {
                void read(event.target.files?.[0])
                event.target.value = ''
              }}
            />
          </>
        )}
      </div>
      {error && !confirmation && (
        <p role="alert" className="capture-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="capture-notice">
          {notice}
        </p>
      )}
      {canManage && bundle && (
        <section className="capture-preview">
          <h4>{t('Vista previa del inventario', 'Inventory preview')}</h4>
          <p translate="no">
            {bundle.locationName ?? 'QA'} · {bundle.locationId ?? '—'}
          </p>
          <div className="capture-actions">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() =>
                void run(async (ticket) => {
                  const data = await appServices.captureMigrations.preview(dealerId, bundle)
                  if (ticket === generation.current) setPreview(data)
                })
              }
            >
              {t('Validar inventario', 'Validate inventory')}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                setBundle(null)
                setPreview(null)
              }}
            >
              {t('Descartar borrador', 'Discard draft')}
            </button>
          </div>
          {preview && (
            <>
              <p>
                {t('Formularios', 'Forms')}: {preview.forms} · {t('Páginas', 'Pages')}:{' '}
                {preview.pages} · {t('En uso', 'In use')}: {preview.activeAssets}
              </p>
              <p>
                {preview.canRegister
                  ? t(
                      'Mapeo y consentimiento conservados. Listo para registrar.',
                      'Mapping and consent preserved. Ready to register.',
                    )
                  : t(
                      'Hay diferencias que bloquean el registro.',
                      'Differences block registration.',
                    )}
              </p>
              {preview.issues.map((issue) => (
                <p key={`${issue.assetId}:${issue.code}`} translate="no">
                  {issue.assetId} · {issue.code}
                </p>
              ))}
              <button
                type="button"
                className="primary"
                disabled={busy || !preview.canRegister}
                onClick={(event) => confirm('register', event.currentTarget)}
              >
                {t('Revisar registro QA', 'Review QA registration')}
              </button>
            </>
          )}
        </section>
      )}
      {!loading && !items.length && (
        <p>
          {t(
            'Aún no hay inventarios de formularios y páginas.',
            'No forms or pages inventories yet.',
          )}
        </p>
      )}
      <div className="capture-batches">
        {items.map((item) => (
          <article key={item.id}>
            <div>
              <strong translate="no">{item.locationName}</strong>
              <p>
                {owner(item.owner)} · v{item.version} · QA ·{' '}
                {t('Envío desactivado', 'Delivery disabled')}
              </p>
            </div>
            <button
              type="button"
              className="secondary"
              disabled={busy || locked}
              onClick={() => void run((ticket) => refresh(ticket, item.id))}
            >
              {t('Ver inventario', 'View inventory')}
            </button>
          </article>
        ))}
      </div>
      {details && (
        <section className="capture-detail">
          <h4 translate="no">{details.locationName}</h4>
          <p>
            {t('Selección local', 'Local selection')}: {owner(details.owner)} · v{details.version} ·{' '}
            {t('Sin cambios en GHL real', 'No changes to real GHL')}
          </p>
          <div
            className="capture-table"
            tabIndex={0}
            aria-label={t('Inventario de activos QA', 'QA asset inventory')}
          >
            <table>
              <thead>
                <tr>
                  <th>{t('Activo y uso', 'Asset and usage')}</th>
                  <th>{t('Origen y alternativa QA', 'Source and QA alternative')}</th>
                  <th>{t('Campos y consentimiento', 'Fields and consent')}</th>
                </tr>
              </thead>
              <tbody>
                {details.bundle.assets.map((asset) => (
                  <tr key={asset.id}>
                    <td>
                      <strong translate="no">{asset.name}</strong>
                      <span>
                        {asset.kind === 'form' ? t('Formulario', 'Form') : t('Página', 'Page')} ·{' '}
                        {asset.inUse ? t('En uso', 'In use') : t('Sin uso', 'Not in use')}
                      </span>
                      <small translate="no">{asset.id}</small>
                    </td>
                    <td>
                      <span translate="no">{asset.sourceUrl}</span>
                      <span translate="no">{asset.alternativeUrl}</span>
                    </td>
                    <td>
                      {asset.kind === 'page' ? (
                        <span translate="no">{asset.formId}</span>
                      ) : (
                        <>
                          <ul>
                            {asset.fields.map((field) => (
                              <li key={field.key}>
                                <span translate="no">
                                  {field.key} → {field.target}
                                </span>{' '}
                                ·{' '}
                                {field.required
                                  ? t('Obligatorio', 'Required')
                                  : t('Opcional', 'Optional')}
                              </li>
                            ))}
                          </ul>
                          <details>
                            <summary>{t('Textos de consentimiento', 'Consent notices')}</summary>
                            <p translate="no">{asset.consent?.processingText}</p>
                            <p translate="no">{asset.consent?.marketingText}</p>
                            <p translate="no">{asset.consent?.policyUrl}</p>
                          </details>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p>
            {t('Activos pendientes de ensayo', 'Assets awaiting rehearsal')}:{' '}
            {details.missingAssets.length}
            {details.missingAssets.length > 0 && (
              <span translate="no"> · {details.missingAssets.join(', ')}</span>
            )}
          </p>
          {canManage && (
            <>
              <CaptureRehearsal
                key={details.id}
                details={details}
                en={en}
                busy={busy}
                onLock={setLocked}
                onSubmit={async (capture) =>
                  run(async (ticket) => {
                    const result = await appServices.captureMigrations.rehearse(
                      dealerId,
                      details,
                      capture,
                    )
                    await refresh(ticket, details.id)
                    if (ticket === generation.current)
                      setNotice(
                        result.reused
                          ? t(
                              'Captura repetida: se conservó el mismo contacto y consentimiento.',
                              'Repeated capture: the same contact and consent were preserved.',
                            )
                          : t(
                              'Captura QA conciliada. Contacto de prueba registrado sin automatizaciones ni envíos.',
                              'QA capture reconciled. Test contact recorded without automation or delivery.',
                            ),
                      )
                  })
                }
              />
              <div className="capture-actions">
                <button
                  type="button"
                  className="primary"
                  disabled={
                    busy || locked || (details.owner === 'ghl' && details.missingAssets.length > 0)
                  }
                  onClick={(event) =>
                    confirm(details.owner === 'ghl' ? 'prepare' : 'return', event.currentTarget)
                  }
                >
                  {details.owner === 'ghl'
                    ? t('Preparar alternativa QA', 'Prepare QA alternative')
                    : t('Restaurar selección GHL', 'Restore GHL selection')}
                </button>
              </div>
            </>
          )}
          <h4>{t('Capturas conciliadas · últimas 50', 'Reconciled captures · latest 50')}</h4>
          {!details.captures.length && <p>{t('Aún no hay capturas QA.', 'No QA captures yet.')}</p>}
          {details.captures.map((capture) => (
            <details key={capture.id} className="capture-record">
              <summary>
                <span translate="no">
                  {capture.normalized.fields.fullName} · {capture.requestId}
                </span>{' '}
                ·{' '}
                {Object.values(capture.comparison).every(Boolean)
                  ? t('Coincidente', 'Matching')
                  : t('Diferencias', 'Differences')}
              </summary>
              <dl>
                <dt>{t('Contacto QA', 'QA contact')}</dt>
                <dd translate="no">{capture.contactId}</dd>
                <dt>{t('Formulario / página de origen', 'Source form / page')}</dt>
                <dd translate="no">
                  {capture.formId} · {capture.pageId ?? '—'}
                </dd>
                <dt>{t('Tratamiento / marketing', 'Processing / marketing')}</dt>
                <dd>
                  {t('Aceptado', 'Accepted')} /{' '}
                  {capture.normalized.consent.marketingAccepted
                    ? t('Aceptado', 'Accepted')
                    : t('No aceptado', 'Not accepted')}
                </dd>
                <dt>{t('Actor y selección al capturar', 'Actor and selection at capture')}</dt>
                <dd translate="no">
                  {capture.actor} · {owner(capture.owner)} · v{capture.version}
                </dd>
              </dl>
              <div className="capture-comparison">
                <div>
                  <h5>{t('Campos originales', 'Original fields')}</h5>
                  <pre translate="no">{JSON.stringify(capture.original, null, 2)}</pre>
                </div>
                <div>
                  <h5>{t('Captura normalizada', 'Normalized capture')}</h5>
                  <pre translate="no">{JSON.stringify(capture.normalized, null, 2)}</pre>
                </div>
              </div>
            </details>
          ))}
          <h4>{t('Historial de selección QA · últimas 50', 'QA selection history · latest 50')}</h4>
          {!details.history.length && (
            <p>{t('Sin cambios de selección.', 'No selection changes.')}</p>
          )}
          <ol className="capture-history">
            {details.history.map((entry) => (
              <li key={entry.id}>
                <strong>
                  v{entry.version} · {owner(entry.previousOwner)} → {owner(entry.selectedOwner)}
                </strong>
                <p translate="no">
                  {entry.actor} · {new Date(entry.createdAt).toLocaleString(en ? 'en-US' : 'es-CO')}
                </p>
                <p translate="no">{entry.note}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
      {confirmation && (
        <CaptureConfirmation
          kind={confirmation}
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

function CaptureRehearsal({
  details,
  en,
  busy,
  onLock,
  onSubmit,
}: {
  details: CaptureDetails
  en: boolean
  busy: boolean
  onLock: (value: boolean) => void
  onSubmit: (capture: CaptureCommand) => Promise<boolean>
}) {
  const t = (es: string, english: string) => (en ? english : es)
  const forms = details.bundle.assets.filter((asset) => asset.inUse && asset.kind === 'form')
  const [formId, setFormId] = useState(forms[0]?.id ?? '')
  const [requestId, setRequestId] = useState(() => `qa-${crypto.randomUUID()}`)
  const [pageId, setPageId] = useState('')
  const [values, setValues] = useState<Record<string, string>>({})
  const [processing, setProcessing] = useState(false)
  const [marketing, setMarketing] = useState(false)
  const [dirty, setDirty] = useState(false)
  const form = forms.find((item) => item.id === formId)
  useEffect(() => {
    onLock(dirty)
    return () => onLock(false)
  }, [dirty, onLock])
  function clear() {
    setValues({})
    setProcessing(false)
    setMarketing(false)
    setDirty(false)
    setPageId('')
    setRequestId(`qa-${crypto.randomUUID()}`)
  }
  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!processing || busy || !form) return
    if (
      await onSubmit({
        requestId,
        formId,
        pageId: pageId || null,
        values,
        processingAccepted: processing,
        marketingAccepted: marketing,
      })
    )
      setDirty(false)
  }
  return (
    <form
      className="capture-rehearsal"
      aria-label={t('Ensayo de captura QA', 'QA capture rehearsal')}
      onSubmit={(event) => void submit(event)}
    >
      <h4>{t('Ensayar captura QA', 'Rehearse QA capture')}</h4>
      <p>
        {t(
          'Se crea un contacto sintético y se comparan los campos, origen y consentimiento. No se combina con contactos existentes ni se activan comunicaciones. El consentimiento global del contacto queda sin modificar por este ensayo.',
          'Creates a synthetic contact and compares fields, source and consent. Existing contacts are not merged and communications are not activated. This rehearsal does not grant global contact consent.',
        )}
      </p>
      <label>
        {t('Formulario QA', 'QA form')}
        <select
          value={formId}
          disabled={busy || dirty}
          onChange={(event) => {
            setFormId(event.target.value)
            clear()
          }}
        >
          {forms.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t('Página de origen QA', 'QA source page')}
        <select
          value={pageId}
          disabled={busy}
          onChange={(event) => {
            setPageId(event.target.value)
            setDirty(true)
          }}
        >
          <option value="">{t('Formulario independiente', 'Standalone form')}</option>
          {details.bundle.assets
            .filter((item) => item.inUse && item.kind === 'page' && item.formId === formId)
            .map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
        </select>
      </label>
      <label>
        {t('ID de captura QA', 'QA capture ID')}
        <input
          value={requestId}
          required
          maxLength={80}
          pattern="[a-zA-Z0-9][a-zA-Z0-9_-]*"
          translate="no"
          disabled={busy}
          onChange={(event) => {
            setRequestId(event.target.value)
            setDirty(true)
          }}
        />
      </label>
      {form?.fields.map((field) => (
        <label key={field.key}>
          <span translate="no">{field.label}</span>
          <input
            value={values[field.key] ?? ''}
            required={field.required}
            type={field.target === 'email' ? 'email' : field.target === 'phone' ? 'tel' : 'text'}
            maxLength={field.target === 'interest' ? 500 : 160}
            translate="no"
            disabled={busy}
            onChange={(event) => {
              setValues((previous) => ({ ...previous, [field.key]: event.target.value }))
              setDirty(true)
            }}
          />
        </label>
      ))}
      {form?.consent && (
        <div className="capture-consents">
          <label className="capture-check">
            <input
              type="checkbox"
              checked={processing}
              required
              disabled={busy}
              onChange={(event) => {
                setProcessing(event.target.checked)
                setDirty(true)
              }}
            />
            <span translate="no">{form.consent.processingText}</span>
          </label>
          <label className="capture-check">
            <input
              type="checkbox"
              checked={marketing}
              disabled={busy}
              onChange={(event) => {
                setMarketing(event.target.checked)
                setDirty(true)
              }}
            />
            <span translate="no">{form.consent.marketingText}</span>
          </label>
          <p translate="no">{form.consent.policyUrl}</p>
        </div>
      )}
      <div className="capture-actions">
        <button type="submit" className="primary" disabled={busy || !processing}>
          {t('Registrar ensayo QA', 'Record QA rehearsal')}
        </button>
        <button type="button" className="secondary" disabled={busy} onClick={clear}>
          {t('Limpiar borrador de captura', 'Clear capture draft')}
        </button>
      </div>
    </form>
  )
}

function CaptureConfirmation({
  kind,
  en,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  kind: 'register' | 'prepare' | 'return'
  en: boolean
  busy: boolean
  error: string
  onClose: () => void
  onConfirm: (note: string) => void
}) {
  const t = (es: string, english: string) => (en ? english : es)
  const [note, setNote] = useState('')
  const [checked, setChecked] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const title = useId()
  useEffect(() => {
    const current = dialog.current
    current?.showModal()
    return () => current?.close()
  }, [])
  const label =
    kind === 'register'
      ? t('Registrar inventario QA', 'Register QA inventory')
      : kind === 'prepare'
        ? t('Preparar alternativa QA', 'Prepare QA alternative')
        : t('Restaurar selección GHL', 'Restore GHL selection')
  return (
    <dialog
      ref={dialog}
      className="capture-dialog"
      aria-labelledby={title}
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
          if (checked && !busy && (kind === 'register' || note.trim().length >= 10))
            onConfirm(note.trim())
        }}
      >
        <h3 id={title}>{label}</h3>
        <p>
          {t(
            'Solo se modifica el ensayo local. Se conservan capturas y consentimientos; no se publican páginas ni se redirige GHL.',
            'Only the local rehearsal changes. Captures and consent are preserved; no pages are published and GHL is not redirected.',
          )}
        </p>
        {error && (
          <p role="alert" className="capture-error">
            {error}
          </p>
        )}
        {kind !== 'register' && (
          <label>
            {t('Motivo del cambio', 'Reason for the change')}
            <textarea
              autoFocus
              value={note}
              required
              minLength={10}
              maxLength={1000}
              disabled={busy}
              onChange={(event) => setNote(event.target.value)}
            />
          </label>
        )}
        <label className="capture-check">
          <input
            type="checkbox"
            checked={checked}
            disabled={busy}
            onChange={(event) => setChecked(event.target.checked)}
          />
          <span>
            {t(
              'Confirmo el ensayo QA sin publicación ni envíos externos.',
              'I confirm the QA rehearsal without publishing or external delivery.',
            )}
          </span>
        </label>
        <div className="capture-actions">
          <button
            type="submit"
            className="primary"
            disabled={busy || !checked || (kind !== 'register' && note.trim().length < 10)}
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
