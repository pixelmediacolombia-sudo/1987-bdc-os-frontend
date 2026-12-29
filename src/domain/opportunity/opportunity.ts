export type OpportunityStage = 'new' | 'working' | 'closing' | 'won' | 'lost'
export type OpportunityStageConfig = { stageKey: OpportunityStage; label: string; position: number }

export type Opportunity = {
  id: string
  dealerId: string
  title: string
  contactId: string | null
  contactName: string
  contactPhone: string | null
  amountCents: string
  currency?: string
  stage: OpportunityStage
  assignedUserId: string | null
  assignedUserName: string | null
  expectedCloseDate: string | null
  notes: string | null
  nextAction: string | null
  nextActionAt: string | null
  archivedAt: string | null
  createdAt: string
  updatedAt: string
}

export type OpportunityInput = {
  dealerId: string
  title: string
  contactId?: string | null
  contactName: string
  contactPhone?: string | null
  amountCents: number
  stage?: OpportunityStage
  assignedUserId?: string | null
  expectedCloseDate?: string | null
  notes?: string | null
  nextAction?: string | null
  nextActionAt?: string | null
}

export type OpportunityActivity = {
  id: string
  action: string
  summary: string
  actorName: string
  createdAt: string
}

export type HomeDashboardData = {
  metrics: {
    unreadConversations: number
    pendingResponses?: number
    newContacts: number
    activeOpportunities: number
    pipelineValueCents?: string
    pipelineByCurrency?: Array<{ currency: string; amountCents: string }>
  }
  attention: Array<{
    id: string
    contactId: string
    name: string
    channel: string
    lastActivity: string
    waitingSince?: string
    lastInboundAt?: string
    dueAt?: string | null
    bdcAbandonedAfterMinutes?: number | null
    bdcEscalateAfterMinutes?: number | null
    assignedUserId?: string | null
    assignedUserName?: string | null
    consentState?: string
    appointmentStatus?: 'scheduled' | 'confirmed' | 'no_show' | null
    appointmentStartsAt?: string | null
    appointmentTitle?: string | null
    priorNoShowAt?: string | null
    summary: string | null
  }>
  activities: Array<{
    id: string
    category: string
    action: string
    summary: string
    createdAt: string
  }>
}

export type OpportunityUpdate = {
  stage?: OpportunityStage
  assignedUserId?: string | null
  nextAction?: string | null
  nextActionAt?: string | null
  notes?: string | null
  archived?: boolean
}
