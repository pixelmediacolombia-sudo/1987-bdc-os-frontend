import type {
  DealerPreferences,
  DealerProfile,
  DealerProfileRepository,
  DealerProfileUpdate,
} from '../../domain/dealer/dealer-profile'
import type { HttpClient } from '../http/http-client'

export class HttpDealerProfileRepository implements DealerProfileRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  async getPreferences(dealerId: string): Promise<DealerPreferences> {
    const result = await this.http.get<{ preferences: DealerPreferences }>(
      `/auth/dealer/preferences?dealerId=${encodeURIComponent(dealerId)}`,
    )
    return result.preferences
  }

  async get(dealerId: string): Promise<DealerProfile> {
    const result = await this.http.get<{ profile: DealerProfile }>(
      `/auth/dealer/profile?dealerId=${encodeURIComponent(dealerId)}`,
    )
    return result.profile
  }

  async save(dealerId: string, profile: DealerProfileUpdate): Promise<DealerProfile> {
    const result = await this.http.put<{ profile: DealerProfile }>(
      `/auth/dealer/profile?dealerId=${encodeURIComponent(dealerId)}`,
      profile,
    )
    return result.profile
  }
}
