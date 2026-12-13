package com.consentchain.aggregatorservice.repository;

import com.consentchain.aggregatorservice.model.PartnerOperationStatus;
import com.consentchain.aggregatorservice.model.PartnerSyncOperation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface PartnerSyncOperationRepository extends JpaRepository<PartnerSyncOperation, Long> {
    Optional<PartnerSyncOperation> findByOperationKey(String key);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select op from PartnerSyncOperation op where op.id = :id")
    Optional<PartnerSyncOperation> findByIdForUpdate(@Param("id") Long id);
    List<PartnerSyncOperation> findTop50ByStatusInAndNextAttemptAtLessThanEqualOrderByCreatedAtAsc(List<PartnerOperationStatus> statuses, LocalDateTime now);
    List<PartnerSyncOperation> findAllByOrderByCreatedAtDesc();
}
