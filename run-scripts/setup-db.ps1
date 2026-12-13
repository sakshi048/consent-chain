# Resets only the local ConsentChain demo databases and reloads the canonical
# three-customer bank dataset. Run seed-users.ps1 after both services start.
# Example: .\setup-db.ps1 -MysqlPassword <local-mysql-password>
param(
  [string]$MysqlUser = "root",
  [Parameter(Mandatory = $true)][string]$MysqlPassword,
  [string]$RepoRoot = (Split-Path -Parent $PSScriptRoot),
  [string]$Mysql = "mysql",
  [string]$MysqlHost = "127.0.0.1",
  [int]$MysqlPort = 3306
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path -LiteralPath $RepoRoot).Path
$dbScripts = Join-Path $RepoRoot "docs\databaseScripts"
$confirm = Read-Host "This replaces local bank_service_db and aggregator_service_db, including their current records. Type RESET LOCAL DEMO to continue"
if ($confirm -cne "RESET LOCAL DEMO") {
  throw "Reset cancelled. No database was changed."
}

function Invoke-MySqlScript([string]$label, [string]$file) {
  if (-not (Test-Path -LiteralPath $file)) { throw "Missing SQL file: $file" }
  Write-Host $label
  Get-Content -LiteralPath $file -Raw | & $Mysql --host=$MysqlHost --port=$MysqlPort --protocol=TCP --user=$MysqlUser "--password=$MysqlPassword"
  if ($LASTEXITCODE -ne 0) { throw "Failed at: $label ($file)" }
}

Invoke-MySqlScript "1/3 remove old local demo databases and create aggregator database" (Join-Path $PSScriptRoot "01_create_databases.sql")
Invoke-MySqlScript "2/3 create bank-service schema" (Join-Path $dbScripts "bank_service_table_scheme.sql")
Invoke-MySqlScript "3/3 load canonical customers, accounts, rolling transactions, and loans" (Join-Path $dbScripts "bank_data_seed.sql")

Write-Host "Database reset complete. Aggregator tables are created by Spring JPA; the admin account is bootstrapped from .env."
Write-Host "After both services are healthy, run: .\run-scripts\seed-users.ps1"
