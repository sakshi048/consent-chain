package com.consentchain.aggregatorservice.application;

import com.consentchain.aggregatorservice.dto.AaDataRequestCreateRequest;
import com.consentchain.aggregatorservice.dto.InstitutionDataRequestResponse;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import java.util.Map;
import static com.consentchain.aggregatorservice.security.AuthenticatedPrincipal.REQUEST_ATTRIBUTE;

@RestController
@RequestMapping("/aa/applications")
public class LoanApplicationController {
    private final LoanApplicationService loans;

    public LoanApplicationController(LoanApplicationService loans) { this.loans = loans; }

    @GetMapping
    public ResponseEntity<LoanApplicationService.Queue> queue(@RequestAttribute(REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(loans.queue(p));
    }

    @PostMapping
    public LoanApplicationService.View create(@RequestBody LoanApplicationService.Form form,
            @RequestAttribute(REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        return loans.save(null, form, p);
    }

    @PutMapping("/{reference}")
    public LoanApplicationService.View edit(@PathVariable String reference, @RequestBody LoanApplicationService.Form form,
            @RequestAttribute(REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        return loans.save(reference, form, p);
    }

    @GetMapping("/{reference}/schedule")
    public ResponseEntity<java.util.List<LoanSanction.Payment>> schedule(@PathVariable String reference,
            @RequestAttribute(REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(loans.schedule(reference, p));
    }

    @DeleteMapping("/{reference}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable String reference, @RequestAttribute(REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        loans.delete(reference, p);
    }

    public record Decision(long revision, String note, java.math.BigDecimal annualRate) {}

    @PostMapping("/{reference}/quote")
    public LoanSanction.Pricing quote(@PathVariable String reference, @RequestBody Decision decision,
            @RequestAttribute(REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        return loans.quote(reference, decision.revision(), decision.annualRate(), p);
    }

    @PostMapping("/{reference}/{action}")
    public LoanApplicationService.View transition(@PathVariable String reference, @PathVariable String action,
            @RequestBody Decision decision, @RequestAttribute(REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        return loans.transition(reference, action, decision.revision(), decision.note(), decision.annualRate(), p);
    }

    @PostMapping("/{reference}/request")
    public InstitutionDataRequestResponse request(@PathVariable String reference, @RequestBody AaDataRequestCreateRequest data,
            @RequestAttribute(REQUEST_ATTRIBUTE) AuthenticatedPrincipal p) {
        return loans.request(reference, data, p);
    }

    @ExceptionHandler(ResponseStatusException.class)
    ResponseEntity<?> issue(ResponseStatusException e) {
        return ResponseEntity.status(e.getStatusCode()).body(Map.of("message", e.getReason()));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    ResponseEntity<?> invalidTerms() {
        return ResponseEntity.badRequest().body(Map.of("message", "Check the requested information categories."));
    }
}
