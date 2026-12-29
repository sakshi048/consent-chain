package com.consentchain.aggregatorservice.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import java.time.Instant;

@Entity
@Table(name = "bank_link_state", indexes = @Index(name = "idx_link_expiry", columnList = "expires_at"))
@Getter
@NoArgsConstructor
public class BankLinkState {
    @Id @Column(length = 36)
    private String nonce;
    @Column(nullable = false)
    private Long ownerId;
    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    public BankLinkState(String nonce, Long ownerId, Instant expiresAt) {
        this.nonce = nonce;
        this.ownerId = ownerId;
        this.expiresAt = expiresAt;
    }
}
