export type OperationCount = { kind: string; count: number }
export type OperationIssue = { kind: string; sourceId: string; code: string; detail: string }
export type OperationPreview = {
  canImport: boolean
  checksum: string
  issues: OperationIssue[]
  counts: OperationCount[]
  stageMap: { id: string; name: string; pipelineId: string; targetKey: string }[]
  owners: { id: string; email: string; destinationId: string | null }[]
  previous: { id: string; status: string } | null
  externalActions: number
}
export type OperationBatch = {
  id: string
  locationId: string
  locationName: string
  status: string
  checksum: string
  createdAt: string
  rolledBackAt: string | null
  timezone: string
  counts: OperationCount[]
  externalActions: number
}
export type OperationRow = {
  kind: string
  sourceId: string
  destinationId: string
  expected: Record<string, unknown>
  actual: Record<string, unknown> | null
  matches: boolean
  checks?: { field: string; expected: unknown; actual: unknown; matches: boolean }[]
}
export type OperationDetails = OperationBatch & {
  stages: OperationPreview['stageMap']
  calendars: { id: string; name: string; timezone: string }[]
  sourceUsers: { id: string; email: string }[]
  rows: OperationRow[]
  source: unknown
}
