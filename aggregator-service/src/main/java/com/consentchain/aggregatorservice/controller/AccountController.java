package com.consentchain.aggregatorservice.controller;

import com.consentchain.aggregatorservice.dto.LinkedBankAccountResponse;
import com.consentchain.aggregatorservice.service.AccountService;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import com.consentchain.aggregatorservice.security.ResourceAuthorizationService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/aa/accounts")
public class AccountController {

    private final AccountService accountService;
    private final ResourceAuthorizationService authorizationService;

    public AccountController(AccountService accountService, ResourceAuthorizationService authorizationService) {
        this.accountService = accountService;
        this.authorizationService = authorizationService;
    }

    @PostMapping("/link")
    public ResponseEntity<?> linkBank(
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {
        return ResponseEntity.status(410).body(Map.of("success", false,
                "message", "Password-based linking is disabled. Use /aa/accounts/authorization/start."));
    }

    @ExceptionHandler(org.springframework.web.server.ResponseStatusException.class)
    public ResponseEntity<?> linkProblem(org.springframework.web.server.ResponseStatusException error) {
        return ResponseEntity.status(error.getStatusCode()).body(RequestError.from(error));
    }

    @PostMapping("/authorization/start")
    public ResponseEntity<?> startAuthorization(
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {
        authorizationService.requireRole(principal, "USER");
        return ResponseEntity.ok(Map.of("authorizationUrl", accountService.startHostedAuthorization(principal.userId())));
    }

    @PostMapping("/authorization/exchange")
    public ResponseEntity<?> exchangeAuthorization(
            @RequestBody Map<String, String> request,
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {
        authorizationService.requireRole(principal, "USER");
        if (request.get("code") == null || request.get("state") == null) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Bank authorization code and state are required"));
        }
        try {
            return ResponseEntity.ok(accountService.exchangeHostedAuthorization(
                    principal.userId(), request.get("code"), request.get("state")));
        } catch (org.springframework.web.server.ResponseStatusException error) {
            if (error.getStatusCode().value() != 401) throw error;
            return ResponseEntity.status(401).body(Map.of("success", false,
                    "code", "BANK_LINK_EXPIRED", "message", error.getReason()));
        }
    }

    @GetMapping("/{userId}")
    public ResponseEntity<List<LinkedBankAccountResponse>> getAccounts(
            @PathVariable Long userId,
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {

        authorizationService.requireAccountAccess(userId, principal);

        return ResponseEntity.ok(
                accountService.getAccounts(userId).stream().map(accountService::maskedAccount).toList()
        );
    }
}
