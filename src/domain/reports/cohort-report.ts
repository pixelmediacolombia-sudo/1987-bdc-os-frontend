export type CohortReport = {
  cutoffAt: string
  period: { from: string; to: string; timeZone: string }
  filters: { dealerId: string; channel: string; assignedUserId: string }
  summary: {
    messages: number
    uniqueChats: number
    qualifiedContacts: number
    linkedAppointments: number
  }
  cohorts: Array<{
    weekStart: string
    campaignId: string | null
    adId: string | null
    messages: number
    uniqueChats: number
    qualifiedContacts: number
    linkedAppointments: number
  }>
  truncated: boolean
  evidence: { visits: 'pending_source'; sales: 'pending_dms'; adSpend: 'not_connected' }
}
