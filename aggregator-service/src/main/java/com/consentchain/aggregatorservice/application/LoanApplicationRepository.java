package com.consentchain.aggregatorservice.application;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.*;
import java.util.*;

public interface LoanApplicationRepository extends JpaRepository<LoanApplication, Long> {
    String QUEUE = """
        select new com.consentchain.aggregatorservice.application.LoanQueueRow(a,u,r,c,s)
        from LoanApplication a
        join User u on u.id = a.ownerId
        left join AaDataRequest r on r.requestId = a.requestId
        left join Consent c on c.consentId = r.consentId
        left join LoanSanction s on s.applicationId = a.id
        """;

    @Query(QUEUE + " where a.ownerId = :owner order by a.updatedAt desc")
    List<LoanQueueRow> forCustomer(@org.springframework.data.repository.query.Param("owner") Long owner);

    @Query(QUEUE + " where a.fiuId = :lender and a.submittedAt is not null order by a.submittedAt desc")
    List<LoanQueueRow> forLender(@org.springframework.data.repository.query.Param("lender") String lender);

    List<LoanApplication> findTop20ByOwnerIdAndSubmittedAtIsNotNullOrderByUpdatedAtDesc(Long ownerId);
    List<LoanApplication> findTop20ByFiuIdAndSubmittedAtIsNotNullOrderByUpdatedAtDesc(String fiuId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<LoanApplication> findByReference(String reference);
}
