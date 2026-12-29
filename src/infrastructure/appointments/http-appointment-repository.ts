import type {
  Appointment,
  AppointmentInput,
  AppointmentStatus,
  AvailabilityEntry,
} from '../../domain/appointment/appointment'
import { HttpClient } from '../http/http-client'

// PostgreSQL TIME values arrive as HH:mm:ss while the availability API accepts HH:mm.
function normalizedAvailability(entries: AvailabilityEntry[]): AvailabilityEntry[] {
  return entries.map((entry) => ({
    ...entry,
    opensAt: entry.opensAt?.slice(0, 5) ?? null,
    closesAt: entry.closesAt?.slice(0, 5) ?? null,
  }))
}

export class HttpAppointmentRepository {
  private readonly http: HttpClient

  constructor(http: HttpClient) {
    this.http = http
  }

  async availability(
    dealerId: string,
  ): Promise<{ availability: AvailabilityEntry[]; timeZone: string }> {
    const result = await this.http.get<{ availability: AvailabilityEntry[]; timeZone: string }>(
      `/auth/calendar/availability?dealerId=${encodeURIComponent(dealerId)}`,
    )
    return { ...result, availability: normalizedAvailability(result.availability) }
  }

  async saveAvailability(
    dealerId: string,
    availability: AvailabilityEntry[],
  ): Promise<AvailabilityEntry[]> {
    const result = await this.http.put<{ availability: AvailabilityEntry[] }>(
      `/auth/calendar/availability?dealerId=${encodeURIComponent(dealerId)}`,
      { availability: normalizedAvailability(availability) },
    )
    return normalizedAvailability(result.availability)
  }

  list(
    dealerId: string,
    from: Date,
    to: Date,
  ): Promise<{ appointments: Appointment[]; timeZone: string }> {
    const query = new URLSearchParams({ dealerId, from: from.toISOString(), to: to.toISOString() })
    return this.http.get(`/auth/appointments?${query.toString()}`)
  }

  async create(input: AppointmentInput): Promise<Appointment> {
    const result = await this.http.post<{ appointment: Appointment }>('/auth/appointments', input)
    return result.appointment
  }

  async update(
    dealerId: string,
    id: string,
    input: {
      status?: AppointmentStatus
      vehicleVin?: string | null
      assignedUserId?: string | null
      startsAtLocal?: string
      endsAtLocal?: string
      title?: string
      location?: string | null
      notes?: string | null
      reminderMinutes?: number | null
    },
  ): Promise<Appointment> {
    const result = await this.http.patch<{ appointment: Appointment }>(
      `/auth/appointments/${encodeURIComponent(id)}?dealerId=${encodeURIComponent(dealerId)}`,
      input,
    )
    return result.appointment
  }

  async recordEvidence(
    dealerId: string,
    id: string,
    kind: 'arrival' | 'sale',
    reference: string,
  ): Promise<Appointment> {
    const result = await this.http.post<{ appointment: Appointment }>(
      `/auth/appointments/${encodeURIComponent(id)}/${kind}?dealerId=${encodeURIComponent(dealerId)}`,
      { reference },
    )
    return result.appointment
  }
}
