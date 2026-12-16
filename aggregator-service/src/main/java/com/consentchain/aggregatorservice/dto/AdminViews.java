package com.consentchain.aggregatorservice.dto;

import com.consentchain.aggregatorservice.model.*;
import java.time.LocalDateTime;

/** Allowlisted operational fields. Never serialize customer entities through nested relationships. */
public final class AdminViews {
    private AdminViews() {}

    public record Owner(Long id, String username) {
        static Owner from(User user) {
            return user == null ? null : new Owner(user.getId(), user.getUsername());
        }
    }

    public record UserSummary(Long id, String name, String username, Role role, LocalDateTime createdAt) {
        public static UserSummary from(User user) {
            return new UserSummary(user.getId(), user.getName(), user.getUsername(),
                    user.getRole(), user.getCreatedAt());
        }
    }

    public record AccountSummary(Long id, Owner user, String bankName, String accountNumberLastFour,
                                 String status, LocalDateTime linkedAt) {
        public static AccountSummary from(LinkedBankAccount account) {
            String number = account.getAccountNumber();
            String suffix = number == null || number.length() <= 4 ? null : number.substring(number.length() - 4);
            return new AccountSummary(account.getId(), Owner.from(account.getUser()), account.getBankName(),
                    suffix, account.getStatus(), account.getLinkedAt());
        }
    }

    public record ConsentSummary(String consentId, String requestId, Owner user, String fiuId,
                                 String purpose, ConsentStatus status, LocalDateTime createdAt,
                                 LocalDateTime expiresAt) {
        public static ConsentSummary from(Consent consent) {
            return new ConsentSummary(consent.getConsentId(), consent.getRequestId(), Owner.from(consent.getUser()),
                    consent.getFiuId(), consent.getPurpose(), consent.getStatus(),
                    consent.getCreatedAt(), consent.getExpiresAt());
        }
    }
}
