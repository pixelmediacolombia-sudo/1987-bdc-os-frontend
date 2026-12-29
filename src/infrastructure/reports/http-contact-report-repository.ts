import type { ContactReport, ContactReportFilters } from '../../domain/reports/contact-report'
import { HttpClient } from '../http/http-client'

export class HttpContactReportRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  get(filters: ContactReportFilters): Promise<ContactReport> {
    const query = new URLSearchParams({
      dealerId: filters.dealerId,
      from: filters.from,
      to: filters.to,
    })
    if (filters.channel) query.set('channel', filters.channel)
    if (filters.assignedUserId) query.set('assignedUserId', filters.assignedUserId)
    return this.http.get<ContactReport>(`/auth/reports/contacts?${query.toString()}`)
  }
}
