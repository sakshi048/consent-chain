"""Disposable loopback fixture. Uses compiled classes and classpaths from both Maven test runs."""
import re, json, tempfile, os, sys, secrets, socket, subprocess, time
import xml.etree.ElementTree as ET
from pathlib import Path
from demo_fixture import build_demo

portfolio = sys.argv[1:] == ["--disposable", "--portfolio"]
offline = portfolio or sys.argv[1:] == ["--disposable", "--offline"]
live_audit = sys.argv[1:] == ["--disposable", "--live-audit"]
if not offline and not live_audit and sys.argv[1:] != ["--disposable"]:
    sys.exit("Run from the repository root with --disposable after both Maven test suites")
work=Path(tempfile.mkdtemp(prefix="cc-research-",dir=Path("aggregator-service/target").resolve()))
print("Test log folder",work,flush=True)
work.mkdir(exist_ok=True)
bank="http://127.0.0.1:18081"
aa="http://127.0.0.1:18082"
pw="Cc!9"+secrets.token_hex(8)
key=secrets.token_hex(32)
runtime={k:v for k,v in os.environ.items() if k.upper() in {
    "SYSTEMROOT","WINDIR","COMSPEC","PATH","PATHEXT","TEMP","TMP","USERPROFILE","LOCALAPPDATA",
    "APPDATA","PROGRAMFILES","PROGRAMFILES(X86)","JAVA_HOME","TEST_UI","HOMEDRIVE","HOMEPATH"
}}
if live_audit:
    # Use the local signer only with the private Besu endpoint. Keep the archived measurements intact.
    def settings(path):
        return dict(line.split("=", 1) for line in Path(path).read_text(encoding="utf-8-sig").splitlines()
                    if "=" in line and not line.startswith("#"))
    local_config = settings(".env")
    if (local_config.get("BLOCKCHAIN_ENABLED") != "true" or local_config.get("BLOCKCHAIN_CHAIN_ID") != "1337"
            or local_config.get("BLOCKCHAIN_RPC_URL") != "http://127.0.0.1:8545"):
        sys.exit("Live audit requires the local Besu demo on 127.0.0.1:8545, chain 1337")
    registry = local_config["BLOCKCHAIN_CONTRACT_ADDRESS"]
    writer_key = settings("blockchain/.env.local")["BLOCKCHAIN_PRIVATE_KEY"]
    if not re.fullmatch(r"0x[0-9a-fA-F]{40}", registry):
        sys.exit("Check the local registry address")
elif not offline:
    registry = json.loads(Path("tests/results/qbft.json").read_text())["address"]
    writer_key = os.environ["DEPLOYER_PRIVATE_KEY"]
env=dict(runtime, TEST_ADMIN="operator",TEST_PAN="ABCDE7788G",TEST_BANK_USER="demouser",TEST_PASSWORD=pw,AA_TEST_URL=aa,BANK_TEST_URL=bank,
    AA_ADMIN_BOOTSTRAP_USERNAME="operator",AA_ADMIN_BOOTSTRAP_PASSWORD=pw,AA_ADMIN_BOOTSTRAP_EMAIL="operator@example.invalid",
    INSTITUTION_AUTH_TOKEN_SECRET=secrets.token_hex(40),AA_AUTH_TOKEN_SECRET=secrets.token_hex(40),
    BANK_SERVICE_AUTH_TOKEN=secrets.token_hex(40),BANK_AA_API_KEY=key,FIP_AA_API_KEY=key,
    FIP_BASE_URL=bank,FIU_BASE_URL=bank,FIP_CONNECTORS="",FIU_CONNECTORS="",BLOCKCHAIN_ENABLED=str(not offline).lower(),TEST_BESU=str(not offline).lower(),TEST_FINAL=str(offline).lower(),BLOCKCHAIN_RPC_URL="http://127.0.0.1:8545",
    BLOCKCHAIN_CONTRACT_ADDRESS="" if offline else registry,
    BLOCKCHAIN_PRIVATE_KEY="" if offline else writer_key,BLOCKCHAIN_AUDIT_HMAC_SECRET=secrets.token_hex(40),
    BLOCKCHAIN_CHAIN_ID="1337",BLOCKCHAIN_POLL_DELAY_MS="1200",
    BANK_AUTH_REDIRECT_URI="http://localhost:5174/aa/bank-callback",FRONTEND_BASE_URL="http://localhost:5174",
    SPRING_DATASOURCE_USERNAME="sa",SPRING_DATASOURCE_PASSWORD="",PARTNER_READ_TIMEOUT_MS="60000")
if portfolio:
    env.update(TEST_ADMIN="admin", AA_ADMIN_BOOTSTRAP_USERNAME="admin", TEST_PORTFOLIO="true")
elif offline:
    Path("tests/validation").mkdir(exist_ok=True)
procs=[]
def start(role,port,main):
    with socket.socket() as s:s.bind(('127.0.0.1',port))
    xml=next(Path(role+'-service/target/surefire-reports').glob('TEST-*.xml'))
    cp=ET.parse(xml).find(".//property[@name='java.class.path']").get("value")
    if "h2-" not in cp or "target" not in cp:
        raise RuntimeError("Run Maven tests with H2 before starting the fixture")
    args=work/(role+'.args')
    args.write_text('-cp "'+cp.replace(chr(92),'/')+'"')
    jargs=['java','-Xmx200m','-XX:+UseSerialGC','-XX:TieredStopAtLevel=1','@'+str(args),main,
            '--server.address=127.0.0.1','--server.port='+str(port),'--spring.datasource.driver-class-name=org.h2.Driver',
            '--spring.datasource.url=jdbc:h2:mem:'+role+';DB_CLOSE_DELAY=-1','--spring.jpa.hibernate.ddl-auto=create-drop',
            '--spring.jpa.show-sql=false','--spring.jpa.database-platform=org.hibernate.dialect.H2Dialect']
    if role=="bank":
        if portfolio:
            # Only the four bank seed INSERTs run here. Never accept an external database URL.
            seed = Path("docs/databaseScripts/bank_data_seed.sql").read_text(encoding="utf-8")
            data = seed.split("USE bank_service_db;", 1)[1]
            # Use the same ephemeral login as the other in-memory fixtures.
            data, count = re.subn(r"@cc_(?:ramlal|anita|vikram)_hash", "'"+pw+"'", data)
            if count != 3:
                raise ValueError("Expected three synthetic bank logins")
        else:
            data = build_demo(pw) if offline else "INSERT INTO customers(id,pan_number,name,mobile_number,netbanking_username,netbanking_password) VALUES(1,'ABCDE7788G','Demo Test','9000000000','demouser','"+pw+"');\nINSERT INTO accounts(customer_id,bank_name,account_number,ifsc,balance) VALUES(1,'HDFC','1112223344','HDFC0001234',1000);"
        (work/'demo.sql').write_text(data, encoding="utf-8")
        jargs+=['--spring.sql.init.mode=always','--spring.sql.init.data-locations=file:./demo.sql','--spring.jpa.defer-datasource-initialization=true']
    local = env.copy()
    local.pop("DEPLOYER_PRIVATE_KEY",None)
    if role == "bank":
        for keyname in list(local):
            if keyname.startswith(("BLOCKCHAIN_", "AA_ADMIN_", "AA_AUTH_")):local.pop(keyname)
    p=subprocess.Popen(jargs,env=local,cwd=work,stdout=open(work/(role+'.log'),'w'),stderr=subprocess.STDOUT)
    procs.append(p)
    for i in range(900):
        if p.poll()!=None:raise Exception('startup failed '+role)
        try:
            with socket.create_connection(('127.0.0.1',port),timeout=1):break
        except OSError:time.sleep(1)
    else:raise Exception('startup timed out')
    print(role,'ready',flush=True)
try:
    start('bank',18081,'com.consentchain.bankservice.BankServiceApplication')
    start('aggregator',18082,'com.consentchain.aggregatorservice.AggregatorServiceApplication')
    public={k:v for k,v in env.items() if not k.startswith(("BLOCKCHAIN_","AA_AUTH_","INSTITUTION_AUTH_","DEPLOYER_"))}
    script = ["tests/portfolio.mjs", "--disposable"] if portfolio else ["tests/role-journey.mjs","--disposable","--measure"]
    if live_audit:
        # The journey writes tests/results/journey.json relative to its own working directory.
        result_dir = work / "tests/results"
        result_dir.mkdir(parents=True)
        script = [str(Path("tests/role-journey.mjs").resolve()), "--disposable"]
        print("Live proof report", result_dir / "journey.json", flush=True)
    sys.exit(subprocess.run(["node", *script],env=public,check=False,cwd=work if live_audit else None).returncode)
finally:
    for p in procs:
        if p.poll() is None:
            p.terminate()
            p.wait(timeout=30)
    (work/'demo.sql').unlink(missing_ok=True)
