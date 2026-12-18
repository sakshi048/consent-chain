-- MySQL 8. Additive migration for the academic aggregator. No customer PAN is copied.
CREATE TABLE IF NOT EXISTS loan_applications (
    id BIGINT NOT NULL AUTO_INCREMENT PRIMARY KEY,
    reference_code VARCHAR(40) NOT NULL UNIQUE,
    owner_id BIGINT NOT NULL,
    fiu_id VARCHAR(80) NOT NULL,
    loan_type VARCHAR(32) NOT NULL,
    amount DECIMAL(14,2) NOT NULL,
    tenure_months INT NOT NULL,
    monthly_income DECIMAL(14,2) NOT NULL,
    employment VARCHAR(40) NOT NULL,
    purpose VARCHAR(240) NOT NULL,
    status VARCHAR(32) NOT NULL,
    decision_note VARCHAR(240),
    request_id VARCHAR(100) UNIQUE,
    created_at DATETIME(6) NOT NULL,
    submitted_at DATETIME(6),
    updated_at DATETIME(6) NOT NULL,
    revision BIGINT NOT NULL DEFAULT 0,
    CONSTRAINT fk_application_owner FOREIGN KEY (owner_id) REFERENCES aa_users(id),
    INDEX ix_application_owner (owner_id,updated_at),
    INDEX ix_application_queue (fiu_id,status,submitted_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS loan_updates (
    application_id BIGINT NOT NULL,
    sequence_no INT NOT NULL,
    action VARCHAR(32) NOT NULL,
    note VARCHAR(240),
    recorded_at DATETIME(6) NOT NULL,
    actor_id BIGINT,
    PRIMARY KEY (application_id, sequence_no),
    CONSTRAINT fk_loan_update_application FOREIGN KEY (application_id) REFERENCES loan_applications(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS loan_sanctions (
    application_id BIGINT NOT NULL PRIMARY KEY,
    borrower VARCHAR(255) NOT NULL,
    issued_at DATETIME(6) NOT NULL,
    annual_rate DECIMAL(5,2) NOT NULL,
    emi DECIMAL(18,2) NOT NULL,
    final_payment DECIMAL(18,2) NOT NULL,
    total_interest DECIMAL(18,2) NOT NULL,
    total_repayment DECIMAL(18,2) NOT NULL,
    CONSTRAINT fk_sanction_application FOREIGN KEY (application_id) REFERENCES loan_applications(id)
) ENGINE=InnoDB;
