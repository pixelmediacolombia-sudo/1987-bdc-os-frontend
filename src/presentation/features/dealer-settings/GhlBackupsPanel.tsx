import { useCallback, useEffect, useState } from 'react'
import { appServices } from '../../../core/container'
import type { GhlBackup, GhlRestoreCheck } from '../../../domain/dealer/ghl-backup'
import { HttpError } from '../../../infrastructure/http/http-client'
import { useUnsavedWorkspaceChanges } from '../../app/WorkspaceNavigation'
import type { Language } from '../../i18n/strings'
import './ghl-backups.css'
import OperationMigrationPanel from './OperationMigrationPanel'
import CaptureMigrationPanel from './CaptureMigrationPanel'
import PilotRehearsalPanel from './PilotRehearsalPanel'
import GhlImportPanel from './GhlImportPanel'

const names: Record<string, [string, string]> = {
  contacts: ['Contactos', 'Contacts'],
  conversations: ['Conversaciones', 'Conversations'],
  messages: ['Mensajes', 'Messages'],
  consents: ['Consentimientos', 'Consents'],
  appointments: ['Citas', 'Appointments'],
  origins: ['Procedencia', 'Origins'],
  workflows: ['Workflows', 'Workflows'],
  phoneNumbers: ['Números', 'Phone numbers'],
  forms: ['Formularios', 'Forms'],
  pages: ['Páginas', 'Pages'],
  users: ['Responsables', 'Users'],
  calendars: ['Calendarios', 'Calendars'],
}
const statuses: Record<string, [string, string]> = {
  complete: ['Completo en el archivo', 'Complete in archive'],
  partial: ['Parcial', 'Partial'],
  unavailable: ['No disponible', 'Unavailable'],
  not_used: ['No utilizado', 'Not used'],
}

export default function GhlBackupsPanel({
  dealerId,
  language = 'es',
  readOnly = false,
}: {
  dealerId: string
  language?: Language
  readOnly?: boolean
}) {
  const en = language === 'en',
    t = (es: string, english: string) => (en ? english : es)
  const [items, setItems] = useState<GhlBackup[]>([]),
    [selectedId, setSelectedId] = useState('')
  const [loading, setLoading] = useState(true),
    [loadError, setLoadError] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('')
  const [pending, setPending] = useState<{ name: string; bundle: unknown } | null>(null),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false)
  const [check, setCheck] = useState<GhlRestoreCheck | null>(null),
    [ids, setIds] = useState<Record<string, string[]> | null>(null)
  const selected = items.find((item) => item.id === selectedId) ?? items[0]
  const fail = useCallback(
    (cause: unknown) => {
      if (language === 'es' && cause instanceof Error) return cause.message
      const status = cause instanceof HttpError ? cause.status : 0
      return status === 400
        ? 'Invalid QA archive. Check format, counts, IDs, dates and connection credentials.'
        : status === 409
          ? 'Source or integrity conflict. Keep the original file and check this dealer’s source.'
          : status === 413
            ? 'File exceeds the 2 MB limit.'
            : status === 403
              ? 'Only the global administrator can perform migration operations.'
              : 'Backup service unavailable. Please retry.'
    },
    [language],
  )
  const load = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const result = await appServices.ghlBackups.list(dealerId)
      setItems(result.backups)
    } catch (cause) {
      setLoadError(fail(cause))
    } finally {
      setLoading(false)
    }
  }, [dealerId, fail])
  useEffect(() => {
    let active = true
    void appServices.ghlBackups
      .list(dealerId)
      .then((result) => {
        if (active) {
          setItems(result.backups)
          setLoadError('')
        }
      })
      .catch((cause) => {
        if (active) setLoadError(fail(cause))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [dealerId, fail])
  useUnsavedWorkspaceChanges({
    dirty: Boolean(pending),
    busy,
    label: t('archivo de respaldo QA', 'QA backup file'),
    discard: () => setPending(null),
  })

  async function read(file: File | undefined) {
    if (!file) return
    setError('')
    setNotice('')
    setPending(null)
    if (file.size > 2_000_000) {
      setError(t('El archivo supera el límite de 2 MB.', 'File exceeds the 2 MB limit.'))
      return
    }
    try {
      const bundle: unknown = JSON.parse(await file.text())
      setPending({ name: file.name, bundle })
    } catch {
      setError(
        t(
          'No pudimos leer el archivo JSON. Comprueba su formato.',
          'Could not read the JSON file. Check its format.',
        ),
      )
    }
  }

  async function save() {
    if (!pending || busy || readOnly) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await appServices.ghlBackups.save(dealerId, pending.bundle)
      setPending(null)
      setSelectedId(result.backup.id)
      setCheck(null)
      setIds(null)
      setNotice(
        result.reused
          ? t(
              'Este respaldo ya existe. Se conserva la misma copia.',
              'This archive already exists. The same copy was retained.',
            )
          : t('Respaldo QA guardado.', 'QA archive saved.'),
      )
      await load()
    } catch (cause) {
      setError(fail(cause))
    } finally {
      setBusy(false)
    }
  }

  async function download() {
    if (!selected || busy || readOnly) return
    setBusy(true)
    setError('')
    try {
      const bundle = await appServices.ghlBackups.download(dealerId, selected.id)
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(bundle, null, 2)], { type: 'application/json' }),
      )
      const link = document.createElement('a')
      link.href = url
      link.download = `hgs-ghl-qa-${selected.id}.json`
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice(
        t('Respaldo descargado para conservar en local.', 'Archive downloaded for local storage.'),
      )
    } catch (cause) {
      setError(fail(cause))
    } finally {
      setBusy(false)
    }
  }

  async function restore() {
    if (!selected || busy || readOnly) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = await appServices.ghlBackups.restore(dealerId, selected.id)
      setCheck(result)
      setIds(result.idMap)
      setConfirm(false)
      await load()
    } catch (cause) {
      setError(fail(cause))
      setConfirm(false)
    } finally {
      setBusy(false)
    }
  }

  async function showIds() {
    if (!selected || busy || readOnly) return
    if (ids) {
      setIds(null)
      return
    }
    setBusy(true)
    setError('')
    try {
      const bundle = await appServices.ghlBackups.download(dealerId, selected.id)
      setIds(
        Object.fromEntries(
          Object.entries(bundle.collections).map(([kind, collection]) => [
            kind,
            collection.records.map((record) => record.id),
          ]),
        ),
      )
    } catch (cause) {
      setError(fail(cause))
    } finally {
      setBusy(false)
    }
  }

  const date = (value: string) =>
    new Intl.DateTimeFormat(en ? 'en-US' : 'es-CO', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(value))
  return (
    <section className="ghl-backup-panel" aria-labelledby={`ghl-backup-title-${dealerId}`}>
      <header className="ghl-backup-heading">
        <div>
          <p className="eyebrow">APX-G01 · QA LOCAL</p>
          <h2 id={`ghl-backup-title-${dealerId}`}>
            {t('Respaldo y transición GHL', 'GHL backup and transition')}
          </h2>
          <p>
            {t(
              'Inventario por origen, archivo verificable y ensayo de restauración.',
              'Source inventory, verifiable archive and restore rehearsal.',
            )}
          </p>
        </div>
        <button className="secondary" disabled={busy || loading} onClick={() => void load()}>
          {t('Actualizar respaldos', 'Refresh backups')}
        </button>
      </header>
      <div className="ghl-backup-scope" role="note">
        <strong>{t('Solo QA local · origen sintético', 'Local QA only · synthetic source')}</strong>
        <p>
          {t(
            'El dealer real de GHL sigue pendiente de elección. El ensayo conserva una copia aislada. APX-G02 permite importar registros QA admitidos después de validar su vista previa.',
            'The real GHL pilot is not selected yet. The rehearsal retains an isolated copy. APX-G02 imports supported QA records after preview validation.',
          )}
        </p>
      </div>
      <p className="ghl-backup-permissions" role="note">
        {readOnly
          ? t(
              'Acceso de consulta del gestor. El administrador global realiza las operaciones y recibirás sus avisos en Notificaciones.',
              'Manager read-only access. The global administrator performs operations; updates appear in your Notifications.',
            )
          : t(
              'Operaciones exclusivas del administrador global. Cada preparación y ensayo genera un aviso persistente para el gestor del dealer.',
              'Operations are exclusive to the global administrator. Preparation and rehearsal updates are recorded in the dealer manager’s Notifications.',
            )}
      </p>
      {readOnly && (
        <OperationMigrationPanel key={dealerId} dealerId={dealerId} language={language} />
      )}
      {readOnly && (
        <CaptureMigrationPanel
          key={`capture:${dealerId}`}
          dealerId={dealerId}
          language={language}
        />
      )}
      {readOnly && (
        <PilotRehearsalPanel key={`pilot:${dealerId}`} dealerId={dealerId} language={language} />
      )}
      {notice && (
        <p className="ghl-backup-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="ghl-backup-error" role="alert">
          {error}
        </p>
      )}
      {!readOnly && (
        <section className="ghl-backup-upload">
          <h3>{t('Conservar un archivo QA', 'Store a QA archive')}</h3>
          <p>
            {t(
              'Formato APX-G01 QA · máximo 2 MB · sin credenciales de conexión. Los datos y mensajes se conservan literalmente.',
              'APX-G01 QA format · maximum 2 MB · no connection credentials. Data and messages are preserved verbatim.',
            )}
          </p>
          <label>
            {t('Archivo de respaldo QA', 'QA backup file')}
            <input
              type="file"
              accept="application/json,.json"
              disabled={busy}
              onChange={(event) => void read(event.target.files?.[0])}
            />
          </label>
          {pending && <p translate="no">{pending.name}</p>}
          <button className="primary" disabled={!pending || busy} onClick={() => void save()}>
            {busy ? t('Procesando…', 'Processing…') : t('Guardar respaldo QA', 'Save QA archive')}
          </button>
        </section>
      )}
      {loading ? (
        <p role="status">{t('Cargando respaldos…', 'Loading backups…')}</p>
      ) : loadError ? (
        <div role="alert" className="ghl-backup-error">
          <p>{loadError}</p>
          <button className="secondary" onClick={() => void load()}>
            {t('Reintentar respaldos', 'Retry backups')}
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="ghl-backup-empty">
          <h3>{t('Aún no hay respaldos guardados', 'No saved archives yet')}</h3>
          <p>
            {t(
              'Carga un archivo QA autorizado para revisar sus orígenes, conteos e identificadores.',
              'Upload an authorized QA archive to review its sources, counts and IDs.',
            )}
          </p>
        </div>
      ) : (
        <>
          <label htmlFor={`ghl-backup-select-${dealerId}`}>
            {t('Archivo guardado', 'Saved archive')}
          </label>
          <select
            id={`ghl-backup-select-${dealerId}`}
            value={selected?.id ?? ''}
            disabled={busy}
            onChange={(event) => {
              setSelectedId(event.target.value)
              setIds(null)
              setCheck(null)
              setError('')
            }}
          >
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.locationName} · {date(item.capturedAt)} · {item.id.slice(0, 8)}
              </option>
            ))}
          </select>
          {selected && (
            <>
              <div className="ghl-backup-metrics">
                <div>
                  <small>{t('Registros conservados', 'Stored records')}</small>
                  <strong>{selected.inventory.totalRecords}</strong>
                </div>
                <div>
                  <small>{t('Cobertura del archivo', 'Archive coverage')}</small>
                  <strong>
                    {selected.inventory.complete
                      ? t('Completa en QA', 'Complete in QA')
                      : t('Parcial', 'Partial')}
                  </strong>
                </div>
                <div>
                  <small>{t('Referencias sin resolver', 'Unresolved references')}</small>
                  <strong>{selected.inventory.unresolvedReferences}</strong>
                </div>
              </div>
              <dl className="ghl-backup-facts">
                <div>
                  <dt>{t('Subcuenta de origen QA', 'QA source location')}</dt>
                  <dd translate="no">{selected.locationId}</dd>
                </div>
                <div>
                  <dt>{t('Integridad SHA-256', 'SHA-256 integrity')}</dt>
                  <dd>
                    <code translate="no">{selected.checksum}</code>
                  </dd>
                </div>
                <div>
                  <dt>{t('Ensayo aislado registrado', 'Recorded isolated rehearsal')}</dt>
                  <dd>
                    {selected.restoreCheckedAt
                      ? date(selected.restoreCheckedAt)
                      : t('Pendiente', 'Pending')}
                  </dd>
                </div>
              </dl>
              {!readOnly && (
                <div className="ghl-backup-actions">
                  <button className="secondary" disabled={busy} onClick={() => void download()}>
                    {t('Descargar respaldo', 'Download archive')}
                  </button>
                  <button className="secondary" disabled={busy} onClick={() => void showIds()}>
                    {ids
                      ? t('Ocultar identificadores', 'Hide IDs')
                      : t('Ver identificadores', 'View IDs')}
                  </button>
                  <button className="primary" disabled={busy} onClick={() => setConfirm(true)}>
                    {t('Ensayar restauración aislada', 'Rehearse isolated restore')}
                  </button>
                </div>
              )}
              {check && (
                <div className="ghl-backup-notice" role="status">
                  <strong>
                    {t('Restauración aislada verificada', 'Isolated restore verified')}
                  </strong>
                  <p>
                    {check.totalRecords}{' '}
                    {t(
                      'registros recuperados con el mismo contenido e identificadores.',
                      'records recovered with the same content and IDs.',
                    )}
                  </p>
                  <p>
                    {t(
                      'Contactos, mensajes, citas y workflows modificados: 0.',
                      'Contacts, messages, appointments and workflows modified: 0.',
                    )}
                  </p>
                  <p>
                    {check.managerNotificationRecorded
                      ? t('Aviso registrado para el gestor.', 'Manager notification recorded.')
                      : t(
                          'No hay un gestor activo al que notificar.',
                          'No active manager is available to notify.',
                        )}
                  </p>
                </div>
              )}
              <div
                className="ghl-backup-table"
                tabIndex={0}
                role="region"
                aria-label={t('Inventario de orígenes del respaldo', 'Archive source inventory')}
              >
                <table>
                  <thead>
                    <tr>
                      <th>{t('Origen', 'Source')}</th>
                      <th>{t('Copiados / declarados', 'Copied / declared')}</th>
                      <th>{t('Cobertura', 'Coverage')}</th>
                      <th>{t('Responsable y ventana', 'Owner and window')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selected.inventory.collections.map((collection) => (
                      <tr key={collection.kind}>
                        <th scope="row">
                          {names[collection.kind]?.[en ? 1 : 0] ?? collection.kind}
                        </th>
                        <td>
                          {collection.count} / {collection.sourceTotal ?? '—'}
                        </td>
                        <td>{statuses[collection.status]?.[en ? 1 : 0]}</td>
                        <td>
                          <span translate="no">{collection.owner}</span>
                          <small>
                            {date(collection.from)} → {date(collection.to)}
                          </small>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {ids && (
                <section className="ghl-backup-ids">
                  <h3>{t('Mapa de identificadores originales', 'Original ID map')}</h3>
                  <p>
                    {t(
                      'Los identificadores pertenecen al origen QA; no se sustituyen por IDs del CRM.',
                      'These IDs belong to the QA source; CRM IDs do not replace them.',
                    )}
                  </p>
                  <pre translate="no">{JSON.stringify(ids, null, 2)}</pre>
                </section>
              )}
              <GhlImportPanel
                key={`${dealerId}:${selected.id}`}
                dealerId={dealerId}
                backupId={selected.id}
                language={language}
                readOnly={readOnly}
              />
            </>
          )}
        </>
      )}
      {confirm && (
        <div className="overlay">
          <section
            className="dialog ghl-backup-confirm"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="ghl-restore-confirm-title"
          >
            <h2 id="ghl-restore-confirm-title">
              {t('Ensayo de restauración aislada', 'Isolated restore rehearsal')}
            </h2>
            <p>
              {t(
                'Se guardará una copia aislada y se compararán integridad, conteos e identificadores. Los contactos, mensajes, citas y workflows actuales se mantienen.',
                'An isolated copy will be stored and its integrity, counts and IDs compared. Current contacts, messages, appointments and workflows are preserved.',
              )}
            </p>
            <div className="dialog-actions">
              <button className="secondary" disabled={busy} onClick={() => setConfirm(false)}>
                {t('Cancelar', 'Cancel')}
              </button>
              <button className="primary" disabled={busy} onClick={() => void restore()}>
                {busy
                  ? t('Verificando…', 'Verifying…')
                  : t('Confirmar ensayo aislado', 'Confirm isolated rehearsal')}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}
