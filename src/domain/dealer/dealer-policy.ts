export type DealerPolicyOverrides = {
  downPayment?: { min?: number | null; max?: number | null }
  vehicleDownPayments?: {
    sedan?: { min?: number | null; target?: number | null }
    suv?: { min?: number | null; target?: number | null }
    truck?: { min?: number | null; target?: number | null }
    other?: Array<{ name: string; min?: number; target?: number | null }>
  }
  quietHours?: { enabled?: boolean; start?: string | null; end?: string | null }
  responseSlaMinutes?: number
  bdcAbandonedAfterMinutes?: number
  bdcEscalateAfterMinutes?: number
  commercialQualification?: { requireBdcReview: boolean }
}

export type VehiclePaymentRange = { min: number | null; target: number | null }

export type DealerPolicySummary = {
  downPayment: { min: number | null; max: number | null; currency: string }
  vehicleDownPayments: {
    sedan: VehiclePaymentRange
    suv: VehiclePaymentRange
    truck: VehiclePaymentRange
    other: Array<{ name: string } & VehiclePaymentRange>
  }
  quietHours: { enabled: boolean; start: string | null; end: string | null }
  responseSlaMinutes?: number | null
  bdcAbandonedAfterMinutes?: number | null
  bdcEscalateAfterMinutes?: number | null
  commercialQualification?: { requireBdcReview: boolean }
}

export type DealerPolicyHistoryEntry = {
  version: number
  overrides: DealerPolicyOverrides
  created_at: string
  created_by_name: string
  restored_from_version: number | null
}

export type DealerPolicySettings = {
  canEdit?: boolean
  basePolicyVersion: string
  currentVersion: number
  currentOverrides: DealerPolicyOverrides
  baseline: DealerPolicySummary
  effective: DealerPolicySummary
  history: DealerPolicyHistoryEntry[]
}

export type DealerPolicyPreview = {
  previewId: string
  expectedVersion: number
  baseline: DealerPolicySummary
  proposed: DealerPolicySummary
  overrides: DealerPolicyOverrides
}
