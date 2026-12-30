import type { HttpClient } from '../http/http-client'
import type { PilotDetails, PilotRun } from '../../domain/dealer/pilot-rehearsal'

export class HttpPilotRehearsalRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  private path(dealerId: string, suffix = '') {
    return `/auth/dealer/pilot-rehearsals${suffix}?dealerId=${encodeURIComponent(dealerId)}`
  }

  list(dealerId: string) {
    return this.http.get<{ items: PilotRun[]; canManage: boolean }>(this.path(dealerId))
  }

  details(dealerId: string, id: string) {
    return this.http.get<PilotDetails>(this.path(dealerId, `/${encodeURIComponent(id)}`))
  }

  prepare(dealerId: string, caseKey: string, title: string) {
    return this.http.post<{ id: string; reused: boolean }>(this.path(dealerId, '/prepare'), {
      caseKey,
      title,
      confirm: true,
    })
  }

  record(dealerId: string, run: PilotDetails, action: 'verify' | 'return', note: string) {
    return this.http.post<{
      id: string
      version: number
      state: string
      reused: boolean
      matched: boolean
    }>(this.path(dealerId, `/${encodeURIComponent(run.id)}/${action}`), {
      expectedVersion: run.version,
      expectedFingerprint: run.fingerprint,
      note,
      confirm: true,
    })
  }
}
