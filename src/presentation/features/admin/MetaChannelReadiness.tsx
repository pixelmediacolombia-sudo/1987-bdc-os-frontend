import type { DealerConfiguration } from '../../../domain/dealer/dealer-configuration'
import { uiLocale } from '../../i18n/ui-locale'
import './meta-channel-readiness.css'

export default function MetaChannelReadiness({
  connection,
}: {
  connection: DealerConfiguration['integrations']['metaMessaging']
}) {
  const en = uiLocale() === 'en-US'
  const channels = [
    {
      name: 'Messenger',
      asset: connection.pageId,
      credential: connection.pageCredentialConfigured,
      scope: 'pages_messaging',
    },
    {
      name: 'Instagram',
      asset: connection.instagramBusinessId,
      credential: connection.pageCredentialConfigured,
      scope: 'instagram_manage_messages',
    },
    {
      name: 'WhatsApp',
      asset: connection.whatsappPhoneNumberId,
      credential: connection.whatsappCredentialConfigured,
      scope: 'whatsapp_business_messaging',
    },
  ]
  return (
    <section
      className="meta-channel-readiness"
      aria-label={en ? 'Messaging channels' : 'Canales de mensajería'}
    >
      <h4>{en ? 'Configuration by channel' : 'Configuración por canal'}</h4>
      <p>
        {en
          ? 'Validate inbound, outbound and receipts for each asset before migrating its channel from GHL.'
          : 'Valida entrada, salida y recibos de cada activo antes de migrar su canal desde GHL.'}
      </p>
      {channels.map((channel) => {
        const permission = connection.grantedScopes.includes(channel.scope)
        const ready = Boolean(
          channel.asset && channel.credential && permission && connection.status === 'healthy',
        )
        return (
          <div className="meta-channel-row" key={channel.name}>
            <strong>{channel.name}</strong>
            <span translate="no">{channel.asset || '—'}</span>
            <span>
              {en ? 'Credential' : 'Credencial'}:{' '}
              {channel.credential
                ? en
                  ? 'configured'
                  : 'configurada'
                : en
                  ? 'missing'
                  : 'pendiente'}
            </span>
            <span>
              {en ? 'Permission' : 'Permiso'}: {permission ? '✓' : '—'}
            </span>
            <b>
              {ready
                ? en
                  ? 'Configured · validation pending'
                  : 'Configurado · por validar'
                : en
                  ? 'Incomplete'
                  : 'Incompleto'}
            </b>
          </div>
        )
      })}
    </section>
  )
}
