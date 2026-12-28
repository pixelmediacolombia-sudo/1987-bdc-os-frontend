import { requireSingleDealer } from '../../../domain/contact/single-dealer'
import { useEffect, useMemo, useState } from 'react'
import { appServices } from '../../../core/container'
import type { TaskRecord, TaskStatus } from '../../../domain/task/task'
import Icon from '../../components/Icon'
import './tasks.css'

const filters: Array<{ value: TaskStatus | 'all'; label: string }> = [
  { value: 'open', label: 'Pendientes' }, { value: 'in_progress', label: 'En curso' }, { value: 'completed', label: 'Completadas' }, { value: 'all', label: 'Todas' },
]
const statusLabels: Record<TaskStatus, string> = { open: 'Pendiente', in_progress: 'En curso', completed: 'Completada', cancelled: 'Cancelada' }
const dateLabel = (value: string | null) => value ? new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Sin vencimiento'

export default function TasksView({ search }: { search: string }) {
  const [dealerId, setDealerId] = useState('')
  const [status, setStatus] = useState<TaskStatus | 'all'>('open')
  const [items, setItems] = useState<TaskRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [error, setError] = useState('')

  async function load(nextStatus = status) {
    setLoading(true); setError('')
    try {
      const dealers = await appServices.opportunities.listDealers().then(requireSingleDealer)
      const currentDealerId = dealers[0]?.id ?? ''
      setDealerId(currentDealerId)
      setItems(currentDealerId ? await appServices.tasks.list(currentDealerId, nextStatus) : [])
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No pudimos cargar las tareas.') }
    finally { setLoading(false) }
  }

  useEffect(() => { void load(status) }, [status])

  const visible = useMemo(() => items.filter((item) => `${item.title} ${item.description ?? ''} ${item.contactName ?? ''} ${item.assignedUserName ?? ''}`.toLocaleLowerCase('es').includes(search.trim().toLocaleLowerCase('es'))), [items, search])

  async function changeStatus(task: TaskRecord, nextStatus: TaskStatus) {
    if (!dealerId || savingId) return
    setSavingId(task.id); setError('')
    try {
      const saved = await appServices.tasks.updateStatus(dealerId, task.id, nextStatus)
      if (status !== 'all' && status !== nextStatus) setItems((current) => current.filter((item) => item.id !== task.id))
      else setItems((current) => current.map((item) => item.id === task.id ? saved : item))
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No pudimos actualizar la tarea.') }
    finally { setSavingId(null) }
  }

  return <section className="tasks-view">
    <header className="tasks-heading"><div><p className="eyebrow">SEGUIMIENTO DEL DEALER</p><h1>Tareas</h1><p>Seguimientos creados por el equipo y las automatizaciones.</p></div><button className="secondary" onClick={() => void load()} disabled={loading}><Icon name="clock" size={15} /> Actualizar</button></header>
    <div className="tasks-toolbar" role="group" aria-label="Filtrar tareas">{filters.map((filter) => <button key={filter.value} className={status === filter.value ? 'is-selected' : ''} aria-pressed={status === filter.value} onClick={() => setStatus(filter.value)}>{filter.label}</button>)}</div>
    {error && <div className="tasks-error" role="alert"><span>{error}</span><button className="secondary" onClick={() => void load()}>Reintentar</button></div>}
    {loading ? <div className="tasks-state" role="status">Cargando tareas…</div> : visible.length ? <ul className="tasks-list">{visible.map((task) => <li className={`task-card task-card--${task.status}`} key={task.id}>
      <span className="task-glyph"><Icon name={task.status === 'completed' ? 'checklist' : 'clock'} size={17} /></span>
      <div className="task-copy"><div className="task-title-line"><strong>{task.title}</strong><span className={`task-status task-status--${task.status}`}>{statusLabels[task.status]}</span></div>
        {task.description && <p>{task.description}</p>}
        <div className="task-meta"><span>{task.contactName ?? 'Sin contacto asociado'}</span><span>{task.assignedUserName ? `Responsable: ${task.assignedUserName}` : 'Sin responsable'}</span><time dateTime={task.dueAt ?? undefined}>Vence: {dateLabel(task.dueAt)}</time></div>
      </div>
      {task.status !== 'completed' && task.status !== 'cancelled' && <select aria-label={`Estado de ${task.title}`} value={task.status} disabled={savingId === task.id} onChange={(event) => void changeStatus(task, event.target.value as TaskStatus)}><option value="open">Pendiente</option><option value="in_progress">En curso</option><option value="completed">Completar</option><option value="cancelled">Cancelar</option></select>}
    </li>)}</ul> : <div className="tasks-empty"><span className="tasks-empty-icon"><Icon name="checklist" size={20} /></span><strong>{status === 'open' ? 'No hay tareas pendientes' : 'No encontramos tareas'}</strong><p>Las automatizaciones pueden crear seguimientos asignados a este dealer.</p></div>}
  </section>
}
