import type { DealerPolicyOverrides, DealerPolicyPreview, DealerPolicySettings } from '../../domain/dealer/dealer-policy'
import type { HttpClient } from '../http/http-client'

export class HttpDealerPolicyRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) { this.http = http }

  get(dealerId: string): Promise<DealerPolicySettings> {
    return this.http.get(`/auth/admin/dealers/${encodeURIComponent(dealerId)}/policy`)
  }

  preview(dealerId: string, overrides: DealerPolicyOverrides): Promise<DealerPolicyPreview> {
    return this.http.post(`/auth/admin/dealers/${encodeURIComponent(dealerId)}/policy/preview`, { overrides })
  }

  save(dealerId: string, previewId: string): Promise<{ version: number }> {
    return this.http.put(`/auth/admin/dealers/${encodeURIComponent(dealerId)}/policy`, { previewId })
  }
}
