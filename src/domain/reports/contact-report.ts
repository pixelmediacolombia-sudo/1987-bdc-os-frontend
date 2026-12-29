export type ContactReport = {
  generatedAt?: string
  period: { from: string; to: string; timeZone: string; previousFrom: string; previousTo: string }
  filters: { dealerId: string; channel: string; assignedUserId: string }
  summary: {
    newContacts: number
    previousPeriodContacts: number
    withConversation: number
    reachable: number
    consentGranted: number
    consentDenied: number
    consentUnknown: number
  }
  daily: Array<{ date: string; contacts: number }>
  channels: Array<{ channel: string; contacts: number }>
  sources: Array<{ source: 'manual' | 'meta'; contacts: number }>
  consent: Array<{ state: 'granted' | 'unknown' | 'denied'; contacts: number }>
  assignees: Array<{ id: string; name: string }>
  recentContacts: Array<{
    id: string
    name: string
    source: 'manual' | 'meta'
    consentState: string
    createdAt: string
    channels: string[]
  }>
}

export type ContactReportFilters = {
  dealerId: string
  from: string
  to: string
  channel?: string
  assignedUserId?: string
}
