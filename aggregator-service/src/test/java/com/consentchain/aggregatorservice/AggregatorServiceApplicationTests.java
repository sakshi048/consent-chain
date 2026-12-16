package com.consentchain.aggregatorservice;

import com.consentchain.aggregatorservice.model.*;
import com.consentchain.aggregatorservice.repository.*;
import com.consentchain.aggregatorservice.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:aggregator_test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "fiu.base-url=http://localhost:8081",
        "partners.sync-poll-delay-ms=60000",
        "partners.http.max-attempts=1",
        "blockchain.enabled=false"
})
class AggregatorServiceApplicationTests {

    @Test
    void contextLoads() {
    }

    @MockBean FipClientService bank;
    @Autowired UserRepository users;
    @Autowired ConsentRepository consents;
    @Autowired AaDataRequestRepository requests;
    @Autowired ConsentService consentService;
    @Autowired PartnerSyncService sync;
    @Autowired PartnerSyncOperationRepository operations;
    @Autowired AuditLogRepository logs;
    @Autowired ConsentExpiryService expiry;

    @Test
    @Transactional
    void failedRevocationKeepsAccessBlockedAndOnlySuccessfulRetryConfirmsIt() {
        User owner = new User();
        owner.setName("Test user");
        owner.setUsername("test-owner");
        owner.setEmail("owner@example.invalid");
        owner.setPassword("unused-test-value");
        owner.setRole(Role.USER);
        users.save(owner);

        Consent consent = new Consent();
        consent.setConsentId("C-REVOKE");
        consent.setRequestId("REQ-REVOKE");
        consent.setFipId("HDFC");
        consent.setUser(owner);
        consent.setExpiresAt(LocalDateTime.now().plusDays(1));
        consent.setStatus(ConsentStatus.ACTIVE);
        consents.save(consent);
        AaDataRequest request = new AaDataRequest();
        request.setRequestId(consent.getRequestId());
        request.setUserId(owner.getId());
        request.setFiuId("BAJAJ");
        request.setPurpose("Test loan");
        request.setDataScopes("ACCOUNT");
        request.setConsentId(consent.getConsentId());
        request.setCreatedAt(LocalDateTime.now());
        request.setStatus(DataRequestStatus.DATA_RECEIVED);
        requests.saveAndFlush(request);

        assertTrue(active());
        consentService.revokeConsent("C-REVOKE");
        assertFalse(active());
        doThrow(new RuntimeException("Bank offline")).doNothing()
                .when(bank).revokeConsentAtFip("C-REVOKE", "HDFC");
        sync.processDueOperations();
        var operation = operations.findByOperationKey("FIP_CONSENT_REVOKE:C-REVOKE").orElseThrow();
        assertEquals(PartnerOperationStatus.FAILED, operation.getStatus());
        assertEquals(0, confirmations());
        assertFalse(active());
        sync.retry(operation.getId());
        sync.processDueOperations();
        sync.processDueOperations();
        verify(bank, times(2)).revokeConsentAtFip("C-REVOKE", "HDFC");
        assertEquals(PartnerOperationStatus.SUCCEEDED, operation.getStatus());
        assertEquals(1, confirmations());
        assertFalse(active());
        assertEquals(DataRequestStatus.DATA_RECEIVED, requests.findByRequestId("REQ-REVOKE").orElseThrow().getStatus());
    }

    @Test
    @Transactional
    void expiryIsRecordedOnceAndKeepsTheOriginalDecisionHistory() {
        User user = new User();
        user.setName("Expiry test");
        user.setUsername("expiry-owner");
        user.setEmail("expiry@example.invalid");
        user.setPassword("unused-test-value");
        user.setRole(Role.USER);
        users.save(user);
        var today = java.time.LocalDate.now();
        Consent consent = consentService.createConsent("EXP-1", user.getId(), "BAJAJ", "Test",
                java.util.List.of("ACCOUNT"), today, today, "HDFC");
        consent.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        consents.saveAndFlush(consent);
        expiry.expireDue();
        expiry.expireDue();
        assertEquals(ConsentStatus.EXPIRED, consent.getStatus());
        assertEquals(java.util.List.of(AuditAction.CONSENT_CREATED, AuditAction.CONSENT_EXPIRED),
                logs.findByConsentIdOrderByTimestampAscIdAsc(consent.getConsentId()).stream()
                        .map(AuditLog::getAction).toList());
    }

    private boolean active() {
        return consents.existsByConsentIdAndStatusAndExpiresAtAfter("C-REVOKE", ConsentStatus.ACTIVE, LocalDateTime.now());
    }

    private long confirmations() {
        return logs.findAll().stream().filter(log -> log.getDescription().equals("FIP confirmed revocation of consent C-REVOKE")).count();
    }
}
