package com.consentchain.aggregatorservice.security;

import com.consentchain.aggregatorservice.controller.AaDataRequestController;
import com.consentchain.aggregatorservice.dto.InstitutionDataRequestResponse;
import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.Consent;
import com.consentchain.aggregatorservice.model.ConsentStatus;
import com.consentchain.aggregatorservice.model.DataRequestStatus;
import com.consentchain.aggregatorservice.service.AaDataRequestService;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertInstanceOf;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;

class InstitutionDataRequestAccessTest {
    private final StubDataRequestService dataRequestService = new StubDataRequestService();
    private final AaDataRequestController controller = new AaDataRequestController(
            dataRequestService, new ResourceAuthorizationService());

    @Test
    void fiuGetsOnlyItsInstitutionRequests() {
        AuthenticatedPrincipal principal = new AuthenticatedPrincipal(12L, "fiu", "FIU", "FIU-1");
        ResponseEntity<?> response = controller.listDataRequests(principal);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("FIU-1", dataRequestService.requestedFiu);
        Object body = response.getBody();
        assertInstanceOf(List.class, body);
        assertEquals("REQ-FIU-1", ((InstitutionDataRequestResponse) ((List<?>) body).get(0)).requestId());
    }

    @Test
    void fipGetsOnlyAssignedInstitutionRequestList() {
        AuthenticatedPrincipal principal = new AuthenticatedPrincipal(13L, "fip", "FIP", "FIP-1");
        ResponseEntity<?> response = controller.listDataRequests(principal);
        assertEquals(HttpStatus.OK, response.getStatusCode());
        assertEquals("FIP-1", dataRequestService.requestedFip);
    }

    @Test
    void normalUserCannotListInstitutionRequests() {
        ResponseEntity<?> response = controller.listDataRequests(new AuthenticatedPrincipal(14L, "user", "USER", null));
        assertEquals(HttpStatus.FORBIDDEN, response.getStatusCode());
        assertInstanceOf(String.class, response.getBody());
    }

    @Test
    void fipCannotReadPendingOrRejectedRequestByDirectId() {
        AuthenticatedPrincipal fip = new AuthenticatedPrincipal(13L, "fip", "FIP", "FIP-1");
        ResourceAuthorizationService authorization = new ResourceAuthorizationService();
        AaDataRequest request = new AaDataRequest();
        request.setFipId("FIP-1");

        request.setStatus(DataRequestStatus.PENDING_CONSENT);
        assertThrows(ResponseStatusException.class, () -> authorization.requireDataRequestRead(request, fip));

        request.setStatus(DataRequestStatus.REJECTED);
        assertThrows(ResponseStatusException.class, () -> authorization.requireDataRequestRead(request, fip));

        request.setStatus(DataRequestStatus.CONSENT_APPROVED);
        assertDoesNotThrow(() -> authorization.requireDataRequestRead(request, fip));
    }

    @Test
    void fipCannotReadPendingOrRejectedConsent() {
        AuthenticatedPrincipal fip = new AuthenticatedPrincipal(13L, "fip", "FIP", "FIP-1");
        ResourceAuthorizationService authorization = new ResourceAuthorizationService();
        Consent consent = new Consent();
        consent.setFipId("FIP-1");

        consent.setStatus(ConsentStatus.PENDING);
        assertThrows(ResponseStatusException.class, () -> authorization.requireConsentRead(consent, fip));

        consent.setStatus(ConsentStatus.REJECTED);
        assertThrows(ResponseStatusException.class, () -> authorization.requireConsentRead(consent, fip));

        consent.setStatus(ConsentStatus.ACTIVE);
        assertDoesNotThrow(() -> authorization.requireConsentRead(consent, fip));
    }

    private static class StubDataRequestService extends AaDataRequestService {
        private String requestedFiu;
        private String requestedFip;

        private StubDataRequestService() { super(null, null, null, null, null); }

        @Override
        public List<AaDataRequest> getRequestsForFiu(String fiuId) {
            requestedFiu = fiuId;
            return List.of(request("REQ-FIU-1"));
        }

        @Override
        public List<AaDataRequest> getRequestsForFip(String fipId) {
            requestedFip = fipId;
            return List.of(request("REQ-FIP-1"));
        }

        private static AaDataRequest request(String id) {
            AaDataRequest request = new AaDataRequest();
            request.setRequestId(id);
            return request;
        }
    }
}
