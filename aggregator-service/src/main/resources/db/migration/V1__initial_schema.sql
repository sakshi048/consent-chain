-- Initial schema for a fresh MySQL 8.4 database. Existing installations need a reviewed baseline.
create table aa_data_requests (
    from_date date,
    fulfillment_attempts integer not null,
    to_date date,
    approved_account_id bigint,
    bank_reviewed_at datetime(6),
    bank_reviewer_id bigint,
    created_at datetime(6) not null,
    id bigint not null auto_increment,
    last_attempt_at datetime(6),
    user_id bigint not null,
    bank_review varchar(16),
    last_error varchar(1000),
    consent_id varchar(255),
    data_scopes varchar(255) not null,
    fip_id varchar(255),
    fiu_id varchar(255) not null,
    purpose varchar(255) not null,
    request_id varchar(255) not null,
    status enum ('CONSENT_APPROVED','DATA_RECEIVED','DATA_REQUESTED','EXPIRED','FULFILLMENT_FAILED','PENDING_CONSENT','REJECTED','REVOKED') not null,
    primary key (id)
) engine=InnoDB;

create table aa_users (
    created_at datetime(6),
    id bigint not null auto_increment,
    email varchar(255) not null,
    mobile varchar(255),
    name varchar(255) not null,
    pan_number varchar(255),
    password varchar(255) not null,
    username varchar(255) not null,
    role enum ('ADMIN','USER') not null,
    primary key (id)
) engine=InnoDB;

create table audit_logs (
    id bigint not null auto_increment,
    timestamp datetime(6),
    user_id bigint,
    consent_id varchar(255),
    description varchar(255),
    username varchar(255),
    action enum ('APPROVAL_REQUESTED','BANK_LINKED','CONSENT_APPROVED','CONSENT_CREATED','CONSENT_EXPIRED','CONSENT_REJECTED','CONSENT_REVOKED','DATA_DELIVERED','DELIVERY_FAILED','DELIVERY_REQUESTED','REPORT_ACCESS_DENIED','REVOCATION_CONFIRMED','USER_LOGIN','USER_PROFILE_UPDATED','USER_REGISTERED'),
    primary key (id)
) engine=InnoDB;

create table bank_link_state (
    expires_at datetime(6) not null,
    owner_id bigint not null,
    nonce varchar(36) not null,
    primary key (nonce)
) engine=InnoDB;

create table blockchain_audit_events (
    attempts integer not null,
    created_at datetime(6) not null,
    id bigint not null auto_increment,
    updated_at datetime(6) not null,
    commitment_hash varchar(66) not null,
    consent_reference varchar(66) not null,
    event_key varchar(66) not null,
    consent_id varchar(80) not null,
    transaction_hash varchar(80),
    last_error varchar(1000),
    canonical_payload TEXT,
    event_type enum ('APPROVED','CREATED','REJECTED','REVOKED') not null,
    status enum ('FAILED','PENDING','SUBMITTED') not null,
    primary key (id)
) engine=InnoDB;

create table consent_data_scopes (
    consent_id bigint not null,
    data_scope varchar(255)
) engine=InnoDB;

create table consents (
    from_date date,
    to_date date,
    created_at datetime(6),
    decision_version bigint default 0 not null,
    expires_at datetime(6),
    id bigint not null auto_increment,
    user_id bigint not null,
    consent_id varchar(255) not null,
    fip_id varchar(255),
    fiu_id varchar(255),
    purpose varchar(255),
    request_id varchar(255) not null,
    status enum ('ACTIVE','EXPIRED','PENDING','REJECTED','REVOKED'),
    primary key (id)
) engine=InnoDB;

create table linked_bank_accounts (
    id bigint not null auto_increment,
    linked_at datetime(6),
    user_id bigint not null,
    account_number varchar(255),
    bank_customer_id varchar(255),
    bank_name varchar(255),
    customer_pan varchar(255),
    ifsc varchar(255),
    status varchar(255),
    primary key (id)
) engine=InnoDB;

create table loan_applications (
    amount decimal(14,2) not null,
    monthly_income decimal(14,2) not null,
    tenure_months integer not null,
    created_at datetime(6) not null,
    id bigint not null auto_increment,
    owner_id bigint not null,
    revision bigint not null,
    submitted_at datetime(6),
    updated_at datetime(6) not null,
    loan_type varchar(32) not null,
    employment varchar(40) not null,
    reference_code varchar(40) not null,
    fiu_id varchar(80) not null,
    request_id varchar(100),
    decision_note varchar(240),
    purpose varchar(240) not null,
    status enum ('APPROVED','CONSENT_REQUESTED','DECLINED','DISBURSED','DRAFT','NEEDS_INFO','OFFER_ACCEPTED','OFFER_REJECTED','REPORT_REVIEWED','SUBMITTED','UNDER_REVIEW','WITHDRAWN') not null,
    primary key (id)
) engine=InnoDB;

create table loan_sanctions (
    annual_rate decimal(5,2) not null,
    emi decimal(18,2) not null,
    final_payment decimal(18,2) not null,
    total_interest decimal(18,2) not null,
    total_repayment decimal(18,2) not null,
    application_id bigint not null,
    issued_at datetime(6) not null,
    borrower varchar(255) not null,
    primary key (application_id)
) engine=InnoDB;

create table loan_updates (
    sequence_no integer not null,
    actor_id bigint,
    application_id bigint not null,
    recorded_at datetime(6) not null,
    action varchar(32) not null,
    note varchar(240),
    primary key (sequence_no, application_id),
    check ((sequence_no>=0))
) engine=InnoDB;

create table partner_sync_operations (
    attempts integer not null,
    created_at datetime(6) not null,
    id bigint not null auto_increment,
    last_attempt_at datetime(6),
    next_attempt_at datetime(6) not null,
    updated_at datetime(6) not null,
    institution_id varchar(80) not null,
    reference_id varchar(120) not null,
    operation_key varchar(180) not null,
    last_error varchar(1000),
    operation_type enum ('FIP_CONSENT_REGISTER','FIP_CONSENT_REVOKE','FIU_REQUEST_CREATE') not null,
    status enum ('CANCELLED','FAILED','PENDING','PROCESSING','RETRY','SUCCEEDED') not null,
    primary key (id)
) engine=InnoDB;

alter table aa_data_requests
   add constraint UKatlhvfmr8h0pvojqtgub3bsi3 unique (request_id);

alter table aa_users
   add constraint UK3dfr6mma1vu9dvmnwa5tpm5t9 unique (email);

alter table aa_users
   add constraint UK7bigfevivru57dq0logtpjy0j unique (username);

create index idx_link_expiry
   on bank_link_state (expires_at);

alter table blockchain_audit_events
   add constraint uk_blockchain_event_key unique (event_key);

alter table consents
   add constraint UKbc1utyraxel709ufkm0vbug55 unique (consent_id);

create index ix_application_owner
   on loan_applications (owner_id, updated_at);

create index ix_application_queue
   on loan_applications (fiu_id, status, submitted_at);

alter table loan_applications
   add constraint UKtb6kbu97qawsyl5vhyubg6ubv unique (reference_code);

alter table loan_applications
   add constraint UKat6mkj3qai4x08majix2ntc7v unique (request_id);

create index idx_partner_sync_due
   on partner_sync_operations (status, next_attempt_at);

create index idx_partner_sync_reference
   on partner_sync_operations (operation_type, reference_id);

alter table partner_sync_operations
   add constraint uk_partner_operation_key unique (operation_key);

alter table consent_data_scopes
   add constraint FK6w8qdl4bnqi7gypnihat0qhhh
   foreign key (consent_id)
   references consents (id);

alter table consents
   add constraint FKpu4973ds5i7sqpaj20low8eq3
   foreign key (user_id)
   references aa_users (id);

alter table linked_bank_accounts
   add constraint FKf25jnvqavug121lyio2kc7bt9
   foreign key (user_id)
   references aa_users (id);

alter table loan_updates
   add constraint FKc6v23vq7l2pwhqdgkcuoexwda
   foreign key (application_id)
   references loan_applications (id);
