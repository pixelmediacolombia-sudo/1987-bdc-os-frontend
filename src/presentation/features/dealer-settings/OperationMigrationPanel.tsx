import { useEffect, useRef, useState } from 'react'
import { appServices } from '../../../core/container'
import type {
  OperationBatch,
  OperationDetails,
  OperationPreview,
  OperationRow,
} from '../../../domain/dealer/operation-migration'
import Icon from '../../components/Icon'
import { useUnsavedWorkspaceChanges } from '../../app/WorkspaceNavigation'
import type { Language } from '../../i18n/strings'
import './operation-migration.css'

const labels: Record<string, [string, string]> = {
  contacts: ['Contactos', 'Contacts'],
  opportunities: ['Oportunidades', 'Opportunities'],
  appointments: ['Citas', 'Appointments'],
  tasks: ['Tareas', 'Tasks'],
  evidence: ['Llegada / venta QA', 'Arrival / QA sale'],
  imported: ['Importado', 'Imported'],
  rolled_back: ['Revertido', 'Rolled back'],
  new: ['Nuevo', 'New'],
  working: ['En proceso', 'Working'],
  closing: ['Cierre', 'Closing'],
  won: ['Ganada', 'Won'],
  lost: ['Perdida', 'Lost'],
  scheduled: ['Programada', 'Scheduled'],
  confirmed: ['Confirmada', 'Confirmed'],
  cancelled: ['Cancelada', 'Cancelled'],
  completed: ['Completada', 'Completed'],
  no_show: ['No asistió', 'No show'],
  open: ['Abierta', 'Open'],
  in_progress: ['En curso', 'In progress'],
  rescheduled: ['Reprogramada', 'Rescheduled'],
}
type HistoryEvent = {
  action: string
  at: string
  startsAt: string
  endsAt: string
  status: string
  source: string
  reference: string
}

export default function OperationMigrationPanel({
  dealerId,
  language = 'es',
}: {
  dealerId: string
  language?: Language
}) {
  const en = language === 'en',
    t = (es: string, english: string) => (en ? english : es)
  const name = (key: unknown) => labels[String(key)]?.[en ? 1 : 0] ?? String(key ?? '—')
  const [items, setItems] = useState<OperationBatch[]>([]),
    [canManage, setCanManage] = useState(false)
  const [bundle, setBundle] = useState<unknown>(null),
    [fileName, setFileName] = useState(''),
    [preview, setPreview] = useState<OperationPreview | null>(null)
  const [details, setDetails] = useState<OperationDetails | null>(null),
    [confirmation, setConfirmation] = useState<'import' | OperationBatch | null>(null)
  const [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const version = useRef(0),
    detailVersion = useRef(0),
    file = useRef<HTMLInputElement>(null),
    cancel = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const current = ++version.current
    setLoading(true)
    setItems([])
    setDetails(null)
    setPreview(null)
    setBundle(null)
    setConfirmation(null)
    setCanManage(false)
    setFileName('')
    setError('')
    setNotice('')
    setBusy(false)
    void appServices.operationMigrations
      .list(dealerId)
      .then((r) => {
        if (version.current === current) {
          setItems(r.items)
          setCanManage(r.canManage)
        }
      })
      .catch((e) => {
        if (version.current === current)
          setError(
            en
              ? 'Could not load operation batches. Retry.'
              : e instanceof Error
                ? e.message
                : 'No pudimos consultar los lotes.',
          )
      })
      .finally(() => {
        if (version.current === current) setLoading(false)
      })
    return () => {
      version.current++
      detailVersion.current++
    }
  }, [dealerId, en])
  useUnsavedWorkspaceChanges({
    dirty: bundle !== null,
    busy,
    label: t('inventario operativo QA', 'QA operation inventory'),
    discard: () => {
      setBundle(null)
      setPreview(null)
    },
  })
  useEffect(() => {
    if (!confirmation) return
    const previous = document.activeElement as HTMLElement
    cancel.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) {
        e.stopPropagation()
        setConfirmation(null)
      }
      if (e.key === 'Tab') {
        const buttons = cancel.current
          ?.closest('[role="alertdialog"]')
          ?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
        if (!buttons?.length) return
        const first = buttons[0],
          last = buttons[buttons.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      previous?.focus()
    }
  }, [confirmation, busy])

  async function run(action: () => Promise<void>) {
    if (busy) return
    const current = version.current
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await action()
    } catch (e) {
      if (current === version.current) {
        setConfirmation(null)
        setError(
          en
            ? 'Operation unavailable or blocked. Existing records are retained; refresh and review the batch.'
            : e instanceof Error
              ? e.message
              : 'No pudimos completar la operación.',
        )
      }
    } finally {
      if (current === version.current) setBusy(false)
    }
  }

  async function load() {
    const current = version.current
    await run(async () => {
      const r = await appServices.operationMigrations.list(dealerId)
      if (current === version.current) {
        setItems(r.items)
        setCanManage(r.canManage)
        setLoading(false)
      }
    })
  }

  async function prepare() {
    const current = version.current
    await run(async () => {
      const r = await appServices.operationMigrations.demo(dealerId)
      if (current === version.current) {
        setBundle(r.bundle)
        setFileName(t('Demostración APX-G07', 'APX-G07 demonstration'))
        setPreview(null)
        setDetails(null)
      }
    })
  }

  async function read(selected: File | undefined) {
    if (!selected || busy) return
    const current = version.current
    setPreview(null)
    setBundle(null)
    setError('')
    setNotice('')
    setFileName(selected.name)
    if (selected.size > 600000) {
      setError(t('El archivo supera 600 kB.', 'File exceeds 600 kB.'))
      return
    }
    try {
      const parsed: unknown = JSON.parse(await selected.text())
      if (current === version.current) setBundle(parsed)
    } catch {
      if (current === version.current)
        setError(t('El archivo JSON no es válido.', 'Invalid JSON file.'))
    }
  }

  async function inspect() {
    const current = version.current
    await run(async () => {
      const r = await appServices.operationMigrations.preview(dealerId, bundle)
      if (current === version.current) {
        setPreview(r)
        setDetails(null)
      }
    })
  }

  async function show(id: string) {
    const current = version.current,
      request = ++detailVersion.current
    setDetails(null)
    await run(async () => {
      const r = await appServices.operationMigrations.details(dealerId, id)
      if (current === version.current && detailVersion.current === request) setDetails(r)
    })
  }

  async function apply() {
    if (!confirmation || !canManage) return
    const current = version.current
    await run(async () => {
      let id: string
      if (confirmation === 'import') {
        if (!preview?.canImport) return
        const r = await appServices.operationMigrations.execute(dealerId, bundle, preview.checksum)
        id = r.id
      } else {
        const r = await appServices.operationMigrations.rollback(dealerId, confirmation)
        id = r.id
      }
      const [list, detail] = await Promise.all([
        appServices.operationMigrations.list(dealerId),
        appServices.operationMigrations.details(dealerId, id),
      ])
      if (current !== version.current) return
      setItems(list.items)
      setDetails(detail)
      setBundle(null)
      setPreview(null)
      setConfirmation(null)
      setNotice(
        t(
          'Operación QA guardada. Sin recordatorios ni envíos externos.',
          'QA operation saved. No reminders or external sends.',
        ),
      )
    })
  }

  const date = (v: unknown) => {
    if (typeof v !== 'string' || !Number.isFinite(Date.parse(v))) return '—'
    return new Intl.DateTimeFormat(en ? 'en-US' : 'es-CO', {
      dateStyle: 'medium',
      ...(v.length > 10 ? { timeStyle: 'short' as const } : {}),
      timeZone: details?.timezone ?? 'America/New_York',
    }).format(new Date(v.length === 10 ? v + 'T12:00:00Z' : v))
  }
  const status = (row: OperationRow) =>
    row.kind === 'opportunities'
      ? details?.stages.find((s) => s.id === row.expected.stageId)?.targetKey
      : row.kind === 'evidence'
        ? row.expected.sale
          ? t('Venta QA verificada', 'Verified QA sale')
          : t('Solo llegada', 'Arrival only')
        : row.expected.status
  return (
    <section
      className="operation-migration"
      aria-label={t(
        'Migración de embudo, tareas y agenda',
        'Pipeline, tasks and calendar migration',
      )}
    >
      <header>
        <div>
          <p className="eyebrow">APX-G07 · QA LOCAL</p>
          <h2>{t('Embudo, tareas y agenda', 'Pipeline, tasks and calendar')}</h2>
          <p>
            {t(
              'Registros conciliados por origen, responsable y fecha.',
              'Records reconciled by source, owner and date.',
            )}
          </p>
        </div>
        <button
          type="button"
          className="secondary"
          disabled={busy || loading}
          onClick={() => void load()}
        >
          {t('Actualizar lotes', 'Refresh batches')}
        </button>
      </header>
      <div className="operation-scope">
        <strong>
          {t('Origen sintético · dealer real pendiente', 'Synthetic source · real dealer pending')}
        </strong>
        <p>
          {t(
            'Se conservan las etapas del dealer y se vinculan usuarios existentes. Llegada y venta requieren evidencia independiente. Los registros QA no activan workflows, recordatorios ni conversiones.',
            'Dealer stages are retained and existing users are mapped. Arrival and sale require separate evidence. QA records do not activate workflows, reminders or conversions.',
          )}
        </p>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && (
        <div role="alert" className="operation-error">
          <p>{error}</p>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => {
              setConfirmation(null)
              void load()
            }}
          >
            {t('Reintentar consulta', 'Retry query')}
          </button>
        </div>
      )}
      {canManage ? (
        <>
          <div className="operation-tools">
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => void prepare()}
            >
              {t('Preparar inventario QA', 'Prepare QA inventory')}
            </button>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => file.current?.click()}
            >
              <Icon name="folder" size={16} />
              {t('Cargar inventario QA', 'Load QA inventory')}
            </button>
            <span>
              <small>JSON · {t('hasta 600 kB', 'up to 600 kB')}</small>
              {fileName && (
                <span title={fileName} translate="no">
                  {fileName}
                </span>
              )}
            </span>
            <input
              ref={file}
              type="file"
              accept="application/json,.json"
              aria-label={t('Archivo operativo QA', 'QA operation file')}
              disabled={busy}
              onChange={(e) => {
                const selected = e.currentTarget.files?.[0]
                e.currentTarget.value = ''
                void read(selected)
              }}
              hidden
            />
          </div>
          {bundle !== null && (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => void inspect()}
            >
              {t('Validar vista previa', 'Validate preview')}
            </button>
          )}
        </>
      ) : (
        !loading && (
          <p>
            {t(
              'Consulta del gestor. El administrador global realiza las operaciones.',
              'Manager review. The global administrator performs migration operations.',
            )}
          </p>
        )
      )}
      {preview && (
        <section className="operation-preview">
          <h3>{t('Vista previa · sin escrituras', 'Preview · no writes')}</h3>
          <p role="status">
            {preview.canImport
              ? t('Lista para revisar y confirmar.', 'Ready for review and confirmation.')
              : t(
                  'Lote bloqueado. Revisa las referencias y fechas.',
                  'Batch blocked. Review references and dates.',
                )}
          </p>
          <div className="operation-counts">
            {preview.counts.map((c) => (
              <div key={c.kind}>
                <small>{name(c.kind)}</small>
                <strong>{c.count}</strong>
              </div>
            ))}
          </div>
          <p>
            {t('Responsables vinculados', 'Mapped owners')}:{' '}
            {preview.owners.map((u) => u.email).join(', ')}
          </p>
          <div className="operation-map">
            {preview.stageMap.map((s) => (
              <span key={s.id} translate="no">
                {s.name} → {name(s.targetKey)}
              </span>
            ))}
          </div>
          {!!preview.issues.length && (
            <ul className="operation-error">
              {preview.issues.map((e, i) => (
                <li key={i}>
                  <span translate="no">
                    {e.kind} · {e.sourceId}
                  </span>
                  : {en ? e.code : e.detail}
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="primary"
            disabled={busy || !preview.canImport}
            onClick={() => setConfirmation('import')}
          >
            {t('Revisar y confirmar lote', 'Review and confirm batch')}
          </button>
        </section>
      )}
      {loading ? (
        <p role="status">{t('Consultando lotes…', 'Loading batches…')}</p>
      ) : items.length === 0 ? (
        <p>{t('Todavía no hay lotes operativos QA.', 'No QA operation batches yet.')}</p>
      ) : (
        <div className="operation-batches">
          {items.map((item) => (
            <article key={item.id}>
              <div>
                <strong translate="no">{item.locationName}</strong>
                <small>
                  {name(item.status)} · {date(item.createdAt)}
                </small>
                <span>
                  {item.counts.reduce((n, c) => n + c.count, 0)} {t('registros', 'records')}
                </span>
              </div>
              <div className="operation-actions">
                <button className="secondary" disabled={busy} onClick={() => void show(item.id)}>
                  {t('Ver conciliación', 'View reconciliation')}
                </button>
                {canManage && item.status === 'imported' && (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => setConfirmation(item)}
                  >
                    {t('Revertir lote', 'Roll back batch')}
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      {details && (
        <section
          className="operation-detail"
          aria-label={t('Conciliación operativa', 'Operation reconciliation')}
        >
          <header>
            <div>
              <h3>{t('Conciliación actual', 'Current reconciliation')}</h3>
              <p translate="no">{details.locationName}</p>
            </div>
            <button className="secondary" disabled={busy} onClick={() => setDetails(null)}>
              {t('Cerrar detalle', 'Close detail')}
            </button>
          </header>
          <p>
            {name(details.status)} · {details.timezone} ·{' '}
            {t('Acciones externas', 'External actions')}: 0
          </p>
          {details.status === 'imported' && (
            <>
              <p role="status">
                {t('Coincidentes', 'Matching')}: {details.rows.filter((r) => r.matches).length} ·{' '}
                {t('Diferencias', 'Differences')}: {details.rows.filter((r) => !r.matches).length}
              </p>
              <div
                className="operation-table"
                role="region"
                tabIndex={0}
                aria-label={t('Registros conciliados', 'Reconciled records')}
              >
                <table>
                  <thead>
                    <tr>
                      <th>{t('Origen y registro', 'Source and record')}</th>
                      <th>{t('Estado origen → HGS', 'Source → HGS status')}</th>
                      <th>{t('Responsable de origen', 'Source owner')}</th>
                      <th>{t('Fechas conservadas', 'Retained dates')}</th>
                      <th>{t('Resultado', 'Result')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {details.rows.map((row) => (
                      <tr key={row.kind + row.sourceId}>
                        <th scope="row">
                          {name(row.kind)}
                          <strong translate="no">
                            {String(row.expected.title ?? row.expected.name ?? row.sourceId)}
                          </strong>
                          <small translate="no">{row.sourceId}</small>
                        </th>
                        <td>
                          {name(status(row))}
                          {row.kind !== 'contacts' && row.kind !== 'evidence' && (
                            <> → {name(row.actual?.status ?? row.actual?.stage)}</>
                          )}
                        </td>
                        <td translate="no">
                          {details.sourceUsers.find((u) => u.id === row.expected.ownerId)?.email ??
                            '—'}
                        </td>
                        <td>
                          {row.kind === 'appointments' ? (
                            <>
                              {date(row.expected.startsAt)} → {date(row.expected.endsAt)}
                            </>
                          ) : row.kind === 'tasks' ? (
                            date(row.expected.dueAt)
                          ) : (
                            date(row.expected.createdAt)
                          )}
                        </td>
                        <td>
                          {row.matches
                            ? t('Coincide', 'Matches')
                            : t('Revisar diferencias', 'Review differences')}
                          {!row.matches &&
                            row.checks
                              ?.filter((c) => !c.matches)
                              .map((c) => (
                                <small key={c.field}>
                                  {c.field}: {String(c.expected ?? '—')} → {String(c.actual ?? '—')}
                                </small>
                              ))}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          <h4>{t('Historial de agenda del origen', 'Source calendar history')}</h4>
          <p>
            {t(
              'Una reprogramación conserva la misma cita. Llegada no implica venta; una etapa ganada tampoco acredita venta.',
              'A reschedule retains the same appointment. Arrival does not imply a sale; a won stage is not sale evidence either.',
            )}
          </p>
          {details.rows
            .filter((r) => r.kind === 'appointments')
            .map((row) => (
              <details key={row.sourceId}>
                <summary translate="no">
                  {String(row.expected.title)} ·{' '}
                  {Array.isArray(row.expected.history) ? row.expected.history.length : 0}{' '}
                  {t('eventos', 'events')}
                </summary>
                <ol>
                  {(row.expected.history as HistoryEvent[]).map((h, i) => (
                    <li key={i}>
                      <strong>
                        {name(h.action)} · {date(h.at)}
                      </strong>
                      <span>
                        {date(h.startsAt)} → {date(h.endsAt)}
                      </span>
                      <small translate="no">
                        {h.source} · {h.reference}
                      </small>
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          {details.status === 'rolled_back' && (
            <p>
              {t(
                'El origen y su mapa se conservan para auditoría; los registros intactos de este lote fueron retirados.',
                'The source and ID map are retained for audit; unchanged batch records were removed.',
              )}
            </p>
          )}
        </section>
      )}
      {confirmation && (
        <div className="overlay">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="operation-confirm-title"
            className="dialog operation-confirm"
          >
            <h3 id="operation-confirm-title">
              {confirmation === 'import'
                ? t('Confirmar importación operativa QA', 'Confirm QA operation import')
                : t('Confirmar reversión operativa', 'Confirm operation rollback')}
            </h3>
            <p>
              {confirmation === 'import'
                ? t(
                    'Se crearán solo registros de este origen QA. Repetir la misma operación reutiliza el lote. No se activan recordatorios ni acciones externas.',
                    'Only records from this QA source will be created. Repeating the same operation reuses the batch. Reminders and external actions remain disabled.',
                  )
                : t(
                    'Solo se retirarán registros intactos y sin vínculos posteriores. Un cambio manual bloquea toda la reversión. Se conserva el origen y su historial.',
                    'Only unchanged records without later references will be removed. A manual change blocks the entire rollback. Source and history are retained.',
                  )}
            </p>
            <div className="operation-actions">
              <button
                ref={cancel}
                className="secondary"
                disabled={busy}
                onClick={() => setConfirmation(null)}
              >
                {t('Cancelar', 'Cancel')}
              </button>
              <button className="primary" disabled={busy} onClick={() => void apply()}>
                {busy
                  ? t('Procesando…', 'Processing…')
                  : confirmation === 'import'
                    ? t('Importar lote QA', 'Import QA batch')
                    : t('Revertir lote QA', 'Roll back QA batch')}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
