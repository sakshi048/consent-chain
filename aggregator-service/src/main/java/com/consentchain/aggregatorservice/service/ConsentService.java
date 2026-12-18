package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.BlockchainConsentEventType;
import com.consentchain.aggregatorservice.model.AuditAction;
import com.consentchain.aggregatorservice.model.Consent;
import com.consentchain.aggregatorservice.model.ConsentStatus;
import com.consentchain.aggregatorservice.model.DataRequestStatus;
import com.consentchain.aggregatorservice.model.PartnerOperationType;
import com.consentchain.aggregatorservice.model.User;
import com.consentchain.aggregatorservice.repository.AaDataRequestRepository;
import com.consentchain.aggregatorservice.repository.ConsentRepository;
import com.consentchain.aggregatorservice.repository.UserRepository;
import com.consentchain.aggregatorservice.repository.LinkedBankAccountRepository;
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class ConsentService {

    private final LinkedBankAccountRepository accounts;
    @Value("${institutions.verified-fip-ids:HDFC,SBI,ICICI}")
    private String verifiedBanks;

    // Query current status and deadline even between expiry sweeps.
    public boolean allowsReport(AaDataRequest request) {
        return request.getConsentId() != null && consentRepository.existsByConsentIdAndStatusAndExpiresAtAfter(
                request.getConsentId(), ConsentStatus.ACTIVE, LocalDateTime.now());
    }

    public void recordBlockedReport(AaDataRequest request) {
        auditService.record(request.getConsentId(), null, AuditAction.REPORT_ACCESS_DENIED,
                "Blocked report access by " + request.getFiuId() + " for request " + request.getRequestId());
    }

    private final ConsentRepository consentRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final AaDataRequestRepository dataRequestRepository;
    private final BlockchainAuditService blockchainAuditService;
    private final PartnerSyncService partnerSyncService;

    @Value("${institutions.default-fip-id:HDFC}")
    private String defaultFipId;

    public ConsentService(
            ConsentRepository consentRepository,
            UserRepository userRepository,
            AuditService auditService,
            AaDataRequestRepository dataRequestRepository,
            BlockchainAuditService blockchainAuditService,
            PartnerSyncService partnerSyncService,
            LinkedBankAccountRepository accounts) {
        this.accounts = accounts;

        this.consentRepository = consentRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.dataRequestRepository = dataRequestRepository;
        this.blockchainAuditService = blockchainAuditService;
        this.partnerSyncService = partnerSyncService;
    }

    // =========================================================
    // CREATE CONSENT
    // =========================================================

    @Transactional
    public Consent createConsent(
            String requestId, Long userId, String fiuId, String purpose, List<String> dataScopes,
            LocalDate fromDate, LocalDate toDate, String fipId) {
        if (fipId == null || fipId.isBlank()) fipId = defaultFipId;
        return createRequestConsent(requestId, userId, fiuId, purpose, dataScopes, fromDate, toDate, fipId);
    }

    // FIU requests remain unassigned until the owner picks an eligible linked account.
    @Transactional
    public Consent createRequestConsent(
            String requestId,
            Long userId,
            String fiuId,
            String purpose,
            List<String> dataScopes,
            LocalDate fromDate,
            LocalDate toDate,
            String fipId) {

        // -----------------------------------------------------
        // VALIDATION
        // -----------------------------------------------------

        if (requestId == null ||
                requestId.isBlank()) {

            throw new RuntimeException(
                    "Request ID is required");
        }

        if (dataRequestRepository.existsByRequestId(requestId)) {
            throw new IllegalArgumentException("This request already has a consent");
        }

        if (userId == null) {

            throw new RuntimeException(
                    "User ID is required");
        }

        if (fiuId == null ||
                fiuId.isBlank()) {

            throw new RuntimeException(
                    "FIU ID is required");
        }

        if (purpose == null ||
                purpose.isBlank()) {

            throw new RuntimeException(
                    "Purpose is required");
        }

        if (dataScopes == null ||
                dataScopes.isEmpty()) {

            throw new RuntimeException(
                    "At least one data scope is required");
        }

        ConsentScopes.validate(dataScopes);

        if (fromDate == null) {

            throw new RuntimeException(
                    "From date is required");
        }

        if (toDate == null) {

            throw new RuntimeException(
                    "To date is required");
        }

        if (toDate.isBefore(fromDate)) {

            throw new RuntimeException(
                    "To date cannot be before from date");
        }

        if (toDate.isAfter(LocalDate.now())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "Requested data end date cannot be in the future");
        }

        // -----------------------------------------------------
        // CHECK USER
        // -----------------------------------------------------

        User user =
                userRepository.findById(userId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "User not found"));

        // -----------------------------------------------------
        // GENERATE CONSENT ID
        // -----------------------------------------------------

        String consentId =
                "CONSENT-" +
                        UUID.randomUUID()
                                .toString()
                                .substring(0, 8)
                                .toUpperCase();

        // -----------------------------------------------------
        // CREATE CONSENT
        // -----------------------------------------------------

        Consent consent =
                new Consent();

        consent.setConsentId(
                consentId);

        consent.setRequestId(
                requestId);

        consent.setUser(
                user);

        consent.setFiuId(
                fiuId);
        consent.setFipId(fipId);

        consent.setPurpose(
                purpose);

        consent.setDataScopes(new java.util.ArrayList<>(dataScopes));

        consent.setFromDate(
                fromDate);

        consent.setToDate(
                toDate);

        consent.setStatus(
                ConsentStatus.PENDING);

        consent.setCreatedAt(
                LocalDateTime.now());

        // Persist the same microsecond precision used by the event commitment.
        // A database rounding a nanosecond value could otherwise change the CREATED proof.
        consent.setExpiresAt(LocalDateTime.now().plusDays(30)
                .truncatedTo(java.time.temporal.ChronoUnit.MICROS));

        // -----------------------------------------------------
        // SAVE
        // -----------------------------------------------------

        Consent saved =
                consentRepository.save(
                        consent);

        // -----------------------------------------------------
        // AUDIT
        // -----------------------------------------------------

        auditService.record(saved.getConsentId(), user,
                AuditAction.CONSENT_CREATED,
                "Created consent "
                        + saved.getConsentId());
        blockchainAuditService.queueConsentEvent(saved, BlockchainConsentEventType.CREATED);

        return saved;
    }

    // =========================================================
    // APPROVE CONSENT
    // =========================================================

    @Transactional
    public Consent approveConsent(String consentId, Long accountId) {

        // -----------------------------------------------------
        // FIND CONSENT
        // -----------------------------------------------------

        Consent consent =
                consentRepository
                        .findByConsentId(
                                consentId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Consent not found"));

        // -----------------------------------------------------
        // CHECK STATUS
        // -----------------------------------------------------

        if (consent.getStatus() !=
                ConsentStatus.PENDING) {

            throw new RuntimeException(
                    "Only PENDING consent can be approved");
        }

        // -----------------------------------------------------
        // CHECK DATA SCOPES
        // -----------------------------------------------------

        if (consent.getDataScopes() == null ||
                consent.getDataScopes().isEmpty()) {

            throw new RuntimeException(
                    "Consent data scope is empty");
        }

        if (consent.getExpiresAt() == null || !consent.getExpiresAt().isAfter(LocalDateTime.now())) {
            throw new IllegalStateException("Expired consent cannot be approved");
        }

        // Persist the user's approval intent and let the durable outbox register it at the FIP.
        // The AA consent remains PENDING until the FIP acknowledges registration.
        if (consent.getFipId() == null) {
            if (accountId == null) throw new IllegalArgumentException("Choose a linked account to approve this request");
            AaDataRequest request = dataRequestRepository.findByConsentIdForUpdate(consentId)
                    .orElseThrow(() -> new IllegalStateException("No matching data request"));
            User owner = consent.getUser();
            if (!owner.getId().equals(request.getUserId()) || request.getStatus() != DataRequestStatus.PENDING_CONSENT
                    || request.getFipId() != null) {
                throw new IllegalStateException("This request has changed. Refresh its status before continuing.");
            }
            String bank = accounts.findByIdAndUserId(accountId, owner.getId())
                    .flatMap(a -> AccountService.eligibleBank(a, verifiedBanks))
                    .orElseThrow(() -> new IllegalArgumentException("Choose an account linked to your PAN"));
            request.setApprovedAccountId(accountId);
            request.setFipId(bank);
            consent.setFipId(bank);
        }
        if (partnerSyncService.registrationPending(consentId)) return consent;
        partnerSyncService.enqueue(PartnerOperationType.FIP_CONSENT_REGISTER, consentId, consent.getFipId());
        auditService.record(consentId, consent.getUser(), AuditAction.APPROVAL_REQUESTED,
                "Approval requested for " + consentId);
        return consent;
    }

    // =========================================================
    // REJECT CONSENT
    // =========================================================

    @Transactional
    public Consent rejectConsent(
            String consentId) {

        // -----------------------------------------------------
        // FIND CONSENT
        // -----------------------------------------------------

        Consent consent =
                consentRepository
                        .findByConsentId(
                                consentId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Consent not found"));

        // -----------------------------------------------------
        // CHECK STATUS
        // -----------------------------------------------------

        if (consent.getStatus() !=
                ConsentStatus.PENDING) {

            throw new RuntimeException(
                    "Only PENDING consent can be rejected");
        }

        // -----------------------------------------------------
        // REJECT CONSENT
        // -----------------------------------------------------

        partnerSyncService.cancelUnsentConsentRegistration(consent.getConsentId());
        consent.setStatus(
                ConsentStatus.REJECTED);

        Consent saved =
                consentRepository.save(
                        consent);

        // -----------------------------------------------------
        // UPDATE DATA REQUEST
        // -----------------------------------------------------

        AaDataRequest dataRequest =
                dataRequestRepository
                        .findByConsentId(
                                consent.getConsentId())
                        .orElse(null);

        if (dataRequest != null) {

            dataRequest.setStatus(
                    DataRequestStatus.REJECTED);

            dataRequestRepository.save(
                    dataRequest);
        }

        // -----------------------------------------------------
        // AUDIT
        // -----------------------------------------------------

        auditService.record(consentId, consent.getUser(),
                AuditAction.CONSENT_REJECTED,
                "Rejected consent "
                        + consent.getConsentId());
        blockchainAuditService.queueConsentEvent(saved, BlockchainConsentEventType.REJECTED);

        return saved;
    }

    // =========================================================
    // REVOKE CONSENT
    // =========================================================

    @Transactional
    public Consent revokeConsent(
            String consentId) {

        // -----------------------------------------------------
        // FIND CONSENT
        // -----------------------------------------------------

        Consent consent =
                consentRepository
                        .findByConsentId(
                                consentId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Consent not found"));

        // -----------------------------------------------------
        // CHECK STATUS
        // -----------------------------------------------------

        if (consent.getStatus() !=
                ConsentStatus.ACTIVE) {

            throw new RuntimeException(
                    "Only ACTIVE consent can be revoked");
        }

        // -----------------------------------------------------
        // Serialize revocation with delivery. A completed delivery remains part of the request history.
        dataRequestRepository.findByConsentIdForUpdate(consentId).ifPresent(request -> {
            if (request.getStatus() != DataRequestStatus.DATA_RECEIVED) {
                request.setStatus(DataRequestStatus.REVOKED);
                dataRequestRepository.save(request);
            }
        });
        partnerSyncService.enqueue(PartnerOperationType.FIP_CONSENT_REVOKE, consentId, consent.getFipId());
        consent.setStatus(ConsentStatus.REVOKED);
        Consent saved = consentRepository.save(consent);
        auditService.record(consentId, consent.getUser(), AuditAction.CONSENT_REVOKED,
                "Revoked consent " + consentId + " locally. FIP confirmation pending.");
        blockchainAuditService.queueConsentEvent(saved, BlockchainConsentEventType.REVOKED);

        return saved;
    }

    // =========================================================
    // GET USER CONSENTS
    // =========================================================

    public List<Consent> getUserConsents(
            Long userId) {

        if (!userRepository.existsById(userId)) {

            throw new RuntimeException(
                    "User not found");
        }

        return consentRepository
                .findByUserId(userId);
    }

    // =========================================================
    // GET CONSENT
    // =========================================================

    public Consent getConsent(
            String consentId) {

        return consentRepository
                .findByConsentId(
                        consentId)
                .orElseThrow(() ->
                        new RuntimeException(
                                "Consent not found"));
    }

}
