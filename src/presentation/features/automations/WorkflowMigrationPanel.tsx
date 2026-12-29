import { useCallback, useEffect, useRef, useState } from 'react'
import { appServices } from '../../../core/container'
import type {
  WorkflowMigrationAction,
  WorkflowMigrationDetails,
  WorkflowMigrationItem,
} from '../../../domain/automation/workflow-migration'
import Icon from '../../components/Icon'
import { uiLocale } from '../../i18n/ui-locale'
import './workflow-migration.css'

export default function WorkflowMigrationPanel({
  dealerId,
  onOpenWorkflow,
}: {
  dealerId: string
  onOpenWorkflow?: (id: string) => void
}) {
  const en = uiLocale() === 'en-US'
  const fileInput = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [items, setItems] = useState<WorkflowMigrationItem[]>([]),
    [canManage, setCanManage] = useState(false),
    [loading, setLoading] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [selected, setSelected] = useState<WorkflowMigrationDetails | null>(null),
    [sourceDisabled, setSourceDisabled] = useState(false),
    [historyId, setHistoryId] = useState(''),
    [restoreConfirmed, setRestoreConfirmed] = useState(false)
  const current = useRef(dealerId),
    detailRequest = useRef(0),
    request = useRef<{ key: string; signature: string } | null>(null)
  useEffect(() => {
    current.current = dealerId
    setSelected(null)
    setError('')
    setNotice('')
    setSourceDisabled(false)
    setRestoreConfirmed(false)
    setFileName('')
    request.current = null
    return () => {
      current.current = ''
    }
  }, [dealerId])
  const load = useCallback(async () => {
    if (!dealerId) return
    const scope = dealerId
    setLoading(true)
    setError('')
    try {
      const result = await appServices.workflowMigrations.list(scope)
      if (current.current !== scope) return
      setItems(result.items ?? [])
      setCanManage(result.canManage === true)
    } catch (e) {
      if (current.current === scope)
        setError(e instanceof Error ? e.message : 'No pudimos consultar los workflows.')
    } finally {
      if (current.current === scope) setLoading(false)
    }
  }, [dealerId])
  useEffect(() => {
    void load()
  }, [load])
  const details = async (id: string) => {
    const scope = dealerId,
      sequence = ++detailRequest.current
    setSelected(null)
    try {
      const result = await appServices.workflowMigrations.details(scope, id)
      if (current.current === scope && sequence === detailRequest.current) {
        setSelected(result)
        setSourceDisabled(false)
        setRestoreConfirmed(false)
        setHistoryId('')
      }
    } catch (e) {
      if (current.current === scope && sequence === detailRequest.current)
        setError(e instanceof Error ? e.message : 'No pudimos consultar el historial.')
    }
  }

  async function act(action: WorkflowMigrationAction) {
    if (!selected || busy) return
    const scope = dealerId,
      item = selected.item
    const extra =
      action === 'activate'
        ? { sourceDisabledConfirmed: sourceDisabled }
        : action === 'rollback'
          ? { historyId, expectedWorkflowRevision: item.draftRevision }
          : {}
    const signature = JSON.stringify({ scope, id: item.id, revision: item.revision, action, extra })
    if (request.current?.signature !== signature)
      request.current = { signature, key: crypto.randomUUID() }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      await appServices.workflowMigrations.command(scope, item, action, request.current.key, extra)
      if (current.current !== scope) return
      request.current = null
      await load()
      await details(item.id)
      setNotice(
        en
          ? 'Operation saved. Existing CRM records and previous actions are preserved.'
          : 'Operación guardada. Se conservan los registros del CRM y las acciones anteriores.',
      )
    } catch (e) {
      if (current.current === scope)
        setError(e instanceof Error ? e.message : 'No pudimos guardar la operación.')
    } finally {
      if (current.current === scope) setBusy(false)
    }
  }

  async function prepare(bundle?: unknown) {
    if (busy || current.current !== dealerId) return
    const scope = dealerId
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const result = bundle
        ? await appServices.workflowMigrations.capture(scope, bundle)
        : await appServices.workflowMigrations.demo(scope)
      if (current.current !== scope) return
      setNotice(
        en
          ? `${result.created} added · ${result.reused} already present.`
          : `${result.created} agregados · ${result.reused} ya existentes.`,
      )
      await load()
    } catch (e) {
      if (current.current === scope)
        setError(e instanceof Error ? e.message : 'No pudimos preparar el inventario.')
    } finally {
      if (current.current === scope) setBusy(false)
    }
  }

  const owner = (value: string) =>
    value === 'hgs'
      ? en
        ? 'HGS · explicit QA runs only'
        : 'HGS · solo ejecuciones QA explícitas'
      : value === 'paused'
        ? en
          ? 'Paused · review required'
          : 'Pausado · requiere revisión'
        : en
          ? 'Origin · HGS stopped'
          : 'Origen · HGS detenido'
  const actions: Record<string, string> = en
    ? {
        inventory: 'Inventory captured',
        rebuild: 'Draft reconstructed',
        validate: 'QA comparison',
        activate: 'HGS QA enabled',
        pause: 'HGS stopped',
        rollback: 'Revision restored as draft',
      }
    : {
        inventory: 'Inventario registrado',
        rebuild: 'Borrador reconstruido',
        validate: 'Comparación QA',
        activate: 'HGS QA activado',
        pause: 'HGS detenido',
        rollback: 'Revisión restaurada como borrador',
      }
  return (
    <section
      className="workflow-migration"
      aria-label={en ? 'GHL workflow migration' : 'Migración de workflows GHL'}
    >
      <header>
        <div>
          <h2>{en ? 'Workflows from GHL' : 'Workflows de GHL'}</h2>
          <p>
            {en
              ? 'Local QA · real dealer inventory pending.'
              : 'QA local · inventario del dealer real pendiente.'}
          </p>
        </div>
        <button
          type="button"
          className="secondary"
          disabled={loading || busy}
          onClick={() => {
            void load()
          }}
        >
          {en ? 'Refresh' : 'Actualizar'}
        </button>
      </header>
      <p>
        {en
          ? 'Reconstruct, compare and review each revision before choosing its executor. QA workflows never subscribe to real contact events or send external messages.'
          : 'Reconstruye, compara y revisa cada versión antes de elegir su ejecutor. Los workflows QA no se suscriben a eventos de contactos reales ni envían mensajes externos.'}
      </p>
      {error && (
        <p role="alert" className="workflow-migration-error">
          {error}
        </p>
      )}
      {notice && <p role="status">{notice}</p>}
      {loading && <p role="status">{en ? 'Loading inventory…' : 'Consultando inventario…'}</p>}
      {canManage && (
        <div className="workflow-migration-tools">
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => {
              void prepare()
            }}
          >
            {en ? 'Prepare QA inventory' : 'Preparar inventario QA'}
          </button>
          <div className="workflow-migration-upload">
            <input
              ref={fileInput}
              className="workflow-migration-file-input"
              aria-label={en ? 'QA inventory file' : 'Archivo de inventario QA'}
              type="file"
              accept="application/json,.json"
              disabled={busy}
              onChange={async (event) => {
                const file = event.currentTarget.files?.[0]
                event.currentTarget.value = ''
                if (!file) return
                setFileName(file.name)
                if (file.size > 400000) {
                  setError(
                    en
                      ? 'File exceeds the admitted size.'
                      : 'El archivo excede el tamaño admitido.',
                  )
                  return
                }
                try {
                  await prepare(JSON.parse(await file.text()))
                } catch {
                  setError(en ? 'Invalid JSON file.' : 'El archivo JSON no es válido.')
                }
              }}
            />
            <button
              type="button"
              className="secondary workflow-migration-upload-button"
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              <Icon name="folder" size={16} />
              {en ? 'Load QA inventory' : 'Cargar inventario QA'}
            </button>
            <span className="workflow-migration-file-info">
              <small>JSON · {en ? 'up to 400 kB' : 'hasta 400 kB'}</small>
              {fileName && (
                <span translate="no" title={fileName}>
                  {fileName}
                </span>
              )}
            </span>
          </div>
        </div>
      )}
      {!canManage && (
        <small>
          {en
            ? 'The global administrator manages reconstruction and executor changes.'
            : 'El administrador global opera la reconstrucción y los cambios de ejecutor.'}
        </small>
      )}
      {!loading && !items.length && (
        <p>{en ? 'No inventory captured yet.' : 'Todavía no hay inventario registrado.'}</p>
      )}
      <div className="workflow-migration-list">
        {items.map((item) => (
          <button
            type="button"
            key={item.id}
            className={`workflow-migration-row ${selected?.item.id === item.id ? 'is-selected' : ''}`}
            onClick={() => {
              void details(item.id)
            }}
            disabled={busy}
          >
            <strong translate="no">{item.name}</strong>
            <span>
              {item.sourceRevision} · {owner(item.owner)}
            </span>
            <small>
              {item.issues.length
                ? en
                  ? 'Blocked · unsupported steps'
                  : 'Bloqueado · pasos no compatibles'
                : item.validation?.passed && item.validation.draftRevision === item.draftRevision
                  ? en
                    ? 'QA comparison passed'
                    : 'Comparación QA aprobada'
                  : en
                    ? 'Review pending'
                    : 'Revisión pendiente'}
            </small>
          </button>
        ))}
      </div>
      {selected && (
        <section
          className="workflow-migration-detail"
          aria-label={en ? 'Selected workflow' : 'Workflow seleccionado'}
        >
          <header>
            <div>
              <h3 translate="no">{selected.item.name}</h3>
              <p>
                {owner(selected.item.owner)} · {en ? 'revision' : 'revisión'}{' '}
                {selected.item.revision}
              </p>
            </div>
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                detailRequest.current++
                setSelected(null)
              }}
            >
              {en ? 'Close detail' : 'Cerrar detalle'}
            </button>
          </header>
          <dl>
            <div>
              <dt>{en ? 'Source' : 'Origen'}</dt>
              <dd translate="no">{selected.item.locationName}</dd>
            </div>
            <div>
              <dt>{en ? 'Source version' : 'Versión de origen'}</dt>
              <dd>{selected.item.sourceRevision}</dd>
            </div>
            <div>
              <dt>{en ? 'Draft / approved' : 'Borrador / aprobada'}</dt>
              <dd>
                {selected.item.draftRevision ?? '—'} / {selected.item.approvedRevision ?? '—'}
              </dd>
            </div>
          </dl>
          {selected.item.issues.length > 0 && (
            <ul className="workflow-migration-error">
              {selected.item.issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}
          {onOpenWorkflow && selected.item.workflowId && (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => onOpenWorkflow(selected.item.workflowId!)}
            >
              {en ? 'Open in Flow Builder' : 'Abrir en Flow Builder'}
            </button>
          )}
          {canManage && (
            <div className="workflow-migration-actions">
              <button
                type="button"
                className="secondary"
                disabled={busy || !!selected.item.workflowId || !!selected.item.issues.length}
                onClick={() => {
                  void act('rebuild')
                }}
              >
                {en ? 'Reconstruct draft' : 'Reconstruir borrador'}
              </button>
              <button
                type="button"
                className="secondary"
                disabled={busy || !selected.item.workflowId}
                onClick={() => {
                  void act('validate')
                }}
              >
                {en ? 'Compare QA cases' : 'Comparar casos QA'}
              </button>
            </div>
          )}
          {selected.item.validation && (
            <div className="workflow-migration-validation">
              <h4>
                {selected.item.validation.passed
                  ? en
                    ? 'QA comparison passed'
                    : 'Comparación QA aprobada'
                  : en
                    ? 'QA comparison failed'
                    : 'Comparación QA no aprobada'}
              </h4>
              {selected.item.validation.issues.map((issue) => (
                <p key={issue}>{issue}</p>
              ))}
              {selected.item.validation.cases.map((c) => (
                <div key={c.name}>
                  <strong>
                    {c.passed ? (en ? 'Passed' : 'Aprobado') : en ? 'Failed' : 'No aprobado'} ·{' '}
                    <span translate="no">{c.name}</span>
                  </strong>
                  <span translate="no">
                    {c.channel} · {c.actual.join(' → ')}
                  </span>
                </div>
              ))}
              <small>
                {en
                  ? 'Simulation records paths, assignment order and actions without modifying CRM data.'
                  : 'La simulación registra rutas, orden de asignación y acciones sin modificar datos del CRM.'}
              </small>
            </div>
          )}
          {canManage && selected.item.workflowId && (
            <div className="workflow-migration-control">
              <label>
                <input
                  type="checkbox"
                  checked={sourceDisabled}
                  disabled={busy}
                  onChange={(e) => setSourceDisabled(e.target.checked)}
                />
                {en
                  ? 'I confirm the QA source executor is stopped.'
                  : 'Confirmo que el ejecutor del origen QA está detenido.'}
              </label>
              <button
                type="button"
                className="primary"
                disabled={
                  busy ||
                  !sourceDisabled ||
                  !selected.item.validation?.passed ||
                  selected.item.validation.draftRevision !== selected.item.draftRevision
                }
                onClick={() => {
                  void act('activate')
                }}
              >
                {en ? 'Activate HGS QA' : 'Activar HGS QA'}
              </button>
              <button
                type="button"
                className="secondary"
                disabled={busy || selected.item.owner === 'ghl'}
                onClick={() => {
                  void act('pause')
                }}
              >
                {en ? 'Stop HGS · return to origin' : 'Detener HGS · devolver al origen'}
              </button>
            </div>
          )}
          <details>
            <summary>
              {en ? 'Version and operation history' : 'Historial de versiones y operaciones'}
            </summary>
            <ol>
              {selected.history.map((h) => (
                <li key={h.id}>
                  <strong>{actions[h.action] ?? h.action}</strong>
                  <span>
                    v{h.revision} · {new Date(h.createdAt).toLocaleString(uiLocale())}
                  </span>
                </li>
              ))}
            </ol>
          </details>
          {canManage && (
            <div className="workflow-migration-rollback">
              <label>
                {en ? 'Restore a previous draft' : 'Restaurar un borrador anterior'}
                <select
                  aria-label={en ? 'Version to restore' : 'Versión a restaurar'}
                  disabled={busy}
                  value={historyId}
                  onChange={(e) => {
                    setHistoryId(e.target.value)
                    setRestoreConfirmed(false)
                  }}
                >
                  <option value="">{en ? 'Select version' : 'Selecciona una versión'}</option>
                  {selected.history
                    .filter((h) => h.snapshot.definition)
                    .map((h) => (
                      <option key={h.id} value={h.id}>
                        v{h.revision} · {actions[h.action] ?? h.action}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  disabled={busy}
                  checked={restoreConfirmed}
                  onChange={(e) => setRestoreConfirmed(e.target.checked)}
                />
                {en
                  ? 'Restore as an inactive draft and cancel pending executions. Previous effects and assignment order remain.'
                  : 'Restaurar como borrador inactivo y cancelar ejecuciones pendientes. Se conservan los efectos anteriores y el orden de asignación.'}
              </label>
              <button
                type="button"
                className="secondary"
                disabled={busy || !historyId || !restoreConfirmed}
                onClick={() => {
                  void act('rollback')
                }}
              >
                {en ? 'Restore reviewed version' : 'Restaurar versión revisada'}
              </button>
            </div>
          )}
        </section>
      )}
    </section>
  )
}
