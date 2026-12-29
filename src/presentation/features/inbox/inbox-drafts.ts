import type { InventoryOfferProof } from '../../../domain/inventory/inventory'

export type ReplyDraft = {
  text: string
  proof: InventoryOfferProof | null
  requestId: string | null
  uncertain: boolean
}
export type AttachmentDraft = {
  file: File | null
  requestId: string | null
  uploadedId: string | null
  blocked: boolean
  error: string
  notice: string
}
export type AttachmentDraftCache = {
  read: () => AttachmentDraft | undefined
  write: (draft: AttachmentDraft) => void
}

// View-local memory only. Leaving the workspace or signing out discards it.
export function conversationDraftKey(dealerId: string, conversationId: string) {
  return `${dealerId}:${conversationId}`
}
