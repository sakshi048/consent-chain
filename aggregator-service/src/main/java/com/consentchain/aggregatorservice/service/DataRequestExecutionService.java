package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.model.AaDataRequest;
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
    private final PartnerSyncService partnerSyncService;

    public DataRequestExecutionService(
            AaDataRequestRepository dataRequestRepository,
            LinkedBankAccountRepository linkedBankAccountRepository,
            FipDataService fipDataService,
            FiuClientService fiuClientService,
            PartnerSyncService partnerSyncService) {

        this.dataRequestRepository =
                dataRequestRepository;
        this.linkedBankAccountRepository = linkedBankAccountRepository;

        this.fipDataService =
                fipDataService;

        this.fiuClientService =
                fiuClientService;
        this.partnerSyncService = partnerSyncService;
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

        if (partnerSyncService.hasPendingRevocation(request.getConsentId())) {
            throw new RuntimeException("Consent revocation is being synchronized; fulfillment is temporarily blocked");
        }

        if (linkedAccountId == null) {

            throw new RuntimeException(
                    "A linked bank account must be selected");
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

        response.put(
                "accountNumber",
                accountNumber);

        try {
        // -----------------------------------------------------
        // ACCOUNT
        // -----------------------------------------------------

        if (hasScope(
                request.getDataScopes(),
                "ACCOUNT")) {

            String accountData =
                    fipDataService.fetchAccountData(
                            accountNumber,
                                    request.getConsentId(), request.getFipId());

            response.put(
                    "account",
                    accountData);
        }

        // -----------------------------------------------------
        // TRANSACTIONS
        // -----------------------------------------------------

        if (hasScope(
                request.getDataScopes(),
                "TRANSACTIONS")) {

            String transactionData =
                    fipDataService.fetchTransactions(
                            accountNumber,
                            request.getConsentId(),
                            request.getFromDate()
                                    .toString(),
                            request.getToDate()
                                            .toString(), request.getFipId());

            response.put(
                    "transactions",
                    transactionData);
        }

        // -----------------------------------------------------
        // LOANS
        // -----------------------------------------------------

        if (hasScope(
                request.getDataScopes(),
                "LOANS")) {

            String loanData =
                    fipDataService.fetchLoans(
                            accountNumber,
                                    request.getConsentId(), request.getFipId());

            response.put(
                    "loans",
                    loanData);
        }

        // -----------------------------------------------------
        // DATA RECEIVED
        // -----------------------------------------------------

        response.put(
                "status",
                DataRequestStatus.DATA_RECEIVED);

        // -----------------------------------------------------
        // SEND RESULT TO FIU
        // -----------------------------------------------------

        try {

            fiuClientService.sendDataRequestResult(
                    request.getRequestId(),
                    request.getConsentId(),
                    request.getFiuId(),
                    "DATA_RECEIVED",
                    response
            );

            request.setStatus(DataRequestStatus.DATA_RECEIVED);
            request.setLastError(null);
            dataRequestRepository.save(request);

        } catch (Exception e) {
            String reason = e.getMessage() == null ? "Partner fulfillment failed" : e.getMessage();
            if (reason.length() > 1000) reason = reason.substring(0, 1000);
            request.setStatus(DataRequestStatus.FULFILLMENT_FAILED);
            request.setLastError(reason);
            dataRequestRepository.save(request);
            try {
                fiuClientService.sendDataRequestResult(request.getRequestId(), request.getConsentId(), request.getFiuId(),
                        "FULFILLMENT_FAILED", Map.of("message", reason));
            } catch (Exception ignored) {
                // The request record remains the source of truth if the FIU is unavailable.
            }
            return Map.of("success", false, "requestId", requestId,
                    "status", DataRequestStatus.FULFILLMENT_FAILED, "message", reason,
                    "fulfillmentAttempts", request.getFulfillmentAttempts());
        }

        return response;
        } catch (RuntimeException e) {
            String reason = e.getMessage() == null ? "FIP data fetch failed" : e.getMessage();
            if (reason.length() > 1000) reason = reason.substring(0, 1000);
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
