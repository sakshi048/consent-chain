package com.consentchain.aggregatorservice.service;
import com.consentchain.aggregatorservice.dto.LinkedBankAccountResponse;
import com.consentchain.aggregatorservice.model.AuditAction;
import com.consentchain.aggregatorservice.model.LinkedBankAccount;
import com.consentchain.aggregatorservice.model.User;
import com.consentchain.aggregatorservice.repository.LinkedBankAccountRepository;
import com.consentchain.aggregatorservice.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.time.Instant;
import java.util.concurrent.ConcurrentHashMap;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Service
public class AccountService {

    @Value("${institutions.verified-fip-ids:HDFC,SBI,ICICI}")
    private String verifiedBanks = "HDFC,SBI,ICICI";

    public static java.util.Optional<String> eligibleBank(LinkedBankAccount account, String banks) {
        String pan = account.getUser().getPanNumber();
        if (!"LINKED".equals(account.getStatus()) || pan == null || pan.isBlank()
                || account.getCustomerPan() == null || !pan.trim().equalsIgnoreCase(account.getCustomerPan().trim())) return java.util.Optional.empty();
        return java.util.Arrays.stream(banks.split(",")).map(String::trim)
                .filter(id -> !id.isBlank() && id.equalsIgnoreCase(account.getBankName())).findFirst();
    }

    public LinkedBankAccountResponse maskedAccount(LinkedBankAccount account) {
        return LinkedBankAccountResponse.from(account, eligibleBank(account, verifiedBanks).isPresent());
    }

    private final UserRepository userRepository;
    private final LinkedBankAccountRepository accountRepository;
    private final RestTemplate restTemplate;
    private final AuditService auditService;

    @Value("${fip.base-url:http://localhost:8081}")
    private String fipBaseUrl;
    @Value("${BANK_SERVICE_AUTH_TOKEN:}")
    private String bankServiceAuthToken;

    @Value("${frontend.base-url:http://localhost:5174}")
    private String frontendBaseUrl;

    private final Map<String, PendingAuthorization> pendingAuthorizations = new ConcurrentHashMap<>();


    public AccountService(
            UserRepository userRepository,
            LinkedBankAccountRepository accountRepository,
            RestTemplate restTemplate,
            AuditService auditService) {

        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.restTemplate = restTemplate;
        this.auditService = auditService;
    }

    public String startHostedAuthorization(Long userId) {
        User user = userRepository.findById(userId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer profile unavailable."));
        if (normalizePan(user.getPanNumber()) == null) {
            throw new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY, "Your profile needs a PAN before linking a bank account.");
        }
        if (bankServiceAuthToken == null || bankServiceAuthToken.isBlank()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Bank linking is unavailable. Contact the administrator.");
        }
        Instant now = Instant.now();
        pendingAuthorizations.values().removeIf(pending -> !pending.expiresAt().isAfter(now));
        String state = UUID.randomUUID().toString();
        pendingAuthorizations.put(state, new PendingAuthorization(userId, Instant.now().plusSeconds(300)));
        String redirect = frontendBaseUrl.replaceAll("/$", "") + "/aa/bank-callback";
        return fipBaseUrl + "/bank/authorization/start?state=" + state + "&redirectUri="
                + URLEncoder.encode(redirect, StandardCharsets.UTF_8);
    }

    @Transactional
    public LinkedBankAccountResponse exchangeHostedAuthorization(Long userId, String code, String state) {
        if (state == null || state.isBlank() || code == null || code.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Bank authorization is incomplete. Start linking again.");
        }
        PendingAuthorization pending = pendingAuthorizations.get(state);
        if (pending == null || !pending.userId().equals(userId) || !pendingAuthorizations.remove(state, pending)
                || !pending.expiresAt().isAfter(Instant.now())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "This bank link expired or was already used. Check linked accounts before retrying.");
        }
        HttpHeaders headers = new HttpHeaders();
        headers.set("X-Internal-Service-Token", bankServiceAuthToken);
        Map<String, String> request = Map.of("code", code);
        HostedAuthorizationGrant grant;
        try {
            grant = restTemplate.exchange(fipBaseUrl + "/bank/authorization/exchange", HttpMethod.POST,
                    new HttpEntity<>(request, headers), HostedAuthorizationGrant.class).getBody();
        } catch (HttpClientErrorException.Unauthorized expired) {
            throw new ResponseStatusException(HttpStatus.GONE, "Bank confirmation expired. Start linking again.");
        } catch (RestClientException unavailable) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Bank confirmation failed. Check linked accounts and try again.");
        }
        if (grant == null || !state.equals(grant.state()) || grant.customerId() == null || grant.account() == null
                || grant.account().accountId() == null || grant.account().bankName() == null
                || grant.account().accountNumber() == null || grant.account().accountNumber().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Bank confirmation is incomplete. Start linking again.");
        }
        // Acquire the per-customer lock only after the remote call. Concurrent authorizations
        // for the same account must not create a second link or a second audit entry.
        User user = userRepository.findForAccountLinkById(userId).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Customer profile unavailable."));
        if (normalizePan(user.getPanNumber()) == null || normalizePan(grant.panNumber()) == null
                || !normalizePan(user.getPanNumber()).equals(normalizePan(grant.panNumber()))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                    "The bank account PAN does not match your profile. Use your own bank login.");
        }
        var selected = grant.account();
        String bank = java.util.Arrays.stream(verifiedBanks.split(",")).map(String::trim)
                .filter(id -> !id.isEmpty() && id.equalsIgnoreCase(selected.bankName().trim())).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNPROCESSABLE_ENTITY,
                        "This bank is not available for sharing. Choose another account."));
        if (accountRepository.existsByUserIdAndBankNameIgnoreCaseAndAccountNumber(userId, bank, selected.accountNumber())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This account is already linked. You can select it in your consent request.");
        }
        LinkedBankAccount linked = new LinkedBankAccount();
        linked.setUser(user);
        linked.setBankName(bank);
        linked.setAccountNumber(selected.accountNumber());
        linked.setIfsc(selected.ifsc());
        linked.setBankCustomerId(String.valueOf(grant.customerId()));
        linked.setCustomerPan(grant.panNumber());
        linked.setStatus("LINKED");
        linked.setLinkedAt(LocalDateTime.now());
        LinkedBankAccount saved = accountRepository.save(linked);
        auditService.log(user, AuditAction.BANK_LINKED, "Linked " + selected.bankName()
                + " account ending " + selected.accountNumber().substring(Math.max(0, selected.accountNumber().length() - 4)));
        return maskedAccount(saved);
    }

    private record PendingAuthorization(Long userId, Instant expiresAt) {}
    public record HostedAuthorizationAccount(Long accountId, String bankName, String accountNumber, String ifsc) {}
    public record HostedAuthorizationGrant(String state, Long customerId, String panNumber, String customerName,
                                           HostedAuthorizationAccount account) {}

    private String normalizePan(String pan) {
        return pan == null || pan.isBlank() ? null : pan.trim().toUpperCase(java.util.Locale.ROOT);
    }

    public List<LinkedBankAccount> getAccounts(Long userId) {

        if (!userRepository.existsById(userId)) {
            throw new RuntimeException("User not found");
        }

        return accountRepository.findByUserId(userId);
    }

}
