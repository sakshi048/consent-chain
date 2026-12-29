#!/usr/bin/env bash
set -euo pipefail
cd /app
umask 077
for key in PUBLIC_ORIGIN AA_DB_URL AA_DB_USER AA_DB_PASSWORD BANK_DB_URL BANK_DB_USER BANK_DB_PASSWORD \
    AA_AUTH_TOKEN_SECRET INSTITUTION_AUTH_TOKEN_SECRET BANK_SERVICE_AUTH_TOKEN PARTNER_KEY \
    DEMO_CUSTOMER_PASSWORD AA_ADMIN_BOOTSTRAP_PASSWORD DEMO_BANK_PASSWORD DEMO_FIP_PASSWORD DEMO_FIU_PASSWORD; do
    [[ -n "${!key:-}" ]] || { echo "Missing $key" >&2; exit 1; }
done
PUBLIC_ORIGIN=${PUBLIC_ORIGIN%/}
port=${PORT:-10000}
[[ "$port" =~ ^[0-9]+$ ]] || exit 1
[[ "$AA_DB_URL" != "$BANK_DB_URL" ]] || { echo "Use two distinct MySQL databases" >&2; exit 1; }
if [[ "$PUBLIC_ORIGIN" =~ ^http://127\.0\.0\.1:[0-9]+$ && -z "${RENDER:-}" ]]; then
    tls=REQUIRED
else
    [[ "$PUBLIC_ORIGIN" =~ ^https://[a-zA-Z0-9.-]+$ ]] || { echo "Set PUBLIC_ORIGIN to your Vercel HTTPS origin" >&2; exit 1; }
    tls=VERIFY_IDENTITY
fi
for url in "$AA_DB_URL" "$BANK_DB_URL"; do
    [[ "$url" =~ ^jdbc:mysql://[a-zA-Z0-9.-]+:[0-9]+/[a-zA-Z0-9_-]+$ ]] || {
        echo "Expected jdbc:mysql://HOST:PORT/DATABASE without credentials or query parameters" >&2; exit 1;
    }
done
export SPRING_PROFILES_ACTIVE=prod,demo BLOCKCHAIN_ENABLED=false
export SPRING_DATASOURCE_HIKARI_MAXIMUM_POOL_SIZE=3 SPRING_DATASOURCE_HIKARI_MINIMUM_IDLE=0
export SPRING_DATASOURCE_HIKARI_IDLE_TIMEOUT=60000 SPRING_DATASOURCE_HIKARI_MAX_LIFETIME=600000
export SERVER_ADDRESS=127.0.0.1 SERVER_TOMCAT_THREADS_MAX=10 SERVER_TOMCAT_THREADS_MIN_SPARE=1
export FRONTEND_BASE_URL="$PUBLIC_ORIGIN" BANK_PUBLIC_URL="$PUBLIC_ORIGIN"
export BANK_AUTH_REDIRECT_URI="$PUBLIC_ORIGIN/aa/bank-callback"
export FIP_BASE_URL=http://127.0.0.1:8081 FIU_BASE_URL=http://127.0.0.1:8081
export BANK_AA_API_KEY="$PARTNER_KEY" FIP_AA_API_KEY="$PARTNER_KEY" AA_ADMIN_BOOTSTRAP_USERNAME=admin
jvm=(-XX:ActiveProcessorCount=1 -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xms24m -Xmx100m
     -Xss512k -XX:ReservedCodeCacheSize=24m -XX:MaxDirectMemorySize=12m -Djava.awt.headless=true)
start_service() {
    export SPRING_DATASOURCE_URL="$2?sslMode=$tls&connectionTimeZone=UTC"
    export SPRING_DATASOURCE_USERNAME="$3" SPRING_DATASOURCE_PASSWORD="$4"
    unset AA_DB_PASSWORD BANK_DB_PASSWORD PARTNER_KEY
    if [[ "$1" == bank ]]; then
        unset AA_AUTH_TOKEN_SECRET AA_ADMIN_BOOTSTRAP_PASSWORD DEMO_CUSTOMER_PASSWORD
    else
        unset DEMO_FIP_PASSWORD DEMO_FIU_PASSWORD DEMO_BANK_PASSWORD
    fi
    exec java "${jvm[@]}" -jar "$1.jar"
}

pids=()
shutdown() {
    trap - EXIT INT TERM
    kill "${pids[@]}" 2>/dev/null || true
    wait || true
}
trap shutdown EXIT
trap 'exit 0' INT TERM
start_service bank "$BANK_DB_URL" "$BANK_DB_USER" "$BANK_DB_PASSWORD" &
pids+=("$!")
start_service aggregator "$AA_DB_URL" "$AA_DB_USER" "$AA_DB_PASSWORD" &
pids+=("$!")

# Reuse the Compose browser allowlist. Both Java ports stay on loopback.
{
    cat <<'NGINX'
pid /tmp/nginx.pid;
error_log /dev/stderr warn;
worker_processes 1;
events { worker_connections 128; }
http {
    client_body_temp_path /tmp/body;
    proxy_temp_path /tmp/proxy;
    fastcgi_temp_path /tmp/fastcgi;
    uwsgi_temp_path /tmp/uwsgi;
    scgi_temp_path /tmp/scgi;
NGINX
    sed -e "s/listen 8080;/listen $port;/" \
        -e 's|http://aggregator:8082|http://127.0.0.1:8082|' \
        -e 's|http://bank:8081|http://127.0.0.1:8081|' \
        -e '/resolver 127\.0\.0\.11/d' \
        -e 's|access_log /var/log/nginx/access.log safe;|access_log off;|' \
        -e '/location \/assets\//d' \
        -e 's|location / { try_files .*|location / { return 404; }|' gateway.conf
    echo '}'
} > /tmp/nginx.conf
nginx -t -c /tmp/nginx.conf
until wget -T 4 -qO /dev/null http://127.0.0.1:8081/actuator/health &&
      wget -T 4 -qO /dev/null http://127.0.0.1:8082/actuator/health; do
    for pid in "${pids[@]}"; do
        kill -0 "$pid" 2>/dev/null || { echo "Java startup failed" >&2; exit 1; }
    done
    sleep 2
done
env -i PATH="$PATH" nginx -c /tmp/nginx.conf -g 'daemon off;' &
pids+=("$!")
wait -n
exit 1
