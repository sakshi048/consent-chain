# Run AFTER both services are up. Creates the canonical local-demo login set.
# All account passwords here are demo-only; never reuse them outside localhost.
param([string]$AggregatorUrl="http://localhost:8082", [string]$BankUrl="http://localhost:8081")
function Post($url, $body) {
  try {
    Invoke-RestMethod -Method Post -Uri $url -ContentType "application/json" -Body ($body | ConvertTo-Json -Depth 5) | Out-Null
    "CREATED $($body.username)"
  } catch {
    $message = $_.ErrorDetails.Message
    if ($message -match "already exists|already registered|duplicate") {
      "EXISTS  $($body.username)"
      return
    }
    throw "Could not seed '$($body.username)' at $url. $message"
  }
}
$inst = @(
 @{institutionId="HDFC";username="hdfc.fip";password="REDACTED";role="FIP"},
 @{institutionId="SBI";username="sbi.fip";password="REDACTED";role="FIP"},
 @{institutionId="ICICI";username="icici.fip";password="REDACTED";role="FIP"},
 @{institutionId="BAJAJ";username="bajaj.fiu";password="REDACTED";role="FIU"})
foreach ($u in $inst) { Post "$BankUrl/auth/register" $u }

$aaUsers = @(
 @{username="aa.ramlal";name="Ramlal Patil";mobile="9876543210";panNumber="ABCPL1234D"},
 @{username="aa.anita";name="Anita Sharma";mobile="9876543211";panNumber="BXYPS5678E"},
 @{username="aa.vikram";name="Vikram Deshmukh";mobile="9876543212";panNumber="CQRTV9012F"})
foreach ($user in $aaUsers) {
  $body = @{username=$user.username;name=$user.name;email="$($user.username)@example.com";password="REDACTED";mobile=$user.mobile;panNumber=$user.panNumber}
  Post "$AggregatorUrl/aa/auth/register" $body
}
Write-Host "Demo identities are ready. See run-scripts/TEST_ACCOUNTS.md for their local-only passwords."
