import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { ContactMessage } from '../../../domain/contact/contact'
import SavedProposal from './SavedProposal'

const api = vi.hoisted(() => ({ available: vi.fn(), revalidate: vi.fn() }))
vi.mock('../../../core/container', () => ({ appServices: { inventory: api } }))

it('uses the buyer total budget, offers verified alternatives and preserves proof for human review', async () => {
  const now = new Date().toISOString()
  const unit = (model: string, vin: string, priceCents: number) => ({
    vin,
    branchCode: 'QA',
    stockNumber: vin,
    year: 2024,
    make: model === 'CX-5' ? 'Mazda' : 'Honda',
    model,
    trim: null,
    condition: 'used',
    priceCents,
    currency: 'USD',
    mileage: 1000,
    promotionalTerms: null,
    listingUrl: null,
    photoUrls: [],
    sourceUpdatedAt: now,
    lastConfirmedAt: now,
    proof: { vin, sourceId: 'qa', priceCents, currency: 'USD', rowVersion: 1 },
  })
  const cx5 = unit('CX-5', '1HGCM82633A004352', 2100000)
  const crv = unit('CR-V', '5FNYF4H91CB041770', 2150000)
  api.available.mockResolvedValue({
    items: [cx5, crv],
    sources: [{ sourceId: 'qa', status: 'active', lastConfirmedAt: now }],
    confirmationLimitMinutes: 30,
  })
  api.revalidate
    .mockResolvedValueOnce({ check: { valid: true } })
    .mockResolvedValueOnce({ check: { valid: false } })
  const onSelect = vi.fn()
  const messages = [
    {
      id: 'm1',
      direction: 'inbound',
      senderType: 'contact',
      content:
        'Busco una RAV4. Inicial: 1500. También acepto Mazda CX-5 o Honda CR-V. Mi presupuesto total es de 22,000 USD.',
      createdAt: now,
    },
  ] as ContactMessage[]
  render(<SavedProposal dealerId="dealer-qa" messages={messages} onSelect={onSelect} />)
  expect(screen.getByDisplayValue('22000')).toBeTruthy()
  fireEvent.click(screen.getByText('Consultar inventario verificado'))
  expect(await screen.findAllByText(/Modelo alternativo aceptado/)).toHaveLength(2)
  fireEvent.click(screen.getAllByText('Preparar respuesta')[0])
  await screen.findByText(/Borrador preparado/)
  expect(onSelect).toHaveBeenCalledWith(cx5, expect.stringContaining('VIN 1HGCM82633A004352'))
  fireEvent.click(screen.getAllByText('Preparar respuesta')[1])
  await screen.findByText(/Oferta bloqueada/)
  expect(onSelect).toHaveBeenCalledTimes(1)
})
