# Creates new local ConsentChain demo databases and loads the canonical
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

$mysqlCommand = Get-Command $Mysql -ErrorAction SilentlyContinue
if ($mysqlCommand) {
  $Mysql = $mysqlCommand.Source
} elseif (-not (Test-Path -LiteralPath $Mysql -PathType Leaf)) {
  throw "MySQL is reachable, but mysql.exe was not found on PATH. Re-run with -Mysql '<full path to mysql.exe>', for example -Mysql 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe'."
}

# Validate all seed inputs before the destructive confirmation.
$bankUsers = @("ramlal","anita","vikram")
$localPasswords = @{}
foreach ($line in Get-Content -LiteralPath (Join-Path $RepoRoot '.env') -Encoding UTF8) {
  if ($line.Trim() -match '^DEMO_BANK_(RAMLAL|ANITA|VIKRAM)_PASSWORD=(.*)$') {
    $localPasswords[$Matches[1]] = $Matches[2].Trim().Trim('"').Trim("'")
  }
}
foreach ($name in $bankUsers) {
  if (-not $localPasswords[$name]) { throw "Missing net-banking password for $name in .env" }
}
$report = Get-ChildItem -Path (Join-Path $RepoRoot 'bank-service\target\surefire-reports\TEST-*.xml') | Select-Object -First 1
if (-not $report) { throw 'First run mvn.cmd -f bank-service/pom.xml test to make the Spring bcrypt library available.' }
[xml]$xml = Get-Content -Raw -LiteralPath $report.FullName
$cp = $xml.SelectSingleNode("//property[@name='java.class.path']").GetAttribute('value')
$jars = ($cp.Split(';') | Where-Object { $_ -match '(spring-security-crypto|spring-jcl)-[^\\]+\.jar$' }) -join ';'
$OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$hashes = @($bankUsers | ForEach-Object { $localPasswords[$_] } | & java '-Dfile.encoding=UTF-8' -cp $jars (Join-Path $PSScriptRoot 'LocalPasswords.java'))
if ($LASTEXITCODE -or $hashes.Count -ne 3) { throw 'Cannot prepare local demo hashes.' }
$seedPrefix = ''
for ($i=0; $i -lt 3; $i++) {
  if ($hashes[$i] -notmatch '^\$2[aby]\$\d\d\$[./a-zA-Z0-9]{53}$') { throw 'Invalid seed hash.' }
  $seedPrefix += "SET @cc_$($bankUsers[$i])_hash = '$($hashes[$i])';" + [Environment]::NewLine
}

if ($MysqlHost -notin @('127.0.0.1','localhost','::1')) { throw "Demo setup requires a local server." }
$previousPassword = $env:MYSQL_PWD
try {
  $env:MYSQL_PWD = $MysqlPassword
  $existing = & $Mysql --host=$MysqlHost --port=$MysqlPort --protocol=TCP --user=$MysqlUser --batch --skip-column-names --execute="SELECT COUNT(*) FROM information_schema.schemata WHERE schema_name IN ('bank_service_db','aggregator_service_db')"
  if ($LASTEXITCODE -or $existing -ne '0') { throw "Use a fresh local MySQL instance. No existing database will be reset." }
} finally { $env:MYSQL_PWD = $previousPassword }

function Invoke-MySqlScript([string]$label, [string]$file) {
  if (-not (Test-Path -LiteralPath $file)) { throw "Missing SQL file: $file" }
  Write-Host $label
  $sql = Get-Content -LiteralPath $file -Raw -Encoding UTF8
  if ([IO.Path]::GetFileName($file) -eq 'bank_data_seed.sql') { $sql = $seedPrefix + $sql }
  $previousPassword = $env:MYSQL_PWD
  try {
    $env:MYSQL_PWD = $MysqlPassword
    $sql | & $Mysql --host=$MysqlHost --port=$MysqlPort --protocol=TCP --user=$MysqlUser
  } finally { $env:MYSQL_PWD = $previousPassword }
  if ($LASTEXITCODE -ne 0) { throw "Failed at: $label ($file)" }
}

Invoke-MySqlScript "1/3 create a fresh aggregator database" (Join-Path $PSScriptRoot "01_create_databases.sql")
Invoke-MySqlScript "2/3 create bank-service schema" (Join-Path $dbScripts "bank_service_table_scheme.sql")
Invoke-MySqlScript "3/3 load canonical customers, accounts, rolling transactions, and loans" (Join-Path $dbScripts "bank_data_seed.sql")

Write-Host "Database setup complete. Aggregator tables are created by Spring JPA; the admin account is bootstrapped from .env."
Write-Host "After both services are healthy, run: .\run-scripts\seed-users.ps1"
