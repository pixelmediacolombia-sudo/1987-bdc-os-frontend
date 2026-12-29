import type { ContactDealer } from './contact'

export const SINGLE_DEALER_ERROR =
  'La cuenta debe pertenecer a un solo dealer. Contacta al administrador.'

export function requireSingleDealer(dealers: ContactDealer[]): ContactDealer[] {
  if (dealers.length > 1) throw new Error(SINGLE_DEALER_ERROR)
  return dealers
}
