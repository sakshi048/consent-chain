# Windows PowerShell. Usage:
#   .\setup-db.ps1 -MysqlPassword yourpass -RepoRoot C:\path\to\consent-chain [-Mysql "C:\...\mysql.exe"]
param([string]$MysqlUser="root",[Parameter(Mandatory=$true)][string]$MysqlPassword,[Parameter(Mandatory=$true)][string]$RepoRoot,[string]$Mysql="mysql")
$db="$RepoRoot\docs\databaseScripts"
function Run($label,$file){
  Write-Host $label
  Get-Content $file -Raw | & $Mysql -u $MysqlUser "-p$MysqlPassword"
  if($LASTEXITCODE -ne 0){ Write-Host "FAILED at: $label ($file)" -ForegroundColor Red; exit 1 }
}
Run "1/4 drop old DBs, create aggregator DB" "$PSScriptRoot\01_create_databases.sql"
Run "2/4 bank tables"                          "$db\bank_service_table_scheme.sql"
Run "3/4 bank seed"                            "$db\bank_data_seed.sql"
Run "4/4 extra test data"                      "$PSScriptRoot\02_bank_test_data_extra.sql"
Write-Host "DONE. Aggregator tables Spring Boot start hone par khud banenge (aggregator seed SQL OLD hai, use mat chala)." -ForegroundColor Green
