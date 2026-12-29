export type ConversationAgent = {
  id: string
  name: string
  instructions: string
  model: string
  knowledgeBase: string
  enabled: boolean
  createdAt: string
  updatedAt: string
}

export type ConversationAgentInput = {
  dealerId: string
  name: string
  instructions: string
  model: string
  knowledgeBase: string
  enabled: boolean
}

export type SofiaAssistanceContext = {
  conversationId: string
  contactId: string
  state: string
  mode: 'assisted' | 'human'
  revision: number
  consentState: string
  preferredLanguage: string
  policyVersion: string
  policyRevision?: number
  changedAt: string | null
  changedBy: string | null
  latestInboundId: string | null
  latestMessageId?: string | null
  blockReason: 'opt_out' | 'human_control' | 'conversation_not_open' | null
  facts: Array<{ key: string; value: string; observedAt: string }>
  objectives: Array<{ objectiveType: string; asked: boolean; answered: boolean; skipped: boolean }>
  inventory: {
    availableCount: number
    sources: Array<{ sourceId: string; status: string; lastConfirmedAt: string | null }>
  }
  checkedAt: string
}
