package com.consentchain.bankservice.service;

import com.consentchain.bankservice.model.Account;
import com.consentchain.bankservice.model.ConsentArtefact;
import com.consentchain.bankservice.model.ConsentStatus;
import com.consentchain.bankservice.model.LoanHistory;
import com.consentchain.bankservice.model.Transaction;
import com.consentchain.bankservice.repository.AccountRepository;
import com.consentchain.bankservice.repository.ConsentArtefactRepository;
import com.consentchain.bankservice.repository.LoanHistoryRepository;
import com.consentchain.bankservice.repository.TransactionRepository;
import com.consentchain.bankservice.repository.CustomerRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
public class FipDataService {

    private final AccountRepository accountRepository;
    private final TransactionRepository transactionRepository;
    private final LoanHistoryRepository loanHistoryRepository;
    private final ConsentArtefactRepository consentArtefactRepository;
    private final CustomerRepository customerRepository;

    public FipDataService(
            AccountRepository accountRepository,
            TransactionRepository transactionRepository,
            LoanHistoryRepository loanHistoryRepository,
            ConsentArtefactRepository consentArtefactRepository,
            CustomerRepository customerRepository) {

        this.accountRepository = accountRepository;
        this.transactionRepository = transactionRepository;
        this.loanHistoryRepository = loanHistoryRepository;
        this.consentArtefactRepository = consentArtefactRepository;
        this.customerRepository = customerRepository;
    }

    // =========================================================
    // COMMON CONSENT VALIDATION
    // =========================================================

    private ConsentArtefact validateConsent(String consentId, String requiredScope) {

        if (consentId == null || consentId.isBlank()) {
            throw new RuntimeException("Consent ID is required");
        }

        ConsentArtefact consent =
                consentArtefactRepository
                        .findByConsentId(consentId)
                        .orElseThrow(() ->
                                new RuntimeException(
                                        "Consent not found"));

        // Check status
        if (consent.getStatus() != ConsentStatus.ACTIVE) {
            throw new RuntimeException(
                    "Consent is not active");
        }

        // Check expiry
        if (consent.getValidTill() == null) {
            throw new RuntimeException(
                    "Consent validity date is missing");
        }

        if (!consent.getValidTill()
                .isAfter(LocalDateTime.now())) {

            throw new RuntimeException(
                    "Consent has expired");
        }

        boolean scopeAllowed = consent.getDataScope() != null
                && java.util.Arrays.stream(consent.getDataScope().split(","))
                .map(String::trim)
                .anyMatch(scope -> scope.equalsIgnoreCase(requiredScope));
        if (!scopeAllowed) {
            throw new RuntimeException("Consent does not authorize " + requiredScope + " data");
        }

        return consent;
    }

    // =========================================================
    // FIND ACCOUNT
    // =========================================================

    private Account findAccount(String accountNumber, ConsentArtefact consent) {

        if (accountNumber == null ||
                accountNumber.isBlank()) {

            throw new RuntimeException(
                    "Account number is required");
        }

        Account account = accountRepository
                .findByAccountNumber(accountNumber)
                .orElseThrow(() ->
                        new RuntimeException(
                                "Account not found"));
        if (consent.getApprovedAccountId() == null || !consent.getApprovedAccountId().equals(account.getId())) {
            throw new IllegalArgumentException("Account was not selected for this consent");
        }
        String accountPan = customerRepository.findById(account.getCustomerId())
                .map(customer -> customer.getPanNumber())
                .orElse(null);
        if (consent.getCustomerPan() == null || accountPan == null
                || !consent.getCustomerPan().trim().equalsIgnoreCase(accountPan.trim())) {
            throw new RuntimeException("Account does not belong to the customer authorized by this consent");
        }
        if (consent.getFipId() == null || account.getBankName() == null
                || !consent.getFipId().equalsIgnoreCase(account.getBankName())) {
            throw new RuntimeException("Account is not held by the FIP named in this consent");
        }
        return account;
    }

    // =========================================================
    // ACCOUNT DATA
    // =========================================================

    public Map<String, Object> fetchAccountData(
            String accountNumber,
            String consentId) {

        // 1. Validate consent
        ConsentArtefact consent =
                validateConsent(consentId, "ACCOUNT");

        // 2. Find account
        Account account =
                findAccount(accountNumber, consent);

        // 3. Prepare response
        Map<String, Object> response =
                new HashMap<>();

        response.put(
                "consentId",
                consent.getConsentId());

        response.put(
                "purpose",
                consent.getPurpose());

        response.put(
                "dataScope",
                consent.getDataScope());

        response.put(
                "accountNumber",
                account.getAccountNumber());

        response.put(
                "bankName",
                account.getBankName());

        response.put(
                "ifsc",
                account.getIfsc());

        response.put(
                "balance",
                account.getBalance());

        return response;
    }

    // =========================================================
    // TRANSACTION DATA
    // =========================================================

    public Map<String, Object> fetchTransactions(
            String accountNumber,
            String consentId,
            LocalDate fromDate,
            LocalDate toDate) {

        // 1. Validate consent
        ConsentArtefact consent =
                validateConsent(consentId, "TRANSACTIONS");

        // 2. Find account
        Account account =
                findAccount(accountNumber, consent);

        if (consent.getFromDate() == null || consent.getToDate() == null) {
            throw new RuntimeException("Consent data period is missing");
        }
        LocalDate requestedFrom = fromDate == null ? consent.getFromDate() : fromDate;
        LocalDate requestedTo = toDate == null ? consent.getToDate() : toDate;
        if (requestedFrom.isBefore(consent.getFromDate()) || requestedTo.isAfter(consent.getToDate())) {
            throw new RuntimeException("Requested transaction dates exceed the consent period");
        }
        if (requestedFrom.isAfter(requestedTo)) {
            throw new RuntimeException("fromDate cannot be after toDate");
        }
        if (requestedTo.isAfter(LocalDate.now())) {
            throw new RuntimeException("Requested transaction end date cannot be in the future");
        }

        // 3. Fetch transactions
        List<Transaction> transactions;

        if (requestedFrom != null && requestedTo != null) {
            transactions =
                    transactionRepository
                            .findByAccountIdAndTxnDateBetween(
                                    account.getId(),
                                    requestedFrom,
                                    requestedTo);

        } else {

            transactions =
                    transactionRepository
                            .findByAccountId(
                                    account.getId());
        }

        // 4. Prepare response
        Map<String, Object> response =
                new HashMap<>();

        response.put(
                "consentId",
                consent.getConsentId());

        response.put(
                "purpose",
                consent.getPurpose());

        response.put(
                "dataScope",
                consent.getDataScope());



        response.put(
                "bankName",
                account.getBankName());

        response.put(
                "transactions",
                transactions);

        return response;
    }

    // =========================================================
    // LOAN DATA
    // =========================================================

    public Map<String, Object> fetchLoanHistory(
            String accountNumber,
            String consentId) {

        // 1. Validate consent
        ConsentArtefact consent =
                validateConsent(consentId, "LOANS");

        // 2. Find account
        Account account =
                findAccount(accountNumber, consent);

        // 3. Fetch loans
        List<LoanHistory> loans =
                loanHistoryRepository
                        .findByAccountId(
                                account.getId());

        // 4. Prepare response
        Map<String, Object> response =
                new HashMap<>();

        response.put(
                "consentId",
                consent.getConsentId());

        response.put(
                "purpose",
                consent.getPurpose());

        response.put(
                "dataScope",
                consent.getDataScope());



        response.put(
                "bankName",
                account.getBankName());

        response.put(
                "loans",
                loans);

        return response;
    }
}
