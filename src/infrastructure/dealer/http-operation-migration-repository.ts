import { HttpClient } from '../http/http-client'
import type {
  OperationBatch,
  OperationDetails,
  OperationPreview,
} from '../../domain/dealer/operation-migration'

export class HttpOperationMigrationRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  private path(dealerId: string, suffix = '') {
    return `/auth/dealer/operation-migrations${suffix}?dealerId=${encodeURIComponent(dealerId)}`
  }

  list(dealerId: string) {
    return this.http.get<{ items: OperationBatch[]; canManage: boolean }>(this.path(dealerId))
  }

  demo(dealerId: string) {
    return this.http.get<{ bundle: unknown }>(this.path(dealerId, '/qa-demo'))
  }

  preview(dealerId: string, bundle: unknown) {
    return this.http.post<OperationPreview>(this.path(dealerId, '/preview'), { bundle })
  }

  execute(dealerId: string, bundle: unknown, checksum: string) {
    return this.http.post<{ id: string; reused: boolean }>(this.path(dealerId, '/import'), {
      bundle,
      checksum,
      confirm: true,
    })
  }

  details(dealerId: string, id: string) {
    return this.http.get<OperationDetails>(this.path(dealerId, `/${encodeURIComponent(id)}`))
  }

  rollback(dealerId: string, item: OperationBatch) {
    return this.http.post<{ id: string; reused: boolean }>(
      this.path(dealerId, `/${encodeURIComponent(item.id)}/rollback`),
      { confirm: true, checksum: item.checksum },
    )
  }
}
