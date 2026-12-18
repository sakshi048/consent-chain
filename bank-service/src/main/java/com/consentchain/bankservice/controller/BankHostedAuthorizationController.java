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
        String content = """
                <p class="eyebrow">BANK HOSTED AUTHORIZATION</p>
                <h1>Connect your bank account</h1>
                <p class="intro">Sign in with your demo bank credentials to verify your identity and choose which account to link.</p>
                <form method="post" action="/bank/authorization/verify" class="bank-form">
                  <input type="hidden" name="state" value="%s"><input type="hidden" name="redirectUri" value="%s">
                  <label>Netbanking username<input name="username" autocomplete="username" placeholder="Enter your bank username" required></label>
                  <label>Netbanking password<input name="password" type="password" autocomplete="current-password" placeholder="Enter your bank password" required></label>
                  <button type="submit"><span>Verify and continue</span><span aria-hidden="true">→</span></button></form>
                <p class="privacy-note"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z"/><path d="m8.5 12 2.2 2.2 4.8-5"/></svg><span>Your password is verified by this bank service and is not sent to ConsentChain.</span></p>
                """.formatted(escape(state), escape(redirectUri));
        return html(HttpStatus.OK, page("ConsentChain · Bank authorization", content));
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
            String content = "<p class='eyebrow'>ACCOUNT SELECTION</p><h1>Choose an account</h1><p class='intro'>Select the verified account you want to link. Only the last four digits are shown.</p>"
                    + "<form method='post' action='/bank/authorization/select' class='bank-form'><input type='hidden' name='sessionId' value='"
                    + escape(sessionId) + "'><fieldset><legend>Eligible accounts</legend>" + options + "</fieldset><button type='submit'><span>Authorize selected account</span><span aria-hidden='true'>→</span></button></form>"
                    + "<p class='privacy-note'><svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z'/><path d='m8.5 12 2.2 2.2 4.8-5'/></svg><span>This selection is valid for a short time and can be used once.</span></p>";
            return html(HttpStatus.OK, page("ConsentChain · Select bank account", content));
        } catch (RuntimeException e) {
            return html(HttpStatus.UNAUTHORIZED, page("Bank login not verified", "<p class='eyebrow'>VERIFICATION FAILED</p><h1>We couldn't verify the bank login</h1><p class='intro'>Check your bank credentials and start the connection again from ConsentChain. Your password has not been shared with ConsentChain.</p>"));
        }
    }

    @PostMapping("/select")
    public ResponseEntity<?> select(@RequestParam String sessionId, @RequestParam Long accountId) {
        try {
            return ResponseEntity.status(HttpStatus.FOUND)
                    .header("Location", authorizationService.selectAccount(sessionId, accountId))
                    .build();
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", e.getMessage()));
        }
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
                .body(body);
    }

    private String page(String title, String content) {
        boolean choosingAccount = title.toLowerCase().contains("select bank account");
        String firstStep = choosingAccount ? "step-done" : "step-active";
        String secondStep = choosingAccount ? "step-active" : "";
        return "<!doctype html><html lang='en'><head><meta charset='utf-8'><meta name='viewport' content='width=device-width, initial-scale=1'>"
                + "<meta name='theme-color' content='#30343b'><title>" + escape(title) + "</title><style>"
                + "*{box-sizing:border-box}body{font:15px 'DM Sans','Segoe UI',system-ui,sans-serif;background:#f7f5f2;color:#30343b;margin:0;min-height:100vh;padding:26px 32px}"
                + ".topbar{max-width:1160px;margin:0 auto 34px;display:flex;align-items:center;justify-content:space-between}.brand{display:flex;align-items:center;gap:12px;color:#30343b;text-decoration:none}.brand-symbol{width:42px;height:42px;display:grid;place-items:center;border-radius:12px;background:#30343b}.brand-symbol svg{width:27px;height:27px;fill:none;stroke:#c58b64;stroke-width:2.7;stroke-linecap:round;stroke-linejoin:round}.brand-name{font-weight:800;font-size:20px;letter-spacing:-.7px}.brand-name span{color:#a66b48}.brand small{display:block;margin-top:2px;color:#77716c;font-size:9px;letter-spacing:1.5px}.secure-label{display:flex;align-items:center;gap:8px;color:#5d6e64;font-size:12px}.secure-label svg{width:18px;height:18px;fill:none;stroke:#a66b48;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}"
                + ".layout{max-width:920px;margin:0 auto;display:grid;grid-template-columns:290px minmax(0,1fr);gap:22px;align-items:stretch}.guide{padding:30px 24px;border-radius:16px;background:linear-gradient(150deg,#30343b,#25292e);color:#fff;box-shadow:0 14px 36px #30343b20}.guide h2{margin:0 0 8px;font-size:19px}.guide>p{margin:0;color:#d1cfca;font-size:12px;line-height:1.65}.steps{display:grid;gap:15px;margin:26px 0}.step{display:flex;align-items:center;gap:11px;color:#c6c4c0;font-size:12px}.step b{display:grid;width:27px;height:27px;place-items:center;border:1px solid #777b7e;border-radius:50%;font-size:11px}.step-active{color:#fff}.step-active b,.step-done b{border-color:#c58b64;background:#a66b48;color:white}.trust-note{display:flex;gap:10px;margin-top:35px;padding-top:17px;border-top:1px solid #ffffff25;color:#d9d7d3;font-size:11px;line-height:1.6}.trust-note svg{width:18px;height:18px;flex:none;fill:none;stroke:#c58b64;stroke-width:1.8}.bank-card{min-width:0;padding:34px 38px;border:1px solid #e7e0d9;border-radius:16px;background:#fff;box-shadow:0 14px 36px #30343b12}.eyebrow{margin:0 0 10px;color:#a66b48;font-size:10px;font-weight:800;letter-spacing:1.35px}.bank-card h1{margin:0;color:#30343b;font-size:26px;letter-spacing:-.8px;line-height:1.2}.intro{margin:11px 0 24px;color:#6f7377;font-size:13px;line-height:1.65}.bank-form label{display:block;margin:17px 0;color:#3c4044;font-size:12px;font-weight:650}.bank-form input:not([type=radio]){display:block;width:100%;height:46px;margin-top:7px;padding:0 13px;border:1px solid #dcd6cf;border-radius:8px;background:#fbfaf8;color:#30343b;font:inherit;font-weight:400}.bank-form input:focus{outline:3px solid #a66b4826;border-color:#a66b48}.bank-form input::placeholder{color:#a5a19c}.bank-form fieldset{display:grid;gap:10px;margin:0 0 20px;padding:0;border:0}.bank-form legend{margin-bottom:8px;color:#3c4044;font-size:12px;font-weight:700}.option{display:grid;grid-template-columns:20px 1fr;gap:2px 11px;align-items:center;margin:0;padding:13px 14px;border:1px solid #e4ded7;border-radius:9px;background:#fff;cursor:pointer;transition:border-color .15s,background .15s}.option:has(input:checked){border-color:#a66b48;background:#fbf6f2}.option input[type=radio]{grid-row:span 2;width:16px;height:16px;margin:0;accent-color:#a66b48}.option b{color:#30343b;font-size:13px}.option span{grid-column:2;color:#77716c;font-size:11px}.bank-form button{display:flex;width:100%;align-items:center;justify-content:space-between;margin-top:21px;padding:13px 16px;border:0;border-radius:8px;background:#a66b48;color:#fff;font:inherit;font-size:13px;font-weight:750;cursor:pointer}.bank-form button:hover{background:#925b3d}.bank-form button span+span{font-size:18px}.privacy-note{display:flex;align-items:flex-start;gap:10px;margin:20px 0 0;padding:12px;border:1px solid #eee3d9;border-radius:9px;background:#faf6f2;color:#655548;font-size:11px;line-height:1.55}.privacy-note svg{width:17px;height:17px;flex:none;fill:none;stroke:#a66b48;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}.page-footer{max-width:920px;margin:18px auto 0;color:#8b8782;text-align:center;font-size:10px}.bank-message{line-height:1.6}"
                + "@media(max-width:760px){body{padding:16px}.topbar{margin-bottom:18px}.secure-label{font-size:0}.layout{grid-template-columns:1fr;gap:12px}.guide{padding:19px}.guide h2{font-size:16px}.steps{grid-template-columns:1fr 1fr 1fr;gap:5px;margin:18px 0 0}.step{align-items:flex-start;font-size:10px}.step b{flex:none}.trust-note{display:none}.bank-card{padding:25px 21px}.bank-card h1{font-size:23px}}"
                + ".bank-card,.guide{border-radius:18px;box-shadow:0 5px 24px #30251308}.bank-card h1,.guide h2{font-family:Newsreader,Georgia,serif;font-weight:400;letter-spacing:-.035em;line-height:1.14}"
                + ".bank-card h1{font-size:clamp(29px,3vw,39px)}.eyebrow{letter-spacing:.14em}.bank-card button{border-radius:10px}.bank-card button:focus-visible{outline:3px solid #a05e38;outline-offset:3px}"
                + "@media(prefers-reduced-motion:no-preference){.bank-card,.guide{animation:arrive .32s ease-out}.bank-card button{transition:background-color .18s ease,transform .18s ease}.bank-card button:active{transform:translateY(1px)}}@keyframes arrive{from{opacity:0;transform:translateY(8px)}}"
                + "</style></head><body><header class='topbar'><div class='brand'><span class='brand-symbol'><svg viewBox='0 0 32 32' aria-hidden='true'><path d='M18 7c-2-1.5-4-2.2-6.5-2.2C6.4 4.8 3 9.3 3 16s3.4 11.2 8.5 11.2c2.5 0 4.5-.7 6.5-2.2M14 7c2-1.5 4-2.2 6.5-2.2C25.6 4.8 29 9.3 29 16s-3.4 11.2-8.5 11.2c-2.5 0-4.5-.7-6.5-2.2'/></svg></span><span class='brand-copy'><span class='brand-name'>Consent<span>Chain</span></span><small>FINANCIAL DATA CONSENT</small></span></div><div class='secure-label'><svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z'/><path d='m8.5 12 2.2 2.2 4.8-5'/></svg>Secure bank page</div></header><div class='layout'><aside class='guide'><h2>Link your account securely</h2><p>Your bank login is verified here. Choose only the account you want ConsentChain to connect.</p><div class='steps'><div class='step " + firstStep + "'><b>1</b><span>Verify bank identity</span></div><div class='step " + secondStep + "'><b>2</b><span>Choose account</span></div><div class='step'><b>3</b><span>Return to ConsentChain</span></div></div><div class='trust-note'><svg viewBox='0 0 24 24' aria-hidden='true'><path d='M12 3 20 6v5c0 5-3.4 8.4-8 10-4.6-1.6-8-5-8-10V6l8-3Z'/><path d='m8.5 12 2.2 2.2 4.8-5'/></svg><span>Credentials stay on this bank service. ConsentChain receives only the approved account selection.</span></div></aside><main class='bank-card " + (content.contains("class='eyebrow'") ? "" : "bank-message") + "'>" + content + "</main></div><footer class='page-footer'>Secure account linking · ConsentChain local demonstration environment</footer></body></html>";
    }

    private String escape(String value) {
        if (value == null) return "";
        return value.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")
                .replace("\"", "&quot;").replace("'", "&#39;");
    }
}
