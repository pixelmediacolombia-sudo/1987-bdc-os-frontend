export type AttributionCandidate = {
  id: string
  contactId: string
  providerMessageId: string
  adId: string | null
  campaignId: string | null
  occurredAt: string | null
  recordedAt: string
}

export type AttributionMessage = {
  id: string
  contactId: string
  externalId: string | null
  createdAt: string
  hasAttribution: boolean
}

export type AttributionReview = {
  id: string
  eventId: string
  contactId: string
  contactName: string | null
  reason: string | null
  createdAt: string
  candidates: AttributionCandidate[]
  messages: AttributionMessage[]
}

export type AttributionReviewDecision =
  | { decision: 'click'; touchpointId: string; note: string }
  | { decision: 'organic'; sourceMessageId: string; note: string }
