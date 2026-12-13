package com.consentchain.aggregatorservice.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "partner_sync_operations", indexes = {
        @Index(name = "idx_partner_sync_due", columnList = "status,next_attempt_at"),
        @Index(name = "idx_partner_sync_reference", columnList = "operation_type,reference_id")
}, uniqueConstraints = @UniqueConstraint(name = "uk_partner_operation_key", columnNames = "operation_key"))
public class PartnerSyncOperation {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "operation_key", nullable = false, length = 180)
    private String operationKey;

    @Enumerated(EnumType.STRING)
    @Column(name = "operation_type", nullable = false, length = 40)
    private PartnerOperationType operationType;

    @Column(name = "reference_id", nullable = false, length = 120)
    private String referenceId;

    @Column(name = "institution_id", nullable = false, length = 80)
    private String institutionId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PartnerOperationStatus status = PartnerOperationStatus.PENDING;

    @Column(nullable = false)
    private int attempts;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();

    @Column(name = "next_attempt_at", nullable = false)
    private LocalDateTime nextAttemptAt = LocalDateTime.now();

    @Column(name = "last_attempt_at")
    private LocalDateTime lastAttemptAt;

    @Column(name = "last_error", length = 1000)
    private String lastError;

    protected PartnerSyncOperation() {}

    public PartnerSyncOperation(String operationKey, PartnerOperationType type, String referenceId, String institutionId) {
        this.operationKey = operationKey;
        this.operationType = type;
        this.referenceId = referenceId;
        this.institutionId = institutionId;
    }

    public void beginAttempt() {
        status = PartnerOperationStatus.PROCESSING;
        attempts++;
        lastAttemptAt = LocalDateTime.now();
        updatedAt = lastAttemptAt;
        lastError = null;
    }

    public void succeeded() {
        status = PartnerOperationStatus.SUCCEEDED;
        updatedAt = LocalDateTime.now();
        nextAttemptAt = updatedAt;
        lastError = null;
    }

    public void failed(String error, int maxAttempts) {
        LocalDateTime now = LocalDateTime.now();
        lastError = error == null ? "Partner operation failed" : error.substring(0, Math.min(1000, error.length()));
        updatedAt = now;
        if (attempts >= maxAttempts) {
            status = PartnerOperationStatus.FAILED;
            nextAttemptAt = now;
        } else {
            status = PartnerOperationStatus.RETRY;
            long delaySeconds = Math.min(300, 5L << Math.min(attempts - 1, 6));
            nextAttemptAt = now.plusSeconds(delaySeconds);
        }
    }

    public void queueRetry() {
        if (status != PartnerOperationStatus.FAILED) throw new IllegalStateException("Only failed operations can be retried by an administrator");
        status = PartnerOperationStatus.PENDING;
        nextAttemptAt = LocalDateTime.now();
        updatedAt = nextAttemptAt;
        lastError = null;
    }

    public void cancel() {
        if (status == PartnerOperationStatus.SUCCEEDED) return;
        status = PartnerOperationStatus.CANCELLED;
        updatedAt = LocalDateTime.now();
    }

    public Long getId() { return id; }
    public String getOperationKey() { return operationKey; }
    public PartnerOperationType getOperationType() { return operationType; }
    public String getReferenceId() { return referenceId; }
    public String getInstitutionId() { return institutionId; }
    public PartnerOperationStatus getStatus() { return status; }
    public int getAttempts() { return attempts; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public LocalDateTime getNextAttemptAt() { return nextAttemptAt; }
    public LocalDateTime getLastAttemptAt() { return lastAttemptAt; }
    public String getLastError() { return lastError; }
}
