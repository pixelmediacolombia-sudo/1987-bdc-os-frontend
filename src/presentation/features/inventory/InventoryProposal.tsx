import { useState } from 'react'
import { appServices } from '../../../core/container'
import type { AvailableInventoryUnit } from '../../../domain/inventory/inventory'

import type { ProposalCriteria } from '../../../domain/inventory/read-proposal-criteria'

export default function InventoryProposal({
  dealerId,
  criteria,
}: {
  dealerId: string
  criteria?: ProposalCriteria
}) {
  const [requested, setRequested] = useState(criteria?.requested ?? '')
  const [alternatives, setAlternatives] = useState(criteria?.alternatives ?? '')
  const [budget, setBudget] = useState(criteria?.budget ?? '')
  const [condition, setCondition] = useState(criteria?.condition ?? '')
  const [draft, setDraft] = useState<AvailableInventoryUnit[]>([])
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  function clearDraft() {
    setDraft([])
    setChosen('')
    setNotice('')
  }

  async function prepare() {
    clearDraft()
    setBusy(true)
    try {
      const inventory = await appServices.inventory.available(dealerId)
      const models = [requested, ...alternatives.split(',')]
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean)
      const matches = inventory.items
        .flatMap((unit) => {
          const name = (unit.make + ' ' + unit.model).toLowerCase()
          const rank = models.findIndex(
            (model) => name === model || unit.model.toLowerCase() === model,
          )
          const source = inventory.sources.find((entry) => entry.sourceId === unit.proof.sourceId)
          const fresh = (date: string | null | undefined) => {
            const age = Date.now() - Date.parse(date ?? '')
            return age >= -60_000 && age <= inventory.confirmationLimitMinutes * 60_000
          }
          if (
            rank < 0 ||
            unit.currency !== 'USD' ||
            unit.priceCents > Math.round(Number(budget) * 100) ||
            (condition && condition !== unit.condition) ||
            source?.status !== 'active' ||
            !fresh(source.lastConfirmedAt) ||
            !fresh(unit.lastConfirmedAt)
          )
            return []
          return [{ unit, rank }]
        })
        .sort((a, b) => a.rank - b.rank || a.unit.priceCents - b.unit.priceCents)
      setDraft(matches.slice(0, 3).map((match) => match.unit))
      if (!matches.length) setNotice('Sin coincidencias verificadas para esta solicitud.')
    } catch {
      setNotice('No se pudo consultar el inventario del dealer.')
    } finally {
      setBusy(false)
    }
  }

  async function simulate() {
    const unit = draft.find((item) => item.vin === chosen)
    if (!unit) return
    setBusy(true)
    try {
      const { check } = await appServices.inventory.revalidate(dealerId, unit.proof)
      if (!check.valid) clearDraft()
      setNotice(
        check.valid
          ? 'Envío simulado de la opción elegida. Puedes acordar el siguiente paso con el cliente.'
          : 'Oferta bloqueada. Genera una nueva propuesta con inventario vigente.',
      )
    } catch {
      setNotice('Simulación bloqueada. No se pudo comprobar la oferta.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className="inventory-manager inventory-standalone-proposal"
      aria-label="Propuesta asistida"
    >
      <h2>Preparar propuesta</h2>
      <form
        onChange={clearDraft}
        onSubmit={(event) => {
          event.preventDefault()
          void prepare()
        }}
      >
        <fieldset disabled={busy}>
          <label>
            Modelo solicitado
            <input required value={requested} onChange={(e) => setRequested(e.target.value)} />
          </label>
          <label>
            Modelos alternativos aceptados (separados por comas)
            <input value={alternatives} onChange={(e) => setAlternatives(e.target.value)} />
          </label>
          <label>
            Presupuesto total en USD (excluye la inicial)
            <input
              required
              type="number"
              min="0.01"
              step="0.01"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
            />
          </label>
          <label>
            Condición
            <select value={condition} onChange={(e) => setCondition(e.target.value)}>
              <option value="">Cualquiera</option>
              <option value="used">Usado</option>
              <option value="new">Nuevo</option>
            </select>
          </label>
          <button className="primary">Generar borrador</button>
        </fieldset>
      </form>
      {draft.map((unit) => (
        <label key={unit.vin}>
          <input
            type="radio"
            name="proposal-option"
            disabled={busy}
            checked={chosen === unit.vin}
            onChange={() => {
              setChosen(unit.vin)
              setNotice('')
            }}
          />
          {unit.year} {unit.make} {unit.model} · USD {(unit.priceCents / 100).toFixed(2)} · VIN{' '}
          {unit.vin}
          <small>
            Modelo solicitado o aceptado dentro del presupuesto. Fuente {unit.proof.sourceId} · v
            {unit.proof.rowVersion} · {new Date(unit.sourceUpdatedAt).toLocaleString()}
          </small>
          {unit.photoUrls[0] && <img width="100" src={unit.photoUrls[0]} alt={unit.model} />}
          {unit.listingUrl && (
            <a href={unit.listingUrl} target="_blank" rel="noreferrer">
              Ficha de origen
            </a>
          )}
        </label>
      ))}
      {draft.length > 0 && (
        <button disabled={!chosen || busy} onClick={() => void simulate()}>
          Revalidar y simular envío de la opción elegida
        </button>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  )
}
