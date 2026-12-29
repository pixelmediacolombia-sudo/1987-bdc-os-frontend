export type InventoryOfferProof = {
  vin: string
  sourceId: string
  priceCents: number
  currency: string
  rowVersion: number
}

export type AvailableInventoryUnit = {
  vin: string
  branchCode: string
  stockNumber: string
  year: number
  make: string
  model: string
  trim: string | null
  condition: 'new' | 'used'
  priceCents: number
  currency: string
  mileage: number
  promotionalTerms: string | null
  listingUrl: string | null
  photoUrls: string[]
  sourceUpdatedAt: string
  lastConfirmedAt: string
  proof: InventoryOfferProof
}

export type InventorySourceHealth = {
  sourceId: string
  status: 'active' | 'stale' | 'interrupted' | 'unverified'
  lastConfirmedAt: string | null
}

export type AvailableInventoryResponse = {
  items: AvailableInventoryUnit[]
  sources: InventorySourceHealth[]
  confirmationLimitMinutes: number
}

export type InventoryImportResult = {
  batchId: string
  totalRows: number
  inserted: number
  updated: number
  unchanged: number
  rejected: number
  confirmationStatus: 'confirmed' | 'partial' | 'interrupted'
  errors: Array<{ row: number; code: string }>
}

export type InventoryDemandInput = {
  dealerId: string
  conversationId: string
  requested: string
  alternatives: string[]
  budgetUsd: number
  condition?: 'new' | 'used'
  optionVins: string[]
}
export type InventoryDemandResponse = {
  summary: Array<{
    model: string
    uniqueContacts: number
    noMatch: number
    withAlternative: number
    soldAtSearch: number
  }>
  items: Array<{
    id: string
    contactId: string
    contactName: string
    requestedModel: string
    outcome: 'no_match' | 'alternative_proposed'
    soldAtSearch: boolean
    lastSeenAt: string
    stockMatch: { vin: string; priceCents: number; currency: string } | null
    canCreateTask: boolean
  }>
}
