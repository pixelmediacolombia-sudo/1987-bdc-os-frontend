import { useState } from 'react'
import { appServices } from '../../../core/container'
import type { ContactMessage } from '../../../domain/contact/contact'
import type { AvailableInventoryUnit } from '../../../domain/inventory/inventory'
import { readProposalCriteria } from '../../../domain/inventory/read-proposal-criteria'
import Icon from '../../components/Icon'
import '../inventory/inventory.css'

type Candidate = { unit: AvailableInventoryUnit; reason: 'solicitado' | 'alternativa' }

export default function SavedProposal({
  dealerId,
  conversationId,
  agentId,
  responseLanguage,
  messages,
  onClose,
  onSelect,
}: {
  dealerId: string
  conversationId?: string
  agentId?: string
  responseLanguage?: string
  messages: ContactMessage[]
  onClose?: () => void
  onSelect: (unit: AvailableInventoryUnit, content: string) => void
}) {
  const initial = readProposalCriteria(messages)
  const [requested, setRequested] = useState(initial.requested)
  const [alternatives, setAlternatives] = useState(initial.alternatives)
  const [budget, setBudget] = useState(initial.budget)
  const [condition, setCondition] = useState(initial.condition)
  const [candidates, setCandidates] = useState<Candidate[]>([])
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [consent, setConsent] = useState(false)
  const [showCriteria, setShowCriteria] = useState(true)

  async function recordDemand(options: Candidate[]) {
    if (!conversationId) return
    try {
      await appServices.inventory.recordDemand({
        dealerId,
        conversationId,
        requested: requested.trim(),
        alternatives: alternatives
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
        budgetUsd: Number(budget),
        ...(condition ? { condition: condition as 'new' | 'used' } : {}),
        optionVins: options.map((option) => option.unit.vin),
      })
    } catch {
      setNotice((current) =>
        `${current} No pudimos registrar esta demanda; avisa al gestor.`.trim(),
      )
    }
  }

  async function prepare() {
    setBusy(true)
    setNotice('')
    setCandidates([])
    try {
      if (agentId && conversationId) {
        if (!consent) {
          setNotice('Confirma el envío del contexto a OpenAI para generar la propuesta.')
          return
        }
        const proposal = await appServices.conversationAgents.inventoryProposal(
          dealerId,
          agentId,
          conversationId,
          {
            requested: requested.trim(),
            alternatives: alternatives
              .split(',')
              .map((value) => value.trim())
              .filter(Boolean),
            budgetUsd: Number(budget),
            ...(condition ? { condition: condition as 'new' | 'used' } : {}),
          },
        )
        setCandidates(proposal.options)
        if (proposal.options.length) setShowCriteria(false)
        setNotice(
          proposal.options.length
            ? `SofIA seleccionó ${proposal.options.length} unidad(es) verificadas. Revisa la ficha antes de preparar una respuesta.`
            : 'SofIA no encontró opciones verificadas para estos criterios.',
        )
        await recordDemand(proposal.options)
        return
      }
      const response = await appServices.inventory.available(dealerId)
      const names = [requested, ...alternatives.split(',')]
        .map((value) => value.trim().toLocaleLowerCase('es'))
        .filter(Boolean)
      const limit = Number(budget)
      const now = Date.now()
      const fresh = (value: string | null) => {
        const age = now - Date.parse(value ?? '')
        return (
          Number.isFinite(age) &&
          age >= -60_000 &&
          age <= response.confirmationLimitMinutes * 60_000
        )
      }
      const matches = response.items
        .flatMap((unit) => {
          const name = `${unit.make} ${unit.model}`.toLocaleLowerCase('es')
          const rank = names.findIndex(
            (value) => value === name || value === unit.model.toLocaleLowerCase('es'),
          )
          const source = response.sources.find((item) => item.sourceId === unit.proof.sourceId)
          if (
            rank < 0 ||
            unit.currency !== 'USD' ||
            unit.priceCents > Math.round(limit * 100) ||
            (condition && condition !== unit.condition) ||
            source?.status !== 'active' ||
            !fresh(source.lastConfirmedAt) ||
            !fresh(unit.lastConfirmedAt)
          )
            return []
          return [
            { unit, rank, reason: rank === 0 ? ('solicitado' as const) : ('alternativa' as const) },
          ]
        })
        .sort((a, b) => a.rank - b.rank || a.unit.priceCents - b.unit.priceCents)
      setCandidates(matches.slice(0, 3))
      if (matches.length) setShowCriteria(false)
      if (!matches.length)
        setNotice(
          'No hay unidades verificadas que coincidan. Revisa las preferencias o acuerda otra opción con el comprador.',
        )
      await recordDemand(matches.slice(0, 3))
    } catch {
      setNotice('No pudimos generar la propuesta. Revisa el inventario y vuelve a intentarlo.')
    } finally {
      setBusy(false)
    }
  }

  async function choose(candidate: Candidate) {
    setBusy(true)
    setNotice('')
    try {
      const { check } = await appServices.inventory.revalidate(dealerId, candidate.unit.proof)
      if (!check.valid) {
        setCandidates([])
        setNotice('Oferta bloqueada: el inventario cambió. Genera una propuesta nueva.')
        return
      }
      const unit = candidate.unit
      const model = `${unit.year} ${unit.make} ${unit.model}${unit.trim ? ` ${unit.trim}` : ''}`
      const amount = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(
        unit.priceCents / 100,
      )
      const english = /^en\b/i.test(responseLanguage ?? '')
      onSelect(
        unit,
        english
          ? `I found a ${model} (VIN ${unit.vin}) for ${amount} in our inventory. Would you like to arrange a visit to see it?`
          : `Encontré ${model} (VIN ${unit.vin}) por ${amount} en nuestro inventario. ¿Te gustaría que coordinemos una visita para verlo?`,
      )
      setNotice(
        'Borrador preparado. Revísalo y decide si quieres enviarlo. Se comprobará otra vez al enviar.',
      )
    } catch {
      setNotice('No pudimos revalidar la unidad. No se preparó la respuesta.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      className="overlay inbox-inventory-overlay"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.()
      }}
    >
      <section
        key={showCriteria ? 'criteria' : 'results'}
        className="dialog inbox-inventory-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="inbox-inventory-dialog-title"
      >
        <header>
          <div>
            <h2 id="inbox-inventory-dialog-title">
              {showCriteria ? 'Buscar opciones para el comprador' : 'Opciones para revisar'}
            </h2>
            <p>
              {showCriteria
                ? 'Confirma las preferencias antes de consultar el inventario.'
                : 'SofIA seleccionó unidades verificadas. Revisa la ficha y elige una respuesta.'}
            </p>
          </div>
          <button
            className="icon-button"
            type="button"
            aria-label="Cerrar propuesta"
            onClick={onClose}
          >
            <Icon name="close" />
          </button>
        </header>
        <div className="inventory-proposal" aria-label="Propuesta para revisión">
          {!showCriteria && (
            <div className="inventory-proposal-summary">
              <span>
                {requested} · hasta USD {Number(budget).toLocaleString('en-US')}
                {condition ? ` · ${condition === 'used' ? 'usado' : 'nuevo'}` : ''}
              </span>
              <button type="button" className="secondary" onClick={() => setShowCriteria(true)}>
                Editar criterios
              </button>
            </div>
          )}
          {showCriteria && (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                void prepare()
              }}
            >
              <fieldset disabled={busy}>
                <label>
                  Modelo solicitado
                  <input
                    required
                    value={requested}
                    onChange={(event) => {
                      setRequested(event.target.value)
                      setCandidates([])
                    }}
                  />
                </label>
                <label>
                  Modelos alternativos aceptados, separados por comas
                  <input
                    value={alternatives}
                    onChange={(event) => {
                      setAlternatives(event.target.value)
                      setCandidates([])
                    }}
                  />
                </label>
                <label>
                  Presupuesto total en USD
                  <input
                    required
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={budget}
                    onChange={(event) => {
                      setBudget(event.target.value)
                      setCandidates([])
                    }}
                  />
                </label>
                <label>
                  Condición
                  <select
                    value={condition}
                    onChange={(event) => {
                      setCondition(event.target.value)
                      setCandidates([])
                    }}
                  >
                    <option value="">Cualquiera</option>
                    <option value="used">Usado</option>
                    <option value="new">Nuevo</option>
                  </select>
                </label>
                {agentId && conversationId && (
                  <label className="inventory-proposal-consent">
                    <input
                      type="checkbox"
                      checked={consent}
                      onChange={(event) => setConsent(event.target.checked)}
                    />{' '}
                    Confirmo enviar el contexto de la conversación y estas unidades verificadas a
                    OpenAI para una propuesta de SofIA.
                  </label>
                )}
                <button type="submit" className="primary">
                  {agentId && conversationId
                    ? 'Generar propuesta con SofIA'
                    : 'Consultar inventario verificado'}
                </button>
              </fieldset>
            </form>
          )}
          <div className="inventory-proposal-options">
            {candidates.map(({ unit, reason }) => (
              <article key={unit.vin}>
                <strong>
                  {unit.year} {unit.make} {unit.model}
                  {unit.trim ? ` ${unit.trim}` : ''}
                </strong>
                <p className="inventory-proposal-reason">
                  {reason === 'solicitado'
                    ? 'Coincide con el modelo solicitado.'
                    : 'Modelo alternativo aceptado.'}
                </p>
                <strong className="inventory-proposal-price">
                  USD{' '}
                  {(unit.priceCents / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </strong>
                <p className="inventory-proposal-vin">VIN {unit.vin}</p>
                <small>
                  Fuente {unit.proof.sourceId} · versión {unit.proof.rowVersion}
                  <br />
                  Actualizada {new Date(unit.sourceUpdatedAt).toLocaleString('es-CO')}
                </small>
                {unit.photoUrls[0] && (
                  <img
                    width="120"
                    src={unit.photoUrls[0]}
                    alt={`${unit.year} ${unit.make} ${unit.model}`}
                    referrerPolicy="no-referrer"
                  />
                )}
                {unit.listingUrl && (
                  <a href={unit.listingUrl} target="_blank" rel="noopener noreferrer">
                    Ficha de origen
                  </a>
                )}
                <button
                  type="button"
                  className="primary"
                  disabled={busy}
                  onClick={() => void choose({ unit, reason })}
                >
                  Preparar respuesta
                </button>
              </article>
            ))}
          </div>
          {notice && <p role="status">{notice}</p>}
        </div>
      </section>
    </div>
  )
}
