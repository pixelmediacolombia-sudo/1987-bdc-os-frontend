param(
  [Parameter(Mandatory = $true)][string]$OutputPrefix,
  [int]$DurationSeconds = 190
)

$ErrorActionPreference = 'Stop'
$end = (Get-Date).AddSeconds($DurationSeconds)
$sample = 0
while ((Get-Date) -lt $end) {
  $timestamp = (Get-Date).ToUniversalTime().ToString('o')
  $stats = & docker stats --no-stream --format '{{.Name}}|{{.CPUPerc}}|{{.MemUsage}}|{{.NetIO}}|{{.BlockIO}}' hgs-crm-perf-backend-1 hgs-crm-perf-postgres-1
  foreach ($line in $stats) { Add-Content -LiteralPath "$OutputPrefix-docker.txt" -Value "$timestamp|$line" }
  if ($sample % 3 -eq 0) {
    $sql = "SELECT (SELECT count(*) FROM pg_stat_activity WHERE state='active' AND pid<>pg_backend_pid()), (SELECT count(*) FROM pg_stat_activity WHERE wait_event_type='Lock' AND pid<>pg_backend_pid()), (SELECT count(*) FROM public.automation_event_outbox WHERE status='pending'), (SELECT count(*) FROM public.automation_webhook_deliveries WHERE status='pending');"
    $state = & docker compose -f perf/compose.yaml exec -T postgres psql -U bdc_local -d bdc_os_perf -At -c $sql
    Add-Content -LiteralPath "$OutputPrefix-postgres.txt" -Value "$timestamp|$state"
  }
  $sample += 1
  Start-Sleep -Seconds 5
}
