package com.consentchain.aggregatorservice.controller;

import com.consentchain.aggregatorservice.dto.InstitutionDataRequestResponse;
import com.consentchain.aggregatorservice.model.*;
import com.consentchain.aggregatorservice.repository.*;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.*;
import java.time.LocalDateTime;

@RestController
@RequestMapping("/aa/data-requests")
public class BankReviewController {
    private final AaDataRequestRepository requests;
    private final ConsentRepository consents;
    private final LinkedBankAccountRepository accounts;

    public BankReviewController(AaDataRequestRepository requests, ConsentRepository consents,
                                LinkedBankAccountRepository accounts) {
        this.requests = requests;
        this.consents = consents;
        this.accounts = accounts;
    }

    public record Review(String decision, String previous) {}

    @Transactional
    @PostMapping("/{requestId}/bank-review")
    public InstitutionDataRequestResponse review(@PathVariable String requestId, @RequestBody Review review,
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        if (!p.hasRole("FIP") || p.institutionId() == null) throw new ResponseStatusException(FORBIDDEN);
        var r = requests.findByRequestIdForUpdate(requestId).orElseThrow(() -> new ResponseStatusException(NOT_FOUND));
        if (!p.institutionId().equalsIgnoreCase(r.getFipId())) throw new ResponseStatusException(FORBIDDEN);
        if (!"VERIFIED".equals(review.decision()) && !"HOLD".equals(review.decision()))
            throw new ResponseStatusException(BAD_REQUEST);
        if (r.getStatus() != DataRequestStatus.CONSENT_APPROVED || r.getApprovedAccountId() == null
                || !java.util.Objects.equals(review.previous(),r.getBankReview())
                || "VERIFIED".equals(r.getBankReview()) || review.decision().equals(r.getBankReview()))
            throw new ResponseStatusException(CONFLICT, "Refresh the request before reviewing.");
        var c = consents.lockForDecision(r.getConsentId()).orElseThrow(() -> new ResponseStatusException(CONFLICT));
        if (c.getStatus() != ConsentStatus.ACTIVE || c.getExpiresAt() == null || !c.getExpiresAt().isAfter(LocalDateTime.now())
                || !r.getRequestId().equals(c.getRequestId()) || !r.getUserId().equals(c.getUser().getId())
                || !p.institutionId().equalsIgnoreCase(c.getFipId()) || !r.getFiuId().equals(c.getFiuId()))
            throw new ResponseStatusException(CONFLICT, "Consent is no longer eligible.");
        if ("VERIFIED".equals(review.decision()) && accounts.findByIdAndUserId(r.getApprovedAccountId(),r.getUserId())
                .filter(account -> "LINKED".equalsIgnoreCase(account.getStatus())
                        && p.institutionId().equalsIgnoreCase(account.getBankName())).isEmpty())
            throw new ResponseStatusException(CONFLICT, "Check the account link before verification.");
        r.review(review.decision(),p.userId());
        return InstitutionDataRequestResponse.from(r);
    }
}
