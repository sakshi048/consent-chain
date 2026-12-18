package com.consentchain.aggregatorservice.application;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "loan_applications", indexes = {
        @Index(name = "ix_application_owner", columnList = "owner_id,updated_at"),
        @Index(name = "ix_application_queue", columnList = "fiu_id,status,submitted_at")})
public class LoanApplication {
    enum Stage { DRAFT, SUBMITTED, UNDER_REVIEW, CONSENT_REQUESTED, REPORT_REVIEWED, NEEDS_INFO, APPROVED, OFFER_ACCEPTED, DISBURSED, OFFER_REJECTED, WITHDRAWN, DECLINED }

    @Embeddable
    static class Update {
        @Column(nullable = false, length = 32)
        String action;
        @Column(length = 240)
        String note;
        @Column(nullable = false)
        LocalDateTime recordedAt;
        Long actorId;

        protected Update() {}
        Update(String action, String note, LocalDateTime recordedAt, Long actorId) {
            this.action = action;
            this.note = note;
            this.recordedAt = recordedAt;
            this.actorId = actorId;
        }
    }

    @ElementCollection
    @CollectionTable(name = "loan_updates", joinColumns = @JoinColumn(name = "application_id"))
    @OrderColumn(name = "sequence_no")
    @org.hibernate.annotations.BatchSize(size = 50)
    java.util.List<Update> history = new java.util.ArrayList<>();

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    @Version long revision;
    @Column(name = "reference_code", nullable = false, unique = true, length = 40)
    String reference = "LA-" + UUID.randomUUID().toString().replace("-", "").substring(0, 16).toUpperCase();
    @Column(name = "owner_id", nullable = false)
    Long ownerId;
    @Column(name = "fiu_id", nullable = false, length = 80)
    String fiuId;
    @Column(nullable = false, length = 32)
    String loanType;
    @Column(nullable = false, precision = 14, scale = 2)
    BigDecimal amount;
    @Column(nullable = false)
    int tenureMonths;
    @Column(nullable = false, precision = 14, scale = 2)
    BigDecimal monthlyIncome;
    @Column(nullable = false, length = 40)
    String employment;
    @Column(nullable = false, length = 240)
    String purpose;
    @Enumerated(EnumType.STRING) @Column(nullable = false, length = 32)
    Stage status = Stage.DRAFT;
    @Column(length = 240)
    String decisionNote;
    @Column(unique = true, length = 100)
    String requestId;
    @Column(nullable = false)
    LocalDateTime createdAt = LocalDateTime.now();
    @Column(name = "submitted_at")
    LocalDateTime submittedAt;
    @Column(name = "updated_at", nullable = false)
    LocalDateTime updatedAt = createdAt;
}
