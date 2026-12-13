package com.consentchain.aggregatorservice.dto;

import com.consentchain.aggregatorservice.model.PartnerSyncOperation;
import java.time.LocalDateTime;

public record AdminPartnerOperationResponse(Long id, String operationType, String referenceId, String institutionId,
                                            String status, int attempts, LocalDateTime createdAt,
                                            LocalDateTime lastAttemptAt, LocalDateTime nextAttemptAt,
                                            String lastError) {
    public static AdminPartnerOperationResponse from(PartnerSyncOperation operation) {
        return new AdminPartnerOperationResponse(operation.getId(), operation.getOperationType().name(),
                operation.getReferenceId(), operation.getInstitutionId(), operation.getStatus().name(),
                operation.getAttempts(), operation.getCreatedAt(), operation.getLastAttemptAt(),
                operation.getNextAttemptAt(), operation.getLastError());
    }
}
