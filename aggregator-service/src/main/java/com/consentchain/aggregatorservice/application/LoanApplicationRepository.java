package com.consentchain.aggregatorservice.application;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import java.util.*;

public interface LoanApplicationRepository extends JpaRepository<LoanApplication, Long> {
    List<LoanApplication> findByOwnerIdOrderByUpdatedAtDesc(Long ownerId);
    List<LoanApplication> findByFiuIdAndSubmittedAtIsNotNullOrderBySubmittedAtDesc(String fiuId);

    List<LoanApplication> findTop20ByOwnerIdAndSubmittedAtIsNotNullOrderByUpdatedAtDesc(Long ownerId);
    List<LoanApplication> findTop20ByFiuIdAndSubmittedAtIsNotNullOrderByUpdatedAtDesc(String fiuId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<LoanApplication> findByReference(String reference);
}
