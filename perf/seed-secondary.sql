\set ON_ERROR_STOP on

-- Run only against the isolated performance database, after perf/seed.sql.
DO $$ BEGIN
  IF current_database() <> 'bdc_os_perf' THEN
    RAISE EXCEPTION 'Secondary performance seed only accepts bdc_os_perf';
  END IF;
END $$;

INSERT INTO public.opportunities
  (id, tenant_id, contact_id, title, contact_name, amount_cents, currency_code, stage, created_by_user_id)
SELECT public.perf_uuid('hgs-perf-opportunity-' || n || '-' || k),
       public.perf_uuid('hgs-perf-dealer-' || n),
       public.perf_uuid('hgs-perf-contact-' || n || '-' || k),
       'Performance opportunity ' || n || ' ' || k,
       'Performance Contact ' || n || ' ' || k,
       10000000 + k * 100000, 'COP',
       CASE WHEN k % 3 = 0 THEN 'working' ELSE 'new' END,
       public.perf_uuid('hgs-perf-user-' || n)
FROM generate_series(1, 100) AS n
CROSS JOIN generate_series(1, 20) AS k
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.appointments
  (id, tenant_id, contact_id, opportunity_id, assigned_user_id, title, starts_at, ends_at, status, created_by_user_id)
SELECT public.perf_uuid('hgs-perf-appointment-' || n || '-' || k),
       public.perf_uuid('hgs-perf-dealer-' || n),
       public.perf_uuid('hgs-perf-contact-' || n || '-' || k),
       public.perf_uuid('hgs-perf-opportunity-' || n || '-' || k),
       public.perf_uuid('hgs-perf-user-' || n),
       'Performance appointment ' || n || ' ' || k,
       date_trunc('day', now()) + (k + 1) * interval '1 day' + interval '15 hours',
       date_trunc('day', now()) + (k + 1) * interval '1 day' + interval '16 hours',
       'scheduled', public.perf_uuid('hgs-perf-user-' || n)
FROM generate_series(1, 100) AS n
CROSS JOIN generate_series(1, 10) AS k
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.crm_tasks
  (id, tenant_id, contact_id, source_entity_type, source_entity_id, title, status, assigned_user_id, due_at, created_by_user_id)
SELECT public.perf_uuid('hgs-perf-task-' || n || '-' || k),
       public.perf_uuid('hgs-perf-dealer-' || n),
       public.perf_uuid('hgs-perf-contact-' || n || '-' || k),
       'contact', public.perf_uuid('hgs-perf-contact-' || n || '-' || k),
       'Performance task ' || n || ' ' || k,
       CASE WHEN k % 4 = 0 THEN 'completed' ELSE 'open' END,
       public.perf_uuid('hgs-perf-user-' || n),
       now() + (k + 1) * interval '1 day',
       public.perf_uuid('hgs-perf-user-' || n)
FROM generate_series(1, 100) AS n
CROSS JOIN generate_series(1, 20) AS k
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.appointment_availability
  (tenant_id, weekday, is_available, opens_at, closes_at)
SELECT public.perf_uuid('hgs-perf-dealer-' || n), d, true, '09:00'::time, '18:00'::time
FROM generate_series(1, 100) AS n
CROSS JOIN generate_series(0, 6) AS d
ON CONFLICT (tenant_id, weekday) DO UPDATE
  SET is_available = true, opens_at = '09:00'::time, closes_at = '18:00'::time;
