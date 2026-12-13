# Run AFTER both services are up. Safe to re-run (duplicates just report "already exists").
param([string]$Aa="http://localhost:8082", [string]$Bank="http://localhost:8081")
function Post($url, $body) {
  try { Invoke-RestMethod -Method Post -Uri $url -ContentType "application/json" -Body ($body | ConvertTo-Json) | Out-Null; "OK   $url $($body.username)" }
  catch { $m = $_.ErrorDetails.Message; "SKIP $url $($body.username) -> $m" }
}
$inst = @(
 @{institutionId="HDFC";username="hdfc.fip";password="REDACTED";role="FIP"},
 @{institutionId="SBI";username="sbi.fip";password="REDACTED";role="FIP"},
 @{institutionId="ICICI";username="icici.fip";password="REDACTED";role="FIP"},
 @{institutionId="BAJAJ";username="bajaj.fiu";password="REDACTED";role="FIU"},
 @{institutionId="CREDITCO";username="creditco.fiu";password="REDACTED";role="FIU"})
foreach ($u in $inst) { Post "$Bank/auth/register" $u }

$aa = @(
 @("aa.ramlal","Ramlal Patil","9876543210","ABCPL1234D"),
 @("aa.anita","Anita Sharma","9876543211","BXYPS5678E"),
 @("aa.vikram","Vikram Deshmukh","9876543212","CQRTV9012F"),
 @("aa.priya","Priya Nair","9876543213","DKLMN4567P"),
 @("aa.rahul","Rahul Verma","9876543214","EFGHJ8901Q"),
 @("aa.meera","Meera Iyer","9876543215","PQRST1234R"))
foreach ($a in $aa) {
  Post "$Aa/aa/auth/register" @{username=$a[0];name=$a[1];email="$($a[0])@example.com";password="REDACTED";mobile=$a[2];panNumber=$a[3]}
}
