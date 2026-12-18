package com.consentchain.aggregatorservice.dto;

import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.DataRequestStatus;

import java.time.LocalDate;
import java.time.LocalDateTime;

public record InstitutionDataRequestResponse(
        String requestId,
        String fiuId,
        String purpose,
        String dataScopes,
        LocalDate fromDate,
        LocalDate toDate,
        String consentId,
        String fipId,
        DataRequestStatus status,
        LocalDateTime createdAt,
        int fulfillmentAttempts,
        LocalDateTime lastAttemptAt,
        String lastError, String bankReview, LocalDateTime bankReviewedAt,
        @com.fasterxml.jackson.annotation.JsonInclude(com.fasterxml.jackson.annotation.JsonInclude.Include.NON_NULL) Long approvedAccountId) {

    public static InstitutionDataRequestResponse from(AaDataRequest request) {
        return from(request, false);
    }

    public static InstitutionDataRequestResponse from(AaDataRequest request, boolean owner) {
        return new InstitutionDataRequestResponse(request.getRequestId(), request.getFiuId(), request.getPurpose(),
                request.getDataScopes(), request.getFromDate(), request.getToDate(), request.getConsentId(), request.getFipId(),
                request.getStatus(), request.getCreatedAt(), request.getFulfillmentAttempts(),
                request.getLastAttemptAt(), request.getLastError(), request.getBankReview(), request.getBankReviewedAt(), owner ? request.getApprovedAccountId() : null);
    }
}
