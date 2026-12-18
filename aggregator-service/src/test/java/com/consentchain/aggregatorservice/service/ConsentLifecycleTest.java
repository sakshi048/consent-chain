package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.model.*;
import com.consentchain.aggregatorservice.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ConsentLifecycleTest {
    private final ConsentRepository consents = mock(ConsentRepository.class);
    private final AaDataRequestRepository requests = mock(AaDataRequestRepository.class);
    private final PartnerSyncService sync = mock(PartnerSyncService.class);
    private final AuditService audit = mock(AuditService.class);
    private final BlockchainAuditService chain = mock(BlockchainAuditService.class);
    private final ConsentService service = new ConsentService(consents, mock(UserRepository.class),
            audit, requests, chain, sync, mock(LinkedBankAccountRepository.class));
    private final Consent consent = new Consent();
    private final AaDataRequest request = new AaDataRequest();

    @BeforeEach
    void setup() {
        consent.setConsentId("C1");
        consent.setFipId("HDFC");
        consent.setStatus(ConsentStatus.PENDING);
        consent.setDataScopes(List.of("ACCOUNT"));
        consent.setExpiresAt(LocalDateTime.now().plusDays(1));
        when(consents.findByConsentId("C1")).thenReturn(Optional.of(consent));
        when(consents.save(consent)).thenReturn(consent);
    }

    @Test
    void approvalWaitsForBank() {
        assertEquals(ConsentStatus.PENDING, service.approveConsent("C1", null).getStatus());
        verify(sync).enqueue(PartnerOperationType.FIP_CONSENT_REGISTER, "C1", "HDFC");
        verifyNoInteractions(chain);
    }

    @Test
    void expiredConsentCannotBeApproved() {
        consent.setExpiresAt(LocalDateTime.now().minusSeconds(1));
        assertThrows(IllegalStateException.class, () -> service.approveConsent("C1", null));
        verifyNoInteractions(sync, chain);
    }

    @Test
    void rejectionCancelsUnsentRegistration() {
        when(requests.findByConsentId("C1")).thenReturn(Optional.of(request));
        service.rejectConsent("C1");
        verify(sync).cancelUnsentConsentRegistration("C1");
        assertEquals(DataRequestStatus.REJECTED, request.getStatus());
        assertEquals(ConsentStatus.REJECTED, consent.getStatus());
        assertThrows(RuntimeException.class, () -> service.approveConsent("C1", null));
    }

    @ParameterizedTest
    @EnumSource(value = DataRequestStatus.class, names = {"DATA_RECEIVED", "CONSENT_APPROVED", "FULFILLMENT_FAILED"})
    void revocationPreservesDeliveredHistory(DataRequestStatus initial) {
        consent.setStatus(ConsentStatus.ACTIVE);
        request.setStatus(initial);
        when(requests.findByConsentIdForUpdate("C1")).thenReturn(Optional.of(request));
        service.revokeConsent("C1");
        assertEquals(ConsentStatus.REVOKED, consent.getStatus());
        assertEquals(initial == DataRequestStatus.DATA_RECEIVED ? initial : DataRequestStatus.REVOKED,
                request.getStatus());
        verify(sync).enqueue(PartnerOperationType.FIP_CONSENT_REVOKE, "C1", "HDFC");
        verify(audit).record(eq("C1"), isNull(), eq(AuditAction.CONSENT_REVOKED), contains("confirmation pending"));
        verify(chain).queueConsentEvent(consent, BlockchainConsentEventType.REVOKED);
        assertThrows(RuntimeException.class, () -> service.revokeConsent("C1"));
    }

    @Test
    void scopeListCannotSmuggleAdditionalCategories() {
        ConsentScopes.validate(List.of("ACCOUNT", "TRANSACTIONS", "LOANS"));
        assertThrows(IllegalArgumentException.class, () -> ConsentScopes.validate(List.of("ACCOUNT,LOANS")));
        assertThrows(IllegalArgumentException.class, () -> ConsentScopes.validate(List.of("ACCOUNT", "account")));
    }
}
