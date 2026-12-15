$ErrorActionPreference = 'Stop'
$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path

foreach ($relativePath in @('.env', 'perf/.env')) {
  $target = Join-Path $projectRoot $relativePath
  if (-not (Test-Path -LiteralPath $target)) {
    Set-Content -LiteralPath $target -Value ''
  }
  $existing = Select-String -LiteralPath $target -Pattern '^HGS_REDIS_PASSWORD=(.*)$' | Select-Object -First 1
  if ($existing) {
    if (-not $existing.Matches[0].Groups[1].Value) { throw "$relativePath has an empty HGS_REDIS_PASSWORD" }
  } else {
    $secret = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32))
    Add-Content -LiteralPath $target -Value "HGS_REDIS_PASSWORD=$secret"
  }
  Write-Output "${relativePath}: Redis credential configured (file ignored by Git)"
}
