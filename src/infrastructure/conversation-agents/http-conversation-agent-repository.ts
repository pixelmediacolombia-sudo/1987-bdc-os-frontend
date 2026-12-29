import type {
  ConversationAgent,
  ConversationAgentInput,
  SofiaAssistanceContext,
} from '../../domain/conversation-agent/conversation-agent'
import { HttpClient } from '../http/http-client'
import type { AvailableInventoryUnit } from '../../domain/inventory/inventory'

export type InventoryProposalCriteria = {
  requested: string
  alternatives: string[]
  budgetUsd: number
  condition?: 'new' | 'used'
}
export type InventoryProposalOption = {
  unit: AvailableInventoryUnit
  reason: 'solicitado' | 'alternativa'
}

export class HttpConversationAgentRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  context(dealerId: string, conversationId: string): Promise<{ context: SofiaAssistanceContext }> {
    return this.http.get(
      `/auth/conversations/${encodeURIComponent(conversationId)}/assistance?${new URLSearchParams({ dealerId })}`,
    )
  }

  control(
    dealerId: string,
    conversationId: string,
    mode: 'assisted' | 'human',
    revision: number,
  ): Promise<{ context: SofiaAssistanceContext }> {
    return this.http.put(
      `/auth/conversations/${encodeURIComponent(conversationId)}/assistance?${new URLSearchParams({ dealerId })}`,
      { mode, revision, confirm: true },
    )
  }

  async models(dealerId: string): Promise<{ models: string[]; providerConfigured: boolean }> {
    const query = new URLSearchParams({ dealerId })
    return this.http.get(`/auth/conversation-agents/models?${query}`)
  }

  async list(dealerId: string): Promise<ConversationAgent[]> {
    const query = new URLSearchParams({ dealerId })
    return (
      await this.http.get<{ agents: ConversationAgent[] }>(`/auth/conversation-agents?${query}`)
    ).agents
  }

  async save(input: ConversationAgentInput, agentId?: string): Promise<ConversationAgent> {
    if (agentId)
      return (
        await this.http.put<{ agent: ConversationAgent }>(
          `/auth/conversation-agents/${encodeURIComponent(agentId)}`,
          input,
        )
      ).agent
    return (await this.http.post<{ agent: ConversationAgent }>('/auth/conversation-agents', input))
      .agent
  }

  async draft(
    dealerId: string,
    agentId: string,
    conversationId: string,
  ): Promise<{ draft: string; model: string }> {
    return this.http.post(`/auth/conversation-agents/${encodeURIComponent(agentId)}/draft`, {
      dealerId,
      conversationId,
      confirmExternalProcessing: true,
    })
  }

  async inventoryProposal(
    dealerId: string,
    agentId: string,
    conversationId: string,
    inventoryProposal: InventoryProposalCriteria,
  ): Promise<{ options: InventoryProposalOption[]; model: string }> {
    return this.http.post(`/auth/conversation-agents/${encodeURIComponent(agentId)}/draft`, {
      dealerId,
      conversationId,
      confirmExternalProcessing: true,
      inventoryProposal,
    })
  }
}
