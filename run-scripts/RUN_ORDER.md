# Fresh local demo setup (Windows PowerShell)

`setup-db.ps1` drops and recreates the two local demo databases. It deletes all current demo records in those databases, so it asks you to type `RESET LOCAL DEMO` before doing so. Do not point it at a shared or production MySQL server.

1. Start local MySQL on `127.0.0.1:3306`. The MySQL server and `mysql.exe` command-line client are separate; if `mysql` is not on PATH, locate `mysql.exe` and pass its full path with `-Mysql` in step 2. A common install location is `C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe`.
2. For a new setup, copy `.env.example` to `.env`. Generate separate random values for the two token secrets and the bank service token. Set both service API keys to a fourth shared random value. Use at least 32 random bytes per value and keep them private. Choose local role passwords as described in [the account guide](TEST_ACCOUNTS.md), and enter the same MySQL password used below. Do not use demo passwords outside the local demo. Run the bank tests once to prepare Spring bcrypt. From the repository root, reset and load the canonical bank dataset:

   ```powershell
   mvn.cmd -f bank-service/pom.xml test
   .\run-scripts\setup-db.ps1 -Mysql 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe' -MysqlPassword '<your-local-mysql-password>'
   ```

3. Check that setup completed before starting either service.
4. From the repository root, start the bank, aggregator, and frontend with `run-scripts\start-local.ps1`. The backend launcher uses the repository's Maven wrappers, so a separate global Maven install is not required. Install frontend packages once with `npm install` from `frontend` if `frontend\node_modules` is missing. The services use:
   - bank-service: `jdbc:mysql://localhost:3306/bank_service_db`, port `8081`
   - aggregator-service: `jdbc:mysql://localhost:3306/aggregator_service_db`, port `8082`
   - frontend: port `5174`
5. After both backend health checks respond, seed the known demo identities:

   ```powershell
   .\run-scripts\seed-users.ps1
   ```

6. Use [TEST_ACCOUNTS.md](TEST_ACCOUNTS.md) for the local demo settings. There are no pre-created consents or data requests after reset; submit a customer application first and then request data in the Bajaj FIU portal.

7. To run the API workflow check after seeding, use `.\run-scripts\e2e-test.ps1`. It creates requests and consent records, then rejects/revokes them, so run it only against these disposable local demo databases. The scenario uses Anita's canonical HDFC demo account and Vikram as the unauthorized second user.

The reset script intentionally does not run `aggregator_data_seed.sql`: that file used to add a legacy expired consent and request. Aggregator tables are created from current JPA entities; demo accounts are created by the API seeder.
