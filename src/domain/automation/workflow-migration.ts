export type WorkflowMigrationItem = {
  id: string
  name: string
  locationName: string
  sourceId: string
  sourceRevision: string
  sourceStatus: string
  kind: 'qa'
  revision: number
  owner: 'ghl' | 'hgs' | 'paused'
  workflowId: string | null
  draftRevision: number | null
  publishedRevision: number | null
  approvedRevision: number | null
  issues: string[]
  validation: {
    passed: boolean
    issues: string[]
    draftRevision: number
    cases: Array<{
      name: string
      channel: string
      expected: string[]
      actual: string[]
      passed: boolean
    }>
  } | null
  steps: Array<{ id: string; type: string }>
  updatedAt: string
}
export type WorkflowMigrationDetails = {
  item: WorkflowMigrationItem
  definition: unknown
  history: Array<{
    id: string
    action: string
    revision: number
    createdAt: string
    snapshot: { definition: unknown; draftRevision: number | null; owner: string }
  }>
}
export type WorkflowMigrationAction = 'rebuild' | 'validate' | 'activate' | 'pause' | 'rollback'
