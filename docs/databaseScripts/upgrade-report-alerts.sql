-- MySQL 8, aggregator_service_db. Run before enabling report alerts on an existing installation.
-- Preserve existing enum values and order, including any local additions. A VARCHAR needs no change.
SET @actions = (SELECT COLUMN_TYPE FROM information_schema.COLUMNS
 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'audit_logs' AND COLUMN_NAME = 'action');
SET @upgrade = IF(LEFT(@actions, 5) = 'enum(' AND LOCATE('''REPORT_ACCESS_DENIED''', @actions) = 0,
 CONCAT('ALTER TABLE audit_logs MODIFY COLUMN action ', LEFT(@actions, CHAR_LENGTH(@actions)-1),
        ',''REPORT_ACCESS_DENIED'') NULL'), 'SELECT 1');
PREPARE report_alert_change FROM @upgrade;
EXECUTE report_alert_change;
DEALLOCATE PREPARE report_alert_change;
SHOW COLUMNS FROM audit_logs LIKE 'action';
