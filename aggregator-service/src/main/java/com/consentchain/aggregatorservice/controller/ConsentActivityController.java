package com.consentchain.aggregatorservice.controller;

import com.consentchain.aggregatorservice.model.AuditAction;
import com.consentchain.aggregatorservice.repository.AuditLogRepository;
import com.consentchain.aggregatorservice.repository.PartnerSyncOperationRepository;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import com.consentchain.aggregatorservice.security.ResourceAuthorizationService;
import com.consentchain.aggregatorservice.service.ConsentService;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/aa/consents")
public class ConsentActivityController {
    private final ConsentService consents;
    private final ResourceAuthorizationService access;
    private final AuditLogRepository logs;
    private final PartnerSyncOperationRepository operations;

    public ConsentActivityController(ConsentService consents, ResourceAuthorizationService access,
                                     AuditLogRepository logs, PartnerSyncOperationRepository operations) {
        this.consents = consents;
        this.access = access;
        this.logs = logs;
        this.operations = operations;
    }

    public record Event(AuditAction action, LocalDateTime timestamp) {}
    public record Activity(List<Event> events, String registration, String revocation) {}

    @GetMapping("/{consentId}/activity")
    public Activity activity(@PathVariable String consentId,
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {
        var consent = consents.getConsent(consentId);
        access.requireConsentRead(consent, principal);
        var events = logs.findByConsentIdOrderByTimestampAscIdAsc(consentId).stream()
                .map(log -> new Event(log.getAction(), log.getTimestamp())).toList();
        return new Activity(events, status("FIP_CONSENT_REGISTER:" + consentId),
                status("FIP_CONSENT_REVOKE:" + consentId));
    }

    private String status(String key) {
        return operations.findByOperationKey(key).map(op -> op.getStatus().name()).orElse(null);
    }
}
