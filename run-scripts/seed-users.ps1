# Run AFTER both services are up. Creates the canonical local-demo login set.
# All account passwords here are demo-only; never reuse them outside localhost.
param([string]$AggregatorUrl="http://localhost:8082", [string]$BankUrl="http://localhost:8081")
. (Join-Path $PSScriptRoot 'env.ps1')
foreach ($setting in @('DEMO_FIP_HDFC_PASSWORD','DEMO_FIP_ICICI_PASSWORD','DEMO_FIP_SBI_PASSWORD','DEMO_FIU_PASSWORD','DEMO_AA_RAMLAL_PASSWORD','DEMO_AA_ANITA_PASSWORD','DEMO_AA_VIKRAM_PASSWORD')) {
  if (-not [Environment]::GetEnvironmentVariable($setting, 'Process')) { throw "Set $setting in your local .env first." }
}
function Invoke-JsonPost([string]$Uri, [hashtable]$Payload) {
  try {
    $json = ConvertTo-Json -InputObject $Payload -Depth 5
    $headers = @{}
    if ($Uri -eq "$BankUrl/auth/register") {
      if (-not ([uri]$Uri).IsLoopback) { throw "Institution seeding requires a loopback bank URL." }
      if (-not $env:BANK_SERVICE_AUTH_TOKEN) { throw "Load BANK_SERVICE_AUTH_TOKEN before seeding institutions." }
      $headers['X-Internal-Service-Token'] = $env:BANK_SERVICE_AUTH_TOKEN
    }
    Invoke-RestMethod -Method Post -Uri $Uri -ContentType "application/json" -Body $json -Headers $headers -MaximumRedirection 0 | Out-Null
    Write-Host "CREATED $($Payload.username)"
  } catch {
    $message = [string]$_.ErrorDetails.Message
    if (-not $message) { $message = $_.Exception.Message }
    if ($message -match "already exists|already registered|duplicate") {
      Write-Host "EXISTS  $($Payload.username)"
      return
    }
    throw "Could not seed '$($Payload.username)' at '$Uri'. $message"
  }
}
$inst = @(
 @{institutionId="HDFC";username="hdfc.fip";password=$env:DEMO_FIP_HDFC_PASSWORD;role="FIP"},
 @{institutionId="SBI";username="sbi.fip";password=$env:DEMO_FIP_SBI_PASSWORD;role="FIP"},
 @{institutionId="ICICI";username="icici.fip";password=$env:DEMO_FIP_ICICI_PASSWORD;role="FIP"},
 @{institutionId="BAJAJ";username="bajaj.fiu";password=$env:DEMO_FIU_PASSWORD;role="FIU"})
foreach ($institution in $inst) { Invoke-JsonPost "${BankUrl}/auth/register" $institution }

$aaUsers = @(
 @{username="aa.ramlal";name="Ramlal Patil";mobile="9876543210";panNumber="ABCPL1234D"},
 @{username="aa.anita";name="Anita Sharma";mobile="9876543211";panNumber="BXYPS5678E"},
 @{username="aa.vikram";name="Vikram Deshmukh";mobile="9876543212";panNumber="CQRTV9012F"})
foreach ($user in $aaUsers) {
  $body = @{username=$user.username;name=$user.name;email="$($user.username)@example.com";password=[Environment]::GetEnvironmentVariable("DEMO_AA_$($user.username.Split('.')[1].ToUpperInvariant())_PASSWORD", "Process");mobile=$user.mobile;panNumber=$user.panNumber}
  Invoke-JsonPost "${AggregatorUrl}/aa/auth/register" $body
}
Write-Host "Demo identities are ready. Use the passwords configured in your local .env."
