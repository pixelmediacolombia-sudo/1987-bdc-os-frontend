param(
  [string[]]$ComposeFiles = @('perf/compose.yaml'),
  [switch]$UseImageTests,
  [switch]$ImageNodeEntrypoint,
  [bool]$IsolateAppServices = $true,
  [string]$LogPath = 'perf/results/backend-all-applicable-2026-12-17.log'
)

$ErrorActionPreference = 'Stop'
$compose = @('compose')
foreach ($file in $ComposeFiles) { $compose += @('-f', $file) }
$backendRoot = (Resolve-Path -LiteralPath '../1987-bdc-os-backend').Path
$distRoot = Join-Path $backendRoot 'dist'
$testFile = Join-Path $distRoot 'modules/automations/presentation/http/automation-workflows.local.e2e.test.js'
if (!(Test-Path -LiteralPath $testFile)) { throw 'Build the backend before running the full suite.' }
$files = @(Get-ChildItem -LiteralPath $distRoot -Recurse -Filter '*.test.js' | ForEach-Object {
  $_.FullName.Substring($backendRoot.Length + 1).Replace('\', '/')
} | Sort-Object)
if ($files.Count -lt 80) { throw "Expected the complete backend suite, found $($files.Count) test files." }

$tenantA = [guid]::NewGuid().ToString()
$tenantB = [guid]::NewGuid().ToString()
$adminUrl = 'postgresql://bdc_local:bdc_local_only_not_for_production@postgres:5432/bdc_os_perf'
$runtimeUrl = 'postgresql://bdc:bdc_runtime_local_only@postgres:5432/bdc_os_perf'
$insert = "INSERT INTO public.tenants (dealer_id,ghl_location_id,dealer_name,timezone,policy_version,status) VALUES ('$tenantA','security-$tenantA','Security A','America/Bogota','security-local','active'),('$tenantB','security-$tenantB','Security B','America/Bogota','security-local','active')"
$cleanup = "DELETE FROM public.tenants WHERE dealer_id IN ('$tenantA','$tenantB')"
$log = $LogPath
$runCode = 1
$servicesStopped = $false
try {
  if ($IsolateAppServices) {
    & docker @compose stop backend frontend | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not isolate local application services.' }
    $servicesStopped = $true
  }
  & docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c $insert | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Could not seed isolated RLS tenants.' }
  $arguments = @(
    $compose + @('run', '--rm', '--no-deps')
  )
  if (!$UseImageTests) {
    $arguments += @('-v', "${testFile}:/app/dist/modules/automations/presentation/http/automation-workflows.local.e2e.test.js:ro")
  }
  $arguments += @(
    '-e', "DATABASE_URL=$adminUrl", '-e', "DATABASE_MIGRATION_URL=$adminUrl", '-e', "RUNTIME_DATABASE_URL=$runtimeUrl",
    '-e', "SECURITY_TEST_DATABASE_URL=$adminUrl", '-e', 'SECURITY_TEST_ROLE=bdc',
    '-e', "SECURITY_TEST_TENANT_A=$tenantA", '-e', "SECURITY_TEST_TENANT_B=$tenantB",
    '-e', "LOCAL_WHATSAPP_DATABASE_URL=$adminUrl", '-e', 'RUN_REDIS_INTEGRATION_TESTS=true',
    '-e', 'APPOINTMENTS_E2E=1', '-e', 'CRM_REPLIES_E2E=1', '-e', 'OPPORTUNITIES_E2E=1',
    '-e', 'ADMIN_RLS_E2E=1', '-e', 'DEALER_POLICY_LOCAL_E2E=1', '-e', 'API_ACCESS_E2E=1',
    '-e', 'AUTOMATION_ENGINE_E2E=1', '-e', 'AUTOMATION_WORKFLOWS_E2E=1',
    '-e', 'CRM_INBOUND_WEBHOOK_E2E=1', '-e', 'META_OAUTH_LOCAL_E2E=1',
    '-e', 'META_LOCAL_E2E=true', '-e', 'CAPI_LOCAL_E2E=1',
    '-e', 'DASHBOARD_PENDING_E2E=1', '-e', 'REPORTS_E2E=1',
    'backend'
  )
  if (!$ImageNodeEntrypoint) { $arguments += 'node' }
  $arguments += @('--test-concurrency=1', '-r', 'module-alias/register', '--test')
  & docker @arguments @files *> $log
  $runCode = $LASTEXITCODE
} finally {
  try {
    & docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c $cleanup | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'Could not remove isolated RLS tenants.' }
  } finally {
    if ($servicesStopped) {
      & docker @compose up -d --no-build backend frontend | Out-Null
      if ($LASTEXITCODE -ne 0) { throw 'Could not restart local application services after the suite.' }
    }
  }
}
Get-Content -LiteralPath $log -Tail 22
exit $runCode
