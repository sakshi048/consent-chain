package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.LinkedBankAccount;
import com.consentchain.aggregatorservice.model.DataRequestStatus;
import com.consentchain.aggregatorservice.repository.AaDataRequestRepository;
import com.consentchain.aggregatorservice.repository.LinkedBankAccountRepository;
import com.consentchain.aggregatorservice.repository.ConsentRepository;
import com.consentchain.aggregatorservice.model.ConsentStatus;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DataRequestExecutionSecurityTest {
    private AaDataRequestRepository requests;
    private LinkedBankAccountRepository accounts;
    private FipDataService fip;
    private FiuClientService fiu;
    private ConsentRepository consents;
    private DataRequestExecutionService service;

    @BeforeEach
    void setUp() {
        requests = mock(AaDataRequestRepository.class);
        accounts = mock(LinkedBankAccountRepository.class);
        fip = mock(FipDataService.class);
        fiu = mock(FiuClientService.class);
        consents = mock(ConsentRepository.class);
        when(consents.existsByConsentIdAndStatusAndExpiresAtAfter(eq("C-1"), eq(ConsentStatus.ACTIVE), any()))
                .thenReturn(true);
        service = new DataRequestExecutionService(requests, accounts, fip, fiu, consents, mock(AuditService.class));
    }

    @Test
    void deniesExpiredOrRevokedConsentEvenWhenRequestStillShowsApproved() {
        when(requests.findByRequestIdForUpdate("REQ-1"))
                .thenReturn(Optional.of(request(DataRequestStatus.CONSENT_APPROVED)));
        when(consents.existsByConsentIdAndStatusAndExpiresAtAfter(eq("C-1"), eq(ConsentStatus.ACTIVE), any()))
                .thenReturn(false);
        assertThrows(IllegalStateException.class, () -> service.executeDataRequest("REQ-1", 10L));
        verifyNoInteractions(accounts, fip, fiu);
    }

    @Test
    void rejectsAccountIdNotOwnedByRequestUser() {
        AaDataRequest request = request(DataRequestStatus.CONSENT_APPROVED);
        when(requests.findByRequestIdForUpdate("REQ-1")).thenReturn(Optional.of(request));
        request.setApprovedAccountId(99L);
        when(accounts.findByIdAndUserId(99L, 7L)).thenReturn(Optional.empty());
        assertThrows(RuntimeException.class, () -> service.executeDataRequest("REQ-1", 99L));
        verifyNoInteractions(fip, fiu);
    }

    @Test
    void rejectsMissingSelectionEvenForVerifiedRequests() {
        var r = request(DataRequestStatus.CONSENT_APPROVED);
        r.setApprovedAccountId(null);
        when(requests.findByRequestIdForUpdate("REQ-1")).thenReturn(Optional.of(r));
        assertThrows(IllegalArgumentException.class, () -> service.executeDataRequest("REQ-1", 10L));
        verifyNoInteractions(accounts, fip, fiu);
    }

    @Test
    void discardsDataWhenConsentEndsDuringFetch() {
        var r = request(DataRequestStatus.CONSENT_APPROVED);
        var account = new LinkedBankAccount();
        account.setAccountNumber("12345678");
        account.setBankName("HDFC");
        account.setStatus("LINKED");
        when(requests.findByRequestIdForUpdate("REQ-1")).thenReturn(Optional.of(r));
        when(accounts.findByIdAndUserId(10L, 7L)).thenReturn(Optional.of(account));
        when(consents.existsByConsentIdAndStatusAndExpiresAtAfter(eq("C-1"), eq(ConsentStatus.ACTIVE), any()))
                .thenReturn(true, false);
        when(fip.fetchAccountData("12345678", "C-1", "HDFC")).thenReturn("private-data");
        assertEquals(false, service.executeDataRequest("REQ-1", 10L).get("success"));
        assertEquals("Consent ended before delivery", r.getLastError());
        verify(fiu).sendDataRequestResult(eq("REQ-1"), eq("C-1"), eq("BAJAJ"),
                eq("FULFILLMENT_FAILED"), eq(java.util.Map.of("message", r.getLastError())));
        verifyNoMoreInteractions(fiu);
    }

    @Test
    void preventsDuplicateDeliveryForCompletedRequest() {
        when(requests.findByRequestIdForUpdate("REQ-1"))
                .thenReturn(Optional.of(request(DataRequestStatus.DATA_RECEIVED)));
        var result = service.executeDataRequest("REQ-1", 10L);
        assertEquals(Boolean.TRUE, result.get("success"));
        assertEquals("DATA_RECEIVED", result.get("status"));
        verifyNoInteractions(accounts, fip, fiu);
    }

    @ParameterizedTest
    @CsvSource({"SBI,LINKED", ",LINKED", "HDFC,UNLINKED"})
    void rejectsInvalidAccountBeforeDelivery(String bank, String status) {
        AaDataRequest request = request(DataRequestStatus.CONSENT_APPROVED);
        LinkedBankAccount account = new LinkedBankAccount();
        account.setBankName(bank);
        account.setStatus(status);
        when(requests.findByRequestIdForUpdate("REQ-1")).thenReturn(Optional.of(request));
        when(accounts.findByIdAndUserId(10L, 7L)).thenReturn(Optional.of(account));

        assertThrows(RuntimeException.class, () -> service.executeDataRequest("REQ-1", 10L));
        verify(accounts).findByIdAndUserId(10L, 7L);
        verifyNoInteractions(fip, fiu);
        assertEquals(DataRequestStatus.CONSENT_APPROVED, request.getStatus());
    }

    @Test
    void persistsAttemptAndFailureWhenFipFetchFails() {
        AaDataRequest request = request(DataRequestStatus.CONSENT_APPROVED);
        LinkedBankAccount account = new LinkedBankAccount();
        account.setAccountNumber("12345678");
        account.setBankName("HDFC");
        account.setStatus("LINKED");
        when(requests.findByRequestIdForUpdate("REQ-1")).thenReturn(Optional.of(request));
        when(accounts.findByIdAndUserId(10L, 7L)).thenReturn(Optional.of(account));
        when(fip.fetchAccountData("12345678", "C-1", "HDFC")).thenThrow(new RuntimeException("FIP timeout"));

        var result = service.executeDataRequest("REQ-1", 10L);

        assertEquals(Boolean.FALSE, result.get("success"));
        assertEquals(DataRequestStatus.FULFILLMENT_FAILED, request.getStatus());
        assertEquals(1, request.getFulfillmentAttempts());
        assertEquals("FIP timeout", request.getLastError());
        verify(requests, atLeast(2)).save(request);
    }

    private AaDataRequest request(DataRequestStatus status) {
        AaDataRequest request = new AaDataRequest();
        request.setRequestId("REQ-1");
        request.setUserId(7L);
        request.setApprovedAccountId(10L);
        request.review("VERIFIED", 11L);
        request.setFiuId("BAJAJ");
        request.setFipId("HDFC");
        request.setPurpose("Demo");
        request.setDataScopes("ACCOUNT");
        request.setConsentId("C-1");
        request.setStatus(status);
        return request;
    }
}
