# Starts two frontend images in a disposable container, without replacing the live service.
param([string]$PreviousImage = '1987-bdc-os-frontend:local-updated-20261207')
$ErrorActionPreference = 'Stop'

function Invoke-Docker([string[]] $DockerArgs) {
  $result = & docker @DockerArgs
  if ($LASTEXITCODE -ne 0) { throw "Docker command failed: $($DockerArgs[0])" }
  return $result
}

$suffix = ([guid]::NewGuid().ToString('N')).Substring(0, 10)
$containerName = "hgs_qa_frontend_$suffix"
$liveBefore = (Invoke-Docker -DockerArgs @('inspect', '--format', '{{.Image}}', 'hgs-crm-frontend-local') | Select-Object -Last 1).Trim()
$currentImage = (Invoke-Docker -DockerArgs @('image', 'inspect', '--format', '{{.Id}}', '1987-bdc-os-frontend:local') | Select-Object -Last 1).Trim()
$previousId = (Invoke-Docker -DockerArgs @('image', 'inspect', '--format', '{{.Id}}', $PreviousImage) | Select-Object -Last 1).Trim()
if ($liveBefore -ne $currentImage -or $previousId -eq $currentImage) { throw 'Frontend images are not a valid current/previous pair.' }

try {
  foreach ($image in @($currentImage, $previousId, $currentImage)) {
    Invoke-Docker -DockerArgs @('run', '-d', '--network', 'hgs-crm_default', '--name', $containerName, '-e', 'BACKEND_HOST=backend', $image) | Out-Null
    $healthy = $false
    for ($attempt = 0; $attempt -lt 20; $attempt++) {
      try { & docker exec $containerName wget -q --spider http://127.0.0.1/ 2>$null | Out-Null }
      catch { $global:LASTEXITCODE = 1 }
      if ($LASTEXITCODE -eq 0) { $healthy = $true; break }
      Start-Sleep -Seconds 1
    }
    if (-not $healthy) { throw "Disposable frontend did not serve HTTP 200: $($image.Substring(0, 19))" }
    Write-Output "Disposable frontend HTTP 200: $($image.Substring(0, 19))"
    Invoke-Docker -DockerArgs @('rm', '-f', $containerName) | Out-Null
  }
  $liveAfter = (Invoke-Docker -DockerArgs @('inspect', '--format', '{{.Image}}', 'hgs-crm-frontend-local') | Select-Object -Last 1).Trim()
  if ($liveAfter -ne $liveBefore) { throw 'The live frontend changed during the isolated rehearsal.' }
  Write-Output 'Isolated frontend image transition passed; live frontend unchanged.'
} finally {
  $leftover = & docker ps -a -q --filter "name=^${containerName}$"
  if ($leftover) { Invoke-Docker -DockerArgs @('rm', '-f', $containerName) | Out-Null }
}
