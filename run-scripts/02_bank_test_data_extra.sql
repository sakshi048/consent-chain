-- Run AFTER bank_data_seed.sql:  mysql -u root -p < 02_bank_test_data_extra.sql
-- Existing seed: customers 1-3, accounts 1-4. This adds customers 4-6, accounts 5-7,
-- plus Aug-Oct 2026 transactions so "last 6 months" requests (today = Oct 2026) return data.
USE bank_service_db;

INSERT INTO customers (id, pan_number, name, mobile_number, netbanking_username, netbanking_password) VALUES
(4, 'DKLMN4567P', 'Priya Nair',   '9876543213', 'priya.nair',   'REDACTED'),  -- salaried, high balance, no loan
(5, 'EFGHJ8901Q', 'Rahul Verma',  '9876543214', 'rahul.verma',  'REDACTED'),  -- self-employed, irregular, 2 loans
(6, 'PQRST1234R', 'Meera Iyer',   '9876543215', 'meera.iyer',   'REDACTED');  -- student, tiny balance, no loans

INSERT INTO accounts (id, customer_id, bank_name, account_number, ifsc, balance) VALUES
(5, 4, 'HDFC', 'AC1000234569', 'HDFC0001234', 184500.00),
(6, 5, 'SBI',  'AC2000998878', 'SBIN0004567',  38900.00),
(7, 6, 'ICICI','AC3000556645', 'ICIC0007890',   2150.00);

-- Aug-Oct 2026 for existing accounts
INSERT INTO transactions (account_id, txn_date, description, amount, type) VALUES
(1, '2026-08-01', 'EMI - Existing tractor loan', -4500, 'DEBIT'),
(1, '2026-08-22', 'Fertilizer purchase', -3900, 'DEBIT'),
(1, '2026-09-01', 'EMI - Existing tractor loan', -4500, 'DEBIT'),
(1, '2026-09-18', 'Crop sale credit - Mandi', 23000, 'CREDIT'),
(1, '2026-10-01', 'EMI - Existing tractor loan', -4500, 'DEBIT'),
(3, '2026-08-01', 'Salary credit', 35000, 'CREDIT'),
(3, '2026-08-05', 'Rent payment', -12000, 'DEBIT'),
(3, '2026-09-01', 'Salary credit', 35000, 'CREDIT'),
(3, '2026-09-05', 'Rent payment', -12000, 'DEBIT'),
(3, '2026-10-01', 'Salary credit', 35000, 'CREDIT'),
(3, '2026-10-05', 'Rent payment', -12000, 'DEBIT'),
(4, '2026-08-12', 'Freelance income', 4000, 'CREDIT'),
(4, '2026-09-02', 'Credit card bill - missed fee', -1500, 'DEBIT'),
(4, '2026-10-08', 'Freelance income', 3000, 'CREDIT');

-- Priya Nair (account 5): salaried, steady, high savings
INSERT INTO transactions (account_id, txn_date, description, amount, type) VALUES
(5, '2026-05-01', 'Salary credit', 95000, 'CREDIT'),
(5, '2026-05-06', 'Rent payment', -28000, 'DEBIT'),
(5, '2026-05-20', 'SIP - Mutual fund', -15000, 'DEBIT'),
(5, '2026-06-01', 'Salary credit', 95000, 'CREDIT'),
(5, '2026-06-06', 'Rent payment', -28000, 'DEBIT'),
(5, '2026-06-20', 'SIP - Mutual fund', -15000, 'DEBIT'),
(5, '2026-07-01', 'Salary credit', 95000, 'CREDIT'),
(5, '2026-07-06', 'Rent payment', -28000, 'DEBIT'),
(5, '2026-07-20', 'SIP - Mutual fund', -15000, 'DEBIT'),
(5, '2026-08-01', 'Salary credit', 95000, 'CREDIT'),
(5, '2026-08-06', 'Rent payment', -28000, 'DEBIT'),
(5, '2026-08-20', 'SIP - Mutual fund', -15000, 'DEBIT'),
(5, '2026-09-01', 'Salary credit', 95000, 'CREDIT'),
(5, '2026-09-06', 'Rent payment', -28000, 'DEBIT'),
(5, '2026-09-20', 'SIP - Mutual fund', -15000, 'DEBIT'),
(5, '2026-10-01', 'Salary credit', 95000, 'CREDIT'),
(5, '2026-10-06', 'Rent payment', -28000, 'DEBIT');

-- Rahul Verma (account 6): irregular business income
INSERT INTO transactions (account_id, txn_date, description, amount, type) VALUES
(6, '2026-05-04', 'Customer payment - invoice 118', 42000, 'CREDIT'),
(6, '2026-05-15', 'Supplier payment', -26000, 'DEBIT'),
(6, '2026-06-10', 'Customer payment - invoice 121', 18000, 'CREDIT'),
(6, '2026-06-12', 'EMI - Business loan', -9500, 'DEBIT'),
(6, '2026-07-12', 'EMI - Business loan', -9500, 'DEBIT'),
(6, '2026-07-28', 'Customer payment - invoice 127', 61000, 'CREDIT'),
(6, '2026-08-12', 'EMI - Business loan', -9500, 'DEBIT'),
(6, '2026-08-30', 'Supplier payment', -33000, 'DEBIT'),
(6, '2026-09-12', 'EMI - Business loan', -9500, 'DEBIT'),
(6, '2026-09-25', 'Customer payment - invoice 133', 27500, 'CREDIT'),
(6, '2026-10-12', 'EMI - Business loan', -9500, 'DEBIT');

-- Meera Iyer (account 7): student, small amounts
INSERT INTO transactions (account_id, txn_date, description, amount, type) VALUES
(7, '2026-08-01', 'Pocket money - family', 6000, 'CREDIT'),
(7, '2026-08-09', 'Canteen - UPI', -420, 'DEBIT'),
(7, '2026-08-20', 'Books', -1350, 'DEBIT'),
(7, '2026-09-01', 'Pocket money - family', 6000, 'CREDIT'),
(7, '2026-09-14', 'Mobile recharge', -299, 'DEBIT'),
(7, '2026-10-01', 'Pocket money - family', 6000, 'CREDIT'),
(7, '2026-10-12', 'Exam fee', -1800, 'DEBIT');

INSERT INTO loan_history (account_id, loan_type, amount, status) VALUES
(6, 'Business Loan', 300000, 'ONGOING'),
(6, 'Vehicle Loan',  450000, 'CLOSED');
-- account 5 (Priya) and 7 (Meera) intentionally have NO loans: tests the empty-LOANS case.

SELECT c.name, a.bank_name, a.account_number, COUNT(t.id) AS txns
FROM customers c JOIN accounts a ON a.customer_id=c.id LEFT JOIN transactions t ON t.account_id=a.id
GROUP BY a.id, c.name, a.bank_name, a.account_number ORDER BY a.id;
