package com.consentchain.aggregatorservice.model;

public enum DataRequestStatus {

    PENDING_CONSENT,

    CONSENT_APPROVED,

    DATA_REQUESTED,

    DATA_RECEIVED,

    FULFILLMENT_FAILED,

    REVOKED,

    REJECTED
}
