param(
  [string[]]$ComposeFiles = @('perf/compose.yaml'),
  [string]$DumpPath = 'perf/results/hgs-crm-baseline-2026-12-17.dump',
  [int]$SettlingSeconds = 45
)

$ErrorActionPreference = 'Stop'
$expectedHash = '131C4E1FB48E930D0FA7F7874AB9A4033B6036068982C85F2BEC004BC6D7793D'
$actualHash = (Get-FileHash -LiteralPath $DumpPath -Algorithm SHA256).Hash
if ($actualHash -ne $expectedHash) { throw 'Synthetic baseline dump hash does not match.' }

$compose = @('compose')
foreach ($file in $ComposeFiles) { $compose += @('-f', $file) }
$containerId = (& docker @compose ps -q postgres).Trim()
if ($LASTEXITCODE -ne 0 -or !$containerId) { throw 'Local performance PostgreSQL is unavailable.' }
$container = & docker inspect $containerId | ConvertFrom-Json
if ($LASTEXITCODE -ne 0 -or $container[0].Config.Labels.'com.docker.compose.project' -ne 'hgs-crm-perf') {
  throw 'Refusing to restore outside the isolated hgs-crm-perf Compose project.'
}

& docker @compose stop backend frontend | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Could not stop local application services.' }
& docker cp $DumpPath "${containerId}:/tmp/hgs-crm-baseline.dump" | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Could not copy synthetic baseline dump.' }
& docker @compose exec -T postgres dropdb -U bdc_local --force bdc_os_perf
if ($LASTEXITCODE -ne 0) { throw 'Could not drop the isolated performance database.' }
& docker @compose exec -T postgres createdb -U bdc_local -O bdc_local bdc_os_perf
if ($LASTEXITCODE -ne 0) { throw 'Could not create the isolated performance database.' }
& docker @compose exec -T postgres pg_restore -U bdc_local --no-owner --no-acl -d bdc_os_perf /tmp/hgs-crm-baseline.dump
if ($LASTEXITCODE -ne 0) { throw 'Synthetic baseline restore failed; application services remain stopped.' }
# The frozen dump predates manager/advisor roles. Normalize only the 100 synthetic
# load users so authorization matrices and load scenarios remain comparable.
& docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c "ALTER TABLE public.user_tenant_memberships ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'advisor' CHECK (role IN ('manager', 'advisor'))"
if ($LASTEXITCODE -ne 0) { throw 'Could not migrate synthetic performance roles; application services remain stopped.' }
& docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c "UPDATE public.user_tenant_memberships AS m SET role='manager' FROM public.app_users AS u WHERE u.id=m.user_id AND u.email LIKE 'perf-user-%@example.test'"
if ($LASTEXITCODE -ne 0) { throw 'Could not normalize synthetic performance roles; application services remain stopped.' }
$managerCount = (& docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -Atc "SELECT count(*) FROM public.user_tenant_memberships m JOIN public.app_users u ON u.id=m.user_id WHERE u.email LIKE 'perf-user-%@example.test' AND m.role='manager'").Trim()
if ($LASTEXITCODE -ne 0 -or $managerCount -ne '100') { throw "Expected 100 synthetic managers after restore, found $managerCount" }
& docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c 'VACUUM (ANALYZE)'
if ($LASTEXITCODE -ne 0) { throw 'Synthetic baseline vacuum/analyze failed; application services remain stopped.' }
& docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -v ON_ERROR_STOP=1 -c 'CHECKPOINT'
if ($LASTEXITCODE -ne 0) { throw 'Synthetic baseline checkpoint failed; application services remain stopped.' }

$counts = (& docker @compose exec -T postgres psql -U bdc_local -d bdc_os_perf -Atc "SELECT (SELECT count(*) FROM public.tenants),(SELECT count(*) FROM public.contacts),(SELECT count(*) FROM public.automation_event_outbox),(SELECT count(*) FROM public.automation_webhook_deliveries WHERE status IN ('pending','processing'))").Trim()
if ($LASTEXITCODE -ne 0 -or $counts -ne '102|84967|116775|0') {
  throw "Synthetic baseline counts do not match: $counts"
}
& docker @compose up -d --no-build backend frontend | Out-Null
if ($LASTEXITCODE -ne 0) { throw 'Could not restart local application services.' }
if ($SettlingSeconds -gt 0) { Start-Sleep -Seconds $SettlingSeconds }
Write-Output "Baseline restored: $counts"
