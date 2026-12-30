import type { CommercialSignal } from '../contact/contact'
import type { CommercialSignalRoute } from '../dealer/commercial-signal-route'

export type MetaSignalItem = Pick<
  CommercialSignal,
  | 'id'
  | 'status'
  | 'reasonCode'
  | 'comparedAt'
  | 'emitter'
  | 'routeVersion'
  | 'providerAckId'
  | 'deliveryError'
> & {
  isQa: boolean
  channel: string | null
  deliveredAt: string | null
  contact: { id: string; name: string }
  opportunity: { id: string; title: string; stage: string }
  origin: {
    messageId: string
    conversationId: string
    receivedAt: string
    adId: string | null
    campaignId: string | null
    provenance: string | null
    advertisedVehicle: {
      vin: string
      reference: string
      evidenceKind: 'qa' | 'provider_reference'
    } | null
  } | null
  appointments: Array<{
    id: string
    title: string
    startsAt: string
    status: string
    vehicleVin: string | null
    arrivalAt: string | null
    arrivalSource: string | null
    saleAt: string | null
    saleSource: string | null
    saleFolio: string | null
  }>
  appointmentsTruncated: boolean
}
export type MetaSignalFilters = {
  dealerId: string
  channel?: string
  status?: string
  offset?: number
}
export type MetaSignalsReport = {
  generatedAt: string
  timeZone: string
  filters: { dealerId: string; channel: string; status: string; offset: number }
  limit: number
  hasMore: boolean
  canViewRoutes: boolean
  routes: CommercialSignalRoute[]
  summary: {
    totalSignals: number
    contacts: number
    conversations: number
    opportunities: number
    qaSignals: number
    acknowledgedSignals: number
    unresolvedSignals: number
    reconciledSignals?: number
    uncertainSignals: number
    appointments: number
    arrivalsRecorded: number
    salesDeclared: number
  }
  items: MetaSignalItem[]
  evidence: {
    advertisedVehicle: 'not_recorded'
    visits: 'pending_source'
    sales: 'pending_dms'
    adSpend: 'not_connected'
  }
}
