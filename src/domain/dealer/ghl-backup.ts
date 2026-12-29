export type GhlBackupCollection = {
  kind: string
  status: 'complete' | 'partial' | 'unavailable' | 'not_used'
  count: number
  sourceTotal: number | null
  owner: string
  from: string
  to: string
}
export type GhlBackup = {
  id: string
  dealerId: string
  locationId: string
  locationName: string
  capturedAt: string
  createdAt: string
  checksum: string
  inventory: {
    collections: GhlBackupCollection[]
    totalRecords: number
    unresolvedReferences: number
    complete: boolean
  }
  restoreCheckedAt: string | null
}
export type GhlRestoreCheck = {
  id: string
  backupId: string
  checksum: string
  checkedAt: string
  totalRecords: number
  idMap: Record<string, string[]>
  destination: 'isolated_archive'
  operationalRecordWrites: 0
  managerNotificationRecorded: boolean
}
