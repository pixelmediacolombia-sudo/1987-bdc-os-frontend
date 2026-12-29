import type { NotificationRecord } from '../../domain/notification/notification'
import { HttpClient } from '../http/http-client'

export class HttpNotificationRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  async list(): Promise<NotificationRecord[]> {
    const result = await this.http.get<{ notifications: NotificationRecord[] }>(
      '/auth/notifications',
    )
    return Array.isArray(result.notifications) ? result.notifications : []
  }

  async markRead(notification: NotificationRecord): Promise<void> {
    await this.http.patch(
      `/auth/notifications/${encodeURIComponent(notification.id)}/read?dealerId=${encodeURIComponent(notification.dealerId)}`,
    )
  }
}
