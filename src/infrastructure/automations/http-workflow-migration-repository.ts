import { HttpClient } from '../http/http-client'
import type {
  WorkflowMigrationAction,
  WorkflowMigrationDetails,
  WorkflowMigrationItem,
} from '../../domain/automation/workflow-migration'

export class HttpWorkflowMigrationRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  private path(dealerId: string) {
    return `/auth/dealer/workflow-migrations?dealerId=${encodeURIComponent(dealerId)}`
  }

  list(dealerId: string) {
    return this.http.get<{
      items: WorkflowMigrationItem[]
      canManage: boolean
      mode: string
      realInventory: string
    }>(this.path(dealerId))
  }

  details(dealerId: string, id: string) {
    return this.http.get<WorkflowMigrationDetails>(
      this.path(dealerId).replace('?', `/${encodeURIComponent(id)}?`),
    )
  }

  demo(dealerId: string) {
    return this.http.post<{ created: number; reused: number }>(
      this.path(dealerId).replace('?', '/qa-demo?'),
      { confirm: true },
    )
  }

  capture(dealerId: string, bundle: unknown) {
    return this.http.post<{ created: number; reused: number }>(
      this.path(dealerId).replace('?', '/inventory?'),
      { confirm: true, bundle },
    )
  }

  command(
    dealerId: string,
    item: WorkflowMigrationItem,
    action: WorkflowMigrationAction,
    requestKey: string,
    extra: Record<string, unknown> = {},
  ) {
    return this.http.post<{ reused: boolean }>(
      this.path(dealerId).replace('?', `/${encodeURIComponent(item.id)}/${action}?`),
      { confirm: true, expectedRevision: item.revision, requestKey, ...extra },
    )
  }
}
