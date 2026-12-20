# Dot-source in the aggregator launcher. Never print the signing material.
& {
    $keys = Join-Path (Split-Path -Parent $PSScriptRoot) 'blockchain\.env.local'
    if (Test-Path -LiteralPath $keys -PathType Leaf) {
        foreach ($line in Get-Content -LiteralPath $keys -Encoding UTF8) {
            if ($line.Trim() -match '^(BLOCKCHAIN_PRIVATE_KEY|BLOCKCHAIN_AUDIT_HMAC_SECRET)=(.+)$') {
                $keyName = $Matches[1]
                $keyValue = $Matches[2].Trim().Trim('"').Trim("'")
                [Environment]::SetEnvironmentVariable($keyName, $keyValue, 'Process')
            }
        }
    }
    if ($env:BLOCKCHAIN_PRIVATE_KEY -notmatch '^(0x)?[a-fA-F0-9]{64}$' -or
        $env:BLOCKCHAIN_AUDIT_HMAC_SECRET.Length -lt 32 -or
        $env:BLOCKCHAIN_CONTRACT_ADDRESS -notmatch '^0x[a-fA-F0-9]{40}$') {
        throw 'Check the registry address in .env and the two private settings in blockchain/.env.local.'
    }
}
