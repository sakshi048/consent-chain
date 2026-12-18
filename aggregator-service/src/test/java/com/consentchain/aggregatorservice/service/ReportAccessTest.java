package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.controller.AaDataRequestController;
import com.consentchain.aggregatorservice.model.*;
import com.consentchain.aggregatorservice.repository.AaDataRequestRepository;
import com.consentchain.aggregatorservice.security.*;
import org.junit.jupiter.api.Test;
import java.util.*;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ReportAccessTest {
    final ConsentService consents = mock(ConsentService.class);
    final FiuClientService partner = mock(FiuClientService.class);
    final AaDataRequestRepository requests = mock(AaDataRequestRepository.class);
    final AaDataRequestController api = new AaDataRequestController(
            new AaDataRequestService(requests, null, consents, partner, null), new ResourceAuthorizationService());
    final AuthenticatedPrincipal lender = new AuthenticatedPrincipal(1L, "demo", "FIU", "DEMO");
    final AaDataRequest row = new AaDataRequest();

    ReportAccessTest() {
        row.setRequestId("R");
        row.setFiuId("DEMO");
        row.setConsentId("C");
        row.setStatus(DataRequestStatus.DATA_RECEIVED);
        when(requests.findByRequestId("R")).thenReturn(Optional.of(row));
    }

    @Test void inactiveGrantBlocksAndAuditsWithoutFetching() {
        var response = api.getDataRequestResult("R", lender);
        assertEquals(403, response.getStatusCode().value());
        assertEquals("no-store", response.getHeaders().getCacheControl());
        verify(partner, never()).getDataRequestResult(any(), any());
        verify(consents).recordBlockedReport(row);
    }

    @Test void revocationDuringFetchDiscardsPayload() {
        when(consents.allowsReport(row)).thenReturn(true, false);
        when(partner.getDataRequestResult("R","DEMO")).thenReturn(Map.of("responseData","private"));
        var response = api.getDataRequestResult("R", lender);
        assertEquals(403, response.getStatusCode().value());
        assertFalse(String.valueOf(response.getBody()).contains("private"));
        verify(consents).recordBlockedReport(row);
    }

    @Test void activeGrantReturnsUncachedReport() {
        when(consents.allowsReport(row)).thenReturn(true);
        var response = api.getDataRequestResult("R", lender);
        assertEquals(200, response.getStatusCode().value());
        assertEquals("no-store", response.getHeaders().getCacheControl());
        verify(consents, never()).recordBlockedReport(any());
    }
}
