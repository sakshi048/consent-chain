-- ConsentChain local MySQL upgrade. Run on aggregator_service_db before restarting the aggregator.
-- Keep all existing enum ordinals. Hibernate update adds the nullable approved_account_id column.
ALTER TABLE audit_logs MODIFY COLUMN action
    ENUM('BANK_LINKED','CONSENT_APPROVED','CONSENT_CREATED','CONSENT_REJECTED',
         'CONSENT_REVOKED','USER_LOGIN','USER_PROFILE_UPDATED','USER_REGISTERED',
         'APPROVAL_REQUESTED','REVOCATION_CONFIRMED','CONSENT_EXPIRED',
         'DELIVERY_REQUESTED','DELIVERY_FAILED','DATA_DELIVERED') NULL;

ALTER TABLE aa_data_requests MODIFY COLUMN status
    ENUM('CONSENT_APPROVED','DATA_RECEIVED','DATA_REQUESTED','FULFILLMENT_FAILED',
         'PENDING_CONSENT','REJECTED','EXPIRED','REVOKED') NOT NULL;
