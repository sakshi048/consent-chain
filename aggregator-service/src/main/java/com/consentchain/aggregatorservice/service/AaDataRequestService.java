package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.dto.AaDataRequestCreateRequest;
import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.Consent;
import com.consentchain.aggregatorservice.model.DataRequestStatus;
import com.consentchain.aggregatorservice.repository.AaDataRequestRepository;
import com.consentchain.aggregatorservice.repository.UserRepository;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.transaction.annotation.Transactional;
import com.consentchain.aggregatorservice.model.PartnerOperationType;

@Service
public class AaDataRequestService {
    private static final java.util.List<DataRequestStatus> FIP_VISIBLE_STATUSES = java.util.List.of(
            DataRequestStatus.CONSENT_APPROVED,
            DataRequestStatus.DATA_REQUESTED,
            DataRequestStatus.DATA_RECEIVED,
            DataRequestStatus.REVOKED,
            DataRequestStatus.FULFILLMENT_FAILED);

    private final AaDataRequestRepository dataRequestRepository;

    private final UserRepository userRepository;

    private final ConsentService consentService;
    private final FiuClientService fiuClientService;
    private final PartnerSyncService partnerSyncService;

    @Value("${institutions.verified-fiu-ids:BAJAJ}")
    private String verifiedFiuIds;
    @Value("${institutions.verified-fip-ids:HDFC,ICICI}")
    private String verifiedFipIds;
    @Value("${institutions.default-fip-id:HDFC}")
    private String defaultFipId;

    public AaDataRequestService(
            AaDataRequestRepository dataRequestRepository,
            UserRepository userRepository,
            ConsentService consentService,
            FiuClientService fiuClientService,
            PartnerSyncService partnerSyncService) {

        this.dataRequestRepository =
                dataRequestRepository;

        this.userRepository =
                userRepository;

        this.consentService =
                consentService;
        this.fiuClientService = fiuClientService;
        this.partnerSyncService = partnerSyncService;
    }

    // =========================================================
    // CREATE DATA REQUEST
    // =========================================================

    @Transactional
    public AaDataRequest createDataRequest(
            AaDataRequestCreateRequest request,
            AuthenticatedPrincipal principal) {

        if (request.getRequestId() == null ||
                request.getRequestId().isBlank()) {

            throw new RuntimeException(
                    "Request ID is required");
        }

        if (!request.getRequestId().matches("[A-Za-z0-9_-]{1,100}")) {
            throw new IllegalArgumentException("Use letters, digits, underscores or hyphens for the request ID");
        }
        String pan = normalizePan(request.getCustomerPan());
        if (pan == null) {
            throw new RuntimeException("Customer PAN is required to resolve the AA user");
        }

        Long ownerUserId;
        String fiuId;
        String fipId;
        if (principal.hasRole("FIU")) {
            if (principal.institutionId() == null || principal.institutionId().isBlank()) {
                throw new RuntimeException("Authenticated FIU institution is missing");
            }
            ownerUserId = userRepository.findByPanNumber(pan)
                    .orElseThrow(() -> new RuntimeException("No AA user matches the requested customer PAN"))
                    .getId();
            fiuId = principal.institutionId();
            if (!isAllowed(verifiedFiuIds, fiuId)) {
                throw new RuntimeException("FIU institution is not verified for this demo environment");
            }
            // A PAN resolves the owner only. The owner assigns the bank during approval.
            if (request.getFipId() != null && !request.getFipId().isBlank()) {
                throw new IllegalArgumentException("Remove the bank selection. The customer chooses the account.");
            }
            fipId = null;
        } else if (principal.hasRole("USER")) {
            var owner = userRepository.findById(principal.userId())
                    .orElseThrow(() -> new RuntimeException("AA user not found"));
            if (!pan.equals(normalizePan(owner.getPanNumber()))) {
                throw new RuntimeException("Customer PAN does not match the authenticated AA user");
            }
            ownerUserId = owner.getId();
            fiuId = request.getFiuId();
            if (fiuId == null || !isAllowed(verifiedFiuIds, fiuId)) {
                throw new IllegalArgumentException("Select a verified FIU");
            }
            fipId = request.getFipId() == null || request.getFipId().isBlank() ? defaultFipId : request.getFipId().trim();
        } else {
            throw new RuntimeException("Only an AA user or FIU can create a data request");
        }

        if (fiuId == null || fiuId.isBlank()) {

            throw new RuntimeException(
                    "FIU ID is required");
        }

        if (request.getPurpose() == null ||
                request.getPurpose().isBlank()) {

            throw new RuntimeException(
                    "Purpose is required");
        }

        if (request.getDataScopes() == null ||
                request.getDataScopes().isEmpty()) {

            throw new RuntimeException(
                    "Data scopes are required");
        }

        if (request.getFromDate() == null ||
                request.getToDate() == null) {

            throw new RuntimeException(
                    "From date and to date are required");
        }

        if (request.getToDate()
                .isBefore(request.getFromDate())) {

            throw new RuntimeException(
                    "To date cannot be before from date");
        }

        if (request.getToDate().isAfter(java.time.LocalDate.now())) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,
                    "Requested data end date cannot be in the future");
        }

        if (!principal.hasRole("FIU") && !isAllowed(verifiedFipIds, fipId)) {
            throw new RuntimeException("Selected FIP is not verified for this demo environment");
        }

        ConsentScopes.validate(request.getDataScopes());
        var existing = dataRequestRepository.findByRequestId(request.getRequestId());
        if (existing.isPresent()) {
            AaDataRequest saved = existing.get();
            boolean same = saved.getUserId().equals(ownerUserId) && saved.getFiuId().equals(fiuId)
                    && java.util.Objects.equals(saved.getApprovedAccountId() == null ? saved.getFipId() : null, fipId)
                    && saved.getPurpose().equals(request.getPurpose())
                    && saved.getDataScopes().equalsIgnoreCase(String.join(",", request.getDataScopes()))
                    && java.util.Objects.equals(saved.getFromDate(), request.getFromDate())
                    && java.util.Objects.equals(saved.getToDate(), request.getToDate());
            if (same) return saved;
            throw new RuntimeException("Data request ID already exists with different request data");
        }

        // Create consent using existing service
        Consent consent =
                consentService.createRequestConsent(
                        request.getRequestId(),
                        ownerUserId,
                        fiuId,
                        request.getPurpose(),
                        request.getDataScopes(),
                        request.getFromDate(),
                        request.getToDate(),
                        fipId
                );

        AaDataRequest dataRequest =
                new AaDataRequest();

        dataRequest.setRequestId(
                request.getRequestId());

        dataRequest.setUserId(
                ownerUserId);

        dataRequest.setFiuId(
                fiuId);
        dataRequest.setFipId(fipId);

        dataRequest.setPurpose(
                request.getPurpose());

        dataRequest.setDataScopes(
                String.join(
                        ",",
                        request.getDataScopes()
                )
        );

        dataRequest.setFromDate(
                request.getFromDate());

        dataRequest.setToDate(
                request.getToDate());

        dataRequest.setConsentId(
                consent.getConsentId());

        dataRequest.setStatus(
                DataRequestStatus.PENDING_CONSENT);

        dataRequest.setCreatedAt(
                LocalDateTime.now());

        AaDataRequest saved = dataRequestRepository.save(
                dataRequest
        );
        if (principal.hasRole("FIU")) {
            partnerSyncService.enqueue(PartnerOperationType.FIU_REQUEST_CREATE, saved.getRequestId(), fiuId);
        }
        return saved;
    }

    // =========================================================
    // GET DATA REQUEST
    // =========================================================

    public AaDataRequest getDataRequest(
            String requestId) {

        return dataRequestRepository
                .findByRequestId(requestId)
                .orElseThrow(() ->
                        new RuntimeException(
                                "Data request not found"));
    }

    public java.util.List<AaDataRequest> getRequestsForFiu(String fiuId) {
        if (fiuId == null || fiuId.isBlank()) {
            throw new RuntimeException("Authenticated FIU institution is missing");
        }
        return dataRequestRepository.findByFiuIdOrderByCreatedAtDesc(fiuId);
    }

    public java.util.List<AaDataRequest> getRequestsForFip(String fipId) {
        if (!isAllowed(verifiedFipIds, fipId)) throw new RuntimeException("FIP institution is not verified");
        java.util.List<AaDataRequest> assigned = dataRequestRepository
                .findByFipIdAndStatusInOrderByCreatedAtDesc(fipId, FIP_VISIBLE_STATUSES);
        if (fipId.equals(defaultFipId)) {
            java.util.List<AaDataRequest> legacy = dataRequestRepository
                    .findByFipIdIsNullAndStatusInOrderByCreatedAtDesc(FIP_VISIBLE_STATUSES);
            java.util.ArrayList<AaDataRequest> combined = new java.util.ArrayList<>(assigned);
            combined.addAll(legacy);
            return combined;
        }
        return assigned;
    }

    public java.util.List<AaDataRequest> getAllRequestsForAdmin() {
        return dataRequestRepository.findAllByOrderByCreatedAtDesc();
    }

    public java.util.Map<String, Object> getFiuResult(AaDataRequest request) {
        requireReportAccess(request);
        var result = fiuClientService.getDataRequestResult(request.getRequestId(), request.getFiuId());
        // Consent can change during the partner call.
        requireReportAccess(request);
        return result;
    }

    private void requireReportAccess(AaDataRequest request) {
        if (consentService.allowsReport(request)) return;
        try {
            consentService.recordBlockedReport(request);
        } catch (org.springframework.dao.DataAccessException exception) {
            org.slf4j.LoggerFactory.getLogger(AaDataRequestService.class)
                    .error("Blocked FIU report access, but audit write failed for {}", request.getRequestId());
        }
        throw new org.springframework.web.server.ResponseStatusException(
                org.springframework.http.HttpStatus.FORBIDDEN,
                "Report access blocked. Consent has been revoked, expired or is no longer active.");
    }

    private String normalizePan(String pan) {
        return pan == null || pan.isBlank() ? null : pan.trim().toUpperCase(java.util.Locale.ROOT);
    }

    public java.util.List<String> getVerifiedFips() {
        return java.util.Arrays.stream(verifiedFipIds.split(",")).map(String::trim).filter(value -> !value.isBlank()).toList();
    }

    public java.util.List<String> getVerifiedFius() {
        return java.util.Arrays.stream(verifiedFiuIds.split(",")).map(String::trim).filter(value -> !value.isBlank()).toList();
    }

    private boolean isAllowed(String configured, String value) {
        if (value == null) return false;
        return java.util.Arrays.stream(configured.split(",")).map(String::trim)
                .anyMatch(allowed -> allowed.equalsIgnoreCase(value.trim()));
    }
}
