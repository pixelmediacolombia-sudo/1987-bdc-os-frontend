import type { HomeDashboardData } from '../opportunity/opportunity'

export type BdcCase = HomeDashboardData['attention'][number]
export type BdcPlan = { level: 'blocked' | 'urgent' | 'high' | 'normal'; reason: string; nextAction: string; rank: number }

export function bdcPlan(item: BdcCase, now = Date.now()): BdcPlan {
  const due = item.dueAt ? Date.parse(item.dueAt) : NaN
  const overdue = Number.isFinite(due) && due < now
  if (item.consentState === 'denied') return {
    level: 'blocked', reason: 'Baja u oposición registrada',
    nextAction: 'Revisar el caso sin enviar mensajes', rank: 0,
  }
  if (overdue) return {
    level: 'urgent', reason: 'Respuesta fuera del plazo del dealer',
    nextAction: item.assignedUserId ? 'Escalar y responder manualmente' : 'Asignar responsable y escalar', rank: 1,
  }
  if (!item.assignedUserId) return {
    level: 'high', reason: 'Sin responsable asignado',
    nextAction: 'Asignar asesor y conservar la espera', rank: 2,
  }
  if (item.appointmentStatus === 'no_show') return {
    level: 'high', reason: 'Cita marcada como ausencia',
    nextAction: 'Responder y revisar la recuperación de la visita', rank: 3,
  }
  if (item.appointmentStatus === 'scheduled' || item.appointmentStatus === 'confirmed') return {
    level: 'normal', reason: 'Cita registrada',
    nextAction: 'Responder y confirmar el siguiente paso con el comprador', rank: 4,
  }
  return {
    level: 'normal', reason: Number.isFinite(due) ? 'Respuesta pendiente dentro del plazo' : 'Respuesta pendiente sin plazo configurado',
    nextAction: 'Responder manualmente al comprador', rank: 5,
  }
}
