package com.consentchain.aggregatorservice.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import com.consentchain.aggregatorservice.dto.AaDataRequestCreateRequest;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.Map;

@Service
public class FiuClientService {

    private final RestTemplate restTemplate;
    private final PartnerEndpointResolver endpoints;

    @Value("${BANK_SERVICE_AUTH_TOKEN:}")
    private String bankServiceAuthToken;

    public FiuClientService(
            RestTemplate restTemplate,
            PartnerEndpointResolver endpoints) {

        this.restTemplate =
                restTemplate;
        this.endpoints = endpoints;
    }

    // =========================================================
    // SEND DATA REQUEST RESULT TO FIU
    // =========================================================

    public void sendDataRequestResult(
            String requestId,
            String consentId,
            String fiuId,
            String status,
            Object data) {

        String url =
                endpoints.fiu(fiuId)
                        + "/fiu/data-request/"
                        + requestId
                        + "/result";

        Map<String, Object> body =
                new HashMap<>();

        body.put(
                "consentId",
                consentId);

        body.put(
                "status",
                status);

        body.put(
                "data",
                data);

        HttpHeaders headers = serviceHeaders();

        headers.setContentType(
                MediaType.APPLICATION_JSON);

        HttpEntity<Map<String, Object>> entity =
                new HttpEntity<>(
                        body,
                        headers);

        ResponseEntity<String> response =
                restTemplate.exchange(
                        url,
                        HttpMethod.POST,
                        entity,
                        String.class);

        if (!response.getStatusCode()
                .is2xxSuccessful()) {

            throw new RuntimeException(
                    "FIU returned status: "
                            + response.getStatusCode());
        }
    }

    public void createDataRequest(AaDataRequestCreateRequest request, String fiuId) {
        Map<String, Object> body = new HashMap<>();
        body.put("requestId", request.getRequestId());
        body.put("customerPan", request.getCustomerPan());
        body.put("purpose", request.getPurpose());
        body.put("dataScope", String.join(",", request.getDataScopes()));
        body.put("fromDate", request.getFromDate());
        body.put("toDate", request.getToDate());
        body.put("fipId", request.getFipId());
        restTemplate.exchange(endpoints.fiu(fiuId) + "/fiu/data-request", HttpMethod.POST,
                new HttpEntity<>(body, serviceHeaders()), String.class);
    }

    public Map<String, Object> getDataRequestResult(String requestId, String fiuId) {
        ResponseEntity<Map> response = restTemplate.exchange(
                endpoints.fiu(fiuId) + "/fiu/data-request/" + requestId, HttpMethod.GET,
                new HttpEntity<>(serviceHeaders()), Map.class);
        Map<?, ?> body = response.getBody();
        Map<String, Object> safe = new HashMap<>();
        if (body != null) {
            safe.put("requestId", body.get("requestId"));
            safe.put("status", body.get("status"));
            safe.put("consentId", body.get("consentId"));
            safe.put("responseData", body.get("responseData"));
        }
        return safe;
    }

    private HttpHeaders serviceHeaders() {
        if (bankServiceAuthToken == null || bankServiceAuthToken.isBlank()) {
            throw new IllegalStateException("BANK_SERVICE_AUTH_TOKEN is required for FIU data requests");
        }
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-Internal-Service-Token", bankServiceAuthToken);
        return headers;
    }
}
