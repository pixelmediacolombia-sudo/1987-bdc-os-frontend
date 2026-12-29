import { describe, expect, it } from 'vitest'
import type { AvailableInventoryResponse, AvailableInventoryUnit } from './inventory'
import { compareInventorySnapshots } from './compare-inventory-snapshots'

const unit = (vin: string, priceCents: number): AvailableInventoryUnit => ({
  vin,
  branchCode: 'QA',
  stockNumber: vin,
  year: 2024,
  make: 'Mazda',
  model: 'CX-5',
  trim: null,
  condition: 'used',
  priceCents,
  currency: 'USD',
  mileage: 18000,
  promotionalTerms: null,
  listingUrl: null,
  photoUrls: [],
  sourceUpdatedAt: '2026-12-26T16:00:00Z',
  lastConfirmedAt: '2026-12-26T16:00:00Z',
  proof: { vin, sourceId: 'qa', priceCents, currency: 'USD', rowVersion: 1 },
})
const snapshot = (items: AvailableInventoryUnit[]): AvailableInventoryResponse => ({
  items,
  sources: [],
  confirmationLimitMinutes: 30,
})

describe('cambios de inventario visibles en la sesión', () => {
  it('avisa precio modificado y unidad que desapareció de una lista completa', () => {
    const changes = compareInventorySnapshots(
      snapshot([unit('VIN-1', 2000000), unit('VIN-2', 2100000)]),
      snapshot([unit('VIN-1', 2050000)]),
    )
    expect(changes).toMatchObject([
      { key: 'price:VIN-1', oldPriceCents: 2000000, newPriceCents: 2050000 },
      { key: 'removed:VIN-2', kind: 'removed' },
    ])
  })

  it('no deduce una baja cuando la respuesta llega al límite de 500 unidades', () => {
    const prior = Array.from({ length: 500 }, (_, index) => unit(`VIN-${index}`, 2000000))
    expect(compareInventorySnapshots(snapshot(prior), snapshot([]))).toEqual([])
  })
})
