"""Deterministic synthetic bank data for the disposable H2 instance only."""
import csv
import re
from collections import Counter
from datetime import date
from decimal import Decimal
from pathlib import Path

ACCOUNTS = {("HDFC", "4567"): 1, ("HDFC", "4568"): 1,
            ("ICICI", "6644"): 2, ("SBI", "8877"): 3}


def build_demo(password):
    if not re.fullmatch(r"Cc!9[0-9a-f]{16}", password):
        raise ValueError("Expected a generated fixture password")
    sql = []
    for i, (pan, login) in enumerate([("ABCDE7788G", "demouser"), ("PQRST2288M", "demotwo"),
                                      ("UVWXY3399N", "demothree")], 1):
        sql.append("INSERT INTO customers(id,pan_number,name,mobile_number,netbanking_username,netbanking_password) "
                   f"VALUES({i},'{pan}','Demo {i}','900000000{i}','{login}','{password}');")
    numbers = {}
    for i, ((bank, suffix), owner) in enumerate(ACCOUNTS.items(), 1):
        number = f"99000{i}{suffix}"
        numbers[bank, suffix] = number
        code = "SBIN" if bank == "SBI" else bank[:4]
        sql.append("INSERT INTO accounts(customer_id,bank_name,account_number,ifsc,balance) "
                   f"VALUES({owner},'{bank}','{number}','{code}0001234',{10000*i});")
    counts = Counter()
    with (Path(__file__).parent / "fixtures/transactions-jun-dec-2026.csv").open(encoding="utf-8-sig") as source:
        for row in csv.DictReader(source):
            key = (row["bank_name"], row["account_last_four"])
            number = numbers[key]
            day = date.fromisoformat(row["txn_date"])
            amount = Decimal(row["amount"])
            kind = row["type"]
            if not amount.is_finite() or not amount or kind != ("CREDIT" if amount > 0 else "DEBIT"):
                raise ValueError("Invalid signed transaction")
            counts[key, day.year, day.month] += 1
            description = row["description"].replace("'", "''")
            sql.append("INSERT INTO transactions(account_id,txn_date,description,amount,type) "
                       f"SELECT id,DATE '{day}','{description}',{amount},'{kind}' FROM accounts WHERE account_number='{number}';")
    if counts != Counter({(key, 2026, month): 3 for key in ACCOUNTS for month in range(6, 13)}):
        raise ValueError("Expected three transactions per month per account from June to December 2026")
    # Abort initialization if any SELECT silently inserted zero rows, or a mapping was duplicated.
    sql.append("CREATE TABLE fixture_check (n INT CHECK(n = 84), owners INT CHECK(owners = 3), accounts INT CHECK(accounts = 4));")
    sql.append("INSERT INTO fixture_check SELECT COUNT(*), COUNT(DISTINCT a.customer_id), COUNT(DISTINCT a.id) "
               "FROM transactions t JOIN accounts a ON a.id=t.account_id JOIN customers c ON c.id=a.customer_id;")
    return chr(10).join(sql)
