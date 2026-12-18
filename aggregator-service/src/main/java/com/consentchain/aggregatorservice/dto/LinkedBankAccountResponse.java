package com.consentchain.aggregatorservice.dto;

import com.consentchain.aggregatorservice.model.LinkedBankAccount;

import java.time.LocalDateTime;

public record LinkedBankAccountResponse(Long id, String bankName, String accountNumberLastFour, String ifsc,
                                        String status, LocalDateTime linkedAt, boolean eligibleForSharing) {
    public static LinkedBankAccountResponse from(LinkedBankAccount account, boolean eligible) {
        String accountNumber = account.getAccountNumber();
        String lastFour = accountNumber == null ? "" : accountNumber.substring(Math.max(0, accountNumber.length() - 4));
        return new LinkedBankAccountResponse(account.getId(), account.getBankName(), lastFour,
                account.getIfsc(), account.getStatus(), account.getLinkedAt(), eligible);
    }
}
