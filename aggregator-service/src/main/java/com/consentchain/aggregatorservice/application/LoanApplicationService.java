package com.consentchain.aggregatorservice.application;

import com.consentchain.aggregatorservice.dto.AaDataRequestCreateRequest;
import com.consentchain.aggregatorservice.dto.InstitutionDataRequestResponse;
import com.consentchain.aggregatorservice.model.*;
import com.consentchain.aggregatorservice.repository.ConsentRepository;
import com.consentchain.aggregatorservice.repository.UserRepository;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import com.consentchain.aggregatorservice.service.AaDataRequestService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import static com.consentchain.aggregatorservice.application.LoanApplication.Stage.*;
import static org.springframework.http.HttpStatus.*;

@Service
@Transactional
public class LoanApplicationService {
    public record Form(String fiuId, String loanType, BigDecimal amount, int tenureMonths,
                       BigDecimal monthlyIncome, String employment, String purpose, Long revision) {}
    public record Applicant(String name, String maskedPan) {}
    public record Update(String action, String note, LocalDateTime recordedAt) {}
    public record View(String reference, Applicant applicant, Form terms, String status, String requestId,
                       String decisionNote, LocalDateTime submittedAt, LocalDateTime updatedAt, String delivery, List<Update> history, LoanSanction.Letter sanction) {}
    public record Queue(Applicant applicant, List<String> lenders, List<View> applications) {}

    private final LoanApplicationRepository applications;
    private final UserRepository users;
    private final ConsentRepository consents;
    private final LoanSanctionRepository sanctions;
    private final AaDataRequestService requests;

    public LoanApplicationService(LoanApplicationRepository applications, UserRepository users, AaDataRequestService requests, ConsentRepository consents, LoanSanctionRepository sanctions) {
        this.sanctions = sanctions;
        this.consents = consents;
        this.applications = applications;
        this.users = users;
        this.requests = requests;
    }

    private static void validate(boolean valid, String message) {
        if (!valid) throw new ResponseStatusException(BAD_REQUEST, message);
    }

    private static void require(boolean allowed) {
        if (!allowed) throw new ResponseStatusException(FORBIDDEN, "Application access denied");
    }

    private static void state(boolean allowed) {
        if (!allowed) throw new ResponseStatusException(CONFLICT, "Application changed. Refresh the queue before continuing.");
    }

    private User owner(Long id) {
        return users.findById(id).orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Applicant unavailable"));
    }

    private static Applicant applicant(User user) {
        String pan = user.getPanNumber();
        return new Applicant(user.getName(), pan != null && pan.length() == 10 ? "******" + pan.substring(6) : "Unavailable");
    }

    private View view(LoanApplication a) {
        return view(a, owner(a.ownerId), delivery(a, false), hasOffer(a) ? sanctions.findById(a.id).orElse(null) : null);
    }

    private static boolean hasOffer(LoanApplication a) {
        return Set.of(APPROVED, OFFER_ACCEPTED, DISBURSED, OFFER_REJECTED).contains(a.status);
    }

    private View queueView(LoanQueueRow row) {
        var a = row.application();
        state(a.ownerId.equals(row.borrower().getId()));
        var status = a.requestId == null ? null : deliveryStatus(a, row.request(), row.consent());
        return view(a, row.borrower(), status, hasOffer(a) ? row.sanction() : null);
    }

    private View view(LoanApplication a, User borrower, String delivery, LoanSanction sanction) {
        return new View(a.reference, applicant(borrower), new Form(a.fiuId, a.loanType, a.amount,
                a.tenureMonths, a.monthlyIncome, a.employment, a.purpose, a.revision), a.status.name(),
                a.requestId, a.decisionNote, a.submittedAt, a.updatedAt, delivery,
                a.history.stream().map(e -> new Update(e.action, e.note, e.recordedAt)).toList(),
                sanction == null ? null : sanction.letter(a.reference));
    }

    private String delivery(LoanApplication a, boolean lock) {
        if (a.requestId == null) return null;
        var request = requests.getDataRequest(a.requestId);
        var id = request.getConsentId();
        var consent = id == null || request.getStatus() != DataRequestStatus.DATA_RECEIVED ? null
                : (lock ? consents.lockForDecision(id) : consents.findByConsentId(id)).orElse(null);
        return deliveryStatus(a, request, consent);
    }

    private String deliveryStatus(LoanApplication a, AaDataRequest request, Consent consent) {
        state(request != null && a.ownerId.equals(request.getUserId()) && a.fiuId.equals(request.getFiuId()));
        if (request.getStatus() != DataRequestStatus.DATA_RECEIVED) return request.getStatus().name();
        if (consent == null || !a.requestId.equals(consent.getRequestId())
                || !a.ownerId.equals(consent.getUser().getId()) || !a.fiuId.equals(consent.getFiuId())) return "UNAVAILABLE";
        if (consent.getStatus() != ConsentStatus.ACTIVE) return consent.getStatus().name();
        return consent.getExpiresAt() != null && consent.getExpiresAt().isAfter(LocalDateTime.now())
                ? "DATA_RECEIVED" : "EXPIRED";
    }

    private void requireDelivery(LoanApplication a) {
        if (!"DATA_RECEIVED".equals(delivery(a, true)))
            throw new ResponseStatusException(CONFLICT, "A delivered report with active consent is required.");
    }

    private static String message(String note) {
        validate(note != null && !note.isBlank() && note.length() <= 240, "Enter a message of up to 240 characters.");
        return note.strip();
    }

    private void lender(AuthenticatedPrincipal p) {
        require(p.hasRole("FIU") && p.institutionId() != null && requests.getVerifiedFius().contains(p.institutionId()));
    }

    @Transactional(readOnly = true)
    public Queue queue(AuthenticatedPrincipal p) {
        if (p.hasRole("USER")) {
            return new Queue(applicant(owner(p.userId())), requests.getVerifiedFius(),
                    applications.forCustomer(p.userId()).stream().map(this::queueView).toList());
        }
        lender(p);
        return new Queue(null, List.of(), applications.forLender(p.institutionId()).stream().map(this::queueView).toList());
    }

    private LoanApplication locked(String reference, AuthenticatedPrincipal p) {
        var a = applications.findByReference(reference)
                .orElseThrow(() -> new ResponseStatusException(NOT_FOUND, "Application unavailable"));
        if (p.hasRole("USER")) require(a.ownerId.equals(p.userId()));
        else {
            lender(p);
            require(a.submittedAt != null && a.fiuId.equals(p.institutionId()));
        }
        return a;
    }

    private static boolean money(BigDecimal value) {
        return value != null && value.signum() >= 0 && value.scale() <= 2
                && value.compareTo(new BigDecimal("1000000000000")) < 0;
    }

    private void validIdentity(User u) {
        validate(u.getPanNumber() != null && u.getPanNumber().matches("[A-Z]{5}[0-9]{4}[A-Z]")
                && users.findByPanNumber(u.getPanNumber()).map(User::getId).filter(u.getId()::equals).isPresent(),
                "A matching PAN is required on the customer profile.");
    }

    public View save(String reference, Form form, AuthenticatedPrincipal p) {
        require(p.hasRole("USER"));
        var a = reference == null ? new LoanApplication() : locked(reference, p);
        state(a.status == DRAFT && (reference == null || Objects.equals(form.revision(), a.revision)));
        validate(form.fiuId() != null && requests.getVerifiedFius().contains(form.fiuId()), "Choose a verified lender.");
        validate(form.loanType() != null && Set.of("Personal","Home","Vehicle","Education","Business").contains(form.loanType()), "Choose a loan type.");
        validate(money(form.amount()) && form.amount().signum() > 0 && money(form.monthlyIncome()), "Check loan amount and income.");
        validate(form.tenureMonths() >= 1 && form.tenureMonths() <= 480, "Enter a tenure of 1 to 480 months.");
        validate(form.employment() != null && Set.of("Salaried","Self-employed","Student","Retired","Other").contains(form.employment()), "Choose employment type.");
        validate(form.purpose() != null && !form.purpose().isBlank() && form.purpose().length() <= 240, "Enter a purpose up to 240 characters.");
        a.ownerId = p.userId();
        a.loanType = form.loanType();
        a.fiuId = form.fiuId();
        a.employment = form.employment();
        a.monthlyIncome = form.monthlyIncome();
        a.amount = form.amount();
        a.tenureMonths = form.tenureMonths();
        a.purpose = form.purpose().trim();
        a.updatedAt = LocalDateTime.now();
        return view(applications.saveAndFlush(a));
    }

    public List<LoanSanction.Payment> schedule(String reference, AuthenticatedPrincipal p) {
        var loan = locked(reference, p);
        state(loan.status == DISBURSED);
        var start = loan.updatedAt.toLocalDate();
        return sanctions.findById(loan.id).orElseThrow().schedule(loan.amount, loan.tenureMonths, start);
    }

    public void delete(String reference, AuthenticatedPrincipal p) {
        require(p.hasRole("USER"));
        var a = locked(reference, p);
        state(a.status == DRAFT);
        applications.delete(a);
    }

    public View transition(String reference, String action, long revision, String note, AuthenticatedPrincipal p) {
        return transition(reference, action, revision, note, null, p);
    }

    public LoanSanction.Pricing quote(String reference, long revision, BigDecimal annualRate, AuthenticatedPrincipal p) {
        lender(p);
        var a = locked(reference, p);
        state(a.revision == revision && a.status == REPORT_REVIEWED);
        requireDelivery(a);
        return LoanSanction.calculate(a.amount, a.tenureMonths, annualRate);
    }

    public View transition(String reference, String action, long revision, String note, BigDecimal annualRate, AuthenticatedPrincipal p) {
        var a = locked(reference, p);
        state(a.revision == revision);
        String entry = null;
        switch (action) {
            case "submit" -> {
                require(p.hasRole("USER"));
                state(a.status == DRAFT);
                validIdentity(owner(a.ownerId));
                validate(requests.getVerifiedFius().contains(a.fiuId), "The lender is no longer available.");
                a.status = SUBMITTED;
                a.submittedAt = LocalDateTime.now();
            }
            case "withdraw" -> {
                require(p.hasRole("USER"));
                state(a.status == SUBMITTED || a.status == UNDER_REVIEW);
                a.status = WITHDRAWN;
            }
            case "review" -> {
                lender(p);
                state(a.status == SUBMITTED);
                a.status = UNDER_REVIEW;
            }
            case "review-report" -> {
                lender(p);
                state(a.status == CONSENT_REQUESTED);
                requireDelivery(a);
                a.status = REPORT_REVIEWED;
            }
            case "ask" -> {
                lender(p);
                state(a.status == REPORT_REVIEWED);
                requireDelivery(a);
                entry = message(note);
                a.status = NEEDS_INFO;
            }
            case "reply" -> {
                require(p.hasRole("USER"));
                state(a.status == NEEDS_INFO);
                entry = message(note);
                a.status = REPORT_REVIEWED;
            }
            case "accept-offer", "reject-offer" -> {
                require(p.hasRole("USER"));
                state(a.status == APPROVED && sanctions.existsById(a.id));
                a.status = action.equals("accept-offer") ? OFFER_ACCEPTED : OFFER_REJECTED;
            }
            case "disburse" -> {
                lender(p);
                state(a.status == OFFER_ACCEPTED && sanctions.existsById(a.id));
                a.status = DISBURSED;
            }
            case "approve" -> {
                lender(p);
                state(a.status == REPORT_REVIEWED);
                requireDelivery(a);
                entry = message(note);
                var pricing = LoanSanction.calculate(a.amount, a.tenureMonths, annualRate);
                a.decisionNote = entry;
                sanctions.save(new LoanSanction(a, owner(a.ownerId).getName(), pricing));
                a.status = APPROVED;
            }
            case "decline" -> {
                lender(p);
                state(a.status == UNDER_REVIEW || a.status == REPORT_REVIEWED || a.status == NEEDS_INFO
                        || (a.status == CONSENT_REQUESTED && Set.of("REJECTED", "REVOKED", "EXPIRED",
                            "FULFILLMENT_FAILED", "UNAVAILABLE").contains(delivery(a, false))));
                entry = message(note);
                a.decisionNote = entry;
                a.status = DECLINED;
            }
            default -> throw new ResponseStatusException(BAD_REQUEST, "Unknown application action");
        }
        a.updatedAt = LocalDateTime.now();
        a.history.add(new LoanApplication.Update(action, entry, a.updatedAt, p.userId()));
        return view(applications.saveAndFlush(a));
    }

    public InstitutionDataRequestResponse request(String reference, AaDataRequestCreateRequest body, AuthenticatedPrincipal p) {
        lender(p);
        var a = locked(reference, p);
        state(a.status == UNDER_REVIEW || a.status == CONSENT_REQUESTED);
        validate(body.getCustomerPan() == null && body.getFipId() == null && body.getUserId() == null
                && body.getFiuId() == null, "Applicant and lender come from the application.");
        validate(body.getPurpose() != null && !body.getPurpose().isBlank() && body.getPurpose().length() <= 160, "Enter a valid purpose.");
        validate(body.getDataScopes() != null && !body.getDataScopes().isEmpty()
                && body.getDataScopes().stream().noneMatch(Objects::isNull), "Choose the information needed.");
        validate(body.getFromDate() != null && body.getToDate() != null &&
                !body.getFromDate().isAfter(body.getToDate()) && !body.getToDate().isAfter(java.time.LocalDate.now()), "Check the statement dates.");
        var u = owner(a.ownerId);
        validIdentity(u);
        body.setCustomerPan(u.getPanNumber());
        body.setPurpose(body.getPurpose().trim());
        body.setDataScopes(body.getDataScopes().stream().map(v -> v.trim().toUpperCase(Locale.ROOT)).sorted().toList());
        // Locking the case and retaining its request ID also covers retries from another browser.
        if (a.requestId != null) {
            var existing = requests.getDataRequest(a.requestId);
            state(existing.getPurpose().equals(body.getPurpose()) && existing.getFromDate().equals(body.getFromDate())
                    && existing.getToDate().equals(body.getToDate())
                    && existing.getDataScopes().equals(String.join(",", body.getDataScopes())));
            return InstitutionDataRequestResponse.from(existing);
        }
        body.setRequestId("REQ-" + UUID.randomUUID().toString().toUpperCase(Locale.ROOT));
        var request = requests.createDataRequest(body, p);
        state(request.getUserId().equals(a.ownerId));
        a.requestId = request.getRequestId();
        a.status = CONSENT_REQUESTED;
        a.updatedAt = LocalDateTime.now();
        a.history.add(new LoanApplication.Update("request", null, a.updatedAt, p.userId()));
        return InstitutionDataRequestResponse.from(request);
    }
}
