export type PilotState = 'prepared' | 'verified' | 'needs_review' | 'returned'
export type PilotRun = {
  id: string
  caseKey: string
  title: string
  state: PilotState
  version: number
  createdAt: string
  scope: 'qa_only'
  productionReady: false
}
export type PilotComparison = {
  kind: string
  key: string
  snapshot: Record<string, unknown>
  actual: Record<string, unknown> | null
  matches: boolean
  changedFields: string[]
}
export type PilotDetails = PilotRun & {
  refs: Record<string, string>
  checks: { code: string; gate: number; passed: boolean }[]
  matched: boolean
  realBlockers: string[]
  comparisons: PilotComparison[]
  safety: Record<string, number>
  routesMatch: boolean
  fingerprint: string
  canReturn: boolean
  realReturnProven: false
  events: {
    id: string
    version: number
    action: 'prepare' | 'verify' | 'return'
    fingerprint: string
    matched: boolean
    note: string
    createdAt: string
    actor: string
  }[]
}
