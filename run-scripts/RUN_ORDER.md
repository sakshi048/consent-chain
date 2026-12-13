# Fresh local demo setup (Windows PowerShell)

`setup-db.ps1` drops and recreates the two local demo databases. It deletes all current demo records in those databases, so it asks you to type `RESET LOCAL DEMO` before doing so. Do not point it at a shared or production MySQL server.

1. Start local MySQL on `127.0.0.1:3306` and make sure the `mysql` client is on PATH.
2. From the repository root, reset and load the canonical bank dataset:

   ```powershell
   .\run-scripts\setup-db.ps1 -MysqlPassword '<your-local-mysql-password>'
   ```

3. Copy `.env.example` to `.env`. Keep the local demo admin values from the example, and enter the same MySQL password used in step 2. Do not use demo passwords outside the local demo.
4. Start the bank, aggregator, and frontend with `run-scripts\start-local.ps1`, or start each service with the correct database URL:
   - bank-service: `jdbc:mysql://localhost:3306/bank_service_db`, port `8081`
   - aggregator-service: `jdbc:mysql://localhost:3306/aggregator_service_db`, port `8082`
   - frontend: port `5174`
5. After both backend health checks respond, seed the known demo identities:

   ```powershell
   .\run-scripts\seed-users.ps1
   ```

6. Use [TEST_ACCOUNTS.md](TEST_ACCOUNTS.md) for the local demo usernames and passwords. There are no pre-created consents or data requests after reset; create one in the Bajaj FIU portal to exercise the fresh workflow.

The reset script intentionally does not run `aggregator_data_seed.sql`: that file used to add a legacy expired consent and request. Aggregator tables are created from current JPA entities; demo accounts are created by the API seeder.
