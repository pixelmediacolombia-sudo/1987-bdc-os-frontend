import { useState } from 'react'
import type { SofiaAssistanceContext } from '../../../domain/conversation-agent/conversation-agent'
import { uiLocale } from '../../i18n/ui-locale'
import './sofia-assistance.css'

const labels: Record<string, [string, string]> = {
  contact_name: ['Nombre', 'Name'],
  vehicle_model_interest: ['Modelo solicitado', 'Requested model'],
  vehicle_category: ['Tipo', 'Vehicle type'],
  down_payment_declared: ['Inicial declarada', 'Declared down payment'],
  purchase_timeline: ['Plazo de compra', 'Purchase timeline'],
  vehicle_budget_total: ['Presupuesto total', 'Total budget'],
  has_trade_in: ['Intercambio', 'Trade-in'],
  vehicle_use: ['Uso', 'Use'],
  visit_time: ['Horario de visita', 'Visit time'],
}

export default function SofiaAssistancePanel({
  context,
  loading,
  busy,
  error,
  canDraft,
  onRefresh,
  onControl,
  onDraft,
  onInventory,
}: {
  context: SofiaAssistanceContext | null
  loading: boolean
  busy: boolean
  error: string
  canDraft: boolean
  onRefresh: () => void
  onControl: (mode: 'human' | 'assisted') => void
  onDraft: () => void
  onInventory: () => void
}) {
  const en = uiLocale() === 'en-US'
  const [resumeConfirmed, setResumeConfirmed] = useState(false)
  const facts = context?.facts.filter((item) => labels[item.key]) ?? []
  return (
    <section
      className="sofia-assistance"
      id="sofia-assistance"
      aria-label={en ? 'SofIA context' : 'Contexto de SofIA'}
    >
      <header>
        <h3>SofIA</h3>
        <button
          className="inbox-tool-button"
          type="button"
          disabled={loading || busy}
          onClick={onRefresh}
        >
          {en ? 'Refresh context' : 'Actualizar contexto'}
        </button>
      </header>
      <p>
        {en
          ? 'Memory and dealer rules for a draft you review. No automatic send is enabled here.'
          : 'Memoria y reglas del dealer para un borrador que tú revisas. Aquí no se activa el envío automático.'}
      </p>
      {loading && !context && (
        <p role="status">{en ? 'Loading context…' : 'Consultando contexto…'}</p>
      )}
      {error && (
        <p role="alert" className="sofia-assistance-error">
          {error}
        </p>
      )}
      {context && (
        <>
          <strong className="sofia-assistance-state">
            {context.blockReason === 'opt_out'
              ? en
                ? 'Contact opted out'
                : 'Contacto dado de baja'
              : context.mode === 'human'
                ? en
                  ? 'Human attention · SofIA stopped'
                  : 'Atención humana · SofIA detenida'
                : context.state !== 'open'
                  ? en
                    ? 'Conversation paused or closed'
                    : 'Conversación pausada o cerrada'
                  : en
                    ? 'Assisted · draft only'
                    : 'Asistida · solo borradores'}
          </strong>
          {context.blockReason === 'opt_out' && (
            <p>
              {en
                ? 'Messages and AI drafts are blocked. An explicit opt-in must be verified separately.'
                : 'Mensajes y borradores IA bloqueados. Un nuevo consentimiento explícito debe verificarse por separado.'}
            </p>
          )}
          {context.changedBy && (
            <small>
              {en ? 'Last control change' : 'Último cambio de control'}:{' '}
              <span translate="no">{context.changedBy}</span> ·{' '}
              {new Date(context.changedAt!).toLocaleString(uiLocale())}
            </small>
          )}
          {context.state === 'open' &&
            context.blockReason !== 'opt_out' &&
            (context.mode === 'human' ? (
              <div className="sofia-assistance-control">
                <label>
                  <input
                    type="checkbox"
                    checked={resumeConfirmed}
                    onChange={(event) => setResumeConfirmed(event.target.checked)}
                  />
                  {en
                    ? 'I confirm resuming assistance under the dealer policy.'
                    : 'Confirmo reanudar la asistencia con la política del dealer.'}
                </label>
                <button
                  type="button"
                  className="secondary"
                  disabled={!resumeConfirmed || busy}
                  onClick={() => {
                    onControl('assisted')
                    setResumeConfirmed(false)
                  }}
                >
                  {en ? 'Resume assistance' : 'Reactivar asistencia'}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => onControl('human')}
              >
                {en ? 'Take human control' : 'Tomar atención humana'}
              </button>
            ))}
          <details>
            <summary>
              {en ? 'Buyer memory' : 'Memoria del comprador'} · {facts.length}
            </summary>
            {facts.length ? (
              <dl>
                {facts.map((item) => (
                  <div key={item.key}>
                    <dt>{labels[item.key][en ? 1 : 0]}</dt>
                    <dd translate="no">{item.value}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p>
                {en
                  ? 'No recorded purchase facts yet.'
                  : 'Todavía no hay datos de compra registrados.'}
              </p>
            )}
            <small>
              {en
                ? 'The down payment is separate from the total budget.'
                : 'La inicial se conserva por separado del presupuesto total.'}
            </small>
          </details>
          <details>
            <summary>
              {en ? 'Conversation objectives' : 'Objetivos de conversación'} ·{' '}
              {context.objectives.filter((item) => item.answered).length}/
              {context.objectives.length}
            </summary>
            {context.objectives.length ? (
              <ul>
                {context.objectives.map((item) => (
                  <li key={item.objectiveType}>
                    <span>
                      {labels[item.objectiveType]?.[en ? 1 : 0] ??
                        item.objectiveType.replaceAll('_', ' ')}
                    </span>{' '}
                    ·{' '}
                    {item.answered
                      ? en
                        ? 'Answered'
                        : 'Respondido'
                      : item.skipped
                        ? en
                          ? 'Skipped'
                          : 'Omitido'
                        : item.asked
                          ? en
                            ? 'Asked'
                            : 'Preguntado'
                          : en
                            ? 'Pending'
                            : 'Pendiente'}
                  </li>
                ))}
              </ul>
            ) : (
              <p>{en ? 'No objectives recorded yet.' : 'Sin objetivos registrados todavía.'}</p>
            )}
          </details>
          <div className="sofia-assistance-inventory">
            <h4>{en ? 'Current inventory' : 'Inventario vigente'}</h4>
            <p>
              {context.inventory.availableCount}{' '}
              {en ? 'verified available units' : 'unidades disponibles verificadas'}
            </p>
            {context.inventory.sources.some((source) => source.status !== 'active') && (
              <p>
                {en
                  ? 'Some sources are interrupted or stale; their units are excluded.'
                  : 'Hay fuentes interrumpidas o vencidas; sus unidades quedan excluidas.'}
              </p>
            )}
            <small>
              {en ? 'Checked' : 'Consultado'}:{' '}
              {new Date(context.checkedAt).toLocaleString(uiLocale())}
            </small>
            <button
              type="button"
              className="secondary"
              disabled={busy || context.blockReason === 'opt_out'}
              onClick={onInventory}
            >
              {en ? 'Review vehicle options' : 'Revisar opciones de vehículos'}
            </button>
          </div>
          <button
            type="button"
            className="primary"
            disabled={loading || busy || !canDraft || Boolean(context.blockReason)}
            onClick={onDraft}
          >
            {en ? 'Create draft with SofIA' : 'Crear borrador con SofIA'}
          </button>
          {!canDraft && (
            <small>
              {en
                ? 'The manager must configure an active draft agent.'
                : 'El gestor debe configurar un agente de borrador activo.'}
            </small>
          )}
          <small>
            {en ? 'Dealer policy' : 'Política del dealer'}:{' '}
            <span translate="no">{context.policyVersion}</span>
          </small>
        </>
      )}
    </section>
  )
}
