$ErrorActionPreference = 'Stop'
$tenantA = [guid]::NewGuid().ToString()
$tenantB = [guid]::NewGuid().ToString()
$compose = @('compose', '-f', 'perf/compose.yaml', 'exec', '-T')
$insert = "INSERT INTO public.tenants (dealer_id, ghl_location_id, dealer_name, timezone, policy_version, status) VALUES ('$tenantA', 'security-$tenantA', 'Security A', 'America/Bogota', 'security-local', 'active'), ('$tenantB', 'security-$tenantB', 'Security B', 'America/Bogota', 'security-local', 'active')"
$cleanup = "DELETE FROM public.tenants WHERE dealer_id IN ('$tenantA', '$tenantB')"

try {
  & docker @compose postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c $insert
  if ($LASTEXITCODE -ne 0) { throw 'Could not create isolated RLS tenants' }

  & docker @compose -e "SECURITY_TEST_TENANT_A=$tenantA" -e "SECURITY_TEST_TENANT_B=$tenantB" backend sh -lc 'export SECURITY_TEST_DATABASE_URL="$DATABASE_MIGRATION_URL" SECURITY_TEST_ROLE=bdc; node -r module-alias/register --test dist/modules/webhooks/security-validation.test.js'
  if ($LASTEXITCODE -ne 0) { throw 'RLS matrix failed' }
} finally {
  & docker @compose postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c $cleanup
  if ($LASTEXITCODE -ne 0) { throw 'Could not remove isolated RLS tenants' }
}
