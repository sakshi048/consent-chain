package com.consentchain.bankservice;

import com.consentchain.bankservice.model.*;
import com.consentchain.bankservice.repository.*;
import com.consentchain.bankservice.service.FipDataService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class FipDataPolicyTest {
    private ConsentArtefactRepository consents;
    private AccountRepository accounts;
    private TransactionRepository transactions;
    private LoanHistoryRepository loans;
    private CustomerRepository customers;
    private FipDataService service;
    private ConsentArtefact consent;
    private Account account;

    @BeforeEach
    void setUp() {
        consents = mock(ConsentArtefactRepository.class);
        accounts = mock(AccountRepository.class);
        transactions = mock(TransactionRepository.class);
        loans = mock(LoanHistoryRepository.class);
        customers = mock(CustomerRepository.class);
        service = new FipDataService(accounts, transactions, loans, consents, customers);
        consent = new ConsentArtefact();
        consent.setConsentId("C-1");
        consent.setStatus(ConsentStatus.ACTIVE);
        consent.setValidTill(LocalDateTime.now().plusDays(1));
        consent.setDataScope("ACCOUNT,TRANSACTIONS");
        consent.setCustomerPan("ABCDE1234F");
        consent.setFipId("HDFC");
        consent.setApprovedAccountId(8L);
        consent.setFromDate(LocalDate.of(2026, 1, 1));
        consent.setToDate(LocalDate.of(2026, 1, 31));
        account = new Account();
        account.setId(8L);
        account.setCustomerId(12L);
        account.setBankName("HDFC");
        account.setAccountNumber("AC0008");
        when(consents.findByConsentId("C-1")).thenReturn(Optional.of(consent));
        when(accounts.findByAccountNumber("AC0008")).thenReturn(Optional.of(account));
        Customer customer = new Customer();
        customer.setPanNumber("ABCDE1234F");
        when(customers.findById(12L)).thenReturn(Optional.of(customer));
    }

    @Test
    void blocksUnboundAndSameBankSiblingAccountsAcrossScopes() {
        consent.setDataScope("ACCOUNT,TRANSACTIONS,LOANS");
        for (Long approved : new Long[]{null, 9L}) {
            consent.setApprovedAccountId(approved);
            assertThrows(IllegalArgumentException.class, () -> service.fetchAccountData("AC0008", "C-1"));
            assertThrows(IllegalArgumentException.class, () -> service.fetchTransactions("AC0008", "C-1", null, null));
            assertThrows(IllegalArgumentException.class, () -> service.fetchLoanHistory("AC0008", "C-1"));
        }
        verifyNoInteractions(transactions, loans);
    }

    @Test
    void rejectsRevokedAndExpiredConsents() {
        consent.setStatus(ConsentStatus.REVOKED);
        assertThrows(RuntimeException.class, () -> service.fetchAccountData("AC0008", "C-1"));
        consent.setStatus(ConsentStatus.ACTIVE);
        consent.setValidTill(LocalDateTime.now().minusSeconds(1));
        assertThrows(RuntimeException.class, () -> service.fetchAccountData("AC0008", "C-1"));
    }

    @Test
    void rejectsScopeNotIncludedInConsent() {
        consent.setDataScope("ACCOUNT");
        assertThrows(RuntimeException.class, () -> service.fetchLoanHistory("AC0008", "C-1"));
        verify(accounts, never()).findByAccountNumber(anyString());
    }

    @Test
    void rejectsAccountOwnedByDifferentPanOrFip() {
        Customer other = new Customer();
        other.setPanNumber("ZZZZZ9999Z");
        when(customers.findById(12L)).thenReturn(Optional.of(other));
        assertThrows(RuntimeException.class, () -> service.fetchAccountData("AC0008", "C-1"));
        other.setPanNumber("ABCDE1234F");
        account.setBankName("ICICI");
        assertThrows(RuntimeException.class, () -> service.fetchAccountData("AC0008", "C-1"));
    }

    @Test
    void rejectsTransactionsOutsideAuthorizedPeriod() {
        assertThrows(RuntimeException.class, () -> service.fetchTransactions("AC0008", "C-1",
                LocalDate.of(2025, 12, 31), LocalDate.of(2026, 1, 10)));
        verify(transactions, never()).findByAccountIdAndTxnDateBetween(anyLong(), any(), any());
    }

    @Test
    void returnsAccountOnlyWhenCustomerAndFipMatch() {
        assertEquals("AC0008", service.fetchAccountData("AC0008", "C-1").get("accountNumber"));
    }
}
