import type {
  DealerPolicyOverrides,
  DealerPolicyPreview,
  DealerPolicySettings,
} from '../../domain/dealer/dealer-policy'
import type { HttpClient } from '../http/http-client'

export class HttpDealerPolicyRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  get(dealerId: string, access: 'admin' | 'dealer' = 'admin'): Promise<DealerPolicySettings> {
    return this.http.get(
      access === 'dealer'
        ? `/auth/dealer/policies/${encodeURIComponent(dealerId)}`
        : `/auth/admin/dealers/${encodeURIComponent(dealerId)}/policy`,
    )
  }

  preview(
    dealerId: string,
    overrides: DealerPolicyOverrides,
    access: 'admin' | 'dealer' = 'admin',
  ): Promise<DealerPolicyPreview> {
    return this.http.post(
      access === 'dealer'
        ? `/auth/dealer/policies/${encodeURIComponent(dealerId)}/preview`
        : `/auth/admin/dealers/${encodeURIComponent(dealerId)}/policy/preview`,
      { overrides },
    )
  }

  save(
    dealerId: string,
    previewId: string,
    access: 'admin' | 'dealer' = 'admin',
  ): Promise<{ version: number }> {
    return this.http.put(
      access === 'dealer'
        ? `/auth/dealer/policies/${encodeURIComponent(dealerId)}`
        : `/auth/admin/dealers/${encodeURIComponent(dealerId)}/policy`,
      { previewId },
    )
  }
}
