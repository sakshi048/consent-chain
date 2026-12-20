package com.consentchain.bankservice.controller;

import com.consentchain.bankservice.dto.VerifiedBankAccount;
import com.consentchain.bankservice.service.BankHostedAuthorizationService;
import com.consentchain.bankservice.service.ServiceToServiceAuthService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/bank/authorization")
public class BankHostedAuthorizationController {
    private final BankHostedAuthorizationService authorizationService;
    private final ServiceToServiceAuthService serviceAuthService;

    @Value("${bank.authorization.allowed-redirect-uri:http://localhost:5174/aa/bank-callback}")
    private String allowedRedirectUri;

    public BankHostedAuthorizationController(BankHostedAuthorizationService authorizationService,
                                             ServiceToServiceAuthService serviceAuthService) {
        this.authorizationService = authorizationService;
        this.serviceAuthService = serviceAuthService;
    }

    @GetMapping(value = "/start", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> start(@RequestParam String state, @RequestParam String redirectUri) {
        if (!allowedRedirectUri.equals(redirectUri) || !state.matches("[A-Za-z0-9-]{20,100}")) {
            return html(HttpStatus.BAD_REQUEST, page("Authorization request is invalid", "<p class='eyebrow'>REQUEST NOT VALID</p><h1>Restart account linking</h1><p class='intro'>This authorization link is incomplete or expired. Return to ConsentChain and start again.</p>"));
        }
        return login(state, redirectUri, false);
    }

    private ResponseEntity<String> login(String state, String redirectUri, boolean retry) {
        String content = """
                <h1>Sign in to your bank</h1>
                <p class="intro">Use the bank login that matches your ConsentChain PAN.</p>
                %s
                <form method="post" action="/bank/authorization/verify" class="bank-form" autocomplete="off" id="bank-login">
                  <input type="hidden" name="state" value="%s"><input type="hidden" name="redirectUri" value="%s">
                  <div class="field-heading">
                    <label for="bank-user">Netbanking username</label>
                    <button type="button" class="clear" hidden>Clear both fields</button>
                  </div>
                  <input type="text" id="bank-user" name="username" spellcheck="false" autocapitalize="none"
                         autocomplete="off" placeholder="Enter bank username" required>
                  <label for="bank-password">Netbanking password</label>
                  <input id="bank-password" name="password" type="password" autocomplete="off" placeholder="Enter bank password" required>
                  <p class="autofill-notice">Check the saved bank login before continuing. If it belongs to someone else, clear both fields.</p>
                  <button type="submit">Verify and continue <span aria-hidden="true">→</span></button>
                </form>
                """.formatted(retry ? "<p class='problem' role='alert'>We couldn’t verify that login. Check your bank username and password.</p>" : "",
                    escape(state), escape(redirectUri));
        return html(retry ? HttpStatus.UNAUTHORIZED : HttpStatus.OK, page("ConsentChain · Bank authorization", content));
    }

    @PostMapping(value = "/verify", produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> verify(@RequestParam String username, @RequestParam String password,
                                         @RequestParam String state, @RequestParam String redirectUri) {
        try {
            String sessionId = authorizationService.createSelectionSession(username, password, state, redirectUri);
            List<VerifiedBankAccount> accounts = authorizationService.getSelectionOptions(sessionId);
            StringBuilder options = new StringBuilder();
            for (VerifiedBankAccount account : accounts) {
                String lastFour = account.accountNumber().substring(Math.max(0, account.accountNumber().length() - 4));
                options.append("<label class='option'><input type='radio' name='accountId' value='")
                        .append(account.accountId()).append("' required><b>").append(escape(account.bankName()))
                        .append("</b><span>Account ending ").append(escape(lastFour)).append(" · ")
                        .append(escape(account.ifsc())).append("</span></label>");
            }
            String content = """
                    <h1>Choose an account</h1>
                    <p class="intro">Check the bank and last four digits before linking.</p>
                    <form method="post" action="/bank/authorization/select" class="bank-form" autocomplete="off">
                      <input type='hidden' name='sessionId' value='%s'>
                      <fieldset><legend>Your bank accounts</legend>%s</fieldset>
                      <button type="submit">Authorize selected account <span aria-hidden="true">→</span></button>
                    </form>
                    """.formatted(escape(sessionId), options);
            return html(HttpStatus.OK, page("ConsentChain · Select bank account", content));
        } catch (BankHostedAuthorizationService.NoEligibleAccounts e) {
            return html(HttpStatus.UNPROCESSABLE_ENTITY, page("No accounts", "<h1>No available accounts</h1><p class='intro'>This bank login has no accounts available to link.</p>"));
        } catch (IllegalArgumentException e) {
            if (!allowedRedirectUri.equals(redirectUri) || !state.matches("[A-Za-z0-9-]{20,100}")) {
                return html(HttpStatus.BAD_REQUEST, page("Invalid request", "<h1>Start linking again</h1>"));
            }
            return login(state, redirectUri, true);
        }
    }

    @PostMapping("/select")
    public ResponseEntity<?> select(@RequestParam String sessionId, @RequestParam Long accountId) {
        try {
            return ResponseEntity.status(HttpStatus.FOUND)
                    .header("Location", authorizationService.selectAccount(sessionId, accountId))
                    .header("Cache-Control", "no-store")
                    .header("Referrer-Policy", "no-referrer")
                    .build();
        } catch (IllegalArgumentException e) {
            return html(HttpStatus.BAD_REQUEST, page("Selection unavailable",
                    "<h1>Choose your account again</h1><p class='intro'>The selection expired or the account is unavailable. Return to ConsentChain to restart.</p>"));
        }
    }

    @ExceptionHandler(org.springframework.dao.DataAccessException.class)
    public ResponseEntity<String> temporaryFailure() {
        return html(HttpStatus.SERVICE_UNAVAILABLE, page("Bank unavailable",
                "<h1>Bank service unavailable</h1><p class='intro'>We couldn’t check your account. Please try again later.</p>"));
    }

    @PostMapping("/exchange")
    public ResponseEntity<?> exchange(
            @RequestHeader(value = ServiceToServiceAuthService.HEADER_NAME, required = false) String serviceToken,
            @RequestBody Map<String, String> request) {
        serviceAuthService.requireAggregator(serviceToken);
        try {
            return ResponseEntity.ok(authorizationService.exchange(request.get("code")));
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Authorization code is invalid or expired"));
        }
    }

    private ResponseEntity<String> html(HttpStatus status, String body) {
        return ResponseEntity.status(status).contentType(MediaType.TEXT_HTML)
                .header("Cache-Control", "no-store")
                .header("Referrer-Policy", "no-referrer")
                .header("Content-Security-Policy", "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'")
                .body(body);
    }

    private String page(String title, String content) {
        boolean selecting = content.contains("/bank/authorization/select");
        return """
                <!doctype html>
                <html lang="en">
                <head>
                  <meta charset="utf-8">
                  <meta name="viewport" content="width=device-width, initial-scale=1">
                  <meta name="theme-color" content="#0a3234">
                  <title>%s</title>
                  <link rel="stylesheet" href="/bank/authorization/connect.css">
                  <script defer src="/bank/authorization/connect.js"></script>
                </head>
                <body>
                  <header><div class="bar">
                    <img src="/bank/authorization/consentchain.svg" width="188" height="29" alt="ConsentChain">
                    <span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg>Bank verification</span>
                  </div></header>
                  <main>
                    <aside>
                      <svg class="bank" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 9h20L12 3 2 9Zm3 3v6m5-6v6m4-6v6m5-6v6M2 21h20"/></svg>
                      <h2>Link a bank account</h2>
                      <p>Your credentials stay with the bank. Linking an account does not share records with a lender.</p>
                      <ol aria-label="Account linking progress">
                        <li %s><b>%s</b>Verify bank identity</li>
                        <li %s><b>2</b>Choose an account</li>
                        <li><b>3</b>Return to ConsentChain</li>
                      </ol>
                    </aside>
                    <section class="bank-card">
                      %s
                      <a class="leave" href="%s?cancelled=1">Cancel and return to ConsentChain</a>
                    </section>
                  </main>
                </body></html>
                """.formatted(escape(title), selecting ? "class='done'" : "aria-current='step'",
                        selecting ? "✓" : "1", selecting ? "aria-current='step'" : "", content, escape(allowedRedirectUri));
    }

    private String escape(String value) {
        if (value == null) return "";
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&#39;");
    }
}
