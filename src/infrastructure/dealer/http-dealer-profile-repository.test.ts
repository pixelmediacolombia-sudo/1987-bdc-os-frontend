import { describe, expect, it } from 'vitest'
import { HttpClient } from '../http/http-client'
import { HttpDealerProfileRepository } from './http-dealer-profile-repository'

describe('dealer regional preferences', () => {
  it('uses the member read-only route without requesting manager profile settings', async () => {
    const calls: string[] = []
    const preferences = {
      dealerId: 'dealer-qa',
      language: 'en' as const,
      timezone: 'America/Bogota',
      currency: 'USD',
    }
    const client = new HttpClient('/backend', async (input, options) => {
      calls.push(String(input))
      expect(options?.credentials).toBe('include')
      return new Response(JSON.stringify({ preferences }), { status: 200 })
    })
    const result = await new HttpDealerProfileRepository(client).getPreferences('dealer-qa')
    expect(result).toEqual(preferences)
    expect(calls).toEqual(['/backend/auth/dealer/preferences?dealerId=dealer-qa'])
  })
})
