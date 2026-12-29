package com.consentchain.bankservice.service;

import com.consentchain.bankservice.model.BankAuthorization;
import com.consentchain.bankservice.repository.BankAuthorizationRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;

@Service
public class BankAuthorizationStore {
    private final BankAuthorizationRepository repository;
    private final ObjectMapper mapper;

    public BankAuthorizationStore(BankAuthorizationRepository repository, ObjectMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    public void put(String token, String purpose, Object data, Instant expiresAt) {
        repository.save(new BankAuthorization(digest(token), purpose, mapper.writeValueAsString(data), expiresAt));
    }

    // Only the request that wins the conditional DELETE may use the snapshot.
    public <T> T read(String token, String purpose, Class<T> type, boolean consume) {
        if (token == null || token.isBlank() || token.length() > 100) return null;
        String key = digest(token);
        var row = repository.findByDigestAndPurposeAndExpiresAtAfter(key, purpose, Instant.now());
        if (row.isEmpty() || (consume && repository.consume(key, purpose, Instant.now()) != 1)) return null;
        return mapper.readValue(row.get().getPayload(), type);
    }

    @Scheduled(fixedDelay = 60000)
    public void purge() {
        repository.purge(Instant.now());
    }

    private static String digest(String token) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
