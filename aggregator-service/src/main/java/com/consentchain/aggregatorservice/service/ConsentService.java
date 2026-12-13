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
import org.springframework.stereotype.Service;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class ConsentService {

    private final ConsentRepository consentRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;
    private final FipClientService fipClientService;
    private final AaDataRequestRepository dataRequestRepository;
    private final BlockchainAuditService blockchainAuditService;
    private final PartnerSyncService partnerSyncService;

    @Value("${institutions.default-fip-id:HDFC}")
    private String defaultFipId;

    public ConsentService(
            ConsentRepository consentRepository,
            UserRepository userRepository,
            AuditService auditService,
            FipClientService fipClientService,
            AaDataRequestRepository dataRequestRepository,
            BlockchainAuditService blockchainAuditService,
            PartnerSyncService partnerSyncService) {

        this.consentRepository = consentRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
        this.fipClientService = fipClientService;
        this.dataRequestRepository = dataRequestRepository;
        this.blockchainAuditService = blockchainAuditService;
        this.partnerSyncService = partnerSyncService;
    }

    // =========================================================
    // CREATE CONSENT
    // =========================================================

    @Transactional
    public Consent createConsent(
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

        if (userId == null) {

            throw new RuntimeException(
                    "User ID is required");
        }

        if (fiuId == null ||
                fiuId.isBlank()) {

            throw new RuntimeException(
                    "FIU ID is required");
        }

        if (fipId == null || fipId.isBlank()) fipId = defaultFipId;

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

        consent.setDataScopes(
                dataScopes);

        consent.setFromDate(
                fromDate);

        consent.setToDate(
                toDate);

        consent.setStatus(
                ConsentStatus.PENDING);

        consent.setCreatedAt(
                LocalDateTime.now());

        consent.setExpiresAt(
                LocalDateTime.now()
                        .plusDays(30));

        // -----------------------------------------------------
        // SAVE
        // -----------------------------------------------------

        Consent saved =
                consentRepository.save(
                        consent);

        // -----------------------------------------------------
        // AUDIT
        // -----------------------------------------------------

        auditService.log(
                user,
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
    public Consent approveConsent(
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

        // -----------------------------------------------------
        // CONVERT DATA SCOPES
        //
        // AA:
        // ["ACCOUNT", "TRANSACTIONS", "LOANS"]
        //
        // FIP:
        // "ACCOUNT,TRANSACTIONS,LOANS"
        // -----------------------------------------------------

        // Persist the user's approval intent and let the durable outbox register it at the FIP.
        // The AA consent remains PENDING until the FIP acknowledges registration.
        partnerSyncService.enqueue(PartnerOperationType.FIP_CONSENT_REGISTER, consent.getConsentId(), consent.getFipId());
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

        auditService.log(
                consent.getUser(),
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
        partnerSyncService.enqueue(PartnerOperationType.FIP_CONSENT_REVOKE, consent.getConsentId(), consent.getFipId());
        consent.setStatus(
                ConsentStatus.REVOKED);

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

        auditService.log(
                consent.getUser(),
                AuditAction.CONSENT_REVOKED,
                "Revoked consent "
                        + consent.getConsentId()
                        + " at FIP");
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

    // =========================================================
    // ERROR MESSAGE
    // =========================================================

    private String extractErrorMessage(
            Exception e) {

        Throwable cause = e;

        while (cause.getCause() != null) {
            cause = cause.getCause();
        }

        if (cause.getMessage() != null &&
                !cause.getMessage().isBlank()) {

            return cause.getMessage();
        }

        return e.getMessage();
    }
}
