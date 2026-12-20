package com.consentchain.bankservice.service;

import com.consentchain.bankservice.dto.FipConsentRequest;
import com.consentchain.bankservice.model.ConsentArtefact;
import com.consentchain.bankservice.model.ConsentStatus;
import com.consentchain.bankservice.repository.ConsentArtefactRepository;
import org.springframework.stereotype.Service;
import com.consentchain.bankservice.repository.AccountRepository;
import com.consentchain.bankservice.repository.CustomerRepository;

import java.time.LocalDateTime;

@Service
public class FipConsentService {

    private final ConsentArtefactRepository consentArtefactRepository;

    private final AccountRepository accounts;
    private final CustomerRepository customers;

    public FipConsentService(AccountRepository accounts, CustomerRepository customers,
            ConsentArtefactRepository consentArtefactRepository) {

        this.accounts = accounts;
        this.customers = customers;
        this.consentArtefactRepository =
                consentArtefactRepository;
    }

    // =========================================================
    // REGISTER CONSENT
    // =========================================================

    public ConsentArtefact registerConsent(
            FipConsentRequest request) {

        if (request.getConsentId() == null ||
                request.getConsentId().isBlank()) {

            throw new RuntimeException(
                    "Consent ID is required");
        }

        if (request.getPurpose() == null ||
                request.getPurpose().isBlank()) {

            throw new RuntimeException(
                    "Purpose is required");
        }

        if (request.getDataScope() == null ||
                request.getDataScope().isBlank()) {

            throw new RuntimeException(
                    "Data scope is required");
        }

        if (request.getValidTill() == null) {

            throw new RuntimeException(
                    "Valid till is required");
        }

        if (request.getCustomerPan() == null || request.getCustomerPan().isBlank()
                || request.getFromDate() == null || request.getToDate() == null
                || request.getToDate().isBefore(request.getFromDate())) {
            throw new RuntimeException("Customer identity and valid data period are required");
        }

        if (request.getAccountNumber() == null || request.getAccountNumber().isBlank()) {
            throw new IllegalArgumentException("An approved account is required");
        }
        var account = accounts.findByAccountNumber(request.getAccountNumber())
                .filter(a -> a.getId() != null && request.getFipId() != null
                        && request.getFipId().equalsIgnoreCase(a.getBankName()))
                .filter(a -> customers.findById(a.getCustomerId())
                        .map(c -> request.getCustomerPan().trim().equalsIgnoreCase(c.getPanNumber())).orElse(false))
                .orElseThrow(() -> new IllegalArgumentException("Account does not match consent"));

        // The bank schema stores DATETIME in whole seconds. Round down before
        // saving so the bank never extends the AA's authorisation by rounding up.
        LocalDateTime bankExpiry = request.getValidTill().withNano(0);
        LocalDateTime now = LocalDateTime.now();
        var existing = consentArtefactRepository.findByConsentId(request.getConsentId());
        if (existing.isPresent()) {
            ConsentArtefact saved = existing.get();
            boolean same = account.getId().equals(saved.getApprovedAccountId())
                    && java.util.Objects.equals(saved.getPurpose(), request.getPurpose())
                    && saved.getDataScope() != null && saved.getDataScope().equalsIgnoreCase(request.getDataScope())
                    && saved.getValidTill() != null && saved.getValidTill().isAfter(now)
                    && (saved.getValidTill().equals(request.getValidTill())
                        || saved.getValidTill().equals(bankExpiry))
                    && saved.getCustomerPan() != null && saved.getCustomerPan().equalsIgnoreCase(request.getCustomerPan())
                    && java.util.Objects.equals(saved.getFromDate(), request.getFromDate())
                    && java.util.Objects.equals(saved.getToDate(), request.getToDate())
                    && java.util.Objects.equals(saved.getFipId(), request.getFipId());
            if (same && saved.getStatus() == ConsentStatus.ACTIVE) return saved;
            throw new RuntimeException("Consent ID already exists with different or inactive authorization");
        }

        if (!bankExpiry.isAfter(now)) {

            throw new RuntimeException(
                    "Valid till must be a future date");
        }

        ConsentArtefact consent =
                new ConsentArtefact();

        consent.setConsentId(
                request.getConsentId());

        consent.setPurpose(
                request.getPurpose());

        consent.setDataScope(
                request.getDataScope());
        consent.setApprovedAccountId(account.getId());
        consent.setCustomerPan(request.getCustomerPan().trim().toUpperCase(java.util.Locale.ROOT));
        consent.setFipId(request.getFipId());
        consent.setFromDate(request.getFromDate());
        consent.setToDate(request.getToDate());

        consent.setValidTill(bankExpiry);

        consent.setStatus(
                ConsentStatus.ACTIVE);

        return consentArtefactRepository.save(consent);
    }


    // =========================================================
    // REVOKE CONSENT
    // =========================================================

    public ConsentArtefact revokeConsent(
            String consentId) {

        if (consentId == null ||
                consentId.isBlank()) {

            throw new RuntimeException(
                    "Consent ID is required");
        }

        ConsentArtefact consent =
                consentArtefactRepository
                        .findByConsentId(consentId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Consent not found"));

        if (consent.getStatus() ==
                ConsentStatus.REVOKED) {
            // Idempotent acknowledgement lets the AA safely retry after a lost response.
            return consent;
        }

        consent.setStatus(
                ConsentStatus.REVOKED);

        return consentArtefactRepository.save(
                consent);
    }
}
