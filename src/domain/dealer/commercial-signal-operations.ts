import type {
  CommercialSignalChannel,
  CommercialSignalEmitter,
  CommercialSignalRoute,
} from './commercial-signal-route'

export type SignalReviewOutcome = 'hold' | 'delivered' | 'not_delivered'
export type SignalReviewSource = 'commercial' | 'legacy'

export type SignalReviewItem = {
  source: SignalReviewSource
  recordId: string
  eventId: string
  channel: CommercialSignalChannel | null
  label: string
  status: string
  emitter: CommercialSignalEmitter | null
  attempts: number
  ackId: string | null
  deliveredAt: string | null
  error: string | null
  isQa: boolean
  frozen: boolean
  inFlight: boolean
  fingerprint: string
  allowedOutcomes: SignalReviewOutcome[]
  reconciled: boolean
  stale: boolean
  review: {
    id: string
    outcome: SignalReviewOutcome
    reference: string
    note: string
    actor: string
    createdAt: string
  } | null
}

export type SignalReviewHistory = {
  id: string
  source: SignalReviewSource
  recordId: string
  eventId: string
  outcome: SignalReviewOutcome
  evidenceKind: string
  reference: string
  note: string
  actorName: string
  createdAt: string
}

export type SignalReviewPage = {
  items: SignalReviewItem[]
  history: SignalReviewHistory[]
  total: number
  unresolved: number
  limit: number
  offset: number
  hasMore: boolean
}

export type SignalReviewCommand = {
  dealerId: string
  channel: CommercialSignalChannel
  source: SignalReviewSource
  recordId: string
  expectedFingerprint: string
  expectedReviewId: string | null
  outcome: SignalReviewOutcome
  reference: string
  note: string
  confirm: true
}

export type SignalRouteHistoryItem = {
  id: string
  channel: CommercialSignalChannel
  action: 'stage' | 'rollback'
  previousEmitter: CommercialSignalEmitter | null
  selectedEmitter: CommercialSignalEmitter | null
  version: number
  revertsHistoryId: string | null
  actorName: string
  note: string
  createdAt: string
  canRollback: boolean
}

export type SignalRouteHistory = {
  items: SignalRouteHistoryItem[]
  route: CommercialSignalRoute | null
}
