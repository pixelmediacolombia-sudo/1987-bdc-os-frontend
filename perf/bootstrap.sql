CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.tenants (
  dealer_id UUID PRIMARY KEY,
  ghl_location_id TEXT NOT NULL UNIQUE,
  timezone TEXT NOT NULL DEFAULT 'America/Bogota',
  policy_version TEXT NOT NULL DEFAULT 'default_v1',
  status TEXT NOT NULL DEFAULT 'active'
);

CREATE TABLE IF NOT EXISTS public.contacts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(dealer_id) ON DELETE CASCADE,
  ghl_contact_id TEXT NOT NULL,
  display_name TEXT,
  phone TEXT,
  email TEXT,
  preferred_language TEXT NOT NULL DEFAULT 'unknown',
  consent_state TEXT NOT NULL DEFAULT 'unknown',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT contacts_tenant_ghl_uq UNIQUE (tenant_id, ghl_contact_id)
);

CREATE TABLE IF NOT EXISTS public.conversations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(dealer_id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
  ghl_conversation_id TEXT,
  channel TEXT NOT NULL,
  owner TEXT,
  state TEXT NOT NULL DEFAULT 'open',
  last_activity TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS conversations_tenant_ghl_uq
  ON public.conversations (tenant_id, ghl_conversation_id)
  WHERE ghl_conversation_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id UUID NOT NULL REFERENCES public.tenants(dealer_id) ON DELETE CASCADE,
  conversation_id UUID NOT NULL REFERENCES public.conversations(id) ON DELETE CASCADE,
  external_id TEXT,
  direction TEXT NOT NULL,
  sender_type TEXT NOT NULL,
  content TEXT NOT NULL,
  semantic_hash TEXT,
  status TEXT NOT NULL DEFAULT 'received',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.tenant_location_routes (
  ghl_location_id TEXT PRIMARY KEY,
  dealer_id UUID NOT NULL UNIQUE REFERENCES public.tenants(dealer_id) ON DELETE CASCADE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.sync_tenant_location_route()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  INSERT INTO public.tenant_location_routes (ghl_location_id, dealer_id)
  VALUES (NEW.ghl_location_id, NEW.dealer_id)
  ON CONFLICT (ghl_location_id) DO UPDATE SET dealer_id = EXCLUDED.dealer_id, updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tenants_sync_location_route ON public.tenants;
CREATE TRIGGER tenants_sync_location_route
AFTER INSERT OR UPDATE OF ghl_location_id ON public.tenants
FOR EACH ROW EXECUTE FUNCTION public.sync_tenant_location_route();

CREATE OR REPLACE FUNCTION public.resolve_ghl_tenant_id(p_location_id TEXT)
RETURNS UUID LANGUAGE SQL STABLE SECURITY DEFINER SET search_path = pg_catalog, public AS $$
  SELECT dealer_id FROM public.tenant_location_routes WHERE ghl_location_id = p_location_id LIMIT 1;
$$;
