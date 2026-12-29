# Hosting the ConsentChain demo

**Using the prebuilt ZIP** — extract the archive in a new directory, open that directory in a terminal and skip to [First start](#first-start). The ZIP includes the JARs, web assets and deployment scripts. You need Python 3.10+, Docker Compose v2 or newer and a TLS proxy for hosting. Generate new credentials on the host. The optional local smoke test uses Node.js.

This stack is for fictional records and invited testers. It runs the production frontend, both Java services and one MySQL instance with separate schemas and logins. The optional Besu network is disabled. No public signup or real banking connection is needed. Use a dedicated host with Git, JDK 21, Maven, Node 22.18 or newer on the 22 line, Python 3.10+ and Docker Compose v2 or newer. Run commands from the repository root.

## Build the release

```sh
mvn -B -ntp -f bank-service/pom.xml package
mvn -B -ntp -f aggregator-service/pom.xml package
npm ci --prefix frontend
npm run lint --prefix frontend
npm test --prefix frontend
npm run build --prefix frontend
```

Verify that the tests passed and both service JARs and `frontend/dist` are present. The containers mount these outputs read-only. Do not build over a running release. The blockchain tools are separate and are not installed in these containers.

To package these outputs for another host, run `python3 deploy/package_demo.py`. The resulting `target/ConsentChain-demo.zip` excludes environment files and test logs.

## First start

Choose one origin. For local testing use `http://127.0.0.1:18080`. For hosting replace the example below with the public HTTPS origin, without a trailing slash. Generate the file once on the deployment host, in a shell without conflicting environment variables. Compose gives shell variables precedence. Keep `deploy/.env` private and backed up with restricted permissions. It contains generated credentials and is ignored by Git.

```sh
python3 deploy/generate_env.py https://demo.example.org
docker compose --env-file deploy/.env -p consentchain -f deploy/compose.yaml config --quiet
docker compose --env-file deploy/.env -p consentchain -f deploy/compose.yaml up -d --wait --wait-timeout 300
docker compose --env-file deploy/.env -p consentchain -f deploy/compose.yaml ps
```

The default port is bound to loopback. For public access, point DNS at the host, allow incoming 80 and 443 only for the HTTPS proxy, install Caddy on the same host and set `DOMAIN` in the Caddy service environment to the hostname alone. Use [Caddyfile](Caddyfile) as a site on that server. Restrict access to your intended audience. Validate HTTPS, the certificate, customer login, callback and report revocation on that exact domain before sharing. Never publish database, backend, management or ledger ports. Nginx routes the public browser endpoints, limits login traffic, suppresses sensitive query strings in access logs and falls back to the SPA for navigation.

The browser opens `PUBLIC_ORIGIN/bank/authorization/start`. The only allowed callback is `PUBLIC_ORIGIN/aa/bank-callback`. Service calls use private Docker DNS. After changing the public origin, recreate both services and start a new bank link.

## Fictional credentials

The first start creates these users. Passwords are in the generated file. Only give a tester the roles they need. Keep the admin password private.

| Portal | Institution | Username | Password variable |
| --- | --- | --- | --- |
| Customer | | aa.ramlal | DEMO_CUSTOMER_PASSWORD |
| Bank sign-in during linking | | ramlal.patil | DEMO_BANK_PASSWORD |
| Provider | HDFC or SBI | hdfc.fip or sbi.fip | DEMO_FIP_PASSWORD |
| Lender | BAJAJ | bajaj.fiu | DEMO_FIU_PASSWORD |
| Administrator | | admin | AA_ADMIN_BOOTSTRAP_PASSWORD |

The hosted demo uses a shared fictional customer. Do not enter real identity information or sensitive financial details. Use separate disposable installations for independent audiences. Changing the bootstrap file alone does not rotate existing database or login passwords.

## Disposable verification

On a **fresh local test installation only**, use a different Compose project and a new file under the ignored target directory. These commands create a fictional link, restart the test services during the bank flow and verify replay rejection. Run once per fresh test volume. The CI job runs the same check.

```sh
mkdir -p target
python3 deploy/generate_env.py http://127.0.0.1:18764 --output target/verify.env
export COMPOSE_FILE=deploy/compose.yaml COMPOSE_PROJECT_NAME=consentchain_verify
docker compose --env-file target/verify.env up -d --wait --wait-timeout 300
node --env-file=target/verify.env deploy/smoke.mjs --disposable --restart
docker compose --env-file target/verify.env down
unset COMPOSE_FILE COMPOSE_PROJECT_NAME
```

## Data and upgrades

Use a fresh dedicated volume. The MySQL initialization script only runs on first startup. The prod profile uses versioned Flyway SQL, refuses automatic baselining, disables Flyway clean and validates mappings at startup. Never mount an existing non-versioned database without first reviewing its schema and testing a migration on a restored copy. Keep released migrations immutable. Add new versioned migrations per service.

Before an upgrade, make a verified backup of both schemas, credentials and the previous release. Run migrations on a restored copy. Stop the application before exchanging the mounted binaries, then recreate the containers. If verification fails, restore the matching schema snapshot and prior binaries before reopening traffic. Ordinary `docker compose down` preserves data. Never use volume removal on a persistent installation.

The hosted demo has no payment processing, real bank integration or regulatory approval. Before any real financial use, independently review identity proofing, consent enforcement, incident response, partner delivery reconciliation, privacy controls and recovery testing.
