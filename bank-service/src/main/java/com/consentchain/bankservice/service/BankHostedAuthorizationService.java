package com.consentchain.bankservice.service;

import com.consentchain.bankservice.dto.VerifiedBankAccount;
import com.consentchain.bankservice.model.Account;
import com.consentchain.bankservice.model.Customer;
import com.consentchain.bankservice.repository.AccountRepository;
import com.consentchain.bankservice.repository.CustomerRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
public class BankHostedAuthorizationService {
    private final CustomerRepository customerRepository;
    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final BankAuthorizationStore store;

    @Value("${bank.authorization.allowed-redirect-uri:http://localhost:5174/aa/bank-callback}")
    private String allowedRedirectUri;

    public BankHostedAuthorizationService(CustomerRepository customerRepository,
                                          AccountRepository accountRepository,
                                          PasswordEncoder passwordEncoder, BankAuthorizationStore store) {
        this.store = store;
        this.customerRepository = customerRepository;
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
    }

    public String createSelectionSession(String username, String password, String state, String redirectUri) {
        validateRedirect(state, redirectUri);
        if (username == null || username.isBlank() || password == null || password.isBlank()) {
            throw new IllegalArgumentException("Bank login could not be verified");
        }
        Customer customer = customerRepository.findByNetbankingUsername(username.trim())
                .orElseThrow(() -> new IllegalArgumentException("Bank login could not be verified"));
        if (!verifyAndUpgrade(customer, password)) {
            throw new IllegalArgumentException("Bank login could not be verified");
        }
        List<Account> accounts = accountRepository.findByCustomerId(customer.getId());
        if (accounts.isEmpty()) throw new NoEligibleAccounts();
        String sessionId = UUID.randomUUID().toString();
        store.put(sessionId, "selection", new SelectionSession(customer.getId(), state, redirectUri,
                accounts.stream().map(Account::getId).toList()), Instant.now().plusSeconds(300));
        return sessionId;
    }

    public static class NoEligibleAccounts extends IllegalArgumentException {
        public NoEligibleAccounts() { super("No eligible accounts were found"); }
    }

    public List<VerifiedBankAccount> getSelectionOptions(String sessionId) {
        SelectionSession session = requireSession(sessionId);
        var options = accountRepository.findAllById(session.accountIds()).stream()
                .filter(account -> session.customerId().equals(account.getCustomerId()))
                .filter(account -> account.getAccountNumber() != null && !account.getAccountNumber().isBlank())
                .map(account -> new VerifiedBankAccount(account.getId(), account.getBankName(),
                        account.getAccountNumber(), account.getIfsc())).toList();
        if (options.isEmpty()) {
            store.read(sessionId, "selection", SelectionSession.class, true);
            throw new NoEligibleAccounts();
        }
        return options;
    }

    public String selectAccount(String sessionId, Long accountId) {
        SelectionSession session = store.read(sessionId, "selection", SelectionSession.class, true);
        if (session == null) {
            throw new IllegalArgumentException("Bank authorization session expired; start again");
        }
        if (!session.accountIds().contains(accountId)) {
            throw new IllegalArgumentException("Selected account was not returned for this bank customer");
        }
        Customer customer = customerRepository.findById(session.customerId())
                .orElseThrow(() -> new IllegalArgumentException("Bank customer not found"));
        Account account = accountRepository.findById(accountId)
                .filter(candidate -> candidate.getCustomerId().equals(customer.getId()))
                .orElseThrow(() -> new IllegalArgumentException("Selected account does not belong to bank customer"));
        String code = UUID.randomUUID() + UUID.randomUUID().toString().replace("-", "");
        store.put(code, "grant", new AuthorizationCode(session.state(), customer.getId(),
                customer.getPanNumber(), account.getId(), account.getAccountNumber(), account.getBankName()),
                Instant.now().plusSeconds(60));
        return session.redirectUri() + "?code=" + code + "&state=" + session.state();
    }

    public AuthorizationGrant exchange(String code) {
        AuthorizationCode authorization = store.read(code, "grant", AuthorizationCode.class, true);
        if (authorization == null) {
            throw new IllegalArgumentException("Authorization code is invalid or expired");
        }
        Customer customer = customerRepository.findById(authorization.customerId())
                .orElseThrow(() -> new IllegalArgumentException("Bank customer not found"));
        Account account = accountRepository.findById(authorization.accountId())
                .filter(candidate -> candidate.getCustomerId().equals(customer.getId()))
                .orElseThrow(() -> new IllegalArgumentException("Authorized account is no longer available"));
        if (customer.getPanNumber() == null || !customer.getPanNumber().equals(authorization.panNumber())
                || !java.util.Objects.equals(account.getAccountNumber(), authorization.accountNumber())
                || !java.util.Objects.equals(account.getBankName(), authorization.bankName())) {
            throw new IllegalArgumentException("Bank details changed. Start again.");
        }
        return new AuthorizationGrant(authorization.state(), authorization.customerId(), customer.getPanNumber(),
                customer.getName(), new VerifiedBankAccount(account.getId(), account.getBankName(),
                account.getAccountNumber(), account.getIfsc()));
    }

    private SelectionSession requireSession(String sessionId) {
        SelectionSession session = store.read(sessionId, "selection", SelectionSession.class, false);
        if (session == null) {
            store.read(sessionId, "selection", SelectionSession.class, true);
            throw new IllegalArgumentException("Bank authorization session expired; start again");
        }
        return session;
    }

    private void validateRedirect(String state, String redirectUri) {
        if (state == null || !state.matches("[A-Za-z0-9-]{20,100}")) {
            throw new IllegalArgumentException("Invalid authorization state");
        }
        if (redirectUri == null || !allowedRedirectUri.equals(redirectUri)) {
            throw new IllegalArgumentException("Unregistered authorization redirect URI");
        }
    }

    private boolean verifyAndUpgrade(Customer customer, String rawPassword) {
        if (rawPassword == null || customer.getNetbankingPassword() == null) return false;
        String stored = customer.getNetbankingPassword();
        if (stored.matches("^\\$2[aby]\\$[0-9]{2}\\$.*")) return passwordEncoder.matches(rawPassword, stored);
        if (!MessageDigest.isEqual(stored.getBytes(StandardCharsets.UTF_8), rawPassword.getBytes(StandardCharsets.UTF_8))) return false;
        customer.setNetbankingPassword(passwordEncoder.encode(rawPassword));
        customerRepository.save(customer);
        return true;
    }

    private record SelectionSession(Long customerId, String state, String redirectUri,
                                    List<Long> accountIds) {}
    private record AuthorizationCode(String state, Long customerId, String panNumber,
                                     Long accountId, String accountNumber, String bankName) {}
    public record AuthorizationGrant(String state, Long customerId, String panNumber, String customerName,
                                     VerifiedBankAccount account) {}
}
