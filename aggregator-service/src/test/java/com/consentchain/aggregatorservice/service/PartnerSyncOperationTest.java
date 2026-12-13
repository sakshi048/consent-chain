package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.model.PartnerOperationStatus;
import com.consentchain.aggregatorservice.model.PartnerOperationType;
import com.consentchain.aggregatorservice.model.PartnerSyncOperation;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PartnerSyncOperationTest {
    @Test
    void retriesWithBackoffThenBecomesAdminRetryableFailure() {
        PartnerSyncOperation operation = new PartnerSyncOperation("FIU_REQUEST_CREATE:R1",
                PartnerOperationType.FIU_REQUEST_CREATE, "R1", "BAJAJ");
        operation.beginAttempt();
        operation.failed("timeout", 3);
        assertEquals(PartnerOperationStatus.RETRY, operation.getStatus());
        assertEquals(1, operation.getAttempts());
        assertEquals("timeout", operation.getLastError());

        operation.beginAttempt();
        operation.failed("timeout", 3);
        operation.beginAttempt();
        operation.failed("timeout", 3);
        assertEquals(PartnerOperationStatus.FAILED, operation.getStatus());
        operation.queueRetry();
        assertEquals(PartnerOperationStatus.PENDING, operation.getStatus());
    }

    @Test
    void adminRetryOnlyQueuesFailedOperationsAndClearsStaleError() {
        PartnerSyncOperation operation = new PartnerSyncOperation("FIP_CONSENT_REGISTER:C1",
                PartnerOperationType.FIP_CONSENT_REGISTER, "C1", "HDFC");
        operation.beginAttempt();
        operation.failed("partner unavailable", 1);
        operation.queueRetry();
        assertEquals(PartnerOperationStatus.PENDING, operation.getStatus());
        assertNull(operation.getLastError());
        assertTrue(operation.getNextAttemptAt().isAfter(operation.getCreatedAt())
                || operation.getNextAttemptAt().isEqual(operation.getCreatedAt()));
    }
}
