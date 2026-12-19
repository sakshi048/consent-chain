package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.dto.AaDataRequestCreateRequest;
import com.consentchain.aggregatorservice.model.*;
import com.consentchain.aggregatorservice.repository.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class PartnerSyncService {
    private static final Logger log = LoggerFactory.getLogger(PartnerSyncService.class);
    private final PartnerSyncOperationRepository operations;
    private final AaDataRequestRepository requests;
    private final ConsentRepository consents;
    private final UserRepository users;
    private final LinkedBankAccountRepository accounts;
    private final FiuClientService fiuClient;
    private final FipClientService fipClient;
    private final AuditService audit;
    private final BlockchainAuditService blockchainAudit;
    private final TransactionTemplate transactionTemplate;

    @Value("${partners.http.max-attempts:3}")
    private int maxAttempts;

    public PartnerSyncService(PartnerSyncOperationRepository operations, AaDataRequestRepository requests,
                              ConsentRepository consents, UserRepository users, FiuClientService fiuClient,
                              FipClientService fipClient, AuditService audit, BlockchainAuditService blockchainAudit,
                              PlatformTransactionManager transactionManager, LinkedBankAccountRepository accounts) {
        this.accounts = accounts;
        this.operations = operations;
        this.requests = requests;
        this.consents = consents;
        this.users = users;
        this.fiuClient = fiuClient;
        this.fipClient = fipClient;
        this.audit = audit;
        this.blockchainAudit = blockchainAudit;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
    }

    @Transactional
    public PartnerSyncOperation enqueue(PartnerOperationType type, String referenceId, String institutionId) {
        String key = type.name() + ":" + referenceId;
        return operations.findByOperationKey(key).orElseGet(() -> operations.save(
                new PartnerSyncOperation(key, type, referenceId, institutionId)));
    }

    public boolean registrationPending(String consentId) {
        return operations.findByOperationKey(PartnerOperationType.FIP_CONSENT_REGISTER.name() + ":" + consentId)
                .isPresent();
    }

    @Scheduled(fixedDelayString = "${partners.sync-poll-delay-ms:5000}")
    public void processDueOperations() {
        if (maxAttempts < 1) return;
        List<PartnerSyncOperation> due = operations.findTop50ByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(
                List.of(PartnerOperationStatus.PENDING, PartnerOperationStatus.RETRY), LocalDateTime.now());
        for (PartnerSyncOperation operation : due) {
            try {
                transactionTemplate.execute(status -> processInTransaction(operation.getId()));
            } catch (RuntimeException e) {
                log.error("Partner sync operation {} could not be processed", operation.getId(), e);
            }
        }
    }

    @Transactional
    public PartnerSyncOperation retry(Long id) {
        PartnerSyncOperation operation = operations.findByIdForUpdate(id)
                .orElseThrow(() -> new IllegalArgumentException("Partner operation not found"));
        operation.queueRetry();
        return operations.save(operation);
    }

    @Transactional
    public void cancelUnsentConsentRegistration(String consentId) {
        operations.findByOperationKey(PartnerOperationType.FIP_CONSENT_REGISTER.name() + ":" + consentId)
                .filter(op -> op.getStatus() != PartnerOperationStatus.SUCCEEDED && op.getStatus() != PartnerOperationStatus.CANCELLED)
                .ifPresent(op -> {
                    if (op.getAttempts() > 0) throw new IllegalStateException("FIP registration is already being reconciled; wait for it to finish before rejecting this consent");
                    op.cancel();
                    operations.save(op);
                });
    }

    private PartnerSyncOperation processInTransaction(Long id) {
        PartnerSyncOperation operation = operations.findByIdForUpdate(id)
                .orElseThrow(() -> new IllegalArgumentException("Partner operation not found"));
        if (operation.getStatus() == PartnerOperationStatus.SUCCEEDED || operation.getStatus() == PartnerOperationStatus.CANCELLED
                || operation.getStatus() == PartnerOperationStatus.FAILED) return operation;
        if (operation.getNextAttemptAt().isAfter(LocalDateTime.now())) return operation;
        operation.beginAttempt();
        operations.saveAndFlush(operation);
        try {
            switch (operation.getOperationType()) {
                case FIU_REQUEST_CREATE -> syncFiuRequest(operation.getReferenceId(), operation.getInstitutionId());
                case FIP_CONSENT_REGISTER -> {
                    if (!syncFipConsent(operation.getReferenceId())) {
                        operation.cancel();
                        return operations.save(operation);
                    }
                }
                case FIP_CONSENT_REVOKE -> syncFipRevocation(operation.getReferenceId());
            }
            operation.succeeded();
        } catch (PartnerCallFailure e) {
            operation.failed(e.getMessage(), maxAttempts);
            log.warn("Partner operation {} for {} failed on attempt {}: {}", operation.getOperationType(),
                    operation.getReferenceId(), operation.getAttempts(), operation.getLastError());
        }
        return operations.save(operation);
    }

    private void syncFiuRequest(String requestId, String fiuId) {
        AaDataRequest request = requests.findByRequestId(requestId)
                .orElseThrow(() -> new IllegalStateException("Local data request no longer exists"));
        String pan = users.findById(request.getUserId()).orElseThrow().getPanNumber();
        AaDataRequestCreateRequest payload = new AaDataRequestCreateRequest();
        payload.setRequestId(request.getRequestId());
        payload.setCustomerPan(pan);
        payload.setFiuId(fiuId);
        // Keep the original FIU payload stable even if approval precedes a retry.
        payload.setFipId(request.getApprovedAccountId() == null ? request.getFipId() : null);
        payload.setPurpose(request.getPurpose());
        payload.setDataScopes(List.of(request.getDataScopes().split(",")));
        payload.setFromDate(request.getFromDate());
        payload.setToDate(request.getToDate());
        callPartner(() -> fiuClient.createDataRequest(payload, fiuId));
    }

    private boolean syncFipConsent(String consentId) {
        Consent consent = consents.findByConsentId(consentId).orElseThrow(() -> new IllegalStateException("Consent no longer exists"));
        if (consent.getStatus() != ConsentStatus.PENDING) return consent.getStatus() == ConsentStatus.ACTIVE;
        if (consent.getExpiresAt() == null || !consent.getExpiresAt().isAfter(LocalDateTime.now())) {
            // The expiry worker owns the consent and request transitions.
            return false;
        }
        String scope = String.join(",", consent.getDataScopes());
        String account = requests.findByConsentId(consentId)
                .filter(r -> consent.getUser().getId().equals(r.getUserId()) && r.getApprovedAccountId() != null)
                .flatMap(r -> accounts.findByIdAndUserId(r.getApprovedAccountId(), r.getUserId()))
                .filter(a -> "LINKED".equalsIgnoreCase(a.getStatus()) && consent.getFipId() != null
                        && consent.getFipId().equalsIgnoreCase(a.getBankName()))
                .map(LinkedBankAccount::getAccountNumber)
                .orElseThrow(() -> new PartnerCallFailure(new IllegalStateException("Approved account unavailable")));
        callPartner(() -> fipClient.registerConsentAtFip(consentId, consent.getPurpose(), scope, consent.getExpiresAt(),
                consent.getUser().getPanNumber(), consent.getFromDate(), consent.getToDate(), consent.getFipId(), account));
        // Registration may have crossed the deadline while waiting for a remote response.
        if (!consent.getExpiresAt().isAfter(LocalDateTime.now())) return false;
        consent.setStatus(ConsentStatus.ACTIVE);
        consents.save(consent);
        requests.findByConsentId(consentId).ifPresent(request -> {
            request.setStatus(DataRequestStatus.CONSENT_APPROVED);
            requests.save(request);
        });
        audit.record(consentId, consent.getUser(), AuditAction.CONSENT_APPROVED, "Approved consent " + consentId + " and registered it at FIP");
        blockchainAudit.queueConsentEvent(consent, BlockchainConsentEventType.APPROVED);
        return true;
    }

    private void syncFipRevocation(String consentId) {
        Consent consent = consents.findByConsentId(consentId).orElseThrow(() -> new IllegalStateException("Consent no longer exists"));
        callPartner(() -> fipClient.revokeConsentAtFip(consentId, consent.getFipId()));
        audit.record(consentId, consent.getUser(), AuditAction.REVOCATION_CONFIRMED,
                "FIP confirmed revocation of consent " + consentId);
    }

    // Persist remote failures for retry. Local persistence or audit errors must roll back the unit of work.
    private static void callPartner(Runnable call) {
        try {
            call.run();
        } catch (RuntimeException error) {
            throw new PartnerCallFailure(error);
        }
    }

    private static final class PartnerCallFailure extends RuntimeException {
        PartnerCallFailure(RuntimeException cause) {
            super(cause instanceof org.springframework.web.client.RestClientResponseException response
                    ? "Partner returned HTTP " + response.getStatusCode().value()
                    : "Partner call failed (" + cause.getClass().getSimpleName() + ")", cause);
        }
    }
}
