package com.consentchain.bankservice.dto;

import lombok.Data;

import java.time.LocalDateTime;
import java.time.LocalDate;

@Data
public class FipConsentRequest {

    private String consentId;

    private String purpose;

    private String dataScope;

    private LocalDateTime validTill;

    @lombok.ToString.Exclude
    private String accountNumber;
    private String customerPan;
    private String fipId;
    private LocalDate fromDate;
    private LocalDate toDate;
}
