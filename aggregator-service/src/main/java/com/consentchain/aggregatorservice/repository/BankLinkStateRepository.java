package com.consentchain.aggregatorservice.repository;

import com.consentchain.aggregatorservice.model.BankLinkState;
import org.springframework.data.jpa.repository.*;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;
import java.time.Instant;

public interface BankLinkStateRepository extends JpaRepository<BankLinkState, String> {
    // Commit consumption even if the subsequent partner exchange fails or times out.
    @Transactional(propagation = Propagation.REQUIRES_NEW)
    @Modifying
    @Query("delete from BankLinkState s where s.nonce = :nonce and s.ownerId = :owner and s.expiresAt > :now")
    int consume(String nonce, Long owner, Instant now);

    @Transactional
    @Modifying
    @Query("delete from BankLinkState s where s.expiresAt <= :now")
    int purge(Instant now);
}
