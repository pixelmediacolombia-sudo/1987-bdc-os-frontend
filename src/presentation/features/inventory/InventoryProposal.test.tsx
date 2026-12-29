import { render, screen, fireEvent } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { readProposalCriteria } from '../../../domain/inventory/read-proposal-criteria'
import InventoryProposal from './InventoryProposal'

const api = vi.hoisted(() => ({ available: vi.fn(), revalidate: vi.fn() }))
vi.mock('../../../core/container', () => ({ appServices: { inventory: api } }))

it('reads buyer criteria, prepares available alternatives and blocks a changed offer on review', async () => {
  const now = new Date().toISOString()
  const items = ['CX-5', 'CR-V'].map((model, index) => ({
    model,
    vin: 'QA' + index,
    make: index ? 'Honda' : 'Mazda',
    currency: 'USD',
    priceCents: 2100000,
    proof: {
      sourceId: 'qa',
      vin: 'QA' + index,
      rowVersion: 1,
      priceCents: 2100000,
      currency: 'USD',
    },
    lastConfirmedAt: now,
    sourceUpdatedAt: now,
    photoUrls: [],
  }))
  api.available.mockResolvedValue({
    items,
    sources: [{ sourceId: 'qa', status: 'active', lastConfirmedAt: now }],
    confirmationLimitMinutes: 30,
  })
  api.revalidate
    .mockResolvedValueOnce({ check: { valid: true } })
    .mockResolvedValueOnce({ check: { valid: false } })
  const criteria = readProposalCriteria([
    { direction: 'outbound', content: 'Presupuesto total: 50000' },
    {
      direction: 'inbound',
      content:
        'Busco una RAV4. Inicial: 1500. También acepto Mazda CX-5 o Honda CR-V. Mi presupuesto total es de 22,000 USD.',
    },
  ])
  render(<InventoryProposal dealerId="dealer-qa" criteria={criteria} />)
  expect(screen.getByDisplayValue('22000')).toBeTruthy()
  fireEvent.click(screen.getByText('Generar borrador'))
  const options = await screen.findAllByRole('radio')
  expect(options).toHaveLength(2)
  fireEvent.click(options[0])
  fireEvent.click(screen.getByText(/Revalidar y simular/))
  await screen.findByText(/Envío simulado/)
  expect(api.revalidate).toHaveBeenCalledWith('dealer-qa', items[0].proof)
  fireEvent.click(screen.getByText(/Revalidar y simular/))
  await screen.findByText(/Oferta bloqueada/)
  expect(screen.queryAllByRole('radio')).toHaveLength(0)
})
