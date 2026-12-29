import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type {
  Opportunity,
  OpportunityActivity,
  OpportunityStage,
  OpportunityStageConfig,
  OpportunityUpdate,
} from '../../../domain/opportunity/opportunity'
import type { InboxAssignee } from '../../../domain/contact/contact'
import { appServices } from '../../../core/container'
import { formatCurrencyCents } from '../../formatting/currency'
import Icon from '../../components/Icon'
import './opportunity-compact.css'

type Props = {
  opportunity: Opportunity
  stages: OpportunityStageConfig[]
  assignees: InboxAssignee[]
  canManage: boolean
  onSave: (input: OpportunityUpdate) => Promise<Opportunity>
  onClose: () => void
  onOpenContact?: () => void
  onOpenTasks?: () => void
}
const draftOf = (item: Opportunity) => ({
  stage: item.stage,
  assignedUserId: item.assignedUserId ?? '',
  nextAction: item.nextAction ?? '',
  nextActionAt: item.nextActionAt ?? '',
  notes: item.notes ?? '',
})

export default function OpportunityDrawer({
  opportunity,
  stages,
  assignees,
  canManage,
  onSave,
  onClose,
  onOpenContact,
  onOpenTasks,
}: Props) {
  const [draft, setDraft] = useState(() => draftOf(opportunity))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [pendingLeave, setPendingLeave] = useState<(() => void) | null>(null)
  const [activity, setActivity] = useState<OpportunityActivity[]>([])
  const [activityLoading, setActivityLoading] = useState(true)
  const [activityError, setActivityError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const drawer = useRef<HTMLElement>(null)
  const alive = useRef(true)
  const titleId = useId()
  const closeAction = useRef<() => void>(() => undefined)
  const dirty = JSON.stringify(draft) !== JSON.stringify(draftOf(opportunity))
  const ownerChoices =
    opportunity.assignedUserId &&
    !assignees.some((person) => person.id === opportunity.assignedUserId)
      ? [
          {
            id: opportunity.assignedUserId,
            displayName: opportunity.assignedUserName ?? 'Responsable actual',
          },
          ...assignees,
        ]
      : assignees

  function leave(action: () => void) {
    if (saving) return
    if (dirty) setPendingLeave(() => action)
    else action()
  }

  useEffect(() => {
    closeAction.current = () => leave(onClose)
  })

  useEffect(() => {
    alive.current = true
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    drawer.current?.querySelector<HTMLButtonElement>('[data-close-opportunity]')?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeAction.current()
        return
      }
      if (event.key !== 'Tab') return
      const controls = Array.from(
        drawer.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]',
        ) ?? [],
      )
      const first = controls[0],
        last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first?.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      alive.current = false
      document.removeEventListener('keydown', onKey)
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    let active = true
    setActivityLoading(true)
    setActivityError('')
    appServices.opportunities
      .activity(opportunity.dealerId, opportunity.id)
      .then((items) => {
        if (active) setActivity(items)
      })
      .catch(() => {
        if (active) setActivityError('No pudimos cargar el historial de esta oportunidad.')
      })
      .finally(() => {
        if (active) setActivityLoading(false)
      })
    return () => {
      active = false
    }
  }, [opportunity.dealerId, opportunity.id, opportunity.updatedAt, refresh])

  async function persist(input: OpportunityUpdate, archived = false) {
    if (saving) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const saved = await onSave(input)
      if (!alive.current) return
      setDraft(draftOf(saved))
      setPendingLeave(null)
      setRefresh((value) => value + 1)
      setNotice(
        archived
          ? saved.archivedAt
            ? 'Oportunidad archivada.'
            : 'Oportunidad restaurada.'
          : 'Cambios guardados.',
      )
    } catch (cause) {
      if (alive.current)
        setError(cause instanceof Error ? cause.message : 'No pudimos guardar la oportunidad.')
    } finally {
      if (alive.current) setSaving(false)
    }
  }

  function save(event: FormEvent) {
    event.preventDefault()
    if (!dirty || opportunity.archivedAt) return
    const input: OpportunityUpdate = {}
    if (draft.stage !== opportunity.stage) input.stage = draft.stage
    if (canManage && draft.assignedUserId !== (opportunity.assignedUserId ?? ''))
      input.assignedUserId = draft.assignedUserId || null
    if (draft.nextAction !== (opportunity.nextAction ?? ''))
      input.nextAction = draft.nextAction.trim() || null
    if (draft.nextActionAt !== (opportunity.nextActionAt ?? ''))
      input.nextActionAt = draft.nextActionAt || null
    if (draft.notes !== (opportunity.notes ?? '')) input.notes = draft.notes.trim() || null
    void persist(input)
  }

  const formId = `${titleId}-form`
  return (
    <div
      className="opportunity-drawer-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) leave(onClose)
      }}
    >
      <aside
        ref={drawer}
        className="opportunity-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className="opportunity-drawer-heading">
          <div>
            <p className="eyebrow">DETALLE DE OPORTUNIDAD</p>
            <h2 id={titleId} translate="no">
              {opportunity.title}
            </h2>
            <p>
              {opportunity.contactName}
              {opportunity.contactPhone ? ` · ${opportunity.contactPhone}` : ''}
            </p>
          </div>
          <button
            data-close-opportunity
            className="icon-button"
            aria-label="Cerrar oportunidad"
            disabled={saving}
            onClick={() => leave(onClose)}
          >
            <Icon name="close" size={18} />
          </button>
        </header>
        <div className="opportunity-drawer-body">
          <div className="opportunity-drawer-summary">
            <strong>
              {formatCurrencyCents(opportunity.amountCents, {
                currency: opportunity.currency ?? 'COP',
                locale: 'es-CO',
              })}
            </strong>
            <span>
              {opportunity.archivedAt
                ? 'Archivada'
                : (stages.find((stage) => stage.stageKey === opportunity.stage)?.label ??
                  opportunity.stage)}
            </span>
            {opportunity.expectedCloseDate && (
              <small>Cierre estimado: {opportunity.expectedCloseDate}</small>
            )}
          </div>
          <div className="record-links" aria-label="Registros vinculados de la oportunidad">
            {opportunity.contactId && onOpenContact && (
              <button className="secondary" disabled={saving} onClick={() => leave(onOpenContact)}>
                Abrir contacto
              </button>
            )}
            {onOpenTasks && (
              <button className="secondary" disabled={saving} onClick={() => leave(onOpenTasks)}>
                Ver tareas
              </button>
            )}
          </div>
          {pendingLeave && (
            <div className="opportunity-drawer-discard" role="alert">
              <p>Hay cambios sin guardar. ¿Quieres descartarlos?</p>
              <div>
                <button className="secondary" onClick={() => setPendingLeave(null)}>
                  Seguir editando
                </button>
                <button
                  className="secondary"
                  onClick={() => {
                    const action = pendingLeave
                    setPendingLeave(null)
                    action()
                  }}
                >
                  Descartar y continuar
                </button>
              </div>
            </div>
          )}
          {error && (
            <div className="opportunity-drawer-error" role="alert">
              {error}
            </div>
          )}
          {notice && (
            <p className="opportunity-drawer-notice" role="status">
              {notice}
            </p>
          )}
          <form id={formId} className="opportunity-drawer-form" onSubmit={save}>
            <fieldset disabled={saving || Boolean(opportunity.archivedAt)}>
              <legend>Seguimiento</legend>
              <label>
                Etapa
                <select
                  aria-label={`Etapa de ${opportunity.title}`}
                  value={draft.stage}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      stage: event.target.value as OpportunityStage,
                    }))
                  }
                >
                  {stages.map((stage) => (
                    <option key={stage.stageKey} value={stage.stageKey}>
                      {stage.label}
                    </option>
                  ))}
                </select>
              </label>
              {canManage ? (
                <label>
                  Responsable
                  <select
                    aria-label={`Responsable de ${opportunity.title}`}
                    value={draft.assignedUserId}
                    onChange={(event) =>
                      setDraft((current) => ({ ...current, assignedUserId: event.target.value }))
                    }
                  >
                    <option value="">Sin asignar</option>
                    {ownerChoices.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.displayName}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="opportunity-drawer-owner">
                  <small>Responsable</small>
                  <strong>{opportunity.assignedUserName ?? 'Sin responsable'}</strong>
                </p>
              )}
              <label>
                Próxima acción
                <input
                  name="nextAction"
                  maxLength={500}
                  value={draft.nextAction}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, nextAction: event.target.value }))
                  }
                  placeholder="Ej. Confirmar visita"
                />
              </label>
              <label>
                Fecha de próxima acción
                <input
                  name="nextActionAt"
                  type="date"
                  value={draft.nextActionAt}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, nextActionAt: event.target.value }))
                  }
                />
              </label>
              <label>
                Notas
                <textarea
                  name="notes"
                  rows={4}
                  maxLength={2000}
                  value={draft.notes}
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, notes: event.target.value }))
                  }
                  placeholder="Detalles del seguimiento"
                />
              </label>
            </fieldset>
          </form>
          <section
            className="opportunity-drawer-history"
            aria-label={`Historial de ${opportunity.title}`}
          >
            <h3>Historial</h3>
            {activityLoading ? (
              <p role="status">Cargando historial…</p>
            ) : activityError ? (
              <div role="alert">
                <p>{activityError}</p>
                <button className="secondary" onClick={() => setRefresh((value) => value + 1)}>
                  Reintentar historial
                </button>
              </div>
            ) : activity.length ? (
              <ol>
                {activity.map((entry) => (
                  <li key={entry.id}>
                    <p>{entry.summary}</p>
                    <small>
                      {entry.actorName} · {new Date(entry.createdAt).toLocaleString('es-CO')}
                    </small>
                  </li>
                ))}
              </ol>
            ) : (
              <p>Sin cambios registrados todavía.</p>
            )}
          </section>
          <div className="opportunity-drawer-archive">
            <button
              className="secondary"
              disabled={saving || dirty}
              onClick={() => void persist({ archived: !opportunity.archivedAt }, true)}
            >
              {opportunity.archivedAt ? 'Restaurar oportunidad' : 'Archivar oportunidad'}
            </button>
            {dirty && <small>Guarda o descarta los cambios antes de archivar.</small>}
          </div>
        </div>
        <footer className="opportunity-drawer-footer">
          <button
            className="secondary"
            disabled={!dirty || saving}
            onClick={() => {
              setDraft(draftOf(opportunity))
              setError('')
              setNotice('')
              setPendingLeave(null)
            }}
          >
            Descartar cambios
          </button>
          <button
            className="primary"
            type="submit"
            form={formId}
            disabled={!dirty || saving || Boolean(opportunity.archivedAt)}
          >
            {saving ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </footer>
      </aside>
    </div>
  )
}
