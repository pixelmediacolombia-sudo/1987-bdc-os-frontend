export type ContactDealer = { id: string; name: string | null; role?: 'manager' | 'advisor' }

export type ContactSummary = {
  id: string
  dealerId: string
  providerContactId: string
  displayName: string | null
  source: 'meta' | 'manual'
  tags?: string[]
  phone: string | null
  email: string | null
  preferredLanguage: string
  consentState: string
  createdAt: string
  updatedAt: string
  conversationCount: number
  lastActivity: string | null
  channels: string[]
}

export type ContactMessage = {
  id: string
  direction: string
  senderType: string
  senderUserId?: string | null
  senderName?: string | null
  content: string
  status?: string
  deliveryStatus?: 'sent' | 'delivered' | 'read' | 'failed' | null
  deliveryAt?: string | null
  deliveryErrorCode?: string | null
  deliverySource?: 'meta_webhook' | 'local_qa' | null
  attachments?: Array<{
    kind: 'image' | 'audio'
    filename?: string
    mimeType?: string
    storageState?: string
    size?: number
    sha256?: string
    storedAt?: string
    downloadUrl: string
  }>
  createdAt: string
}

export type CommercialQualification = {
  status: 'unclassified' | 'high_potential' | 'ready_to_advance' | 'not_potential'
  reasonCode: string
  ruleVersion: string
  policyVersion: string
  sourceMessageId: string
  specificRequest: string
  purchaseWindow: 'this_week' | 'this_month' | 'later' | 'unknown'
  intentConfirmed: boolean
  contactReachable: boolean
  bdcReviewedBy: string | null
  rejectionReason: 'buyer_declined' | 'not_in_market' | 'invalid_request' | null
  revision: number
  updatedAt: string
}

export type CommercialQualificationInput = Pick<
  CommercialQualification,
  'sourceMessageId' | 'specificRequest' | 'purchaseWindow' | 'intentConfirmed' | 'rejectionReason'
> & { bdcReviewed: boolean }

export type CommercialQualificationDetail = {
  qualification: CommercialQualification | null
  policy: { version: string; requireBdcReview: boolean }
  contactReachable: boolean
  history: Array<
    Pick<
      CommercialQualification,
      'revision' | 'status' | 'reasonCode' | 'ruleVersion' | 'policyVersion' | 'sourceMessageId'
    > & { actorName: string | null; createdAt: string }
  >
}

export type CommercialSignal = {
  id: string
  opportunityId: string
  status: 'excluded' | 'pending' | 'compared' | 'sent' | 'confirmed' | 'failed'
  reasonCode: string
  ruleVersion: string
  sourceMessageId: string | null
  touchpointId: string | null
  qualificationRevision: number | null
  comparedAt: string
  emitter: 'hgs_direct' | 'ghl' | null
  routeVersion: number | null
  deliveryError: string | null
  providerAckId: string | null
}

export type CommercialSignalComparison = {
  signal: CommercialSignal
  replayed: boolean
  deliveryEnabled: false
}

export type ContactConversation = {
  id: string
  channel: string
  owner: string | null
  state: string
  lastActivity: string
  messages: ContactMessage[]
}

export type ContactActivity = {
  id: string
  action: string
  actorName: string
  summary: string
  createdAt: string
}

export type InboxConversation = {
  id: string
  dealerId: string
  contactId: string
  contactName: string | null
  phone: string | null
  channel: string
  owner: string | null
  state: string
  lastActivity: string
  lastMessage: string | null
  lastDirection: string | null
  assignedUserId: string | null
  assignedUserName: string | null
  isRead: boolean
}

export type InboxAssignee = { id: string; displayName: string }

export type ContactDetail = Omit<
  ContactSummary,
  'conversationCount' | 'lastActivity' | 'channels'
> & {
  conversations: ContactConversation[]
  activities: ContactActivity[]
}

export type ContactInput = {
  dealerId?: string
  displayName: string
  phone: string | null
  email: string | null
  preferredLanguage: string | null
}

export function contactLabel(
  contact: Pick<ContactSummary, 'phone' | 'email' | 'displayName'>,
): string {
  return contact.displayName?.trim() || contact.phone || contact.email || 'Contacto sin nombre'
}

export function contactReference(providerContactId: string): string {
  const trimmed = providerContactId.trim()
  return trimmed.length > 18 ? `${trimmed.slice(0, 8)}…${trimmed.slice(-6)}` : trimmed
}

export function contactInitials(value: string): string {
  const words = value.trim().split(/\s+/).filter(Boolean)
  if (!words.length) return 'CO'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return `${words[0][0]}${words[1][0]}`.toUpperCase()
}
