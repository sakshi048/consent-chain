package com.consentchain.aggregatorservice.dto;

import com.consentchain.aggregatorservice.model.BlockchainAuditEvent;
import com.consentchain.aggregatorservice.model.BlockchainAuditStatus;
import com.consentchain.aggregatorservice.model.BlockchainConsentEventType;

import java.time.LocalDateTime;

public record AdminBlockchainAuditResponse(
        Long id,
        String consentId,
        BlockchainConsentEventType eventType,
        BlockchainAuditStatus status,
        String transactionHash,
        int attempts,
        String lastError,
        LocalDateTime recordedAt,
        LocalDateTime updatedAt) {

    public static AdminBlockchainAuditResponse from(BlockchainAuditEvent event) {
        return new AdminBlockchainAuditResponse(
                event.getId(), event.getConsentId(), event.getEventType(), event.getStatus(),
                event.getTransactionHash(), event.getAttempts(), event.getLastError(),
                event.getCreatedAt(), event.getUpdatedAt());
    }
}
