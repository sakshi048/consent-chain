package com.consentchain.bankservice.service;

import com.consentchain.bankservice.dto.FipConsentRequest;
import com.consentchain.bankservice.model.Account;
import com.consentchain.bankservice.model.Customer;
import com.consentchain.bankservice.repository.AccountRepository;
import com.consentchain.bankservice.repository.CustomerRepository;
import com.consentchain.bankservice.model.ConsentArtefact;
import com.consentchain.bankservice.model.ConsentStatus;
import com.consentchain.bankservice.repository.ConsentArtefactRepository;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.*;

class FipConsentServiceTest {
    @Test
    void registrationRetryMatchesWholeSecondBankExpiryWithoutRewritingConsent() {
        AccountRepository accounts = mock();
        CustomerRepository customers = mock();
        ConsentArtefactRepository repository = mock();
        FipConsentService service = new FipConsentService(accounts, customers, repository);
        Account account = new Account();
        account.setId(1L);
        account.setCustomerId(2L);
        account.setBankName("HDFC");
        Customer customer = new Customer();
        customer.setPanNumber("TEST-PAN");
        when(accounts.findByAccountNumber("test-account")).thenReturn(Optional.of(account));
        when(customers.findById(2L)).thenReturn(Optional.of(customer));
        when(repository.save(any(ConsentArtefact.class))).thenAnswer(invocation -> invocation.getArgument(0));

        FipConsentRequest request = new FipConsentRequest();
        request.setConsentId("C-retry");
        request.setAccountNumber("test-account");
        request.setCustomerPan(customer.getPanNumber());
        request.setFipId(account.getBankName());
        request.setPurpose("Irrigation");
        request.setDataScope("ACCOUNT,LOANS,TRANSACTIONS");
        LocalDateTime expiry = LocalDateTime.now().plusDays(30).withNano(874235000);
        request.setValidTill(expiry);
        request.setToDate(expiry.toLocalDate().minusDays(30));
        request.setFromDate(request.getToDate().minusMonths(6));

        ConsentArtefact saved = service.registerConsent(request);
        assertEquals(expiry.withNano(0), saved.getValidTill());
        when(repository.findByConsentId("C-retry")).thenReturn(Optional.of(saved));
        assertSame(saved, service.registerConsent(request));
        assertEquals(expiry.withNano(0), saved.getValidTill());

        request.setValidTill(expiry.plusSeconds(1));
        assertThrows(RuntimeException.class, () -> service.registerConsent(request));
        request.setValidTill(expiry);
        request.setDataScope("ACCOUNT");
        assertThrows(RuntimeException.class, () -> service.registerConsent(request));
        request.setDataScope(saved.getDataScope());
        saved.setValidTill(expiry.withNano(374235000));
        assertThrows(RuntimeException.class, () -> service.registerConsent(request));
        request.setValidTill(saved.getValidTill());
        assertSame(saved, service.registerConsent(request));
        saved.setStatus(ConsentStatus.REVOKED);
        assertThrows(RuntimeException.class, () -> service.registerConsent(request));
        verify(repository, times(1)).save(any(ConsentArtefact.class));
    }

    @Test
    void revokeIsIdempotentAfterResponseLoss() {
        ConsentArtefact consent = new ConsentArtefact();
        consent.setConsentId("C-1");
        consent.setStatus(ConsentStatus.REVOKED);
        ConsentArtefactRepository repository = mock(ConsentArtefactRepository.class);
        when(repository.findByConsentId("C-1")).thenReturn(Optional.of(consent));

        ConsentArtefact result = new FipConsentService(mock(), mock(), repository).revokeConsent("C-1");

        assertSame(consent, result);
        verify(repository, never()).save(any());
    }
}
