import type { ContactMessage } from '../../../domain/contact/contact'
import { uiLocale } from '../../i18n/ui-locale'
import './message-delivery.css'

export function deliveryLabel(message: ContactMessage, english = uiLocale() === 'en-US'): string {
  const labels = english
    ? { sent: 'Accepted by Meta', delivered: 'Delivered', read: 'Read', failed: 'Delivery failed' }
    : {
        sent: 'Aceptado por Meta',
        delivered: 'Entregado',
        read: 'Leído',
        failed: 'Entrega fallida',
      }
  if (message.deliverySource === 'local_qa')
    return `${english ? 'Local QA' : 'QA local'} · ${message.deliveryStatus && message.deliveryStatus in labels ? labels[message.deliveryStatus as keyof typeof labels] : '—'} · ${english ? 'no external send' : 'sin envío externo'}`
  if (message.deliveryStatus && message.deliveryStatus in labels)
    return labels[message.deliveryStatus as keyof typeof labels]
  if (message.status === 'sent')
    return english ? 'Accepted · delivery unconfirmed' : 'Aceptado · entrega sin confirmar'
  if (message.status === 'pending') return english ? 'Sending' : 'Enviando'
  if (message.status === 'failed') return english ? 'Not sent' : 'No enviado'
  if (message.status === 'uncertain')
    return english ? 'Delivery unconfirmed' : 'Entrega sin confirmar'
  return ''
}

export default function MessageDelivery({ message }: { message: ContactMessage }) {
  const label = deliveryLabel(message)
  return label ? (
    <span
      className={`inbox-delivery is-${message.deliveryStatus ?? message.status}`}
      title={
        message.deliveryAt ? new Date(message.deliveryAt).toLocaleString(uiLocale()) : undefined
      }
    >
      {' '}
      · {label}
      {message.deliveryErrorCode && message.deliverySource !== 'local_qa'
        ? ` (${message.deliveryErrorCode})`
        : ''}
    </span>
  ) : null
}
