import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useMemo, useRef, useState } from 'react'
import { appServices } from '../../../core/container'
import type { TaskRecord, TaskStatus } from '../../../domain/task/task'
import type { RecordLink, RecordScope } from '../../../domain/contact/record-scope'
import RecordContextBar from '../../components/RecordContextBar'
import Icon from '../../components/Icon'
import './tasks.css'

const filters: Array<{ value: TaskStatus | 'all'; label: string }> = [
  { value: 'open', label: 'Pendientes' },
  { value: 'in_progress', label: 'En curso' },
  { value: 'completed', label: 'Completadas' },
  { value: 'all', label: 'Todas' },
]
const statusLabels: Record<TaskStatus, string> = {
  open: 'Pendiente',
  in_progress: 'En curso',
  completed: 'Completada',
  cancelled: 'Cancelada',
}
const sourceLabels = {
  contact: 'Contacto',
  conversation: 'Conversación',
  opportunity: 'Oportunidad',
  appointment: 'Visita',
}
const dateLabel = (value: string | null) =>
  value && Number.isFinite(Date.parse(value))
    ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(
        new Date(value),
      )
    : 'Sin vencimiento'
type Props = {
  search: string
  scope?: RecordScope | null
  onClearScope?: () => void
  onOpenContact?: (record: RecordLink) => void
  onOpenOpportunity?: (record: RecordLink) => void
}

export default function TasksView({
  search,
  scope,
  onClearScope,
  onOpenContact,
  onOpenOpportunity,
}: Props) {
  const [dealerId, setDealerId] = useState('')
  const [status, setStatus] = useState<TaskStatus | 'all'>('open')
  const [items, setItems] = useState<TaskRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)
  const requestVersion = useRef(0)

  useEffect(() => {
    const version = ++requestVersion.current
    setItems([])
    setLoading(true)
    setError('')
    appServices.opportunities
      .listDealers()
      .then(requireSingleDealer)
      .then(async (dealers) => {
        const currentDealerId = dealers[0]?.id ?? ''
        if (version !== requestVersion.current) return
        if (scope && scope.dealerId !== currentDealerId)
          throw new Error('El registro no pertenece al dealer de tu cuenta.')
        setDealerId(currentDealerId)
        const tasks = currentDealerId
          ? await appServices.tasks.list(currentDealerId, status, scope ?? undefined)
          : []
        if (version === requestVersion.current) setItems(tasks)
      })
      .catch((cause) => {
        if (version === requestVersion.current)
          setError(cause instanceof Error ? cause.message : 'No pudimos cargar las tareas.')
      })
      .finally(() => {
        if (version === requestVersion.current) setLoading(false)
      })
    return () => {
      requestVersion.current++
    }
  }, [status, refresh, scope])

  const visible = useMemo(
    () =>
      items
        .filter(
          (item) =>
            (!scope?.contactId || item.contactId === scope.contactId) &&
            (!scope?.opportunityId ||
              (item.sourceEntityType === 'opportunity' &&
                item.sourceEntityId === scope.opportunityId)),
        )
        .filter((item) =>
          `${item.title} ${item.description ?? ''} ${item.contactName ?? ''} ${item.assignedUserName ?? ''}`
            .toLocaleLowerCase('es')
            .includes(search.trim().toLocaleLowerCase('es')),
        ),
    [items, search, scope],
  )

  async function changeStatus(task: TaskRecord, nextStatus: TaskStatus) {
    if (!dealerId || savingId) return
    const version = requestVersion.current
    setSavingId(task.id)
    setError('')
    try {
      const saved = await appServices.tasks.updateStatus(dealerId, task.id, nextStatus)
      if (version !== requestVersion.current) return
      if (status !== 'all' && status !== nextStatus)
        setItems((current) => current.filter((item) => item.id !== task.id))
      else setItems((current) => current.map((item) => (item.id === task.id ? saved : item)))
    } catch (cause) {
      if (version === requestVersion.current)
        setError(cause instanceof Error ? cause.message : 'No pudimos actualizar la tarea.')
    } finally {
      setSavingId(null)
    }
  }

  return (
    <section className="tasks-view">
      <header className="tasks-heading">
        <div>
          <p className="eyebrow">SEGUIMIENTO DEL DEALER</p>
          <h1>Tareas</h1>
          <p>Seguimientos creados por el equipo y las automatizaciones.</p>
        </div>
        <button
          className="secondary"
          onClick={() => setRefresh((value) => value + 1)}
          disabled={loading}
        >
          <Icon name="clock" size={15} /> Actualizar
        </button>
      </header>
      <RecordContextBar scope={scope} onClear={onClearScope} />
      <div className="tasks-toolbar" role="group" aria-label="Filtrar tareas">
        {filters.map((filter) => (
          <button
            key={filter.value}
            className={status === filter.value ? 'is-selected' : ''}
            aria-pressed={status === filter.value}
            onClick={() => setStatus(filter.value)}
          >
            {filter.label}
          </button>
        ))}
      </div>
      {error && (
        <div className="tasks-error" role="alert">
          <span>{error}</span>
          <button className="secondary" onClick={() => setRefresh((value) => value + 1)}>
            Reintentar
          </button>
        </div>
      )}
      {loading ? (
        <div className="tasks-state" role="status">
          Cargando tareas…
        </div>
      ) : (
        !error &&
        (visible.length ? (
          <ul className="tasks-list">
            {visible.map((task) => (
              <li className={`task-card task-card--${task.status}`} key={task.id}>
                <span className="task-glyph">
                  <Icon name={task.status === 'completed' ? 'checklist' : 'clock'} size={17} />
                </span>
                <div className="task-copy">
                  <div className="task-title-line">
                    <strong translate="no">{task.title}</strong>
                    <span className={`task-status task-status--${task.status}`}>
                      {statusLabels[task.status]}
                    </span>
                  </div>
                  {task.description && <p translate="no">{task.description}</p>}
                  <div className="task-meta">
                    <span>{task.contactName ?? 'Sin contacto asociado'}</span>
                    <span>Origen: {sourceLabels[task.sourceEntityType]}</span>
                    <span>
                      {task.assignedUserName
                        ? `Responsable: ${task.assignedUserName}`
                        : 'Sin responsable'}
                    </span>
                    <time dateTime={task.dueAt ?? undefined}>Vence: {dateLabel(task.dueAt)}</time>
                  </div>
                  <div
                    className="record-links"
                    aria-label={`Registros vinculados de ${task.title}`}
                  >
                    {task.contactId && onOpenContact && (
                      <button
                        className="secondary"
                        onClick={() =>
                          onOpenContact({
                            dealerId: task.dealerId,
                            id: task.contactId!,
                            label: task.contactName ?? 'Contacto vinculado',
                          })
                        }
                      >
                        Abrir contacto
                      </button>
                    )}
                    {task.sourceEntityType === 'opportunity' && onOpenOpportunity && (
                      <button
                        className="secondary"
                        onClick={() =>
                          onOpenOpportunity({
                            dealerId: task.dealerId,
                            id: task.sourceEntityId,
                            label: 'Oportunidad vinculada',
                          })
                        }
                      >
                        Abrir oportunidad
                      </button>
                    )}
                  </div>
                </div>
                {task.status !== 'completed' && task.status !== 'cancelled' && (
                  <select
                    aria-label={`Estado de ${task.title}`}
                    value={task.status}
                    disabled={Boolean(savingId)}
                    onChange={(event) => void changeStatus(task, event.target.value as TaskStatus)}
                  >
                    <option value="open">Pendiente</option>
                    <option value="in_progress">En curso</option>
                    <option value="completed">Completar</option>
                    <option value="cancelled">Cancelar</option>
                  </select>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <div className="tasks-empty">
            <span className="tasks-empty-icon">
              <Icon name="checklist" size={20} />
            </span>
            <strong>
              {status === 'open' ? 'No hay tareas pendientes' : 'No encontramos tareas'}
            </strong>
            <p>
              {scope
                ? 'No hay tareas visibles para este registro y los filtros elegidos.'
                : 'Las automatizaciones pueden crear seguimientos asignados a este dealer.'}
            </p>
          </div>
        ))
      )}
    </section>
  )
}
