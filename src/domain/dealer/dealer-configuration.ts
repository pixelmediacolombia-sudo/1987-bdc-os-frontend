export type DealerConfiguration = {
  dealer: { id: string; name: string | null; status: string; timezone: string | null }
  policy: { version: string | null; financialPolicyKeys: string[] }
  flags: {
    sofiaEnabled: boolean
    qualificationFlowEnabled: boolean
    qualificationSignalEnabled: boolean
    metaCapiEnabled: boolean
    conversationAiShadowEnabled: boolean
    conversationAiSendEnabled: boolean
    facebookPageConfigured: boolean
  }
  integrations: {
    metaCapi: {
      enabled: boolean
      status: 'disabled' | 'incomplete' | 'configured'
      credentialSource: 'dealer' | 'environment' | 'none'
      hasCredential: boolean
      datasetId: string | null
      eventName: string
      testEventCodeConfigured: boolean
      lastEventStatus: string | null
      lastEventAt: string | null
    }
    metaMessaging: {
      pageCredentialConfigured?: boolean
      whatsappCredentialConfigured?: boolean
      oauthConfigured: boolean
      simulatorEnabled: boolean
      connectionState: 'active' | 'simulated' | 'disabled'
      status: 'healthy' | 'degraded' | 'revoked' | 'unknown' | 'not_connected'
      pageId: string | null
      instagramBusinessId: string | null
      whatsappPhoneNumberId: string | null
      grantedScopes: string[]
      connectedAt: string | null
      updatedAt: string | null
    }
  }
}
