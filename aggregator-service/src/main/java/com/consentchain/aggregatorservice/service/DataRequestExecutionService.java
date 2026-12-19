package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.model.AuditAction;
import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.ConsentStatus;
import com.consentchain.aggregatorservice.repository.ConsentRepository;
import java.time.LocalDateTime;
import com.consentchain.aggregatorservice.model.DataRequestStatus;
import com.consentchain.aggregatorservice.model.LinkedBankAccount;
import com.consentchain.aggregatorservice.repository.AaDataRequestRepository;
import com.consentchain.aggregatorservice.repository.LinkedBankAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.Map;

@Service
public class DataRequestExecutionService {

    private final AaDataRequestRepository dataRequestRepository;
    private final LinkedBankAccountRepository linkedBankAccountRepository;

    private final FipDataService fipDataService;

    private final FiuClientService fiuClientService;
    private final ConsentRepository consents;
    private final AuditService audit;

    public DataRequestExecutionService(
            AaDataRequestRepository dataRequestRepository,
            LinkedBankAccountRepository linkedBankAccountRepository,
            FipDataService fipDataService,
            FiuClientService fiuClientService,
            ConsentRepository consents, AuditService audit) {
        this.audit = audit;

        this.dataRequestRepository =
                dataRequestRepository;
        this.linkedBankAccountRepository = linkedBankAccountRepository;

        this.fipDataService =
                fipDataService;

        this.fiuClientService =
                fiuClientService;
        this.consents = consents;
    }

    // =========================================================
    // EXECUTE DATA REQUEST
    // =========================================================

    @Transactional
    public Map<String, Object> executeDataRequest(
            String requestId,
            Long linkedAccountId) {

        AaDataRequest request =
                dataRequestRepository
                .findByRequestIdForUpdate(requestId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Data request not found"));

        // -----------------------------------------------------
        // CHECK CONSENT
        // -----------------------------------------------------

        if (request.getStatus() == DataRequestStatus.DATA_RECEIVED) {
            return Map.of("success", true, "requestId", requestId, "status", "DATA_RECEIVED",
                    "message", "This request was already delivered; duplicate delivery was prevented");
        }
        if (request.getStatus() != DataRequestStatus.CONSENT_APPROVED
                && request.getStatus() != DataRequestStatus.FULFILLMENT_FAILED
                && request.getStatus() != DataRequestStatus.DATA_REQUESTED) {

            throw new RuntimeException(
                    "Consent has not been approved");
        }

        if (request.getConsentId() == null ||
                request.getConsentId().isBlank()) {

            throw new RuntimeException(
                    "Consent ID is missing");
        }

        if (!consents.existsByConsentIdAndStatusAndExpiresAtAfter(
                request.getConsentId(), ConsentStatus.ACTIVE, LocalDateTime.now())) {
            throw new IllegalStateException("An active, unexpired consent is required for delivery");
        }

        if (linkedAccountId == null) {

            throw new RuntimeException(
                    "A linked bank account must be selected");
        }

        if (!linkedAccountId.equals(request.getApprovedAccountId())) {
            throw new IllegalArgumentException("Use the account selected when you approved this request");
        }

        LinkedBankAccount selectedAccount = linkedBankAccountRepository
                .findByIdAndUserId(linkedAccountId, request.getUserId())
                .filter(account -> "LINKED".equalsIgnoreCase(account.getStatus()))
                .orElseThrow(() -> new RuntimeException(
                        "Selected account is not linked to the user who owns this request"));
        if (!sameInstitution(selectedAccount.getBankName(), request.getFipId())) {
            throw new RuntimeException("Select a linked account from the FIP named in this request");
        }
        String accountNumber = selectedAccount.getAccountNumber();

        // -----------------------------------------------------
        // DATA REQUESTED
        // -----------------------------------------------------

        if (!"VERIFIED".equals(request.getBankReview())) {
            throw new IllegalStateException("The bank must verify the linked account before delivery.");
        }
        audit.record(request.getConsentId(), null, AuditAction.DELIVERY_REQUESTED,
                "Delivery requested for " + requestId);
        request.setStatus(DataRequestStatus.DATA_REQUESTED);
        request.setFulfillmentAttempts(request.getFulfillmentAttempts() + 1);
        request.setLastAttemptAt(java.time.LocalDateTime.now());
        request.setLastError(null);
        dataRequestRepository.save(request);

        Map<String, Object> response =
                new LinkedHashMap<>();

        response.put(
                "requestId",
                request.getRequestId());

        response.put(
                "consentId",
                request.getConsentId());

        response.put(
                "purpose",
                request.getPurpose());

        response.put(
                "dataScopes",
                request.getDataScopes());



        try {
            String scopes = request.getDataScopes();
            String consentId = request.getConsentId();
            String fipId = request.getFipId();
            if (hasScope(scopes, "ACCOUNT")) {
                response.put("accountNumber", accountNumber);
                response.put("account", fipDataService.fetchAccountData(accountNumber, consentId, fipId));
            }
            if (hasScope(scopes, "TRANSACTIONS")) {
                response.put("transactions", fipDataService.fetchTransactions(accountNumber, consentId,
                        request.getFromDate().toString(), request.getToDate().toString(), fipId));
            }
            if (hasScope(scopes, "LOANS")) {
                response.put("loans", fipDataService.fetchLoans(accountNumber, consentId, fipId));
            }
            // A partner fetch may outlast the grant.
            if (!consents.existsByConsentIdAndStatusAndExpiresAtAfter(
                    consentId, ConsentStatus.ACTIVE, LocalDateTime.now())) {
                throw new IllegalStateException("Consent ended before delivery");
            }
            response.put("status", DataRequestStatus.DATA_RECEIVED);
            fiuClientService.sendDataRequestResult(requestId, consentId, request.getFiuId(), "DATA_RECEIVED", response);
        } catch (RuntimeException e) {
            String reason = e instanceof org.springframework.web.client.RestClientException
                    ? "Partner unavailable or request declined"
                    : e.getMessage() == null ? "Partner fulfillment failed" : e.getMessage();
            if (reason.length() > 1000) reason = reason.substring(0, 1000);
            audit.record(request.getConsentId(), null, AuditAction.DELIVERY_FAILED,
                    "Delivery failed for " + requestId);
            request.setStatus(DataRequestStatus.FULFILLMENT_FAILED);
            request.setLastError(reason);
            dataRequestRepository.save(request);
            try {
                fiuClientService.sendDataRequestResult(request.getRequestId(), request.getConsentId(), request.getFiuId(),
                        "FULFILLMENT_FAILED", Map.of("message", reason));
            } catch (Exception ignored) {
                // Durable request status is retained for Admin retry/reconciliation.
            }
            return Map.of("success", false, "requestId", requestId,
                    "status", DataRequestStatus.FULFILLMENT_FAILED, "message", reason,
                    "fulfillmentAttempts", request.getFulfillmentAttempts());
        }
        audit.record(request.getConsentId(), null, AuditAction.DATA_DELIVERED,
                "Delivery confirmed for " + requestId);
        request.setStatus(DataRequestStatus.DATA_RECEIVED);
        request.setLastError(null);
        dataRequestRepository.save(request);
        return response;
    }

    // =========================================================
    // CHECK DATA SCOPE
    // =========================================================

    private boolean hasScope(
            String scopes,
            String requiredScope) {

        if (scopes == null ||
                scopes.isBlank()) {

            return false;
        }

        String[] scopeArray =
                scopes.split(",");

        for (String scope : scopeArray) {

            if (scope.trim()
                    .equalsIgnoreCase(
                            requiredScope)) {

                return true;
            }
        }

        return false;
    }

    private boolean sameInstitution(String bankName, String fipId) {
        String bank = normalizeInstitution(bankName).replace("BANK", "").replace("LIMITED", "").replace("LTD", "");
        String fip = normalizeInstitution(fipId).replace("BANK", "").replace("LIMITED", "").replace("LTD", "");
        return !bank.isBlank() && bank.equals(fip);
    }

    private String normalizeInstitution(String value) {
        return value == null ? "" : value.toUpperCase(java.util.Locale.ROOT).replaceAll("[^A-Z0-9]", "");
    }
}
