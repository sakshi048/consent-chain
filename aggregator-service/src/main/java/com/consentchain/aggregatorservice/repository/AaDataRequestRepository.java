package com.consentchain.aggregatorservice.repository;

import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.DataRequestStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.Optional;
import java.util.List;

public interface AaDataRequestRepository
        extends JpaRepository<AaDataRequest, Long> {

    Optional<AaDataRequest> findByRequestId(String requestId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from AaDataRequest r where r.requestId = :requestId")
    Optional<AaDataRequest> findByRequestIdForUpdate(@Param("requestId") String requestId);

    Optional<AaDataRequest> findByConsentId(String consentId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select r from AaDataRequest r where r.consentId = :consentId")
    Optional<AaDataRequest> findByConsentIdForUpdate(@Param("consentId") String consentId);

    List<AaDataRequest> findTop30ByUserIdOrderByCreatedAtDesc(Long userId);
    List<AaDataRequest> findTop30ByFiuIdOrderByCreatedAtDesc(String fiuId);
    List<AaDataRequest> findTop30ByFipIdAndStatusInOrderByCreatedAtDesc(String fipId, List<DataRequestStatus> statuses);

    boolean existsByRequestId(String requestId);

    List<AaDataRequest> findByFiuIdOrderByCreatedAtDesc(String fiuId);

    List<AaDataRequest> findAllByOrderByCreatedAtDesc();

    List<AaDataRequest> findByFipIdOrderByCreatedAtDesc(String fipId);

    List<AaDataRequest> findByFipIdAndStatusInOrderByCreatedAtDesc(String fipId, List<DataRequestStatus> statuses);

    List<AaDataRequest> findByFipIdIsNullOrderByCreatedAtDesc();

    List<AaDataRequest> findByFipIdIsNullAndStatusInOrderByCreatedAtDesc(List<DataRequestStatus> statuses);
}
