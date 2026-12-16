package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.model.*;
import com.consentchain.aggregatorservice.repository.AaDataRequestRepository;
import com.consentchain.aggregatorservice.repository.ConsentRepository;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ConsentExpiryService {
    private final ConsentRepository consents;
    private final AaDataRequestRepository requests;
    private final AuditService audit;

    public ConsentExpiryService(ConsentRepository consents, AaDataRequestRepository requests, AuditService audit) {
        this.consents = consents;
        this.requests = requests;
        this.audit = audit;
    }

    // Delivery still checks the deadline synchronously, including between sweeps.
    @Transactional
    @Scheduled(fixedDelayString = "${consent.expiry-poll-ms:30000}")
    public void expireDue() {
        var due = consents.findTop50ByStatusInAndExpiresAtLessThanEqualOrderByExpiresAtAsc(
                List.of(ConsentStatus.ACTIVE, ConsentStatus.PENDING), LocalDateTime.now());
        for (Consent consent : due) {
            consent.setStatus(ConsentStatus.EXPIRED);
            requests.findByConsentIdForUpdate(consent.getConsentId()).ifPresent(request -> {
                if (request.getStatus() != DataRequestStatus.DATA_RECEIVED) {
                    request.setStatus(DataRequestStatus.EXPIRED);
                }
            });
            audit.record(consent.getConsentId(), consent.getUser(), AuditAction.CONSENT_EXPIRED,
                    "Expired consent " + consent.getConsentId());
        }
    }
}
