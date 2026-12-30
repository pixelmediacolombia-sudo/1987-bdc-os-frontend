export type CaptureField = {
  key: string
  target: 'fullName' | 'email' | 'phone' | 'interest'
  label: string
  required: boolean
  alternativeRequired: boolean
}
export type CaptureAsset = {
  id: string
  name: string
  kind: 'form' | 'page'
  inUse: boolean
  sourceUrl: string
  alternativeUrl: string
  formId: string | null
  fields: CaptureField[]
  consent: {
    processingText: string
    marketingText: string
    policyUrl: string
    alternativeProcessingText: string
    alternativeMarketingText: string
    alternativePolicyUrl: string
  } | null
}
export type CaptureInventory = {
  schema: 'hgs_capture_qa_v1'
  scope: 'qa_only'
  tenantId: string
  locationId: string
  locationName: string
  assets: CaptureAsset[]
}
export type CapturePreview = {
  bundle: CaptureInventory
  checksum: string
  canRegister: boolean
  issues: { assetId: string; code: string }[]
  forms: number
  pages: number
  activeAssets: number
  previousId: string | null
  externalActions: number
}
export type CaptureBatch = Omit<CapturePreview, 'bundle' | 'previousId'> & {
  id: string
  locationId: string
  locationName: string
  owner: 'ghl' | 'qa_alternative'
  version: number
  createdAt: string
  deliveryEnabled: false
  scope: 'qa_only'
}
export type CaptureCommand = {
  requestId: string
  formId: string
  pageId: string | null
  values: Record<string, string>
  processingAccepted: boolean
  marketingAccepted: boolean
}
export type CaptureRecord = {
  id: string
  requestId: string
  formId: string
  pageId: string | null
  contactId: string
  original: Record<string, string>
  alternative: unknown
  normalized: {
    fields: Record<string, string>
    consent: {
      processingAccepted: boolean
      marketingAccepted: boolean
      processingText: string
      marketingText: string
      policyUrl: string
    }
    sourceFormId: string
    sourcePageId: string | null
    sourceUrl: string
    alternativeUrl: string
  }
  comparison: { fieldsMatch: boolean; consentMatch: boolean; originMatch: boolean }
  owner: CaptureBatch['owner']
  version: number
  actor: string
  createdAt: string
}
export type CaptureDetails = CaptureBatch & {
  bundle: CaptureInventory
  captures: CaptureRecord[]
  history: {
    id: string
    action: 'prepare' | 'return'
    version: number
    previousOwner: CaptureBatch['owner']
    selectedOwner: CaptureBatch['owner']
    note: string
    actor: string
    createdAt: string
  }[]
  missingAssets: string[]
  recentLimit: number
}
