package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.config.BlockchainProperties;
import com.consentchain.aggregatorservice.model.BlockchainAuditStatus;
import com.consentchain.aggregatorservice.repository.BlockchainAuditEventRepository;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpEntity;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
public class IntegrationHealthService {
    private final AaDataRequestService requests;
    private final PartnerEndpointResolver endpoints;
    private final RestTemplate restTemplate;
    private final BlockchainAuditEventRepository auditEvents;
    private final BlockchainProperties blockchain;

    public IntegrationHealthService(AaDataRequestService requests, PartnerEndpointResolver endpoints,
                                    RestTemplate restTemplate, BlockchainAuditEventRepository auditEvents,
                                    BlockchainProperties blockchain) {
        this.requests = requests;
        this.endpoints = endpoints;
        this.restTemplate = restTemplate;
        this.auditEvents = auditEvents;
        this.blockchain = blockchain;
    }

    public List<Map<String, Object>> getHealth() {
        List<Map<String, Object>> result = new ArrayList<>();
        for (String fiuId : requests.getVerifiedFius()) result.add(probe("FIU", fiuId, endpoints.fiu(fiuId)));
        for (String fipId : requests.getVerifiedFips()) result.add(probe("FIP", fipId, endpoints.fip(fipId)));
        long pending = auditEvents.countByStatus(BlockchainAuditStatus.PENDING);
        long submitted = auditEvents.countByStatus(BlockchainAuditStatus.SUBMITTED);
        long failed = auditEvents.countByStatus(BlockchainAuditStatus.FAILED);
        result.add(Map.of("type", "BLOCKCHAIN_AUDIT", "institutionId", "local Besu",
                "status", blockchain.isEnabled() ? "CONFIGURED" : "DISABLED",
                "checkedAt", LocalDateTime.now(), "detail", "Outbox counts: pending=" + pending
                        + ", submitted=" + submitted + ", failed=" + failed,
                "pending", pending, "submitted", submitted, "failed", failed));
        return result;
    }

    private Map<String, Object> probe(String type, String institutionId, String baseUrl) {
        String status = "DEGRADED";
        String detail = "Partner health endpoint did not respond";
        try {
            restTemplate.exchange(baseUrl + "/bank/health-check", HttpMethod.GET, HttpEntity.EMPTY, String.class);
            status = "HEALTHY";
            detail = "Partner health endpoint responded";
        } catch (RuntimeException ignored) {
            // Return a safe operational status; never include request headers or credentials.
        }
        return Map.of("type", type, "institutionId", institutionId, "status", status,
                "checkedAt", LocalDateTime.now(), "detail", detail);
    }
}
