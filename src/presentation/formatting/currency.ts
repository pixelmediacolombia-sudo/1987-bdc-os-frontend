export type DealerNumberFormat = {
  currency: string
  locale: string
}

export const DEFAULT_DEALER_NUMBER_FORMAT: DealerNumberFormat = {
  currency: 'USD',
  locale: 'es-CO',
}

export function formatCurrencyAmount(
  amount: number,
  format: DealerNumberFormat = DEFAULT_DEALER_NUMBER_FORMAT,
): string {
  return new Intl.NumberFormat(format.locale, {
    style: 'currency',
    currency: format.currency,
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatCurrencyCents(
  amountCents: string | number,
  format: DealerNumberFormat = DEFAULT_DEALER_NUMBER_FORMAT,
): string {
  return formatCurrencyAmount(Number(amountCents || 0) / 100, format)
}
