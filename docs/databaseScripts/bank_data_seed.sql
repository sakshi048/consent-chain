-- Local synthetic demo only. Load into empty bank tables.
-- Six statement periods, each starting on the 19th. The final period includes 19 Dec.
-- Opening balances by account ID in INR: 26500, 8200, 36000, 18700.
-- Use setup-db.ps1 to bind the three local bcrypt hashes before importing.
USE bank_service_db;

INSERT INTO customers (id, pan_number, name, mobile_number, netbanking_username, netbanking_password) VALUES
(1, 'ABCPL1234D', 'Ramlal Patil', '9876543210', 'ramlal.patil', @cc_ramlal_hash),
(2, 'BXYPS5678E', 'Anita Sharma', '9876543211', 'anita.sharma', @cc_anita_hash),
(3, 'CQRTV9012F', 'Vikram Deshmukh', '9876543212', 'vikram.deshmukh', @cc_vikram_hash);

INSERT INTO accounts (id, customer_id, bank_name, account_number, ifsc, balance) VALUES
(1, 1, 'HDFC', 'AC1000234567', 'HDFC0001234', 180300.00),
(2, 1, 'SBI', 'AC2000998877', 'SBIN0004567', 27350.00),
(3, 2, 'HDFC', 'AC1000234568', 'HDFC0001234', 268300.00),
(4, 3, 'ICICI', 'AC3000556644', 'ICIC0007890', 17300.00);

INSERT INTO transactions (account_id, txn_date, description, amount, type) VALUES
(1, '2026-06-19', 'Mandi settlement', 38000.00, 'CREDIT'),
(1, '2026-06-27', 'Seeds and farm supplies', -9300.00, 'DEBIT'),
(1, '2026-07-12', 'Tractor EMI', -8250.00, 'DEBIT'),
(1, '2026-07-19', 'Mandi settlement', 43000.00, 'CREDIT'),
(1, '2026-07-27', 'Seeds and farm supplies', -10100.00, 'DEBIT'),
(1, '2026-08-11', 'Tractor EMI', -8250.00, 'DEBIT'),
(1, '2026-08-19', 'Mandi settlement', 42000.00, 'CREDIT'),
(1, '2026-08-27', 'Seeds and farm supplies', -8500.00, 'DEBIT'),
(1, '2026-09-11', 'Tractor EMI', -8250.00, 'DEBIT'),
(1, '2026-09-19', 'Mandi settlement', 48000.00, 'CREDIT'),
(1, '2026-09-27', 'Seeds and farm supplies', -11300.00, 'DEBIT'),
(1, '2026-10-12', 'Tractor EMI', -8250.00, 'DEBIT'),
(1, '2026-10-19', 'Mandi settlement', 44000.00, 'CREDIT'),
(1, '2026-10-27', 'Seeds and farm supplies', -11900.00, 'DEBIT'),
(1, '2026-11-11', 'Tractor EMI', -8250.00, 'DEBIT'),
(1, '2026-11-19', 'Mandi settlement', 49000.00, 'CREDIT'),
(1, '2026-11-27', 'Seeds and farm supplies', -9600.00, 'DEBIT'),
(1, '2026-12-19', 'Tractor EMI - final instalment', -8250.00, 'DEBIT'),
(2, '2026-06-19', 'Dairy cooperative payout', 12500.00, 'CREDIT'),
(2, '2026-06-27', 'Cattle feed', -4450.00, 'DEBIT'),
(2, '2026-07-12', 'Household groceries', -5250.00, 'DEBIT'),
(2, '2026-07-19', 'Dairy cooperative payout', 13300.00, 'CREDIT'),
(2, '2026-07-27', 'Cattle feed', -4800.00, 'DEBIT'),
(2, '2026-08-11', 'Household groceries', -5550.00, 'DEBIT'),
(2, '2026-08-19', 'Dairy cooperative payout', 10400.00, 'CREDIT'),
(2, '2026-08-27', 'Cattle feed', -3900.00, 'DEBIT'),
(2, '2026-09-11', 'Household groceries', -4900.00, 'DEBIT'),
(2, '2026-09-19', 'Dairy cooperative payout', 14300.00, 'CREDIT'),
(2, '2026-09-27', 'Cattle feed', -4600.00, 'DEBIT'),
(2, '2026-10-12', 'Household groceries', -5100.00, 'DEBIT'),
(2, '2026-10-19', 'Dairy cooperative payout', 13400.00, 'CREDIT'),
(2, '2026-10-27', 'Cattle feed', -4850.00, 'DEBIT'),
(2, '2026-11-11', 'Household groceries', -5200.00, 'DEBIT'),
(2, '2026-11-19', 'Dairy cooperative payout', 14100.00, 'CREDIT'),
(2, '2026-11-27', 'Cattle feed', -4950.00, 'DEBIT'),
(2, '2026-12-19', 'Household groceries', -5300.00, 'DEBIT'),
(3, '2026-06-19', 'Salary credit', 85000.00, 'CREDIT'),
(3, '2026-06-27', 'Apartment rent', -23500.00, 'DEBIT'),
(3, '2026-07-12', 'Household and commute', -21800.00, 'DEBIT'),
(3, '2026-07-19', 'Salary credit', 85000.00, 'CREDIT'),
(3, '2026-07-27', 'Apartment rent', -23500.00, 'DEBIT'),
(3, '2026-08-11', 'Household and commute', -24500.00, 'DEBIT'),
(3, '2026-08-19', 'Salary credit', 85000.00, 'CREDIT'),
(3, '2026-08-27', 'Apartment rent', -23500.00, 'DEBIT'),
(3, '2026-09-11', 'Household and commute', -20200.00, 'DEBIT'),
(3, '2026-09-19', 'Salary credit', 85000.00, 'CREDIT'),
(3, '2026-09-27', 'Apartment rent', -23500.00, 'DEBIT'),
(3, '2026-10-12', 'Household and commute', -22800.00, 'DEBIT'),
(3, '2026-10-19', 'Salary credit', 85000.00, 'CREDIT'),
(3, '2026-10-27', 'Apartment rent', -23500.00, 'DEBIT'),
(3, '2026-11-11', 'Household and commute', -25500.00, 'DEBIT'),
(3, '2026-11-19', 'Salary credit', 85000.00, 'CREDIT'),
(3, '2026-11-27', 'Apartment rent', -23500.00, 'DEBIT'),
(3, '2026-12-19', 'Household and commute', -21900.00, 'DEBIT'),
(4, '2026-06-19', 'Grocery delivery settlements', 152000.00, 'CREDIT'),
(4, '2026-06-27', 'Wholesale grocery inventory', -116000.00, 'DEBIT'),
(4, '2026-07-12', 'Fleet and shipping costs', -31500.00, 'DEBIT'),
(4, '2026-07-19', 'Grocery delivery settlements', 151000.00, 'CREDIT'),
(4, '2026-07-27', 'Wholesale grocery inventory', -117000.00, 'DEBIT'),
(4, '2026-08-11', 'Fleet and shipping costs', -31300.00, 'DEBIT'),
(4, '2026-08-19', 'Grocery delivery settlements', 148000.00, 'CREDIT'),
(4, '2026-08-27', 'Wholesale grocery inventory', -115000.00, 'DEBIT'),
(4, '2026-09-11', 'Fleet and shipping costs', -31900.00, 'DEBIT'),
(4, '2026-09-19', 'Grocery delivery settlements', 143000.00, 'CREDIT'),
(4, '2026-09-27', 'Wholesale grocery inventory', -115500.00, 'DEBIT'),
(4, '2026-10-12', 'Fleet and shipping costs', -29500.00, 'DEBIT'),
(4, '2026-10-19', 'Grocery delivery settlements', 140000.00, 'CREDIT'),
(4, '2026-10-27', 'Wholesale grocery inventory', -114000.00, 'DEBIT'),
(4, '2026-11-11', 'Fleet and shipping costs', -31000.00, 'DEBIT'),
(4, '2026-11-19', 'Grocery delivery settlements', 142000.00, 'CREDIT'),
(4, '2026-11-27', 'Wholesale grocery inventory', -116000.00, 'DEBIT'),
(4, '2026-12-19', 'Fleet and shipping costs', -28700.00, 'DEBIT');

-- These are bank history records, independent of new ConsentChain applications.
-- Anita has no prior loans. Ramlal's last instalment appears on his HDFC statement.
INSERT INTO loan_history (account_id, loan_type, amount, status) VALUES
(1, 'Tractor loan', 250000.00, 'CLOSED'),
(4, 'Delivery vehicle loan', 180000.00, 'DEFAULTED');
