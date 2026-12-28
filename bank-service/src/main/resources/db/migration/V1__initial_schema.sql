-- Initial schema for a fresh MySQL 8.4 database. Existing installations need a reviewed baseline.
create table accounts (
    balance decimal(38,2),
    customer_id bigint,
    id bigint not null auto_increment,
    account_number varchar(255),
    bank_name varchar(255),
    ifsc varchar(255),
    primary key (id)
) engine=InnoDB;

create table bank_authorization (
    expires_at datetime(6) not null,
    purpose varchar(16) not null,
    digest varchar(64) not null,
    payload TEXT not null,
    primary key (digest)
) engine=InnoDB;

create table consent_artefacts (
    from_date date,
    to_date date,
    approved_account_id bigint,
    id bigint not null auto_increment,
    valid_till datetime(6),
    consent_id varchar(255) not null,
    customer_pan varchar(255),
    data_scope varchar(255),
    fip_id varchar(255),
    purpose varchar(255),
    status enum ('ACTIVE','EXPIRED','REVOKED'),
    primary key (id)
) engine=InnoDB;

create table customers (
    id bigint not null auto_increment,
    mobile_number varchar(255),
    name varchar(255),
    netbanking_password varchar(255),
    netbanking_username varchar(255) unique,
    pan_number varchar(255),
    primary key (id)
) engine=InnoDB;

create table data_requests (
    from_date date,
    to_date date,
    created_at datetime(6) not null,
    id bigint not null auto_increment,
    consent_id varchar(255),
    customer_pan varchar(255) not null,
    data_scope varchar(255) not null,
    fip_id varchar(255),
    purpose varchar(255) not null,
    request_id varchar(255) not null,
    response_data LONGTEXT,
    status enum ('CONSENT_APPROVED','CONSENT_REQUIRED','DATA_RECEIVED','DATA_REQUESTED','FULFILLMENT_FAILED','PENDING','REJECTED') not null,
    primary key (id)
) engine=InnoDB;

create table loan_history (
    amount decimal(38,2),
    account_id bigint,
    id bigint not null auto_increment,
    loan_type varchar(255),
    status varchar(255),
    primary key (id)
) engine=InnoDB;

create table transactions (
    amount decimal(38,2),
    txn_date date,
    account_id bigint,
    id bigint not null auto_increment,
    description varchar(255),
    type varchar(255),
    primary key (id)
) engine=InnoDB;

create table users (
    active bit not null,
    id bigint not null auto_increment,
    institution_id varchar(255),
    password varchar(255) not null,
    username varchar(255) not null,
    role enum ('FIP','FIU'),
    primary key (id)
) engine=InnoDB;

alter table accounts
   add constraint UK6kplolsdtr3slnvx97xsy2kc8 unique (account_number);

create index idx_auth_expiry
   on bank_authorization (expires_at);

alter table consent_artefacts
   add constraint UKicvn0j1lniw5x8vp6uyxrr7n6 unique (consent_id);

alter table customers
   add constraint UK33fklpyee1eppx1mdo65kc5rl unique (pan_number);

alter table data_requests
   add constraint UK7pgi8dh9icyjoa663nsm46y0v unique (request_id);

alter table users
   add constraint UKr43af9ap4edm43mmtq01oddj6 unique (username);
