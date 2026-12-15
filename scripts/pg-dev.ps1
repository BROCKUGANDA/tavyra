param([string]$Action = "start")
$ErrorActionPreference = "Stop"
$bin = "C:\Program Files\PostgreSQL\17\bin"
$base = Join-Path $PSScriptRoot "..\.pgdev"
$data = Join-Path $base "data"
$log = Join-Path $base "postgres.log"
if (-not (Test-Path $base)) { New-Item -ItemType Directory -Force $base | Out-Null }

if ($Action -eq "init") {
  if (Test-Path $data) { Write-Output "already initialised: $data"; exit 0 }
  & "$bin\initdb.exe" -D $data -U tavyra_admin --auth=trust -E UTF8
  if ($LASTEXITCODE -ne 0) { throw "initdb failed ($LASTEXITCODE)" }
  Add-Content -Path (Join-Path $data "postgresql.conf") -Value "`nport = 5433`nlisten_addresses = '127.0.0.1'"
  Write-Output "initdb done"
}
elseif ($Action -eq "start") {
  & "$bin\pg_ctl.exe" -D $data -l $log -w -t 60 start
  if ($LASTEXITCODE -ne 0) { throw "pg_ctl start failed ($LASTEXITCODE) - see $log" }
  & "$bin\psql.exe" -h 127.0.0.1 -p 5433 -U tavyra_admin -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE tavyra_dev" -c "CREATE DATABASE tavyra_test"
  Write-Output "postgres up on 127.0.0.1:5433 (tavyra_dev, tavyra_test)"
}
elseif ($Action -eq "stop") {
  & "$bin\pg_ctl.exe" -D $data -w -m fast stop
  Write-Output "postgres stopped"
}
