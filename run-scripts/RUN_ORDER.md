# Run order (Windows)
1. MySQL chalu rakho. `.\setup-db.ps1 -MysqlPassword <pwd> -RepoRoot <repo>`
2. Bank service (port 8081):
   `. .\env.ps1; $env:SPRING_DATASOURCE_URL="jdbc:mysql://localhost:3306/bank_service_db"; cd bank-service; .\mvnw spring-boot:run`
3. Aggregator (port 8082):
   `. .\env.ps1; $env:SPRING_DATASOURCE_URL="jdbc:mysql://localhost:3306/aggregator_service_db"; cd aggregator-service; mvn spring-boot:run`
4. Frontends: `frontend` (old combined), `frontend-admin` (5174), `frontend-customer` (5175): `npm ci && npm run dev`
5. Blockchain (optional): `blockchain/besu/start-besu.ps1`, deploy contract, phir BLOCKCHAIN_ENABLED=true + contract address/private key/HMAC secret.
