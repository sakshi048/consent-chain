package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.config.BlockchainProperties;
import com.consentchain.aggregatorservice.repository.BlockchainAuditEventRepository;
import org.junit.jupiter.api.Test;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.Mockito.*;

class IntegrationHealthServiceTest {
    private final BlockchainProperties config = new BlockchainProperties();
    private final BlockchainClient client = mock(BlockchainClient.class);
    private final IntegrationHealthService health = new IntegrationHealthService(
            mock(AaDataRequestService.class), mock(PartnerEndpointResolver.class),
            mock(org.springframework.web.client.RestTemplate.class),
            mock(BlockchainAuditEventRepository.class), config, Optional.of(client));

    @Test
    void disabledDoesNotContactLedger() {
        assertEquals("DISABLED", health.getHealth().get(0).get("status"));
        verifyNoInteractions(client);
    }

    @Test
    void checksLiveReadinessOnEveryRefresh() {
        config.setEnabled(true);
        when(client.isReady()).thenReturn(true, false);
        assertEquals("HEALTHY", health.getHealth().get(0).get("status"));
        assertEquals("DEGRADED", health.getHealth().get(0).get("status"));
    }
}
