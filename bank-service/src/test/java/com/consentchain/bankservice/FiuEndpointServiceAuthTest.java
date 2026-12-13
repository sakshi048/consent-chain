package com.consentchain.bankservice;

import com.consentchain.bankservice.controller.FiuController;
import com.consentchain.bankservice.dto.DataRequestCreateRequest;
import com.consentchain.bankservice.dto.DataRequestResponse;
import com.consentchain.bankservice.service.FiuDataRequestService;
import com.consentchain.bankservice.service.ServiceToServiceAuthService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;

class FiuEndpointServiceAuthTest {
    private final StubDataRequestService dataRequestService = new StubDataRequestService();
    private final FiuController controller = new FiuController(dataRequestService,
            new ServiceToServiceAuthService("test-internal-secret"));

    @Test
    void requestCreationRejectsMissingServiceCredential() {
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> controller.createDataRequest(null, new DataRequestCreateRequest()));
        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatusCode());
        assertEquals(0, dataRequestService.createCalls);
    }

    @Test
    void requestReadRejectsInvalidServiceCredential() {
        ResponseStatusException error = assertThrows(ResponseStatusException.class,
                () -> controller.getDataRequest("REQ-1", "invalid"));
        assertEquals(HttpStatus.UNAUTHORIZED, error.getStatusCode());
        assertEquals(0, dataRequestService.readCalls);
    }

    @Test
    void validAggregatorCredentialCanCreateRequest() {
        controller.createDataRequest("test-internal-secret", new DataRequestCreateRequest());
        assertEquals(1, dataRequestService.createCalls);
    }

    private static class StubDataRequestService extends FiuDataRequestService {
        private int createCalls;
        private int readCalls;

        private StubDataRequestService() { super(null, new ObjectMapper()); }

        @Override
        public DataRequestResponse createDataRequest(DataRequestCreateRequest request) {
            createCalls++;
            return new DataRequestResponse();
        }

        @Override
        public DataRequestResponse getDataRequest(String requestId) {
            readCalls++;
            return new DataRequestResponse();
        }
    }
}
