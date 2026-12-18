package com.consentchain.aggregatorservice.model;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "aa_data_requests")
public class AaDataRequest {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(
            name = "request_id",
            unique = true,
            nullable = false
    )
    private String requestId;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private String fiuId;

    @Column(name = "fip_id")
    private String fipId;

    // Only the owner can see this reference. Legacy bank-specific requests have no binding.
    @Column(name = "approved_account_id")
    private Long approvedAccountId;

    @Column(length = 16) private String bankReview;
    private LocalDateTime bankReviewedAt;
    private Long bankReviewerId;
    public String getBankReview() { return bankReview; }
    public LocalDateTime getBankReviewedAt() { return bankReviewedAt; }
    public void review(String result, Long reviewer) {
        bankReview = result;
        bankReviewedAt = LocalDateTime.now();
        bankReviewerId = reviewer;
    }

    public Long getApprovedAccountId() { return approvedAccountId; }
    public void setApprovedAccountId(Long id) { approvedAccountId = id; }

    @Column(nullable = false)
    private String purpose;

    @Column(
            name = "data_scopes",
            nullable = false
    )
    private String dataScopes;

    private LocalDate fromDate;

    private LocalDate toDate;

    @Column(name = "consent_id")
    private String consentId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DataRequestStatus status;

    @Column(name = "fulfillment_attempts", nullable = false)
    private int fulfillmentAttempts;

    @Column(name = "last_attempt_at")
    private LocalDateTime lastAttemptAt;

    @Column(name = "last_error", length = 1000)
    private String lastError;

    @Column(
            name = "created_at",
            nullable = false
    )
    private LocalDateTime createdAt;

    public AaDataRequest() {
    }

    public Long getId() {
        return id;
    }

    public String getRequestId() {
        return requestId;
    }

    public void setRequestId(String requestId) {
        this.requestId = requestId;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public String getFiuId() {
        return fiuId;
    }

    public void setFiuId(String fiuId) {
        this.fiuId = fiuId;
    }

    public String getFipId() { return fipId; }
    public void setFipId(String fipId) { this.fipId = fipId; }

    public String getPurpose() {
        return purpose;
    }

    public void setPurpose(String purpose) {
        this.purpose = purpose;
    }

    public String getDataScopes() {
        return dataScopes;
    }

    public void setDataScopes(String dataScopes) {
        this.dataScopes = dataScopes;
    }

    public LocalDate getFromDate() {
        return fromDate;
    }

    public void setFromDate(LocalDate fromDate) {
        this.fromDate = fromDate;
    }

    public LocalDate getToDate() {
        return toDate;
    }

    public void setToDate(LocalDate toDate) {
        this.toDate = toDate;
    }

    public String getConsentId() {
        return consentId;
    }

    public void setConsentId(String consentId) {
        this.consentId = consentId;
    }

    public DataRequestStatus getStatus() {
        return status;
    }

    public void setStatus(DataRequestStatus status) {
        this.status = status;
    }

    public int getFulfillmentAttempts() { return fulfillmentAttempts; }
    public void setFulfillmentAttempts(int fulfillmentAttempts) { this.fulfillmentAttempts = fulfillmentAttempts; }
    public LocalDateTime getLastAttemptAt() { return lastAttemptAt; }
    public void setLastAttemptAt(LocalDateTime lastAttemptAt) { this.lastAttemptAt = lastAttemptAt; }
    public String getLastError() { return lastError; }
    public void setLastError(String lastError) { this.lastError = lastError; }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
