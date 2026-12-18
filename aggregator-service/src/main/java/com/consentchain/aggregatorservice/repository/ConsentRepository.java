package com.consentchain.aggregatorservice.repository;

import com.consentchain.aggregatorservice.model.Consent;
import com.consentchain.aggregatorservice.model.ConsentStatus;
import java.time.LocalDateTime;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ConsentRepository
        extends JpaRepository<Consent, Long> {

    Optional<Consent> findByConsentId(
            String consentId);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("select c from Consent c where c.consentId = :id")
    Optional<Consent> lockForDecision(@org.springframework.data.repository.query.Param("id") String id);

    boolean existsByConsentIdAndStatusAndExpiresAtAfter(String consentId,
            ConsentStatus status, LocalDateTime now);

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    List<Consent> findTop50ByStatusInAndExpiresAtLessThanEqualOrderByExpiresAtAsc(
            List<ConsentStatus> statuses, LocalDateTime now);

    List<Consent> findByUserId(
            Long userId);
}
