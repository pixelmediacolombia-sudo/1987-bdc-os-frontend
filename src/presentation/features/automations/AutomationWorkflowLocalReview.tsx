import { useMemo, useState } from 'react'
import type { InboxAssignee } from '../../../domain/contact/contact'
import type { WorkflowDefinition, WorkflowRecord } from '../../../domain/automation/workflow'
import {
  DEFAULT_WORKFLOW_SIMULATION_INPUT,
  diffWorkflowDefinitions,
  simulateWorkflow,
  type WorkflowDefinitionChange,
  type WorkflowSimulationInput,
  type WorkflowSimulationResult,
} from './automation-workflow-local-review'
import './automation-workflows.css'

type Props = {
  draft: WorkflowDefinition
  draftRevision: number
  published: WorkflowRecord['published']
  assignees: InboxAssignee[]
}

const RESULT_LABELS = {
  ready: 'Evento',
  branch: 'Ruta',
  preview: 'Vista previa',
  complete: 'Finalizado',
  stopped: 'Detenido',
  blocked: 'Bloqueado',
} as const
const CHANGE_LABELS: Record<WorkflowDefinitionChange['kind'], string> = {
  added: 'Añadido',
  removed: 'Retirado',
  changed: 'Modificado',
}

export default function AutomationWorkflowLocalReview({
  draft,
  draftRevision,
  published,
  assignees,
}: Props) {
  const [mode, setMode] = useState<'simulation' | 'diff' | null>(null)
  const [input, setInput] = useState<WorkflowSimulationInput>(DEFAULT_WORKFLOW_SIMULATION_INPUT)
  const [result, setResult] = useState<WorkflowSimulationResult | null>(null)
  const [stepIndex, setStepIndex] = useState(0)
  const userNames = useMemo(
    () => Object.fromEntries(assignees.map((user) => [user.id, user.displayName])),
    [assignees],
  )
  const diff = useMemo(
    () => (published ? diffWorkflowDefinitions(draft, published.definition) : null),
    [draft, published],
  )
  const trigger = draft.nodes.find((node) => node.type === 'trigger.event')
  const currentStep = result?.steps[stepIndex] ?? null

  function close() {
    setMode(null)
    setResult(null)
    setStepIndex(0)
  }

  function update<K extends keyof WorkflowSimulationInput>(
    key: K,
    value: WorkflowSimulationInput[K],
  ) {
    setInput((current) => ({ ...current, [key]: value }))
    setResult(null)
  }

  function startSimulation() {
    setResult(simulateWorkflow(draft, { ...input, userNames }))
    setStepIndex(0)
  }

  return (
    <>
      <button
        className="secondary automation-review-button"
        onClick={() => {
          setMode('simulation')
          setResult(null)
          setStepIndex(0)
        }}
      >
        Simular borrador
      </button>
      <button
        className="secondary automation-review-button"
        onClick={() => setMode('diff')}
        disabled={!published}
        title={
          published
            ? 'Compara el borrador con la última revisión publicada.'
            : 'Publica una revisión para habilitar la comparación.'
        }
      >
        Comparar publicado
      </button>
      {mode === 'simulation' && (
        <div
          className="automation-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close()
          }}
        >
          <section
            className="automation-review-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="automation-simulation-title"
          >
            <header className="automation-review-dialog-heading">
              <div>
                <p className="eyebrow">VISTA PREVIA · SIN EFECTOS</p>
                <h2 id="automation-simulation-title">Simular borrador</h2>
                <p>
                  Borrador en pantalla · v{draftRevision}
                  {trigger?.type === 'trigger.event' ? ` · ${trigger.config.eventType}` : ''}
                </p>
              </div>
              <button className="secondary" onClick={close} aria-label="Cerrar simulación">
                Cerrar
              </button>
            </header>
            {!result ? (
              <>
                <div className="automation-simulation-notice">
                  <strong>Simulación en memoria</strong>
                  <span>
                    No crea ejecuciones ni modifica el CRM. Tareas, avisos, mensajes y esperas solo
                    se muestran como vista previa. La clasificación IA usa el resultado sintético
                    que elijas; no llama a un modelo.
                  </span>
                </div>
                <div className="automation-simulation-inputs">
                  <label>
                    Origen del evento
                    <input
                      value={input.eventOrigin}
                      onChange={(event) => update('eventOrigin', event.target.value)}
                    />
                  </label>
                  <label>
                    Fuente del contacto
                    <input
                      value={input.contactSource}
                      onChange={(event) => update('contactSource', event.target.value)}
                    />
                  </label>
                  <label>
                    Canal sintético
                    <select
                      value={input.messageChannel}
                      onChange={(event) => update('messageChannel', event.target.value)}
                    >
                      <option value="messenger">Messenger</option>
                      <option value="instagram">Instagram</option>
                      <option value="whatsapp">WhatsApp</option>
                    </select>
                  </label>
                  <label>
                    Estado de conversación
                    <select
                      value={input.conversationStatus}
                      onChange={(event) => update('conversationStatus', event.target.value)}
                    >
                      <option value="open">Abierta</option>
                      <option value="closed">Cerrada</option>
                      <option value="waiting_window">En espera</option>
                    </select>
                  </label>
                  <label>
                    Etapa de oportunidad
                    <select
                      value={input.opportunityStage}
                      onChange={(event) => update('opportunityStage', event.target.value)}
                    >
                      <option value="new">Nuevo</option>
                      <option value="working">En proceso</option>
                      <option value="closing">Cierre</option>
                      <option value="won">Ganado</option>
                      <option value="lost">Perdido</option>
                    </select>
                  </label>
                  <label>
                    Estado de cita
                    <select
                      value={input.appointmentStatus}
                      onChange={(event) => update('appointmentStatus', event.target.value)}
                    >
                      <option value="scheduled">Programada</option>
                      <option value="confirmed">Confirmada</option>
                      <option value="cancelled">Cancelada</option>
                      <option value="completed">Completada</option>
                      <option value="no_show">No asistió</option>
                    </select>
                  </label>
                  <label className="automation-simulation-inputs-wide">
                    Último mensaje sintético
                    <textarea
                      value={input.latestMessage}
                      onChange={(event) => update('latestMessage', event.target.value)}
                      rows={2}
                    />
                  </label>
                  <label className="automation-simulation-inputs-wide">
                    Mensajes recientes sintéticos
                    <textarea
                      value={input.recentMessages}
                      onChange={(event) => update('recentMessages', event.target.value)}
                      rows={3}
                    />
                    <small>Un mensaje por línea.</small>
                  </label>
                  {draft.nodes.some((node) => node.type === 'conversation.classify_intent') && (
                    <label>
                      Resultado IA simulado
                      <select
                        value={input.intentMatches ? 'matches' : 'no-match'}
                        onChange={(event) =>
                          update('intentMatches', event.target.value === 'matches')
                        }
                      >
                        <option value="matches">Coincide con la pregunta</option>
                        <option value="no-match">No coincide</option>
                      </select>
                    </label>
                  )}
                </div>
                <footer className="automation-review-dialog-footer">
                  <span>Los datos se descartan al cerrar esta ventana.</span>
                  <button className="primary" onClick={startSimulation}>
                    Iniciar recorrido
                  </button>
                </footer>
              </>
            ) : (
              <>
                {result.issue && (
                  <p className="automation-run-error" role="alert">
                    {result.issue}
                  </p>
                )}
                {result.steps.length > 0 && (
                  <div className="automation-simulation-progress">
                    <span>
                      Paso {stepIndex + 1} de {result.steps.length}
                    </span>
                    <div
                      role="progressbar"
                      aria-valuemin={0}
                      aria-valuemax={result.steps.length}
                      aria-valuenow={stepIndex + 1}
                    >
                      <span
                        style={{ width: `${((stepIndex + 1) / result.steps.length) * 100}%` }}
                      />
                    </div>
                  </div>
                )}
                {currentStep && (
                  <article
                    className={`automation-simulation-step automation-simulation-step--${currentStep.result}`}
                  >
                    <div className="automation-simulation-step-heading">
                      <span>{String(currentStep.index).padStart(2, '0')}</span>
                      <div>
                        <small>
                          {RESULT_LABELS[currentStep.result]}
                          {currentStep.route ? ` · ${currentStep.route}` : ''}
                        </small>
                        <h3>{currentStep.title}</h3>
                      </div>
                    </div>
                    <p>{currentStep.detail}</p>
                  </article>
                )}
                {result.status !== 'blocked' && stepIndex === result.steps.length - 1 && (
                  <div className="automation-simulation-finish" role="status">
                    Recorrido{' '}
                    {result.status === 'complete'
                      ? 'completado'
                      : result.status === 'stopped'
                        ? 'detenido'
                        : 'finalizado'}{' '}
                    · sin cambios persistidos.
                  </div>
                )}
                <footer className="automation-review-dialog-footer">
                  <button
                    className="secondary"
                    onClick={() => {
                      setResult(null)
                      setStepIndex(0)
                    }}
                  >
                    Cambiar datos
                  </button>
                  <div>
                    <button
                      className="secondary"
                      onClick={() => setStepIndex((current) => Math.max(0, current - 1))}
                      disabled={!currentStep || stepIndex === 0}
                    >
                      Anterior
                    </button>
                    <button
                      className="primary"
                      onClick={() =>
                        setStepIndex((current) => Math.min(result.steps.length - 1, current + 1))
                      }
                      disabled={!currentStep || stepIndex >= result.steps.length - 1}
                    >
                      Siguiente paso
                    </button>
                  </div>
                </footer>
              </>
            )}
          </section>
        </div>
      )}
      {mode === 'diff' && published && diff && (
        <div
          className="automation-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) close()
          }}
        >
          <section
            className="automation-review-dialog automation-diff-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="automation-diff-title"
          >
            <header className="automation-review-dialog-heading">
              <div>
                <p className="eyebrow">REVISIÓN DE VERSIONES</p>
                <h2 id="automation-diff-title">Borrador y publicación</h2>
                <p>
                  Borrador v{draftRevision} · Publicado v{published.revision}
                </p>
              </div>
              <button className="secondary" onClick={close} aria-label="Cerrar comparación">
                Cerrar
              </button>
            </header>
            <div className="automation-version-compare">
              <article>
                <span>En pantalla</span>
                <strong>{draft.name}</strong>
                <small>Borrador v{draftRevision}</small>
              </article>
              <span aria-hidden="true">→</span>
              <article>
                <span>Publicado</span>
                <strong>{published.definition.name}</strong>
                <small>v{published.revision}</small>
              </article>
            </div>
            {diff.unchanged ? (
              <div className="automation-diff-empty">
                <strong>Las versiones coinciden</strong>
                <p>No hay cambios en nodos ni conexiones.</p>
              </div>
            ) : (
              <>
                {diff.nameChanged && (
                  <section className="automation-diff-section">
                    <h3>Nombre</h3>
                    <p>
                      <del>{published.definition.name}</del>
                      <span>→</span>
                      <strong>{draft.name}</strong>
                    </p>
                  </section>
                )}
                <DiffSection title="Nodos" changes={diff.nodeChanges} />
                <DiffSection title="Conexiones" changes={diff.edgeChanges} />
              </>
            )}
            <footer className="automation-review-dialog-footer">
              <span>La comparación no guarda ni publica cambios.</span>
              <button className="primary" onClick={close}>
                Listo
              </button>
            </footer>
          </section>
        </div>
      )}
    </>
  )
}

function DiffSection({ title, changes }: { title: string; changes: WorkflowDefinitionChange[] }) {
  return (
    <section className="automation-diff-section">
      <h3>
        {title}
        <span>{changes.length}</span>
      </h3>
      {changes.length ? (
        <ul>
          {changes.map((change, index) => (
            <li key={`${change.kind}:${change.label}:${index}`}>
              <span className={`automation-diff-kind automation-diff-kind--${change.kind}`}>
                {CHANGE_LABELS[change.kind]}
              </span>
              <div>
                <strong>{change.label}</strong>
                {change.details.map((detail) => (
                  <small key={detail}>{detail}</small>
                ))}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p>Sin cambios.</p>
      )}
    </section>
  )
}
