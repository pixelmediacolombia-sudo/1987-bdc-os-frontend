import { requireSingleDealer } from '../../domain/contact/single-dealer'
import type {
  CommercialQualification,
  CommercialQualificationDetail,
  CommercialQualificationInput,
  CommercialSignal,
  CommercialSignalComparison,
  ContactDealer,
  ContactDetail,
  ContactInput,
  ContactMessage,
  ContactSummary,
  InboxAssignee,
  InboxConversation,
} from '../../domain/contact/contact'
import { HttpClient } from '../http/http-client'

type DealerResponse = { dealers: ContactDealer[] }
type ContactListResponse = {
  contacts: ContactSummary[]
  total: number
  limit: number
  offset: number
}
type ContactDetailResponse = { contact: ContactDetail }
type ContactCreateResponse = { contact: ContactSummary }
type ContactUpdateResponse = { contact: ContactSummary }
type InboxListResponse = {
  conversations: InboxConversation[]
  total: number
  limit: number
  offset: number
}
type InboxAssigneeResponse = { assignees: InboxAssignee[] }
type ConversationMessageResponse = { message: ContactMessage; replayed: boolean }
export type ContactFilters = {
  search: string
  channel: string
  consentState: string
  sort: 'recent' | 'name'
  limit: number
  offset: number
}

export class HttpContactRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  async listDealers(): Promise<ContactDealer[]> {
    const result = await this.http.get<DealerResponse>('/auth/contacts/dealers')
    return requireSingleDealer(result.dealers)
  }

  list(dealerId: string, filters: ContactFilters): Promise<ContactListResponse> {
    const query = new URLSearchParams({
      dealerId,
      limit: String(filters.limit),
      offset: String(filters.offset),
      sort: filters.sort,
    })
    if (filters.search.trim()) query.set('search', filters.search.trim())
    if (filters.channel) query.set('channel', filters.channel)
    if (filters.consentState) query.set('consentState', filters.consentState)
    return this.http.get<ContactListResponse>(`/auth/contacts?${query.toString()}`)
  }

  async get(dealerId: string, contactId: string): Promise<ContactDetail> {
    const query = new URLSearchParams({ dealerId })
    const result = await this.http.get<ContactDetailResponse>(
      `/auth/contacts/${encodeURIComponent(contactId)}?${query.toString()}`,
    )
    return result.contact
  }

  listConversations(
    dealerId: string,
    filters: {
      search: string
      channel: string
      unreadOnly: boolean
      offset: number
      conversationId?: string
    },
  ): Promise<InboxListResponse> {
    const query = new URLSearchParams({ dealerId, limit: '100', offset: String(filters.offset) })
    if (filters.conversationId) query.set('conversationId', filters.conversationId)
    if (filters.search.trim()) query.set('search', filters.search.trim())
    if (filters.channel) query.set('channel', filters.channel)
    if (filters.unreadOnly) query.set('unreadOnly', 'true')
    return this.http.get<InboxListResponse>(`/auth/conversations?${query.toString()}`)
  }

  async listConversationAssignees(dealerId: string): Promise<InboxAssignee[]> {
    const query = new URLSearchParams({ dealerId })
    const result = await this.http.get<InboxAssigneeResponse>(
      `/auth/conversations/assignees?${query.toString()}`,
    )
    return result.assignees
  }

  async updateConversation(
    dealerId: string,
    conversationId: string,
    input: { assignedUserId?: string | null; isRead?: boolean },
  ): Promise<void> {
    const query = new URLSearchParams({ dealerId })
    await this.http.patch<{ conversation: InboxConversation }>(
      `/auth/conversations/${encodeURIComponent(conversationId)}?${query.toString()}`,
      input,
    )
  }

  uploadConversationAttachment(
    dealerId: string,
    conversationId: string,
    uploadId: string,
    file: File,
  ): Promise<{ attachment: { id: string; filename: string; size: number; sha256: string } }> {
    const query = new URLSearchParams({ dealerId, uploadId, filename: file.name })
    return this.http.postBinary(
      `/auth/conversations/${encodeURIComponent(conversationId)}/attachments?${query}`,
      file,
    )
  }

  async sendConversationMessage(
    dealerId: string,
    conversationId: string,
    input: {
      clientMessageId: string
      content: string
      attachmentId?: string
      inventoryProof?: import('../../domain/inventory/inventory').InventoryOfferProof
    },
  ): Promise<ConversationMessageResponse> {
    const query = new URLSearchParams({ dealerId })
    return this.http.post<ConversationMessageResponse>(
      `/auth/conversations/${encodeURIComponent(conversationId)}/messages?${query.toString()}`,
      input,
    )
  }

  getCommercialQualification(
    dealerId: string,
    conversationId: string,
  ): Promise<CommercialQualificationDetail> {
    return this.http.get<CommercialQualificationDetail>(
      `/auth/conversations/${encodeURIComponent(conversationId)}/commercial-qualification?dealerId=${encodeURIComponent(dealerId)}`,
    )
  }

  updateCommercialQualification(
    dealerId: string,
    conversationId: string,
    input: CommercialQualificationInput,
  ): Promise<{ qualification: CommercialQualification; replayed: boolean }> {
    return this.http.patch<{ qualification: CommercialQualification; replayed: boolean }>(
      `/auth/conversations/${encodeURIComponent(conversationId)}/commercial-qualification?dealerId=${encodeURIComponent(dealerId)}`,
      input,
    )
  }

  compareCommercialSignal(
    dealerId: string,
    conversationId: string,
    opportunityId: string,
  ): Promise<CommercialSignalComparison> {
    return this.http.post<CommercialSignalComparison>(
      `/auth/conversations/${encodeURIComponent(conversationId)}/commercial-signals/compare?dealerId=${encodeURIComponent(dealerId)}`,
      { opportunityId },
    )
  }

  listCommercialSignals(dealerId: string, conversationId: string): Promise<CommercialSignal[]> {
    return this.http
      .get<{ signals: CommercialSignal[] }>(
        `/auth/conversations/${encodeURIComponent(conversationId)}/commercial-signals?dealerId=${encodeURIComponent(dealerId)}`,
      )
      .then((result) => result.signals)
  }

  async create(input: ContactInput): Promise<ContactSummary> {
    const result = await this.http.post<ContactCreateResponse>('/auth/contacts', input)
    return result.contact
  }

  async update(
    dealerId: string,
    contactId: string,
    input: Omit<ContactInput, 'dealerId'>,
  ): Promise<ContactSummary> {
    const result = await this.http.patch<ContactUpdateResponse>(
      `/auth/contacts/${encodeURIComponent(contactId)}?dealerId=${encodeURIComponent(dealerId)}`,
      input,
    )
    return result.contact
  }
}
