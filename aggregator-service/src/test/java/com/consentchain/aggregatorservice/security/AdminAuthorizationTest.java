package com.consentchain.aggregatorservice.security;

import com.consentchain.aggregatorservice.repository.AuditLogRepository;
import com.consentchain.aggregatorservice.repository.ConsentRepository;
import com.consentchain.aggregatorservice.repository.LinkedBankAccountRepository;
import com.consentchain.aggregatorservice.repository.UserRepository;
import com.consentchain.aggregatorservice.repository.AaDataRequestRepository;
import com.consentchain.aggregatorservice.repository.BlockchainAuditEventRepository;
import com.consentchain.aggregatorservice.repository.PartnerSyncOperationRepository;
import com.consentchain.aggregatorservice.service.IntegrationHealthService;
import com.consentchain.aggregatorservice.service.PartnerSyncService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.TestPropertySource;

import java.util.List;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest(com.consentchain.aggregatorservice.controller.AdminController.class)
@Import({AuthenticationFilter.class, AccessTokenService.class})
@TestPropertySource(properties = {"AA_AUTH_TOKEN_SECRET=test-aa-auth-secret-0123456789abcdef", "INSTITUTION_AUTH_TOKEN_SECRET=test-inst-auth-secret-0123456789abcdef"})
class AdminAuthorizationTest {
    @Autowired private MockMvc mockMvc;
    @Autowired private AccessTokenService tokenService;
    @MockitoBean private UserRepository userRepository;
    @MockitoBean private LinkedBankAccountRepository accountRepository;
    @MockitoBean private ConsentRepository consentRepository;
    @MockitoBean private AuditLogRepository auditLogRepository;
    @MockitoBean private AaDataRequestRepository dataRequestRepository;
    @MockitoBean private IntegrationHealthService integrationHealthService;
    @MockitoBean private BlockchainAuditEventRepository blockchainAuditEventRepository;
    @MockitoBean private PartnerSyncOperationRepository partnerSyncOperationRepository;
    @MockitoBean private PartnerSyncService partnerSyncService;

    @Test
    void unauthenticatedRequestIsRejected() throws Exception {
        mockMvc.perform(get("/aa/admin/users")).andExpect(status().isUnauthorized());
    }

    @Test
    void normalUserCannotAccessAdminEndpoints() throws Exception {
        mockMvc.perform(get("/aa/admin/users").header("Authorization", bearer("USER")))
                .andExpect(status().isForbidden());
    }

    @Test
    void adminCanAccessAdminEndpoints() throws Exception {
        when(userRepository.findAll()).thenReturn(List.of());
        mockMvc.perform(get("/aa/admin/users").header("Authorization", bearer("ADMIN")))
                .andExpect(status().isOk());
    }

    @Test
    void nonAdminCannotReadOrRetryPartnerOperations() throws Exception {
        mockMvc.perform(get("/aa/admin/partner-operations").header("Authorization", bearer("USER")))
                .andExpect(status().isForbidden());
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders
                        .post("/aa/admin/partner-operations/1/retry").header("Authorization", bearer("USER")))
                .andExpect(status().isForbidden());
    }

    private String bearer(String role) {
        return "Bearer " + tokenService.issue(10L, "test-account", role, null);
    }
}
