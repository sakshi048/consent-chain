# Dot-source for local development. Keep credentials only in the ignored root .env.
& {
    $envPath = Join-Path (Split-Path -Parent $PSScriptRoot) '.env'
    if (-not (Test-Path -LiteralPath $envPath -PathType Leaf)) {
        throw 'Create .env from .env.example and configure local credentials first.'
    }
    Get-Content -LiteralPath $envPath -Encoding UTF8 | ForEach-Object {
        if ($_.Trim() -match '^((?:DEMO_|SPRING_DATASOURCE_|FIP_|FIU_|BANK_|AA_|INSTITUTION_|BLOCKCHAIN_|PARTNER_|VERIFIED_|DEFAULT_FIP_|FRONTEND_)[A-Z0-9_]+)\s*=(.*)$') {
            $key = $Matches[1]
            $value = $Matches[2].Trim().Trim('"').Trim("'")
            [Environment]::SetEnvironmentVariable($key, $value, 'Process')
        }
    }
}
