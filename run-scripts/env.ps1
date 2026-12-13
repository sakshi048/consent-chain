# Dot-source karo har service ke terminal me pehle:  . .\env.ps1
$env:SPRING_DATASOURCE_USERNAME="root"
$env:SPRING_DATASOURCE_PASSWORD="REDACTED"
$env:FIP_BASE_URL="http://localhost:8081"
$env:FIP_AA_API_KEY="REDACTED"        # aggregator ke liye
$env:BANK_AA_API_KEY="REDACTED"       # bank ke liye -- SAME value hona chahiye
$env:AA_AUTH_TOKEN_SECRET="REDACTED"
$env:INSTITUTION_AUTH_TOKEN_SECRET="REDACTED"
$env:BANK_SERVICE_AUTH_TOKEN="REDACTED"   # agar code dono side maange to same rakho
$env:AA_ADMIN_BOOTSTRAP_USERNAME="admin"
$env:AA_ADMIN_BOOTSTRAP_PASSWORD="REDACTED"
$env:BLOCKCHAIN_ENABLED="false"             # pehle false rakho; Besu chalane ke baad true
