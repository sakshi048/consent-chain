package com.consentchain.bankservice.repository;

import com.consentchain.bankservice.model.BankAuthorization;
import org.springframework.data.jpa.repository.*;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;
import java.util.Optional;

public interface BankAuthorizationRepository extends JpaRepository<BankAuthorization, String> {
    Optional<BankAuthorization> findByDigestAndPurposeAndExpiresAtAfter(String digest, String purpose, Instant now);

    @Transactional
    @Modifying
    @Query("delete from BankAuthorization a where a.digest = :digest and a.purpose = :purpose and a.expiresAt > :now")
    int consume(String digest, String purpose, Instant now);

    @Transactional
    @Modifying
    @Query("delete from BankAuthorization a where a.expiresAt <= :now")
    int purge(Instant now);
}
