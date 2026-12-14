\set ON_ERROR_STOP on
DO $$ BEGIN
  IF current_database() <> 'bdc_os_perf' THEN
    RAISE EXCEPTION 'Meta performance seed only accepts bdc_os_perf';
  END IF;
END $$;

INSERT INTO public.meta_messaging_connections (tenant_id, facebook_page_id, granted_scopes, health_state)
SELECT public.perf_uuid('hgs-perf-dealer-' || n), 'perf-meta-page-' || n,
       ARRAY['pages_messaging']::text[], 'healthy'
FROM generate_series(1, 100) AS n
ON CONFLICT (tenant_id) DO UPDATE SET facebook_page_id = EXCLUDED.facebook_page_id;
