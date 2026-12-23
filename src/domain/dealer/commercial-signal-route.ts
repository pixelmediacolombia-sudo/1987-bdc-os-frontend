export type CommercialSignalChannel = 'whatsapp' | 'messenger' | 'instagram'
export type CommercialSignalEmitter = 'ghl' | 'hgs_direct'

export type CommercialSignalRoute = {
  channel: CommercialSignalChannel
  eventName: 'LeadSubmitted'
  selectedEmitter: CommercialSignalEmitter
  deliveryEnabled: false
  version: number
  changedAt: string
}

export type CommercialSignalRouteChoice = {
  dealerId: string
  channel: CommercialSignalChannel
  emitter: CommercialSignalEmitter
  expectedVersion: number
}

export type CommercialSignalRoutePreview = {
  currentVersion: number
  currentEmitter: CommercialSignalEmitter | null
  requestedEmitter: CommercialSignalEmitter
  comparedSignals: number
  unresolvedLegacy: number
  sentLegacy: number
  blockers: string[]
  deliveryEnabled: false
  contractStatus: string
  requiresApproval: boolean
}
