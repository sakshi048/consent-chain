param([string]$RepoRoot = (Split-Path -Parent $PSScriptRoot))
$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path -LiteralPath $RepoRoot).Path
$TempLogs = Join-Path $env:TEMP "consentchain-demo"
New-Item -ItemType Directory -Force -Path $TempLogs | Out-Null

$envFile = Join-Path $RepoRoot ".env"
if (-not (Test-Path -LiteralPath $envFile)) {
    throw "Create $envFile from .env.example and fill local-only credentials first."
}
Get-Content -LiteralPath $envFile | ForEach-Object {
    $line = $_.Trim()
    if (-not $line -or $line.StartsWith("#")) { return }
    $separator = $line.IndexOf("=")
    if ($separator -lt 1) { return }
    $name = $line.Substring(0, $separator).Trim()
    $value = $line.Substring($separator + 1).Trim().Trim('"').Trim("'")
    [Environment]::SetEnvironmentVariable($name, $value, "Process")
}

$required = @("SPRING_DATASOURCE_USERNAME", "SPRING_DATASOURCE_PASSWORD", "AA_AUTH_TOKEN_SECRET",
    "INSTITUTION_AUTH_TOKEN_SECRET", "BANK_SERVICE_AUTH_TOKEN", "FIP_AA_API_KEY", "BANK_AA_API_KEY")
$missing = @($required | Where-Object { -not [Environment]::GetEnvironmentVariable($_, "Process") })
if ($missing.Count) { throw "Missing values in .env: $($missing -join ', ')" }

function Test-Port([int]$Port) {
    foreach ($address in @([System.Net.IPAddress]::Loopback, [System.Net.IPAddress]::IPv6Loopback)) {
        $client = $null
        try {
            $client = [System.Net.Sockets.TcpClient]::new($address.AddressFamily)
            $task = $client.ConnectAsync($address, $Port)
            if ($task.Wait(500) -and $client.Connected) { return $true }
        } catch { }
        finally { if ($client) { $client.Dispose() } }
    }
    return $false
}

if (-not (Test-Port 3306)) { throw "MySQL is not reachable on 3306. Start MySQL and initialize the demo databases before continuing." }

function Start-LoggedProcess([string]$Name, [string]$WorkingDirectory, [string]$Command) {
    $port = @{ bank = 8081; aggregator = 8082; frontend = 5174 }[$Name]
    if (Test-Port $port) { Write-Host "$Name already responds on $port"; return }
    $stdout = Join-Path $TempLogs "$Name.out.log"
    $stderr = Join-Path $TempLogs "$Name.err.log"
    $proc = Start-Process -FilePath $env:ComSpec -ArgumentList @("/c", $Command) -WorkingDirectory $WorkingDirectory `
        -WindowStyle Hidden -RedirectStandardOutput $stdout -RedirectStandardError $stderr -PassThru
    Write-Host "Started $Name (PID $($proc.Id)); logs: $stdout"
}

$aggregatorWrapper = Join-Path $RepoRoot "aggregator-service\mvnw.cmd"
if (-not (Test-Path -LiteralPath $aggregatorWrapper)) { throw "Missing Maven wrapper: $aggregatorWrapper" }
if (-not (Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw "Node.js/npm is required. Install Node.js, then reopen PowerShell." }
if (-not (Test-Path -LiteralPath (Join-Path $RepoRoot "frontend\node_modules"))) {
    throw "Frontend packages are not installed. Run 'npm install' in '$RepoRoot\frontend' first."
}

$env:SPRING_DATASOURCE_URL = "jdbc:mysql://localhost:3306/bank_service_db"
Start-LoggedProcess "bank" (Join-Path $RepoRoot "bank-service") '..\aggregator-service\mvnw.cmd -f pom.xml spring-boot:run'
$deadline = (Get-Date).AddSeconds(90)
while (-not (Test-Port 8081) -and (Get-Date) -lt $deadline) { Start-Sleep -Seconds 2 }
if (-not (Test-Port 8081)) {
    $details = (Get-Content -LiteralPath (Join-Path $TempLogs "bank.err.log") -Tail 30 -ErrorAction SilentlyContinue) -join [Environment]::NewLine
    throw "bank-service did not open 8081. Recent error log:`n$details"
}

$env:SPRING_DATASOURCE_URL = "jdbc:mysql://localhost:3306/aggregator_service_db"
# Give only the aggregator process access to the local signing and commitment keys.
$previousKey = $env:BLOCKCHAIN_PRIVATE_KEY
$previousHmac = $env:BLOCKCHAIN_AUDIT_HMAC_SECRET
try {
    if ($env:BLOCKCHAIN_ENABLED -eq "true") {
        . (Join-Path $PSScriptRoot 'ledger-env.ps1')
    }
    Start-LoggedProcess "aggregator" (Join-Path $RepoRoot "aggregator-service") '.\mvnw.cmd spring-boot:run'
} finally {
    $env:BLOCKCHAIN_PRIVATE_KEY = $previousKey
    $env:BLOCKCHAIN_AUDIT_HMAC_SECRET = $previousHmac
}
$deadline = (Get-Date).AddSeconds(120)
while (-not (Test-Port 8082) -and (Get-Date) -lt $deadline) { Start-Sleep -Seconds 2 }
if (-not (Test-Port 8082)) {
    $details = (Get-Content -LiteralPath (Join-Path $TempLogs "aggregator.err.log") -Tail 30 -ErrorAction SilentlyContinue) -join [Environment]::NewLine
    throw "aggregator-service did not open 8082. Recent error log:`n$details"
}

Start-LoggedProcess "frontend" (Join-Path $RepoRoot "frontend") 'npm.cmd run dev'
$deadline = (Get-Date).AddSeconds(60)
while (-not (Test-Port 5174) -and (Get-Date) -lt $deadline) { Start-Sleep -Seconds 2 }
if (-not (Test-Port 5174)) {
    $details = (Get-Content -LiteralPath (Join-Path $TempLogs "frontend.err.log") -Tail 30 -ErrorAction SilentlyContinue) -join [Environment]::NewLine
    throw "frontend did not open 5174. Recent error log:`n$details"
}

Write-Host "ConsentChain local services are listening: MySQL 3306, bank 8081, aggregator 8082, frontend 5174."
if ($env:BLOCKCHAIN_ENABLED -eq "true" -and -not (Test-Port 8545)) {
    Write-Warning "BLOCKCHAIN_ENABLED=true but Besu RPC 8545 is unavailable. Start the existing Besu network separately."
}
