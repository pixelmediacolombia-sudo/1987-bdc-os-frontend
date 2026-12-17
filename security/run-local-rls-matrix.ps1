param(
  [string[]]$ComposeFiles = @('perf/compose.yaml'),
  [switch]$ImageNodeEntrypoint
)

$ErrorActionPreference = 'Stop'
$tenantA = [guid]::NewGuid().ToString()
$tenantB = [guid]::NewGuid().ToString()
$compose = @('compose')
foreach ($file in $ComposeFiles) { $compose += @('-f', $file) }
$insert = "INSERT INTO public.tenants (dealer_id, ghl_location_id, dealer_name, timezone, policy_version, status) VALUES ('$tenantA', 'security-$tenantA', 'Security A', 'America/Bogota', 'security-local', 'active'), ('$tenantB', 'security-$tenantB', 'Security B', 'America/Bogota', 'security-local', 'active')"
$cleanup = "DELETE FROM public.tenants WHERE dealer_id IN ('$tenantA', '$tenantB')"
$adminUrl = 'postgresql://bdc_local:bdc_local_only_not_for_production@postgres:5432/bdc_os_perf'

try {
  & docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c $insert
  if ($LASTEXITCODE -ne 0) { throw 'Could not create isolated RLS tenants' }

  $testArgs = @('run','--rm','--no-deps','-e',"SECURITY_TEST_TENANT_A=$tenantA",'-e',"SECURITY_TEST_TENANT_B=$tenantB",'-e',"SECURITY_TEST_DATABASE_URL=$adminUrl",'-e','SECURITY_TEST_ROLE=bdc','backend')
  if (!$ImageNodeEntrypoint) { $testArgs += 'node' }
  $testArgs += @('-r','module-alias/register','--test','dist/modules/webhooks/security-validation.test.js')
  & docker @compose @testArgs
  if ($LASTEXITCODE -ne 0) { throw 'RLS matrix failed' }
} finally {
  & docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c $cleanup
  if ($LASTEXITCODE -ne 0) { throw 'Could not remove isolated RLS tenants' }
}
