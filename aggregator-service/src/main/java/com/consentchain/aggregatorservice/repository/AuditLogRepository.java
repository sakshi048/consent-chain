package com.consentchain.aggregatorservice.repository;


import com.consentchain.aggregatorservice.model.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuditLogRepository
        extends JpaRepository<AuditLog, Long> {
    java.util.List<AuditLog> findTop500ByOrderByTimestampDescIdDesc();
    java.util.List<AuditLog> findTop30ByActionInOrderByTimestampDesc(
            java.util.List<com.consentchain.aggregatorservice.model.AuditAction> actions);
    java.util.List<AuditLog> findByConsentIdOrderByTimestampAscIdAsc(String consentId);
}