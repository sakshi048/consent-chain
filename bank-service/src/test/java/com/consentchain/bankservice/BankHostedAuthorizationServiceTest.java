package com.consentchain.bankservice;

import com.consentchain.bankservice.model.Account;
import com.consentchain.bankservice.model.Customer;
import com.consentchain.bankservice.repository.AccountRepository;
import com.consentchain.bankservice.repository.CustomerRepository;
import com.consentchain.bankservice.service.BankHostedAuthorizationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class BankHostedAuthorizationServiceTest {
    private CustomerRepository customers;
    private AccountRepository accounts;
    private BCryptPasswordEncoder encoder;
    private BankHostedAuthorizationService service;
    private Customer customer;

    @BeforeEach
    void setUp() {
        customers = mock(CustomerRepository.class);
        accounts = mock(AccountRepository.class);
        encoder = new BCryptPasswordEncoder();
        service = new BankHostedAuthorizationService(customers, accounts, encoder);
        ReflectionTestUtils.setField(service, "allowedRedirectUri", "http://localhost:5174/aa/bank-callback");
        customer = new Customer();
        customer.setId(5L);
        customer.setPanNumber("ABCDE1234F");
        customer.setName("Demo Customer");
        customer.setNetbankingUsername("demo-user");
        customer.setNetbankingPassword(encoder.encode("correct-password"));
        when(customers.findByNetbankingUsername("demo-user")).thenReturn(Optional.of(customer));
        when(customers.findById(5L)).thenReturn(Optional.of(customer));
        when(accounts.findByCustomerId(5L)).thenReturn(List.of(account(10L), account(11L)));
        when(accounts.findAllById(List.of(10L, 11L))).thenReturn(List.of(account(10L), account(11L)));
        when(accounts.findById(11L)).thenReturn(Optional.of(account(11L)));
    }

    @Test
    void bankHostedFlowLetsCustomerChooseAccountAndExchangesOneTimeCode() {
        String state = "dfe6e487-67fc-458c-a77a-1772d85017c0";
        String redirect = "http://localhost:5174/aa/bank-callback";
        String session = service.createSelectionSession("demo-user", "correct-password", state, redirect);
        assertEquals(2, service.getSelectionOptions(session).size());
        String callback = service.selectAccount(session, 11L);
        String code = URI.create(callback).getQuery().split("[&=]")[1];
        var grant = service.exchange(code);
        assertEquals(11L, grant.account().accountId());
        assertEquals("ABCDE1234F", grant.panNumber());
        assertThrows(IllegalArgumentException.class, () -> service.exchange(code));
    }

    @Test
    void legacyPlaintextPasswordIsUpgradedOnlyAfterCorrectPassword() {
        customer.setNetbankingPassword("legacy-password");
        assertThrows(IllegalArgumentException.class,
                () -> service.createSelectionSession("demo-user", "bad", "dfe6e487-67fc-458c-a77a-1772d85017c0", "http://localhost:5174/aa/bank-callback"));
        verify(customers, never()).save(any());
        service.createSelectionSession("demo-user", "legacy-password", "a7be9cc6-113f-4f54-b54e-a7d7aa22e16e", "http://localhost:5174/aa/bank-callback");
        verify(customers).save(customer);
        assertTrue(encoder.matches("legacy-password", customer.getNetbankingPassword()));
    }

    @Test
    void selectionRechecksOwnershipAndAcceptsPastedUsername() {
        var other = account(10L);
        other.setCustomerId(6L);
        when(accounts.findAllById(List.of(10L, 11L))).thenReturn(List.of(other, account(11L)));
        var session = service.createSelectionSession(" demo-user ", "correct-password",
                "dfe6e487-67fc-458c-a77a-1772d85017c0", "http://localhost:5174/aa/bank-callback");
        assertEquals(11L, service.getSelectionOptions(session).get(0).accountId());
    }

    @Test
    void changedPanInvalidatesGrant() {
        var session = service.createSelectionSession("demo-user", "correct-password",
                "dfe6e487-67fc-458c-a77a-1772d85017c0", "http://localhost:5174/aa/bank-callback");
        String code = URI.create(service.selectAccount(session, 11L)).getQuery().split("[&=]")[1];
        customer.setPanNumber("ZZZZZ9999Z");
        assertThrows(IllegalArgumentException.class, () -> service.exchange(code));
    }

    private Account account(Long id) {
        Account account = new Account();
        account.setId(id);
        account.setCustomerId(5L);
        account.setBankName("HDFC");
        account.setAccountNumber("AC000" + id);
        account.setIfsc("HDFC0001");
        account.setBalance(BigDecimal.TEN);
        return account;
    }
}
