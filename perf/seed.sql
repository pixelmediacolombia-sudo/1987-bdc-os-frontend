\set ON_ERROR_STOP on

-- Solo ejecutar en bdc_os_perf. Variables: -v first=1 -v last=10 -v contacts=200.
DO $$ BEGIN
  IF current_database() <> 'bdc_os_perf' THEN
    RAISE EXCEPTION 'La semilla de rendimiento solo admite bdc_os_perf';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.perf_uuid(value text)
RETURNS uuid LANGUAGE SQL IMMUTABLE AS $$
  SELECT overlay(overlay(md5(value) placing '4' from 13 for 1) placing '8' from 17 for 1)::uuid;
$$;

INSERT INTO public.app_users (id, email, display_name, account_type, status)
VALUES (public.perf_uuid('hgs-perf-admin'), 'perf-admin@example.test', 'Performance Admin', 'admin', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.app_sessions (user_id, token_hash, expires_at)
VALUES (public.perf_uuid('hgs-perf-admin'), encode(digest('hgs-perf-admin-session', 'sha256'), 'hex'), now() + interval '1 day')
ON CONFLICT (token_hash) DO UPDATE SET expires_at = EXCLUDED.expires_at;

INSERT INTO public.tenants (dealer_id, ghl_location_id, dealer_name, timezone, policy_version, status)
SELECT public.perf_uuid('hgs-perf-dealer-' || n),
       'hgs-perf-location-' || n,
       'Performance Dealer ' || lpad(n::text, 3, '0'),
       'America/Bogota', 'perf-local', 'active'
FROM generate_series(:first, :last) AS n
ON CONFLICT (dealer_id) DO NOTHING;

INSERT INTO public.dealer_profile_settings (tenant_id)
SELECT public.perf_uuid('hgs-perf-dealer-' || n) FROM generate_series(:first, :last) AS n
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO public.app_users (id, email, display_name, account_type, status)
SELECT public.perf_uuid('hgs-perf-user-' || n),
       'perf-user-' || n || '@example.test',
       'Performance User ' || n, 'user', 'active'
FROM generate_series(:first, :last) AS n
ON CONFLICT (id) DO NOTHING;

-- Synthetic performance users exercise manager-only tokens, settings and workflows.
INSERT INTO public.user_tenant_memberships (user_id, tenant_id, role)
SELECT public.perf_uuid('hgs-perf-user-' || n), public.perf_uuid('hgs-perf-dealer-' || n), 'manager'
FROM generate_series(:first, :last) AS n
ON CONFLICT (user_id, tenant_id) DO UPDATE SET role = EXCLUDED.role;

INSERT INTO public.app_sessions (user_id, token_hash, expires_at)
SELECT public.perf_uuid('hgs-perf-user-' || n),
       encode(digest('hgs-perf-user-session-' || n, 'sha256'), 'hex'),
       now() + interval '1 day'
FROM generate_series(:first, :last) AS n
ON CONFLICT (token_hash) DO UPDATE SET expires_at = EXCLUDED.expires_at;

INSERT INTO public.dealer_api_access_tokens
  (user_id, tenant_id, name, token_hash, token_prefix, scopes, expires_at)
SELECT public.perf_uuid('hgs-perf-user-' || n),
       public.perf_uuid('hgs-perf-dealer-' || n),
       'Performance token ' || n,
       encode(digest('hgs_perf_token_' || lpad(n::text, 40, '0'), 'sha256'), 'hex'),
       'hgs_perf_tok', ARRAY['contacts:read']::text[], now() + interval '1 day'
FROM generate_series(:first, :last) AS n
ON CONFLICT (token_hash) DO NOTHING;

INSERT INTO public.contacts
  (id, tenant_id, provider_contact_id, display_name, phone, preferred_language, consent_state, created_at, updated_at)
SELECT public.perf_uuid('hgs-perf-contact-' || n || '-' || c),
       public.perf_uuid('hgs-perf-dealer-' || n),
       'perf:' || n || ':' || c,
       'Performance Contact ' || n || ' ' || c,
       '+1555' || lpad(n::text, 3, '0') || lpad(c::text, 4, '0'),
       'es', 'unknown',
       now() - (c % 90) * interval '1 day',
       now() - (c % 30) * interval '1 day'
FROM generate_series(:first, :last) AS n
CROSS JOIN generate_series(1, :contacts) AS c
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.conversations
  (id, tenant_id, contact_id, provider_conversation_id, channel, state, last_activity, read_at)
SELECT public.perf_uuid('hgs-perf-conversation-' || n || '-' || c),
       public.perf_uuid('hgs-perf-dealer-' || n),
       public.perf_uuid('hgs-perf-contact-' || n || '-' || c),
       'perf:' || n || ':' || c,
       CASE WHEN c % 3 = 0 THEN 'whatsapp' ELSE 'messenger' END,
       'open', now() - (c % 30) * interval '1 day',
       CASE WHEN c % 4 = 0 THEN NULL ELSE now() END
FROM generate_series(:first, :last) AS n
CROSS JOIN generate_series(1, :contacts) AS c
WHERE c % 5 = 0
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.messages
  (id, tenant_id, conversation_id, direction, sender_type, content, status, created_at)
SELECT public.perf_uuid('hgs-perf-message-' || n || '-' || c),
       public.perf_uuid('hgs-perf-dealer-' || n),
       public.perf_uuid('hgs-perf-conversation-' || n || '-' || c),
       'inbound', 'contact', 'Performance message ' || n || ' ' || c,
       'received', now() - (c % 30) * interval '1 day'
FROM generate_series(:first, :last) AS n
CROSS JOIN generate_series(1, :contacts) AS c
WHERE c % 5 = 0
ON CONFLICT (id) DO NOTHING;
