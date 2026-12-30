import type { HttpClient } from '../http/http-client'
import type {
  CaptureBatch,
  CaptureCommand,
  CaptureDetails,
  CaptureInventory,
  CapturePreview,
} from '../../domain/dealer/capture-migration'

export class HttpCaptureMigrationRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  private path(dealerId: string, suffix = '') {
    return `/auth/dealer/capture-migrations${suffix}?dealerId=${encodeURIComponent(dealerId)}`
  }

  list(dealerId: string) {
    return this.http.get<{ items: CaptureBatch[]; canManage: boolean }>(this.path(dealerId))
  }

  demo(dealerId: string) {
    return this.http.get<{ bundle: CaptureInventory }>(this.path(dealerId, '/qa-demo'))
  }

  preview(dealerId: string, bundle: unknown) {
    return this.http.post<CapturePreview>(this.path(dealerId, '/preview'), { bundle })
  }

  register(dealerId: string, preview: CapturePreview) {
    return this.http.post<{ id: string; reused: boolean }>(this.path(dealerId, '/register'), {
      bundle: preview.bundle,
      checksum: preview.checksum,
      confirm: true,
    })
  }

  details(dealerId: string, id: string) {
    return this.http.get<CaptureDetails>(this.path(dealerId, `/${encodeURIComponent(id)}`))
  }

  rehearse(dealerId: string, batch: CaptureBatch, capture: CaptureCommand) {
    return this.http.post<{ id: string; contactId: string; reused: boolean }>(
      this.path(dealerId, `/${encodeURIComponent(batch.id)}/rehearse`),
      { capture, expectedVersion: batch.version, confirm: true },
    )
  }

  select(dealerId: string, batch: CaptureBatch, action: 'prepare' | 'return', note: string) {
    return this.http.post<{ id: string; version: number; reused: boolean }>(
      this.path(dealerId, `/${encodeURIComponent(batch.id)}/${action}`),
      { expectedVersion: batch.version, note, confirm: true },
    )
  }
}
