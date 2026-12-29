export type ImportIssue = { kind: string; sourceId: string; code: string; detail: string }
export type ImportBatch = {
  id: string
  backupId: string
  status: 'imported' | 'failed' | 'rolled_back'
  createdAt?: string
  rolledBackAt?: string
  report: {
    collections?: { kind: string; count: number; action: 'import' | 'map' | 'inventory' }[]
    operationalRecords: number
    metadataRecords?: number
    externalActions: number
    managerNotificationRecorded?: boolean
    error?: string
  }
}
export type ImportPreview = {
  backupId: string
  checksum: string
  canImport: boolean
  collections: { kind: string; count: number; action: 'import' | 'map' | 'inventory' }[]
  errors: ImportIssue[]
  warnings: ImportIssue[]
  previous: ImportBatch | null
}
export type ImportDetails = ImportBatch & {
  reused?: boolean
  reconciliation: {
    matched: number
    differences: { kind: string; sourceId: string; reason: string }[]
    idMap: { kind: string; sourceId: string; destinationId: string; action: string }[]
  } | null
}
