package com.consentchain.aggregatorservice.controller;
import com.consentchain.aggregatorservice.model.AuditLog;
import com.consentchain.aggregatorservice.dto.AdminViews;
import com.consentchain.aggregatorservice.repository.AuditLogRepository;
import com.consentchain.aggregatorservice.repository.ConsentRepository;
import com.consentchain.aggregatorservice.repository.LinkedBankAccountRepository;
import com.consentchain.aggregatorservice.repository.UserRepository;
import com.consentchain.aggregatorservice.repository.AaDataRequestRepository;
import com.consentchain.aggregatorservice.repository.BlockchainAuditEventRepository;
import com.consentchain.aggregatorservice.service.IntegrationHealthService;
import com.consentchain.aggregatorservice.dto.InstitutionDataRequestResponse;
import com.consentchain.aggregatorservice.dto.AdminBlockchainAuditResponse;
import com.consentchain.aggregatorservice.dto.AdminPartnerOperationResponse;
import com.consentchain.aggregatorservice.repository.PartnerSyncOperationRepository;
import com.consentchain.aggregatorservice.service.PartnerSyncService;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/aa/admin")
public class AdminController {

    private final UserRepository userRepository;
    private final LinkedBankAccountRepository accountRepository;
    private final ConsentRepository consentRepository;
    private final AuditLogRepository auditLogRepository;
    private final AaDataRequestRepository dataRequestRepository;
    private final IntegrationHealthService integrationHealthService;
    private final BlockchainAuditEventRepository blockchainAuditEventRepository;
    private final PartnerSyncOperationRepository partnerSyncOperationRepository;
    private final PartnerSyncService partnerSyncService;

    public AdminController(
            UserRepository userRepository,
            LinkedBankAccountRepository accountRepository,
            ConsentRepository consentRepository,
            AuditLogRepository auditLogRepository,
            AaDataRequestRepository dataRequestRepository,
            IntegrationHealthService integrationHealthService,
            BlockchainAuditEventRepository blockchainAuditEventRepository,
            PartnerSyncOperationRepository partnerSyncOperationRepository,
            PartnerSyncService partnerSyncService) {

        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.consentRepository = consentRepository;
        this.auditLogRepository = auditLogRepository;
        this.dataRequestRepository = dataRequestRepository;
        this.integrationHealthService = integrationHealthService;
        this.blockchainAuditEventRepository = blockchainAuditEventRepository;
        this.partnerSyncOperationRepository = partnerSyncOperationRepository;
        this.partnerSyncService = partnerSyncService;
    }

    @GetMapping("/users")
    public List<AdminViews.UserSummary> users() {
        return userRepository.findAll().stream().map(AdminViews.UserSummary::from).toList();
    }

    @GetMapping("/accounts")
    public List<AdminViews.AccountSummary> accounts() {
        return accountRepository.findAll().stream().map(AdminViews.AccountSummary::from).toList();
    }

    @GetMapping("/consents")
    public List<AdminViews.ConsentSummary> consents() {
        return consentRepository.findAll().stream().map(AdminViews.ConsentSummary::from).toList();
    }

    @GetMapping("/audit-logs")
    public List<AuditLog> auditLogs() {
        return auditLogRepository.findTop500ByOrderByTimestampDescIdDesc();
    }

    @GetMapping("/blockchain-audit")
    public List<AdminBlockchainAuditResponse> blockchainAudit() {
        return blockchainAuditEventRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(AdminBlockchainAuditResponse::from).toList();
    }

    @GetMapping("/workflows")
    public List<InstitutionDataRequestResponse> workflows() {
        return dataRequestRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(InstitutionDataRequestResponse::from).toList();
    }

    @GetMapping("/integrations")
    public List<java.util.Map<String, Object>> integrations() {
        return integrationHealthService.getHealth();
    }

    @GetMapping("/partner-operations")
    public List<AdminPartnerOperationResponse> partnerOperations() {
        return partnerSyncOperationRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(AdminPartnerOperationResponse::from).toList();
    }

    @PostMapping("/partner-operations/{id}/retry")
    public AdminPartnerOperationResponse retryPartnerOperation(@PathVariable Long id) {
        return AdminPartnerOperationResponse.from(partnerSyncService.retry(id));
    }
}
