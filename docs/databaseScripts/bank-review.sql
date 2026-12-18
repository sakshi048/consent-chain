-- Apply once before the upgraded service starts on MySQL 8.
ALTER TABLE aa_data_requests
    ADD COLUMN bank_review VARCHAR(16),
    ADD COLUMN bank_reviewed_at DATETIME(6),
    ADD COLUMN bank_reviewer_id BIGINT;
