package com.consentchain.bankservice.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.Instant;

@Entity
@Table(name = "bank_authorization", indexes = @Index(name = "idx_auth_expiry", columnList = "expires_at"))
@Getter
@NoArgsConstructor
public class BankAuthorization {
    @Id @Column(length = 64)
    private String digest;
    @Column(nullable = false, length = 16)
    private String purpose;
    @Column(nullable = false, columnDefinition = "TEXT")
    private String payload;
    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    public BankAuthorization(String digest, String purpose, String payload, Instant expiresAt) {
        this.digest = digest;
        this.purpose = purpose;
        this.payload = payload;
        this.expiresAt = expiresAt;
    }
}
