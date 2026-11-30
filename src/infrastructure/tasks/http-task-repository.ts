import type { TaskRecord, TaskStatus } from '../../domain/task/task'
import { HttpClient } from '../http/http-client'

export class HttpTaskRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) { this.http = http }

  async list(dealerId: string, status: TaskStatus | 'all' = 'all'): Promise<TaskRecord[]> {
    const query = new URLSearchParams({ dealerId, status })
    const result = await this.http.get<{ tasks: TaskRecord[] }>(`/auth/tasks?${query.toString()}`)
    return result.tasks
  }

  async updateStatus(dealerId: string, taskId: string, status: TaskStatus): Promise<TaskRecord> {
    const result = await this.http.patch<{ task: TaskRecord }>(`/auth/tasks/${encodeURIComponent(taskId)}?dealerId=${encodeURIComponent(dealerId)}`, { status })
    return result.task
  }
}
