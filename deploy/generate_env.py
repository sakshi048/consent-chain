"""Create fresh Compose secrets. Never overwrite secrets for an existing deployment."""
import argparse
import os
import re
import secrets
from pathlib import Path
from urllib.parse import urlparse

parser = argparse.ArgumentParser()
parser.add_argument("origin", help="HTTPS origin without a path or trailing slash")
parser.add_argument("--output", type=Path, default=Path("deploy/.env"))
args = parser.parse_args()
origin = urlparse(args.origin)
local = re.fullmatch(r"http://127\.0\.0\.1:[0-9]{4,5}", args.origin)
if not local and not re.fullmatch(r"https://[a-zA-Z0-9.-]+", args.origin):
    parser.error("Use https://your.domain or http://127.0.0.1:PORT")
values = {"PUBLIC_ORIGIN": args.origin, "GATEWAY_PORT": origin.port or 18080}
for key in ("MYSQL_ROOT_PASSWORD AA_DB_PASSWORD BANK_DB_PASSWORD AA_AUTH_TOKEN_SECRET "
            "INSTITUTION_AUTH_TOKEN_SECRET BANK_SERVICE_AUTH_TOKEN PARTNER_KEY "
            "AA_ADMIN_BOOTSTRAP_PASSWORD DEMO_CUSTOMER_PASSWORD DEMO_BANK_PASSWORD "
            "DEMO_FIP_PASSWORD DEMO_FIU_PASSWORD").split():
    values[key] = secrets.token_hex(32)
with open(os.open(args.output, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w") as out:
    for name, value in values.items():
        print(f"{name}={value}", file=out)
print(f"Created {args.output}. Keep this file private and backed up.")
