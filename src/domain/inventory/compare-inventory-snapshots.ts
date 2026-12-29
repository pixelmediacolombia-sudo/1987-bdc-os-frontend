import type { AvailableInventoryResponse } from './inventory'

export type InventoryChange =
  | { key: string; kind: 'removed'; vin: string; vehicle: string }
  | {
      key: string
      kind: 'price'
      vin: string
      vehicle: string
      oldPriceCents: number
      oldCurrency: string
      newPriceCents: number
      newCurrency: string
    }

export function compareInventorySnapshots(
  previous: AvailableInventoryResponse,
  next: AvailableInventoryResponse,
): InventoryChange[] {
  const nextByVin = new Map(next.items.map((item) => [item.vin, item]))
  const completeList = previous.items.length < 500 && next.items.length < 500
  const changes: InventoryChange[] = []
  for (const item of previous.items) {
    const newer = nextByVin.get(item.vin)
    const vehicle = `${item.year} ${item.make} ${item.model}`
    if (!newer && completeList)
      changes.push({ key: `removed:${item.vin}`, kind: 'removed', vin: item.vin, vehicle })
    else if (newer && (newer.priceCents !== item.priceCents || newer.currency !== item.currency)) {
      changes.push({
        key: `price:${item.vin}`,
        kind: 'price',
        vin: item.vin,
        vehicle,
        oldPriceCents: item.priceCents,
        oldCurrency: item.currency,
        newPriceCents: newer.priceCents,
        newCurrency: newer.currency,
      })
    }
  }
  return changes
}
