package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.model.LinkedBankAccount;
import com.consentchain.aggregatorservice.model.User;
import com.consentchain.aggregatorservice.repository.LinkedBankAccountRepository;
import com.consentchain.aggregatorservice.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpMethod;
import org.springframework.http.ResponseEntity;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@org.springframework.boot.test.context.SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:aggregator_auth;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa", "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop", "bank.aa-api-key=test-only",
        "blockchain.enabled=false"
})
class AccountLinkSecurityTest {
    @org.springframework.beans.factory.annotation.Autowired
    private com.consentchain.aggregatorservice.repository.BankLinkStateRepository store;
    private UserRepository users;
    private LinkedBankAccountRepository accounts;
    private RestTemplate restTemplate;
    private AccountService service;
    private User user;

    @BeforeEach
    void setUp() {
        users = mock(UserRepository.class);
        accounts = mock(LinkedBankAccountRepository.class);
        restTemplate = mock(RestTemplate.class);
        service = new AccountService(users, accounts, restTemplate, mock(AuditService.class), store);
        ReflectionTestUtils.setField(service, "bankPublicUrl", "https://demo.example");
        ReflectionTestUtils.setField(service, "fipBaseUrl", "http://localhost:8081");
        ReflectionTestUtils.setField(service, "bankServiceAuthToken", "test-internal-secret");
        ReflectionTestUtils.setField(service, "frontendBaseUrl", "http://localhost:5174");
        user = new User();
        user.setPanNumber(" abcdE1234f ");
        when(users.findById(9L)).thenReturn(Optional.of(user));
        when(users.findForAccountLinkById(9L)).thenReturn(Optional.of(user));
        when(accounts.save(any(LinkedBankAccount.class))).thenAnswer(call -> call.getArgument(0));
    }

    @Test
    void startsBankHostedAuthorizationWithCallbackState() {
        String url = service.startHostedAuthorization(9L);
        assertTrue(url.startsWith("https://demo.example/bank/authorization/start?state="));
        assertTrue(url.contains("redirectUri=http%3A%2F%2Flocalhost%3A5174%2Faa%2Fbank-callback"));
    }

    @Test
    void rejectsPanMismatchBeforePersistingSelectedAccount() {
        String state = stateFrom(service.startHostedAuthorization(9L));
        mockGrant(state, "ZZZZZ9999Z");
        assertThrows(ResponseStatusException.class,
                () -> service.exchangeHostedAuthorization(9L, "one-time-code", state));
        verify(accounts, never()).save(any());
    }

    @Test
    void linksBankHostedSelectionOnlyAfterMatchingPanAndMasksAccountNumber() throws Exception {
        String state = stateFrom(service.startHostedAuthorization(9L));
        mockGrant(state, "ABCDE1234F");
        var linked = service.exchangeHostedAuthorization(9L, "one-time-code", state);
        assertEquals("1111", linked.accountNumberLastFour());
        assertTrue(linked.eligibleForSharing());
        verify(accounts).save(argThat(account -> "999900001111".equals(account.getAccountNumber())));
        var captor = org.mockito.ArgumentCaptor.forClass(HttpEntity.class);
        verify(restTemplate).exchange(eq("http://localhost:8081/bank/authorization/exchange"),
                eq(HttpMethod.POST), captor.capture(), eq(AccountService.HostedAuthorizationGrant.class));
        assertEquals("test-internal-secret", captor.getValue().getHeaders().getFirst("X-Internal-Service-Token"));
        assertFalse(new tools.jackson.databind.ObjectMapper()
                .writeValueAsString(linked).contains("accountNumber\""));
    }

    @Test
    void refusesDuplicateWithinBankWithoutWritingAnotherLink() {
        String state = stateFrom(service.startHostedAuthorization(9L));
        mockGrant(state, "ABCDE1234F");
        when(accounts.existsByUserIdAndBankNameIgnoreCaseAndAccountNumber(9L, "HDFC", "999900001111")).thenReturn(true);
        var error = assertThrows(ResponseStatusException.class, () -> service.exchangeHostedAuthorization(9L, "code", state));
        assertEquals(409, error.getStatusCode().value());
        verify(accounts, never()).save(any());
    }

    @Test
    void onlyOwnerCanUseStateAndOnlyOnce() {
        String state = stateFrom(service.startHostedAuthorization(9L));
        mockGrant(state, "ABCDE1234F");
        assertThrows(ResponseStatusException.class, () -> service.exchangeHostedAuthorization(8L, "code", state));
        service.exchangeHostedAuthorization(9L, "code", state);
        assertThrows(ResponseStatusException.class, () -> service.exchangeHostedAuthorization(9L, "code", state));
        verify(accounts).save(any());
    }

    @Test
    void missingPanAndUnsupportedBankDoNotCreateAnUnusableLink() {
        ReflectionTestUtils.setField(service, "verifiedBanks", "SBI");
        String state = stateFrom(service.startHostedAuthorization(9L));
        mockGrant(state, "ABCDE1234F");
        assertThrows(ResponseStatusException.class, () -> service.exchangeHostedAuthorization(9L, "code", state));
        user.setPanNumber(" ");
        assertThrows(ResponseStatusException.class, () -> service.startHostedAuthorization(9L));
        verify(accounts, never()).save(any());
    }

    @Test
    void expiredStateNeverReachesThePartner() {
        String state = java.util.UUID.randomUUID().toString();
        store.save(new com.consentchain.aggregatorservice.model.BankLinkState(
                state, 9L, java.time.Instant.now().minusSeconds(1)));
        var error = assertThrows(ResponseStatusException.class,
                () -> service.exchangeHostedAuthorization(9L, "code", state));
        assertEquals(401, error.getStatusCode().value());
        verifyNoInteractions(restTemplate);
    }

    private void mockGrant(String state, String pan) {
        var bankAccount = new AccountService.HostedAuthorizationAccount(2L, "HDFC", "999900001111", "HDFC0001");
        var grant = new AccountService.HostedAuthorizationGrant(state, 41L, pan, "Demo Customer", bankAccount);
        when(restTemplate.exchange(eq("http://localhost:8081/bank/authorization/exchange"), eq(HttpMethod.POST),
                any(HttpEntity.class), eq(AccountService.HostedAuthorizationGrant.class)))
                .thenReturn(ResponseEntity.ok(grant));
    }

    private String stateFrom(String url) {
        String query = url.substring(url.indexOf('?') + 1);
        return URLDecoder.decode(query.substring("state=".length(), query.indexOf("&redirectUri=")), StandardCharsets.UTF_8);
    }
}
