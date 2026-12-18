param(
  [Parameter(Mandatory = $true)]
  [string[]]$Summaries
)

$ErrorActionPreference = 'Stop'
if ($Summaries.Count -lt 2) { throw 'Provide at least two independent 35 req/s, 180 s k6 summaries.' }
if (($Summaries | Sort-Object -Unique).Count -ne $Summaries.Count) { throw 'Each summary must be a distinct run.' }

$requiredRoutes = @(
  'dashboard', 'contacts-search', 'contacts-write', 'conversations', 'opportunities',
  'tasks', 'appointments', 'reports', 'admin-dealers', 'admin-users', 'admin-audit',
  'api-token-contacts', 'inbound-webhook', 'meta-webhook'
)
$requiredMetrics = @('http_req_failed', 'dropped_iterations', 'checks') +
  @($requiredRoutes | ForEach-Object { "http_req_duration{route:$_}" })
$failed = @()

foreach ($path in $Summaries) {
  $summary = Get-Content -LiteralPath $path -Raw | ConvertFrom-Json
  $metrics = $summary.metrics
  if (!$metrics) { $failed += "${path}: missing k6 metrics"; continue }
  # k6 can schedule 6300 or 6301 timed iterations at the 180 s boundary;
  # setup adds 100 requests. Dropped iterations and route checks remain strict.
  if (!$metrics -or !$metrics.http_reqs -or $metrics.http_reqs.count -lt 6400 -or $metrics.http_reqs.count -gt 6401) {
    $failed += "${path}: expected 6400-6401 requests for the fixed workload"
  }
  foreach ($name in $requiredMetrics) {
    $metric = $metrics.PSObject.Properties[$name].Value
    if (!$metric -or !$metric.thresholds) {
      $failed += "${path}: missing acceptance threshold for $name"
      continue
    }
    foreach ($threshold in $metric.thresholds.PSObject.Properties) {
      # k6 summary-export marks a crossed threshold as true.
      if ($threshold.Value -ne $false) { $failed += "${path}: $name crossed $($threshold.Name)" }
    }
  }
  if ($metrics.http_req_failed.passes -ne 0) { $failed += "${path}: HTTP failures" }
  if ($metrics.dropped_iterations.count -ne 0) { $failed += "${path}: dropped iterations" }
  if ($metrics.checks.fails -ne 0) { $failed += "${path}: failed checks" }
}

if ($failed.Count) { throw ($failed -join [Environment]::NewLine) }
Write-Output "Repeatability gate passed: $($Summaries.Count) independent runs. Verify queues are drained before promotion."
