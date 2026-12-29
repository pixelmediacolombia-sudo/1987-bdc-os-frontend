export type DealerLanguage = 'es' | 'en'

export type DealerProfile = {
  dealerId: string
  email: string
  phone: string
  address: string
  countryCode: string
  website: string
  timezone: string
  currency: string
  language: DealerLanguage
  metaOauthConfigured: boolean
  metaConnected: boolean
  metaConnectionStatus: 'active' | 'simulated' | 'disabled'
}

export type DealerProfileUpdate = Omit<
  DealerProfile,
  'dealerId' | 'metaOauthConfigured' | 'metaConnected' | 'metaConnectionStatus'
>
export type DealerPreferences = Pick<
  DealerProfile,
  'dealerId' | 'timezone' | 'currency' | 'language'
>

export interface DealerProfileRepository {
  getPreferences(dealerId: string): Promise<DealerPreferences>
  get(dealerId: string): Promise<DealerProfile>
  save(dealerId: string, profile: DealerProfileUpdate): Promise<DealerProfile>
}
