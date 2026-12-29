export type ApiTokenScope =
  | 'contacts:read'
  | 'contacts:write'
  | 'conversations:read'
  | 'opportunities:read'
  | 'tasks:read'
  | 'appointments:read'
  | 'reports:read'
  | 'notifications:read'
  | 'webhooks:read'
  | 'automations:read'
  | 'agents:read'
  | 'settings:profile:read'
  | 'meta:connection:read'
  | 'meta:capi:read'

export type ApiAccessToken = {
  id: string
  name: string
  prefix: string
  scopes: ApiTokenScope[]
  createdAt: string
  lastUsedAt: string | null
  expiresAt: string
  status: 'active' | 'expired' | 'revoked'
}

export type ApiAccessTokenCreated = {
  token: { id: string; name: string; prefix: string; scopes: ApiTokenScope[]; expiresAt: string }
  secret: string
  warning: string
}
