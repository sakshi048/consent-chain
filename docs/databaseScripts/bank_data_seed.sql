-- Canonical local demo seed: 3 fictional people, 4 accounts, 39 transactions,
-- and 3 loan rows. Transaction dates roll with the current month so a fresh
-- six-month request always returns recent data instead of an expired sample.
USE bank_service_db;

INSERT INTO customers (id, pan_number, name, mobile_number, netbanking_username, netbanking_password) VALUES
(1, 'ABCPL1234D', 'Ramlal Patil', '9876543210', 'ramlal.patil', 'REDACTED'),
(2, 'BXYPS5678E', 'Anita Sharma', '9876543211', 'anita.sharma', 'REDACTED'),
(3, 'CQRTV9012F', 'Vikram Deshmukh', '9876543212', 'vikram.deshmukh', 'REDACTED');

INSERT INTO accounts (id, customer_id, bank_name, account_number, ifsc, balance) VALUES
(1, 1, 'HDFC', 'AC1000234567', 'HDFC0001234', 42500.00),
(2, 1, 'SBI',  'AC2000998877', 'SBIN0004567', 15800.00),
(3, 2, 'HDFC', 'AC1000234568', 'HDFC0001234', 76200.00),
(4, 3, 'ICICI','AC3000556644', 'ICIC0007890', 15300.00);

SET @current_month_start = CAST(DATE_FORMAT(CURDATE(), '%Y-%m-01') AS DATE);

-- Ramlal Patil: farm credits, household spending, and tractor-loan instalments (15 rows).
INSERT INTO transactions (account_id, txn_date, description, amount, type) VALUES
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 5 MONTH), INTERVAL 4 DAY), CURDATE()), 'Crop sale credit - Mandi', 18000, 'CREDIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 5 MONTH), INTERVAL 9 DAY), CURDATE()), 'EMI - Existing tractor loan', -4500, 'DEBIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 5 MONTH), INTERVAL 19 DAY), CURDATE()), 'Fertilizer purchase', -3200, 'DEBIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 4 MONTH), INTERVAL 3 DAY), CURDATE()), 'EMI - Existing tractor loan', -4500, 'DEBIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 4 MONTH), INTERVAL 17 DAY), CURDATE()), 'Crop sale credit - Mandi', 21000, 'CREDIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 3 MONTH), INTERVAL 2 DAY), CURDATE()), 'EMI - Existing tractor loan', -4500, 'DEBIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 3 MONTH), INTERVAL 12 DAY), CURDATE()), 'Crop sale credit - Mandi', 19500, 'CREDIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 3 MONTH), INTERVAL 22 DAY), CURDATE()), 'Household expense', -2600, 'DEBIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 2 MONTH), INTERVAL 1 DAY), CURDATE()), 'EMI - Existing tractor loan', -4500, 'DEBIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 2 MONTH), INTERVAL 14 DAY), CURDATE()), 'Seeds purchase', -1800, 'DEBIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 1 MONTH), INTERVAL 1 DAY), CURDATE()), 'EMI - Existing tractor loan', -4500, 'DEBIT'),
(1, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 1 MONTH), INTERVAL 16 DAY), CURDATE()), 'Crop sale credit - Mandi', 25000, 'CREDIT'),
(1, LEAST(DATE_ADD(@current_month_start, INTERVAL 1 DAY), CURDATE()), 'EMI - Existing tractor loan', -4500, 'DEBIT'),
(1, LEAST(DATE_ADD(@current_month_start, INTERVAL 8 DAY), CURDATE()), 'Crop sale credit - Mandi', 23000, 'CREDIT'),
(1, LEAST(DATE_ADD(@current_month_start, INTERVAL 11 DAY), CURDATE()), 'Household expense', -3500, 'DEBIT');

-- Anita Sharma: regular salary, rent, utilities, and daily spending (15 rows).
INSERT INTO transactions (account_id, txn_date, description, amount, type) VALUES
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 5 MONTH), INTERVAL 1 DAY), CURDATE()), 'Salary credit', 35000, 'CREDIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 5 MONTH), INTERVAL 5 DAY), CURDATE()), 'Rent payment', -12000, 'DEBIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 5 MONTH), INTERVAL 12 DAY), CURDATE()), 'Electricity bill', -1850, 'DEBIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 4 MONTH), INTERVAL 1 DAY), CURDATE()), 'Salary credit', 35000, 'CREDIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 4 MONTH), INTERVAL 5 DAY), CURDATE()), 'Rent payment', -12000, 'DEBIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 3 MONTH), INTERVAL 1 DAY), CURDATE()), 'Salary credit', 35000, 'CREDIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 3 MONTH), INTERVAL 5 DAY), CURDATE()), 'Rent payment', -12000, 'DEBIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 3 MONTH), INTERVAL 18 DAY), CURDATE()), 'Grocery - UPI', -4200, 'DEBIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 2 MONTH), INTERVAL 1 DAY), CURDATE()), 'Salary credit', 35000, 'CREDIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 2 MONTH), INTERVAL 5 DAY), CURDATE()), 'Rent payment', -12000, 'DEBIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 1 MONTH), INTERVAL 1 DAY), CURDATE()), 'Salary credit', 35000, 'CREDIT'),
(3, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 1 MONTH), INTERVAL 5 DAY), CURDATE()), 'Rent payment', -12000, 'DEBIT'),
(3, LEAST(DATE_ADD(@current_month_start, INTERVAL 1 DAY), CURDATE()), 'Salary credit', 35000, 'CREDIT'),
(3, LEAST(DATE_ADD(@current_month_start, INTERVAL 5 DAY), CURDATE()), 'Rent payment', -12000, 'DEBIT'),
(3, LEAST(DATE_ADD(@current_month_start, INTERVAL 10 DAY), CURDATE()), 'Mobile recharge', -799, 'DEBIT');

-- Vikram Deshmukh: irregular freelance credits and card repayments (9 rows).
INSERT INTO transactions (account_id, txn_date, description, amount, type) VALUES
(4, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 5 MONTH), INTERVAL 10 DAY), CURDATE()), 'Freelance income', 12000, 'CREDIT'),
(4, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 5 MONTH), INTERVAL 15 DAY), CURDATE()), 'Credit card bill', -8000, 'DEBIT'),
(4, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 4 MONTH), INTERVAL 10 DAY), CURDATE()), 'Freelance income', 9500, 'CREDIT'),
(4, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 4 MONTH), INTERVAL 15 DAY), CURDATE()), 'Credit card bill', -7000, 'DEBIT'),
(4, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 3 MONTH), INTERVAL 10 DAY), CURDATE()), 'Freelance income', 14000, 'CREDIT'),
(4, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 3 MONTH), INTERVAL 15 DAY), CURDATE()), 'Credit card bill', -9000, 'DEBIT'),
(4, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 2 MONTH), INTERVAL 10 DAY), CURDATE()), 'Freelance income', 6000, 'CREDIT'),
(4, LEAST(DATE_ADD(DATE_SUB(@current_month_start, INTERVAL 1 MONTH), INTERVAL 10 DAY), CURDATE()), 'Credit card bill - partial', -4000, 'DEBIT'),
(4, LEAST(DATE_ADD(@current_month_start, INTERVAL 10 DAY), CURDATE()), 'Freelance income', 5500, 'CREDIT');

INSERT INTO loan_history (account_id, loan_type, amount, status) VALUES
(1, 'Tractor Loan', 250000, 'ONGOING'),
(3, 'Personal Loan', 80000, 'CLOSED'),
(4, 'Personal Loan', 100000, 'DEFAULTED');
