export type RecordFilters = { contactId?: string; opportunityId?: string }
export type RecordScope = RecordFilters & { dealerId: string; label: string }
export type RecordLink = { dealerId: string; id: string; label: string }
