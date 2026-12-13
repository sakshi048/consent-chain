package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.LinkedBankAccount;
import com.consentchain.aggregatorservice.model.DataRequestStatus;
import com.consentchain.aggregatorservice.repository.AaDataRequestRepository;
import com.consentchain.aggregatorservice.repository.LinkedBankAccountRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class DataRequestExecutionSecurityTest {
    private AaDataRequestRepository requests;
    private LinkedBankAccountRepository accounts;
    private FipDataService fip;
    private FiuClientService fiu;
    private PartnerSyncService partnerSync;
    private DataRequestExecutionService service;

    @BeforeEach
    void setUp() {
        requests = mock(AaDataRequestRepository.class);
        accounts = mock(LinkedBankAccountRepository.class);
        fip = mock(FipDataService.class);
        fiu = mock(FiuClientService.class);
        partnerSync = mock(PartnerSyncService.class);
        service = new DataRequestExecutionService(requests, accounts, fip, fiu, partnerSync);
    }

    @Test
    void rejectsAccountIdNotOwnedByRequestUser() {
        AaDataRequest request = request(DataRequestStatus.CONSENT_APPROVED);
        when(requests.findByRequestIdForUpdate("REQ-1")).thenReturn(Optional.of(request));
        when(accounts.findByIdAndUserId(99L, 7L)).thenReturn(Optional.empty());
        assertThrows(RuntimeException.class, () -> service.executeDataRequest("REQ-1", 99L));
        verifyNoInteractions(fip, fiu);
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

    @Test
    void persistsAttemptAndFailureWhenFipFetchFails() {
        AaDataRequest request = request(DataRequestStatus.CONSENT_APPROVED);
        LinkedBankAccount account = new LinkedBankAccount();
        account.setAccountNumber("12345678");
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
        request.setFiuId("BAJAJ");
        request.setFipId("HDFC");
        request.setPurpose("Demo");
        request.setDataScopes("ACCOUNT");
        request.setConsentId("C-1");
        request.setStatus(status);
        return request;
    }
}
