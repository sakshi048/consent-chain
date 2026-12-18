package com.consentchain.aggregatorservice.application;

import com.consentchain.aggregatorservice.model.*;
import com.consentchain.aggregatorservice.repository.*;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import com.consentchain.aggregatorservice.service.AaDataRequestService;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.time.LocalDateTime;
import java.util.*;
import static com.consentchain.aggregatorservice.model.DataRequestStatus.*;

@RestController
public class NotificationController {
    public record Notice(String key, String reference, String status, LocalDateTime updated, String destination) {}
    private final LoanApplicationRepository loans;
    private final AaDataRequestRepository requests;
    private final AuditLogRepository logs;
    private final AaDataRequestService directory;

    public NotificationController(LoanApplicationRepository loans, AaDataRequestRepository requests,
                                  AuditLogRepository logs, AaDataRequestService directory) {
        this.loans = loans;
        this.requests = requests;
        this.logs = logs;
        this.directory = directory;
    }

    @GetMapping("/aa/notifications")
    public ResponseEntity<List<Notice>> inbox(@RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        List<Notice> result = new ArrayList<>();
        String institution = p.institutionId();
        if (p.hasRole("ADMIN")) {
            for (var log : logs.findTop30ByActionInOrderByTimestampDesc(List.of(
                    AuditAction.REPORT_ACCESS_DENIED, AuditAction.DELIVERY_FAILED, AuditAction.REVOCATION_CONFIRMED))) {
                result.add(new Notice("audit-" + log.getId(), log.getConsentId(), log.getAction().name(),
                        log.getTimestamp(), "/admin/dashboard"));
            }
        } else if (p.hasRole("USER") && p.userId() != null) {
            for (var a : loans.findTop20ByOwnerIdAndSubmittedAtIsNotNullOrderByUpdatedAtDesc(p.userId()))
                result.add(loan(a, "/aa/dashboard?case=" + a.reference + "#applications"));
            for (var r : requests.findTop30ByUserIdOrderByCreatedAtDesc(p.userId()))
                result.add(request(r, r.getStatus() == PENDING_CONSENT ? "/aa/dashboard#requests" : "/aa/dashboard#consents"));
        } else if (p.hasRole("FIU") && institution != null && directory.getVerifiedFius().contains(institution)) {
            for (var a : loans.findTop20ByFiuIdAndSubmittedAtIsNotNullOrderByUpdatedAtDesc(institution))
                result.add(loan(a, "/fiu/applications?case=" + a.reference));
            for (var r : requests.findTop30ByFiuIdOrderByCreatedAtDesc(institution))
                result.add(request(r, "/fiu/requests/" + r.getRequestId()));
        } else if (p.hasRole("FIP") && institution != null && directory.getVerifiedFips().contains(institution)) {
            for (var r : requests.findTop30ByFipIdAndStatusInOrderByCreatedAtDesc(institution,
                    List.of(CONSENT_APPROVED, DATA_REQUESTED, DATA_RECEIVED, FULFILLMENT_FAILED, REVOKED)))
                result.add(request(r, "/fip/requests/" + r.getRequestId()));
        } else throw new ResponseStatusException(HttpStatus.FORBIDDEN);
        result.sort(Comparator.comparing(Notice::updated, Comparator.nullsLast(Comparator.reverseOrder())));
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(result);
    }

    private Notice loan(LoanApplication a, String url) {
        return new Notice(a.reference + "-" + a.revision, a.reference, a.status.name(), a.updatedAt, url);
    }

    private Notice request(AaDataRequest r, String url) {
        String state = r.getStatus().name();
        if (r.getStatus() == CONSENT_APPROVED)
            state = r.getBankReview() == null ? "BANK_REVIEW_PENDING" : "BANK_" + r.getBankReview();
        var time = r.getLastAttemptAt() != null ? r.getLastAttemptAt()
                : r.getBankReviewedAt() != null ? r.getBankReviewedAt() : r.getCreatedAt();
        return new Notice(r.getRequestId() + "-" + state + "-" + r.getFulfillmentAttempts(),
                r.getRequestId(), state, time, url);
    }
}
