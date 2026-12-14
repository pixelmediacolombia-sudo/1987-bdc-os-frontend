# Restores a snapshot into a disposable database in the local Compose PostgreSQL.
# Optional image check starts disposable backends on that copy; active services stay untouched.
param([switch]$VerifyBackendRollback, [switch]$VerifyCandidateOnly, [string]$RollbackImageTag = '')
$ErrorActionPreference = 'Stop'

function Invoke-Postgres([string[]] $PgArgs) {
  $result = & docker compose exec -T postgres @PgArgs
  if ($LASTEXITCODE -ne 0) { throw "PostgreSQL command failed: $($PgArgs[0])" }
  return $result
}

function Invoke-Docker([string[]] $DockerArgs) {
  $result = & docker @DockerArgs
  if ($LASTEXITCODE -ne 0) { throw "Docker command failed: $($DockerArgs[0])" }
  return $result
}

$suffix = ([guid]::NewGuid().ToString('N')).Substring(0, 10)
$restoreDb = "hgs_qa_restore_$suffix"
if ($restoreDb -notmatch '^hgs_qa_restore_[a-f0-9]{10}$') { throw 'Invalid disposable database name.' }
$dumpPath = "/tmp/$restoreDb.dump"
$created = $false
$failure = $null
$redisName = "hgs_qa_redis_$suffix"
$backendName = "hgs_qa_backend_$suffix"
$redisStarted = $false
$backendStarted = $false
$activeImage = ''
$baselineImage = ''
$candidateImage = ''

try {
  if ($VerifyBackendRollback -or $VerifyCandidateOnly) {
    $activeImage = (Invoke-Docker -DockerArgs @('inspect', '--format', '{{.Image}}', 'hgs-crm-backend-local') | Select-Object -Last 1).Trim()
    $candidateImage = (Invoke-Docker -DockerArgs @('image', 'inspect', '--format', '{{.Id}}', '1987-bdc-os-backend:local') | Select-Object -Last 1).Trim()
    if ($VerifyBackendRollback) {
      $baselineRef = if ($RollbackImageTag) { $RollbackImageTag } else { $activeImage }
      $baselineImage = (Invoke-Docker -DockerArgs @('image', 'inspect', '--format', '{{.Id}}', $baselineRef) | Select-Object -Last 1).Trim()
      if ($baselineImage -eq $candidateImage) { throw 'Candidate and rollback images are identical; no transition to rehearse.' }
    }
    if ($activeImage -notmatch '^sha256:[a-f0-9]{64}$' -or $candidateImage -notmatch '^sha256:[a-f0-9]{64}$' -or ($VerifyBackendRollback -and $baselineImage -notmatch '^sha256:[a-f0-9]{64}$')) { throw 'Could not resolve exact backend images.' }
  }
  Invoke-Postgres -PgArgs @('pg_dump', '-U', 'bdc_local', '-d', 'bdc_os_local', '-Fc', '-f', $dumpPath) | Out-Null
  Invoke-Postgres -PgArgs @('createdb', '-U', 'bdc_local', $restoreDb) | Out-Null
  $created = $true
  Invoke-Postgres -PgArgs @('pg_restore', '-U', 'bdc_local', '-d', $restoreDb, '--exit-on-error', $dumpPath) | Out-Null

  $countsSql = "SELECT (SELECT count(*) FROM public.tenants),(SELECT count(*) FROM public.app_users),(SELECT count(*) FROM public.contacts),(SELECT count(*) FROM public.opportunities),(SELECT count(*) FROM public.appointments)"
  $source = (Invoke-Postgres -PgArgs @('psql', '-U', 'bdc_local', '-d', 'bdc_os_local', '-At', '-c', $countsSql) | Select-Object -Last 1).Trim()
  $restored = (Invoke-Postgres -PgArgs @('psql', '-U', 'bdc_local', '-d', $restoreDb, '-At', '-c', $countsSql) | Select-Object -Last 1).Trim()
  if ($source -ne $restored) { throw "Source and restored row counts differ: $source / $restored" }

  $rlsSql = "SELECT relrowsecurity AND relforcerowsecurity AND has_table_privilege('bdc','public.contacts','SELECT') FROM pg_class WHERE oid='public.contacts'::regclass"
  $rls = (Invoke-Postgres -PgArgs @('psql', '-U', 'bdc_local', '-d', $restoreDb, '-At', '-c', $rlsSql) | Select-Object -Last 1).Trim()
  if ($rls -ne 't') { throw 'Restored database lost contact RLS or runtime SELECT permission.' }

  $probe = (Invoke-Postgres -PgArgs @('psql', '-U', 'bdc_local', '-d', $restoreDb, '-v', 'ON_ERROR_STOP=1', '-At', '-c', 'BEGIN; CREATE TABLE public.qa_restore_probe (id integer); INSERT INTO public.qa_restore_probe VALUES (1); SELECT count(*) FROM public.qa_restore_probe; ROLLBACK;') | Select-String '^1$').Count
  if ($probe -ne 1) { throw 'The restored database failed its isolated write/read probe.' }

  Write-Output "Restore passed: row counts $restored; contact RLS and runtime grant present; write/read probe passed."

  if ($VerifyBackendRollback -or $VerifyCandidateOnly) {
    Invoke-Docker -DockerArgs @('run', '--rm', '-d', '--network', 'hgs-crm_default', '--name', $redisName, 'redis:7-alpine') | Out-Null
    $redisStarted = $true
    $images = if ($VerifyBackendRollback) { @($baselineImage, $candidateImage, $baselineImage) } else { @($candidateImage) }
    foreach ($image in $images) {
      $backendArgs = @(
        'run', '-d', '--network', 'hgs-crm_default', '--name', $backendName,
        '-e', 'NODE_ENV=development', '-e', 'PORT=3000',
        '-e', "DATABASE_URL=postgresql://bdc:bdc_runtime_local_only@postgres:5432/$restoreDb",
        '-e', "DATABASE_MIGRATION_URL=postgresql://bdc_local:bdc_local_only_not_for_production@postgres:5432/$restoreDb",
        '-e', "REDIS_URL=redis://${redisName}:6379",
        '-e', 'META_APP_SECRET=local-meta-app-secret-for-tests-only',
        '-e', 'META_WEBHOOK_VERIFY_TOKEN=local-meta-webhook-verify-token',
        '-e', 'ENCRYPTION_SECRET=local-only-placeholder-encryption-key-32-bytes-minimum',
        '-e', 'OAUTH_STATE_SECRET=local-only-placeholder-oauth-state-key-32-bytes-minimum',
        '-e', 'AUTOMATION_ENGINE_ENABLED=false',
        '-e', 'AUTOMATION_LOCAL_WEBHOOK_DELIVERY_ENABLED=false',
        '-e', 'AUTOMATION_MESSAGE_DELIVERY_ENABLED=false',
        '-e', 'APPOINTMENT_REMINDER_DISPATCH_ENABLED=false',
        '-e', 'SOFIA_ENABLED=false', '-e', 'CONVERSATIONAL_AI_ENABLED=false',
        $image
      )
      Invoke-Docker -DockerArgs $backendArgs | Out-Null
      $backendStarted = $true
      $healthy = $false
      for ($attempt = 0; $attempt -lt 30; $attempt++) {
        try { & docker exec $backendName node -e "fetch('http://127.0.0.1:3000/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>$null | Out-Null }
        catch { $global:LASTEXITCODE = 1 }
        if ($LASTEXITCODE -eq 0) { $healthy = $true; break }
        $running = (Invoke-Docker -DockerArgs @('inspect', '--format', '{{.State.Running}}', $backendName) | Select-Object -Last 1).Trim()
        if ($running -eq 'false') { break }
        Start-Sleep -Seconds 2
      }
      if (-not $healthy) {
        $logs = Invoke-Docker -DockerArgs @('logs', '--tail', '20', $backendName)
        Write-Warning "Disposable backend startup failed: $($logs | Select-Object -Last 6 | Out-String)"
        throw "Disposable backend image did not become healthy: $($image.Substring(0, 19))"
      }
      $databaseName = (Invoke-Docker -DockerArgs @('exec', $backendName, 'node', '-e', "process.stdout.write(new URL(process.env.DATABASE_URL).pathname.slice(1))") | Select-Object -Last 1).Trim()
      if ($databaseName -ne $restoreDb) { throw 'The disposable backend is not connected to the restored database.' }
      Write-Output "Disposable backend healthy: $($image.Substring(0, 19))"
      Invoke-Docker -DockerArgs @('rm', '-f', $backendName) | Out-Null
      $backendStarted = $false
    }
    $activeAfter = (Invoke-Docker -DockerArgs @('inspect', '--format', '{{.Image}}', 'hgs-crm-backend-local') | Select-Object -Last 1).Trim()
    if ($activeAfter -ne $activeImage) { throw 'The active backend image changed during the isolated rehearsal.' }
    if ($VerifyBackendRollback) { Write-Output "Isolated backend transition passed: baseline, candidate, baseline; active container unchanged. Baseline reference: $baselineRef" }
    else { Write-Output 'Isolated candidate startup passed; active container unchanged.' }
  }
} catch {
  $failure = $_
} finally {
  if ($backendStarted) {
    try { Invoke-Docker -DockerArgs @('rm', '-f', $backendName) | Out-Null }
    catch { if (-not $failure) { $failure = $_ } else { Write-Warning "Could not remove disposable backend: $_" } }
  }
  if ($redisStarted) {
    try { Invoke-Docker -DockerArgs @('stop', $redisName) | Out-Null }
    catch { if (-not $failure) { $failure = $_ } else { Write-Warning "Could not stop disposable Redis: $_" } }
  }
  try {
    if ($created) { Invoke-Postgres -PgArgs @('dropdb', '-U', 'bdc_local', '--if-exists', '--force', $restoreDb) | Out-Null }
  } catch {
    if (-not $failure) { $failure = $_ } else { Write-Warning "Could not drop ${restoreDb}: $_" }
  }
  try {
    Invoke-Postgres -PgArgs @('rm', '-f', '--', $dumpPath) | Out-Null
  } catch {
    if (-not $failure) { $failure = $_ } else { Write-Warning "Could not remove the temporary dump: $_" }
  }
}
if ($failure) { throw $failure }
