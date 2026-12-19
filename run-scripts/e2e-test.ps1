# End-to-end API test. Needs: both services running, bank seeds loaded, seed-users.ps1 run,
# admin bootstrapped. UNTESTED against a live backend: if a step fails, send me the output line.
param([string]$Aa="http://localhost:8082", [string]$Bank="http://localhost:8081")
. (Join-Path $PSScriptRoot 'env.ps1')
foreach ($setting in @('AA_ADMIN_BOOTSTRAP_PASSWORD','DEMO_AA_ANITA_PASSWORD','DEMO_AA_VIKRAM_PASSWORD','DEMO_BANK_ANITA_PASSWORD','DEMO_FIP_HDFC_PASSWORD','DEMO_FIU_PASSWORD')) {
  if (-not [Environment]::GetEnvironmentVariable($setting, 'Process')) { throw "Set $setting in your local .env first." }
}
$script:pass=0; $script:fail=0
function Ok($name,$cond,$extra="") { if($cond){$script:pass++;"PASS  $name"}else{$script:fail++;"FAIL  $name $extra"} }
function Req($method,$url,$body=$null,$token=$null) {
  $h=@{}; if($token){$h["Authorization"]="Bearer $token"}
  try {
    $p=@{Method=$method;Uri=$url;Headers=$h;ContentType="application/json"}
    if($body){$p.Body=($body|ConvertTo-Json -Depth 6)}
    $r=Invoke-RestMethod @p; return @{code=200;data=$r}
  } catch { $c=0; if($_.Exception.Response){$c=[int]$_.Exception.Response.StatusCode}
    return @{code=$c;data=$_.ErrorDetails.Message} }
}
$from=(Get-Date).AddMonths(-6).ToString("yyyy-MM-dd"); $to=(Get-Date).ToString("yyyy-MM-dd")
$rid="REQ-T"+(Get-Date -Format "MMddHHmmss")

# --- logins
$adm=Req Post "$Aa/aa/auth/login" @{username="admin";password=$env:AA_ADMIN_BOOTSTRAP_PASSWORD}
Ok "admin login" ($adm.code -eq 200 -and $adm.data.role -eq "ADMIN") $adm.data
$fiu=Req Post "$Bank/auth/login" @{institutionId="BAJAJ";username="bajaj.fiu";password=$env:DEMO_FIU_PASSWORD}
Ok "FIU login" ($fiu.code -eq 200 -and $fiu.data.role -eq "FIU")
$fip=Req Post "$Bank/auth/login" @{institutionId="HDFC";username="hdfc.fip";password=$env:DEMO_FIP_HDFC_PASSWORD}
Ok "FIP login" ($fip.code -eq 200 -and $fip.data.role -eq "FIP")
$usr=Req Post "$Aa/aa/auth/login" @{username="aa.anita";password=$env:DEMO_AA_ANITA_PASSWORD}
Ok "AA user login" ($usr.code -eq 200 -and $usr.data.role -eq "USER")
$bad=Req Post "$Bank/auth/login" @{institutionId="BAJAJ";username="bajaj.fiu";password="wrong"}
Ok "wrong password rejected" ($bad.code -eq 401)
$A=$adm.data.accessToken; $F=$fiu.data.accessToken; $P=$fip.data.accessToken; $U=$usr.data.accessToken; $uid=$usr.data.userId

# --- access control
Ok "no token -> 401"            ((Req Get "$Aa/aa/admin/users").code -eq 401)
Ok "USER on admin -> 403"       ((Req Get "$Aa/aa/admin/users" $null $U).code -eq 403)
Ok "FIU on admin -> 403"        ((Req Get "$Aa/aa/admin/users" $null $F).code -eq 403)
Ok "admin sees users"           ((Req Get "$Aa/aa/admin/users" $null $A).code -eq 200)

# --- link account (Anita -> HDFC AC1000234568)
$link=Req Post "$Aa/aa/accounts/link" @{userId=$uid;username="anita.sharma";password=$env:DEMO_BANK_ANITA_PASSWORD} $U
Ok "link step 1 (verify)" ($link.code -eq 200) $link.data
if($link.code -eq 200 -and -not $link.data.linked -and $link.data.accounts){
  $link=Req Post "$Aa/aa/accounts/link" @{userId=$uid;username="anita.sharma";password=$env:DEMO_BANK_ANITA_PASSWORD;bankAccountId=$link.data.accounts[0].bankAccountId} $U }
Ok "account linked" ($link.code -eq 200 -and $link.data.linked) $link.data
Ok "wrong bank password rejected" ((Req Post "$Aa/aa/accounts/link" @{userId=$uid;username="anita.sharma";password="nope"} $U).code -ne 200)

# --- FIU creates data request for Anita's PAN
$dr=Req Post "$Aa/aa/data-requests" @{requestId=$rid;customerPan="BXYPS5678E";purpose="Loan Application";dataScopes=@("ACCOUNT","TRANSACTIONS","LOANS");fromDate=$from;toDate=$to} $F
Ok "FIU creates data request" ($dr.code -eq 201 -or $dr.code -eq 200) $dr.data
Ok "duplicate requestId rejected" ((Req Post "$Aa/aa/data-requests" @{requestId=$rid;customerPan="BXYPS5678E";purpose="x";dataScopes=@("ACCOUNT");fromDate=$from;toDate=$to} $F).code -eq 400)
Ok "FIU with unknown PAN rejected" ((Req Post "$Aa/aa/data-requests" @{requestId="$rid-x";customerPan="ZZZZZ9999Z";purpose="x";dataScopes=@("ACCOUNT");fromDate=$from;toDate=$to} $F).code -eq 400)

# --- consent: create, approve
$cons=Req Post "$Aa/aa/consents" @{requestId=$rid;fiuId="BAJAJ";purpose="Loan Application";dataScopes=@("ACCOUNT","TRANSACTIONS","LOANS");fromDate=$from;toDate=$to} $U
Ok "user creates consent (PENDING)" ($cons.code -eq 201 -and $cons.data.status -eq "PENDING") $cons.data
$cid=$cons.data.consentId
Ok "FIU cannot approve consent" ((Req Put "$Aa/aa/consents/$cid/approve" $null $F).code -ne 200)
$ap=Req Put "$Aa/aa/consents/$cid/approve" $null $U
Ok "user approves consent (ACTIVE)" ($ap.code -eq 200 -and $ap.data.status -eq "ACTIVE") $ap.data
Ok "approve twice rejected" ((Req Put "$Aa/aa/consents/$cid/approve" $null $U).code -eq 400)

# --- execute data fetch
$ex=Req Post "$Aa/aa/data-requests/$rid/execute?accountNumber=AC1000234568" $null $U
Ok "execute returns data" ($ex.code -eq 200) $ex.data
Ok "other user cannot execute" ((Req Post "$Aa/aa/data-requests/$rid/execute?accountNumber=AC1000234568" $null (Req Post "$Aa/aa/auth/login" @{username="aa.vikram";password=$env:DEMO_AA_VIKRAM_PASSWORD}).data.accessToken).code -ne 200)

# --- audit + admin views
Ok "admin consents list"   ((Req Get "$Aa/aa/admin/consents" $null $A).code -eq 200)
Ok "admin audit logs"      ((Req Get "$Aa/aa/admin/audit-logs" $null $A).code -eq 200)
$bc=Req Get "$Aa/aa/consents/$cid/blockchain-audit" $null $U
Ok "blockchain-audit endpoint responds" ($bc.code -eq 200) "(needs BLOCKCHAIN_ENABLED=true for events; empty list is fine when false)"

# --- reject + revoke flows
$rid2="$rid-B"
Req Post "$Aa/aa/data-requests" @{requestId=$rid2;customerPan="BXYPS5678E";purpose="KYC";dataScopes=@("ACCOUNT");fromDate=$from;toDate=$to} $F | Out-Null
$c2=Req Post "$Aa/aa/consents" @{requestId=$rid2;fiuId="BAJAJ";purpose="KYC";dataScopes=@("ACCOUNT");fromDate=$from;toDate=$to} $U
$rj=Req Put "$Aa/aa/consents/$($c2.data.consentId)/reject" $null $U
Ok "user rejects consent" ($rj.code -eq 200 -and $rj.data.status -eq "REJECTED") $rj.data
$rv=Req Put "$Aa/aa/consents/$cid/revoke" $null $U
Ok "user revokes ACTIVE consent" ($rv.code -eq 200 -and $rv.data.status -eq "REVOKED") $rv.data
$ex2=Req Post "$Aa/aa/data-requests/$rid/execute?accountNumber=AC1000234568" $null $U
Ok "execute after revoke is blocked" ($ex2.code -ne 200)

"`n$($script:pass) passed, $($script:fail) failed"
