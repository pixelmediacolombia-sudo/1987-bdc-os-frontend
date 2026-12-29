import { useCallback, useEffect, useRef, useState } from 'react'
import { appServices } from '../../../core/container'
import type { ImportBatch, ImportDetails, ImportPreview } from '../../../domain/dealer/ghl-import'
import type { Language } from '../../i18n/strings'

const names: Record<string, [string, string]> = {
  contacts: ['Contactos', 'Contacts'],
  conversations: ['Conversaciones', 'Conversations'],
  messages: ['Mensajes', 'Messages'],
  appointments: ['Citas', 'Appointments'],
  consents: ['Consentimientos', 'Consents'],
  origins: ['Procedencia', 'Origins'],
  users: ['Responsables', 'Owners'],
  calendars: ['Calendarios', 'Calendars'],
  workflows: ['Workflows', 'Workflows'],
  phoneNumbers: ['Números', 'Phone numbers'],
  forms: ['Formularios', 'Forms'],
  pages: ['Páginas', 'Pages'],
}

export default function GhlImportPanel({
  dealerId,
  backupId,
  language,
  readOnly,
}: {
  dealerId: string
  backupId: string
  language: Language
  readOnly: boolean
}) {
  const en = language === 'en',
    t = (es: string, english: string) => (en ? english : es)
  const [batches, setBatches] = useState<ImportBatch[]>([]),
    [preview, setPreview] = useState<ImportPreview | null>(null),
    [details, setDetails] = useState<ImportDetails | null>(null)
  const [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [confirm, setConfirm] = useState<'import' | ImportBatch | null>(null)
  const version = useRef(0),
    confirmButton = useRef<HTMLButtonElement>(null)
  const invalidate = useCallback(() => {
    version.current++
  }, [])
  const failure = useCallback(
    (cause: unknown) =>
      language === 'es' && cause instanceof Error
        ? cause.message
        : 'Import operation unavailable or blocked. Refresh the preview and retry; existing records are retained.',
    [language],
  )
  const load = useCallback(async () => {
    setLoading(true)
    try {
      const result = await appServices.ghlImports.list(dealerId)
      setBatches(result.batches)
      setError('')
    } catch (cause) {
      setError(failure(cause))
    } finally {
      setLoading(false)
    }
  }, [dealerId, failure])
  useEffect(() => {
    let active = true
    invalidate()
    void appServices.ghlImports
      .list(dealerId)
      .then((r) => {
        if (active) setBatches(r.batches)
      })
      .catch((c) => {
        if (active) setError(failure(c))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
      invalidate()
    }
  }, [dealerId, backupId, failure, invalidate])
  useEffect(() => {
    if (!confirm) return
    const previous = document.activeElement as HTMLElement
    confirmButton.current?.focus()
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.stopPropagation()
        setConfirm(null)
      }
      if (event.key === 'Tab') {
        const dialog = confirmButton.current?.closest('[role="alertdialog"]'),
          buttons = dialog?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
        if (!buttons?.length) return
        const first = buttons[0],
          last = buttons[buttons.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', key, true)
    return () => {
      document.removeEventListener('keydown', key, true)
      previous?.focus()
    }
  }, [confirm, busy])

  async function inspect() {
    const current = version.current
    setBusy(true)
    setError('')
    setNotice('')
    setDetails(null)
    try {
      const result = await appServices.ghlImports.preview(dealerId, backupId)
      if (current === version.current) setPreview(result)
    } catch (c) {
      if (current === version.current) setError(failure(c))
    } finally {
      if (current === version.current) setBusy(false)
    }
  }

  async function apply() {
    if (busy || readOnly || !confirm) return
    const current = version.current
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (confirm === 'import') {
        if (!preview?.canImport || preview.backupId !== backupId) return
        const result = await appServices.ghlImports.execute(dealerId, backupId, preview.checksum)
        if (current !== version.current) return
        setDetails(result)
        setPreview(null)
        setNotice(
          result.reused
            ? t(
                'Lote existente: no se crearon duplicados.',
                'Existing batch: no duplicates created.',
              )
            : result.report.managerNotificationRecorded
              ? t(
                  'Importación QA conciliada. Aviso registrado para el gestor.',
                  'QA import reconciled. Manager notification recorded.',
                )
              : t(
                  'Importación QA conciliada. No hay un gestor activo al que notificar.',
                  'QA import reconciled. No active manager is available to notify.',
                ),
        )
      } else {
        await appServices.ghlImports.rollback(dealerId, confirm.id)
        if (current !== version.current) return
        setDetails(null)
        setPreview(null)
        setNotice(
          t(
            'Lote revertido. Se conservaron los datos anteriores y el registro de auditoría.',
            'Batch rolled back. Previous records and audit history were retained.',
          ),
        )
      }
      await load()
    } catch (c) {
      if (current === version.current) {
        setError(failure(c))
        setPreview(null)
        await load()
        setError(failure(c))
      }
    } finally {
      if (current === version.current) {
        setConfirm(null)
        setBusy(false)
      }
    }
  }

  async function show(batch: ImportBatch) {
    setBusy(true)
    setError('')
    const current = version.current
    try {
      const result = await appServices.ghlImports.details(dealerId, batch.id)
      if (current === version.current) setDetails(result)
    } catch (c) {
      if (current === version.current) setError(failure(c))
    } finally {
      if (current === version.current) setBusy(false)
    }
  }

  const status = (batch: ImportBatch) =>
    batch.status === 'imported'
      ? t('Importado', 'Imported')
      : batch.status === 'failed'
        ? t('Fallido · sin escrituras parciales', 'Failed · no partial writes')
        : t('Revertido', 'Rolled back')
  return (
    <section className="ghl-import-panel" aria-labelledby="ghl-import-title">
      <header className="ghl-backup-heading">
        <div>
          <p className="eyebrow">APX-G02 · QA LOCAL</p>
          <h3 id="ghl-import-title">
            {t('Importación y conciliación', 'Import and reconciliation')}
          </h3>
          <p>
            {t(
              'Lotes por dealer con vista previa, responsables y reversión protegida.',
              'Dealer batches with preview, owners and protected rollback.',
            )}
          </p>
        </div>
        <button className="secondary" disabled={busy || loading} onClick={() => void load()}>
          {t('Actualizar lotes', 'Refresh batches')}
        </button>
      </header>
      <p>
        {t(
          'Solo contactos, conversaciones, mensajes y citas se incorporan al CRM. Consentimientos y procedencia quedan vinculados al lote. Se reutilizan responsables del dealer. Calendarios, workflows, números, formularios y páginas permanecen como inventario.',
          'Only contacts, conversations, messages and appointments enter the CRM. Consents and origins remain linked to the batch. Existing dealer owners are reused. Calendars, workflows, numbers, forms and pages remain inventory.',
        )}
      </p>
      <p>
        {t(
          'No se activan canales, recordatorios ni workflows. Los mensajes conservan su texto y estado originales.',
          'Channels, reminders and workflows are not activated. Messages retain their original text and status.',
        )}
      </p>
      {notice && (
        <p role="status" className="ghl-backup-notice">
          {notice}
        </p>
      )}
      {error && (
        <div role="alert" className="ghl-backup-error">
          <p>{error}</p>
          <button className="secondary" disabled={busy} onClick={() => void load()}>
            {t('Reintentar lotes', 'Retry batches')}
          </button>
        </div>
      )}
      {!readOnly && (
        <button
          className="secondary"
          disabled={busy || loading || !backupId}
          onClick={() => void inspect()}
        >
          {busy
            ? t('Procesando…', 'Processing…')
            : t('Validar importación QA', 'Validate QA import')}
        </button>
      )}
      {preview && (
        <section className="ghl-import-preview">
          <h4>{t('Vista previa · sin escrituras', 'Preview · no writes')}</h4>
          <p role="status">
            {preview.canImport
              ? t(
                  'Validación lista. Revisa los conteos antes de confirmar.',
                  'Validation ready. Review counts before confirming.',
                )
              : t(
                  'Importación bloqueada. Resuelve los rechazos o revisa el estado previo del lote.',
                  'Import blocked. Resolve rejections or review the previous batch status.',
                )}
          </p>
          <div
            className="ghl-backup-table"
            tabIndex={0}
            role="region"
            aria-label={t('Entidades de la importación', 'Import entities')}
          >
            <table>
              <thead>
                <tr>
                  <th>{t('Entidad', 'Entity')}</th>
                  <th>{t('Registros', 'Records')}</th>
                  <th>{t('Tratamiento', 'Action')}</th>
                </tr>
              </thead>
              <tbody>
                {preview.collections.map((c) => (
                  <tr key={c.kind}>
                    <th>{names[c.kind]?.[en ? 1 : 0] ?? c.kind}</th>
                    <td>{c.count}</td>
                    <td>
                      {c.action === 'import'
                        ? t('Importar', 'Import')
                        : c.action === 'map'
                          ? t('Vincular existente', 'Map existing')
                          : t('Solo inventario', 'Inventory only')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!!preview.errors.length && (
            <div className="ghl-backup-error" role="alert">
              <strong>
                {t('Registros rechazados', 'Rejected records')}: {preview.errors.length}
              </strong>
              <ul>
                {preview.errors.map((e, i) => (
                  <li key={i}>
                    <span translate="no">
                      {e.kind} · {e.sourceId}
                    </span>
                    :{' '}
                    {en
                      ? `${e.code} — Review the source record and required references.`
                      : e.detail}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {!!preview.warnings.length && (
            <p>
              {t('Advertencias de procedencia', 'Provenance warnings')}: {preview.warnings.length}.{' '}
              {t(
                'Sin fecha original se usará la fecha de captura; esta decisión queda registrada.',
                'Missing original dates use the capture date; this decision is recorded.',
              )}
            </p>
          )}
          {preview.previous && (
            <p>
              {t('Lote anterior', 'Previous batch')}: {status(preview.previous)}
            </p>
          )}
          <button
            className="primary"
            disabled={busy || !preview.canImport}
            onClick={() => setConfirm('import')}
          >
            {t('Revisar y confirmar importación', 'Review and confirm import')}
          </button>
        </section>
      )}
      {loading ? (
        <p role="status">{t('Cargando lotes…', 'Loading batches…')}</p>
      ) : !error && batches.length === 0 ? (
        <p>{t('Aún no hay lotes de importación.', 'No import batches yet.')}</p>
      ) : (
        <div className="ghl-import-batches">
          {batches.map((batch) => (
            <article className="ghl-import-batch" key={batch.id}>
              <strong>{status(batch)}</strong>
              <code translate="no">{batch.id}</code>
              <p>
                {t('Registros operativos', 'Operational records')}:{' '}
                {batch.report.operationalRecords} · {t('Acciones externas', 'External actions')}:{' '}
                {batch.report.externalActions}
              </p>
              {batch.report.error && (
                <p>
                  {t(
                    'La operación falló y no conservó escrituras parciales.',
                    'The operation failed without retaining partial writes.',
                  )}
                </p>
              )}
              {!readOnly && (
                <div className="ghl-backup-actions">
                  <button className="secondary" disabled={busy} onClick={() => void show(batch)}>
                    {t('Ver conciliación', 'View reconciliation')}
                  </button>
                  {batch.status === 'imported' && (
                    <button className="secondary" disabled={busy} onClick={() => setConfirm(batch)}>
                      {t('Revertir este lote', 'Roll back this batch')}
                    </button>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
      {details?.reconciliation && (
        <section className="ghl-backup-ids">
          <h4>{t('Conciliación actual', 'Current reconciliation')}</h4>
          <p>
            {t('Registros coincidentes', 'Matching records')}: {details.reconciliation.matched} ·{' '}
            {t('Diferencias', 'Differences')}: {details.reconciliation.differences.length}
          </p>
          <pre translate="no">{JSON.stringify(details.reconciliation, null, 2)}</pre>
        </section>
      )}
      {confirm && (
        <div className="overlay">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ghl-import-confirm"
            className="dialog ghl-backup-confirm"
          >
            <h3 id="ghl-import-confirm">
              {confirm === 'import'
                ? t('Confirmar importación QA', 'Confirm QA import')
                : t('Confirmar reversión del lote', 'Confirm batch rollback')}
            </h3>
            <p>
              {confirm === 'import'
                ? t(
                    'Se crearán únicamente los registros admitidos de este archivo en el dealer seleccionado. Repetir reutiliza el mismo lote.',
                    'Only supported records from this archive will be created in the selected dealer. Repeating reuses the same batch.',
                  )
                : t(
                    'Se eliminarán solo registros de este lote que sigan intactos y sin vínculos posteriores. Si hay cambios, se bloqueará la reversión completa.',
                    'Only unchanged batch records without later references will be removed. Changes block the entire rollback.',
                  )}
            </p>
            <div className="dialog-actions">
              <button
                ref={confirmButton}
                className="secondary"
                disabled={busy}
                onClick={() => setConfirm(null)}
              >
                {t('Cancelar', 'Cancel')}
              </button>
              <button className="primary" disabled={busy} onClick={() => void apply()}>
                {busy
                  ? t('Procesando…', 'Processing…')
                  : confirm === 'import'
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
