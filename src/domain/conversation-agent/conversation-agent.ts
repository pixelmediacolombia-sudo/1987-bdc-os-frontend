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

