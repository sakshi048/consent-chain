package com.consentchain.bankservice.service;

import com.consentchain.bankservice.model.ConsentArtefact;
import com.consentchain.bankservice.model.ConsentStatus;
import com.consentchain.bankservice.repository.ConsentArtefactRepository;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.*;

class FipConsentServiceTest {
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
