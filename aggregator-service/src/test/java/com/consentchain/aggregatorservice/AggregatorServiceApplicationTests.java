package com.consentchain.aggregatorservice;

import com.consentchain.aggregatorservice.model.*;
import com.consentchain.aggregatorservice.repository.*;
import com.consentchain.aggregatorservice.service.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDateTime;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:aggregator_test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "fiu.base-url=http://localhost:8081",
        "partners.sync-poll-delay-ms=60000",
        "partners.http.max-attempts=1",
        "blockchain.enabled=false"
})
class AggregatorServiceApplicationTests {

    @Test
    void contextLoads() {
    }

    @Autowired jakarta.persistence.EntityManager entityManager;

    @Test
    @Transactional
    void aStaleApprovalCannotReactivateExpiredConsent() {
        User owner = new User();
        owner.setName("Test owner");
        owner.setUsername("expiry-race");
        owner.setEmail("expiry-race@example.invalid");
        owner.setPassword("unused-test-value");
        owner.setRole(Role.USER);
        users.save(owner);
        Consent pending = new Consent();
        pending.setConsentId("C-STALE");
        pending.setRequestId("REQ-STALE");
        pending.setUser(owner);
        pending.setStatus(ConsentStatus.PENDING);
        pending.setExpiresAt(LocalDateTime.now().minusSeconds(1));
        consents.saveAndFlush(pending);
        entityManager.clear();

        expiry.expireDue();
        entityManager.flush();
        entityManager.clear();
        assertEquals(ConsentStatus.EXPIRED, consents.findByConsentId("C-STALE").orElseThrow().getStatus());
        pending.setStatus(ConsentStatus.ACTIVE);
        assertThrows(org.springframework.orm.ObjectOptimisticLockingFailureException.class,
                () -> consents.saveAndFlush(pending));
    }

    @MockitoBean FipClientService bank;
    @Autowired UserRepository users;
    @Autowired ConsentRepository consents;
    @Autowired AaDataRequestRepository requests;
    @Autowired ConsentService consentService;
    @Autowired PartnerSyncService sync;
    @Autowired PartnerSyncOperationRepository operations;
    @Autowired AuditLogRepository logs;
    @Autowired ConsentExpiryService expiry;

    @Test
    @Transactional
    void failedRevocationKeepsAccessBlockedAndOnlySuccessfulRetryConfirmsIt() {
        User owner = new User();
        owner.setName("Test user");
        owner.setUsername("test-owner");
        owner.setEmail("owner@example.invalid");
        owner.setPassword("unused-test-value");
        owner.setRole(Role.USER);
        users.save(owner);

        Consent consent = new Consent();
        consent.setConsentId("C-REVOKE");
        consent.setRequestId("REQ-REVOKE");
        consent.setFipId("HDFC");
        consent.setUser(owner);
        consent.setExpiresAt(LocalDateTime.now().plusDays(1));
        consent.setStatus(ConsentStatus.ACTIVE);
        consents.save(consent);
        AaDataRequest request = new AaDataRequest();
        request.setRequestId(consent.getRequestId());
        request.setUserId(owner.getId());
        request.setFiuId("BAJAJ");
        request.setPurpose("Test loan");
        request.setDataScopes("ACCOUNT");
        request.setConsentId(consent.getConsentId());
        request.setCreatedAt(LocalDateTime.now());
        request.setStatus(DataRequestStatus.DATA_RECEIVED);
        requests.saveAndFlush(request);

        assertTrue(active());
        assertTrue(consentService.allowsReport(request));
        consentService.revokeConsent("C-REVOKE");
        assertFalse(consentService.allowsReport(request));
        assertEquals(403, assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> creation.getFiuResult(request)).getStatusCode().value());
        assertTrue(logs.findByConsentIdOrderByTimestampAscIdAsc("C-REVOKE").stream()
                .anyMatch(log -> log.getAction() == AuditAction.REPORT_ACCESS_DENIED));
        assertFalse(active());
        doThrow(new RuntimeException("Bank offline")).doNothing()
                .when(bank).revokeConsentAtFip("C-REVOKE", "HDFC");
        sync.processDueOperations();
        var operation = operations.findByOperationKey("FIP_CONSENT_REVOKE:C-REVOKE").orElseThrow();
        assertEquals(PartnerOperationStatus.FAILED, operation.getStatus());
        assertEquals(0, confirmations());
        assertFalse(active());
        sync.retry(operation.getId());
        sync.processDueOperations();
        sync.processDueOperations();
        verify(bank, times(2)).revokeConsentAtFip("C-REVOKE", "HDFC");
        assertEquals(PartnerOperationStatus.SUCCEEDED, operation.getStatus());
        assertEquals(1, confirmations());
        assertFalse(active());
        assertEquals(DataRequestStatus.DATA_RECEIVED, requests.findByRequestId("REQ-REVOKE").orElseThrow().getStatus());
    }

    @Test
    @Transactional
    void expiryIsRecordedOnceAndKeepsTheOriginalDecisionHistory() {
        User user = new User();
        user.setName("Expiry test");
        user.setUsername("expiry-owner");
        user.setEmail("expiry@example.invalid");
        user.setPassword("unused-test-value");
        user.setRole(Role.USER);
        users.save(user);
        var today = java.time.LocalDate.now();
        Consent consent = consentService.createConsent("EXP-1", user.getId(), "BAJAJ", "Test",
                java.util.List.of("ACCOUNT"), today, today, "HDFC");
        consent.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        consents.saveAndFlush(consent);
        expiry.expireDue();
        expiry.expireDue();
        assertEquals(ConsentStatus.EXPIRED, consent.getStatus());
        assertEquals(java.util.List.of(AuditAction.CONSENT_CREATED, AuditAction.CONSENT_EXPIRED),
                logs.findByConsentIdOrderByTimestampAscIdAsc(consent.getConsentId()).stream()
                        .map(AuditLog::getAction).toList());
    }

    @Autowired AaDataRequestService creation;
    @Autowired LinkedBankAccountRepository accounts;
    @Autowired DataRequestExecutionService delivery;
    @Autowired com.consentchain.aggregatorservice.controller.BankReviewController bankReview;
    @Autowired com.consentchain.aggregatorservice.application.NotificationController inbox;

    @Test
    @Transactional
    void customerRoutesPanRequestAndOnlyTheChosenAccountCanDeliver() {
        User owner = new User();
        owner.setName("Routing test");
        owner.setUsername("routing-owner");
        owner.setEmail("routing@example.invalid");
        owner.setPassword("unused-test-value");
        owner.setRole(Role.USER);
        owner.setPanNumber("ABCDE1234F");
        users.save(owner);
        for (String bankName : java.util.List.of("HDFC", "ICICI")) {
            LinkedBankAccount account = new LinkedBankAccount();
            account.setBankName(bankName);
            account.setUser(owner);
            account.setStatus("LINKED");
            account.setAccountNumber("DEMO-" + bankName);
            account.setCustomerPan(owner.getPanNumber());
            accounts.save(account);
        }
        var linked = accounts.findByUserId(owner.getId());
        var chosen = linked.stream().filter(a -> "ICICI".equals(a.getBankName())).findFirst().orElseThrow();
        var body = new com.consentchain.aggregatorservice.dto.AaDataRequestCreateRequest();
        body.setRequestId("ROUTE-1");
        body.setCustomerPan("abcde1234f");
        body.setPurpose("Test");
        body.setDataScopes(java.util.List.of("ACCOUNT"));
        body.setFromDate(java.time.LocalDate.now());
        body.setToDate(java.time.LocalDate.now());
        var fiu = new com.consentchain.aggregatorservice.security.AuthenticatedPrincipal(99L,"demo","FIU","BAJAJ");
        var row = creation.createDataRequest(body, fiu);
        assertNull(row.getFipId());
        var id = row.getConsentId();
        assertThrows(IllegalArgumentException.class, () -> consentService.approveConsent(id, null));
        assertThrows(IllegalArgumentException.class, () -> consentService.approveConsent(id, -1L));
        var approved = consentService.approveConsent(id, chosen.getId());
        assertEquals("ICICI", approved.getFipId());
        assertEquals("ICICI", row.getFipId());
        assertEquals(chosen.getId(), row.getApprovedAccountId());
        assertEquals(id, creation.createDataRequest(body, fiu).getConsentId());
        assertNull(com.consentchain.aggregatorservice.dto.InstitutionDataRequestResponse.from(row).approvedAccountId());
        approved.setStatus(ConsentStatus.ACTIVE);
        row.setStatus(DataRequestStatus.CONSENT_APPROVED);
        var other = linked.stream().filter(a -> !a.getId().equals(chosen.getId())).findFirst().orElseThrow();
        assertThrows(IllegalArgumentException.class, () -> delivery.executeDataRequest("ROUTE-1", other.getId()));
        var provider = new com.consentchain.aggregatorservice.security.AuthenticatedPrincipal(66L,"bank","FIP","ICICI");
        var stranger = new com.consentchain.aggregatorservice.security.AuthenticatedPrincipal(67L,"other","FIP","HDFC");
        var hold = new com.consentchain.aggregatorservice.controller.BankReviewController.Review("HOLD",null);
        var pass = new com.consentchain.aggregatorservice.controller.BankReviewController.Review("VERIFIED","HOLD");
        var denied = org.springframework.web.server.ResponseStatusException.class;
        assertThrows(denied, () -> bankReview.review("ROUTE-1",hold,stranger));
        assertThrows(denied, () -> bankReview.review("ROUTE-1",hold,fiu));
        assertTrue(inbox.inbox(stranger).getBody().isEmpty());
        assertEquals("HOLD",bankReview.review("ROUTE-1",hold,provider).bankReview());
        assertThrows(IllegalStateException.class, () -> delivery.executeDataRequest("ROUTE-1",chosen.getId()));
        assertEquals("BANK_HOLD",inbox.inbox(provider).getBody().getFirst().status());
        assertEquals("VERIFIED",bankReview.review("ROUTE-1",pass,provider).bankReview());
        assertThrows(denied, () -> bankReview.review("ROUTE-1",pass,provider));
        body.setFipId("HDFC");
        assertThrows(IllegalArgumentException.class, () -> creation.createDataRequest(body, fiu));
    }

    @Autowired com.consentchain.aggregatorservice.application.LoanApplicationService loans;

    @org.junit.jupiter.params.ParameterizedTest
    @org.junit.jupiter.params.provider.CsvSource({"approve,accept-offer", "approve,reject-offer", "decline,none"})
    @Transactional
    void submittedCaseRoutesToLenderAndCreatesOneConsent(String outcome, String choice) {
        User u = new User();
        u.setName("Demo Applicant");
        u.setUsername("case-demo");
        u.setEmail("case@example.invalid");
        u.setPassword("unused-test-value");
        u.setRole(Role.USER);
        u.setPanNumber("ABCDE4567J");
        users.save(u);
        var customer = new com.consentchain.aggregatorservice.security.AuthenticatedPrincipal(u.getId(),"case-demo","USER",null);
        var fiu = new com.consentchain.aggregatorservice.security.AuthenticatedPrincipal(52L,"demo","FIU","BAJAJ");
        var form = new com.consentchain.aggregatorservice.application.LoanApplicationService.Form(
                "BAJAJ","Personal",java.math.BigDecimal.TEN,12,java.math.BigDecimal.ONE,"Salaried","Education",null);
        var draft = loans.save(null, form, customer);
        assertTrue(loans.queue(fiu).applications().isEmpty());
        var ref = draft.reference();
        var submitted = loans.transition(ref,"submit",draft.terms().revision(),null,customer);
        assertEquals("******567J", loans.queue(fiu).applications().get(0).applicant().maskedPan());
        loans.transition(ref,"review",submitted.terms().revision(),null,fiu);
        var data = new com.consentchain.aggregatorservice.dto.AaDataRequestCreateRequest();
        data.setPurpose("Underwriting");
        data.setDataScopes(java.util.List.of("ACCOUNT","TRANSACTIONS"));
        data.setFromDate(java.time.LocalDate.now().minusMonths(1));
        data.setToDate(java.time.LocalDate.now());
        var response = loans.request(ref,data,fiu);
        assertEquals(u.getId(),creation.getDataRequest(response.requestId()).getUserId());
        data.setCustomerPan(null);
        data.setDataScopes(java.util.List.of("TRANSACTIONS","ACCOUNT"));
        assertEquals(response.requestId(),loans.request(ref,data,fiu).requestId());
        assertEquals("CONSENT_REQUESTED",loans.queue(customer).applications().get(0).status());
        assertEquals(1,consents.findByUserId(u.getId()).size());
        assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> loans.delete(ref,customer));
        var conflict = org.springframework.web.server.ResponseStatusException.class;
        long version = loans.queue(fiu).applications().get(0).terms().revision();
        assertThrows(conflict, () -> loans.transition(ref,"review-report",version,null,fiu));
        var request = creation.getDataRequest(response.requestId());
        request.setStatus(DataRequestStatus.DATA_RECEIVED);
        var consent = consents.findByConsentId(request.getConsentId()).orElseThrow();
        consent.setStatus(ConsentStatus.ACTIVE);
        consent.setExpiresAt(LocalDateTime.now().plusHours(1));
        assertThrows(conflict, () -> loans.transition(ref,"approve",version,"Premature",fiu));
        var reviewed = loans.transition(ref,"review-report",version,null,fiu);
        long reviewedVersion = reviewed.terms().revision();
        assertThrows(conflict, () -> loans.transition(ref,"approve",reviewedVersion,"Invalid",customer));
        assertThrows(conflict, () -> loans.transition(ref,"ask",reviewedVersion," ",fiu));
        var question = loans.transition(ref,"ask",reviewedVersion,"Confirm employment",fiu);
        assertEquals("NEEDS_INFO", loans.queue(customer).applications().get(0).status());
        long waiting = question.terms().revision();
        assertThrows(conflict, () -> loans.transition(ref,"approve",waiting,"Invalid",fiu));
        assertThrows(conflict, () -> loans.transition(ref,"reply",waiting,"Invalid",fiu));
        var reply = loans.transition(ref,"reply",waiting,"Salaried",customer);
        long ready = reply.terms().revision();
        assertThrows(conflict, () -> loans.transition(ref,"decline",reviewedVersion,"Stale",fiu));
        consent.setExpiresAt(LocalDateTime.now().minusMinutes(1));
        assertThrows(conflict, () -> loans.transition(ref,"approve",ready,"Expired",fiu));
        consent.setExpiresAt(LocalDateTime.now().plusHours(1));
        consent.setStatus(ConsentStatus.REVOKED);
        assertThrows(conflict, () -> loans.transition(ref,"approve",ready,"Revoked",fiu));
        if ("approve".equals(outcome)) consent.setStatus(ConsentStatus.ACTIVE);
        var rate = new java.math.BigDecimal("10.50");
        if ("approve".equals(outcome)) {
            assertThrows(conflict, () -> loans.quote(ref,ready,rate,customer));
            assertThrows(conflict, () -> loans.transition(ref,"approve",ready,"No rate",fiu));
            assertEquals(rate,loans.quote(ref,ready,rate,fiu).annualRate());
        }
        var decision = loans.transition(ref,outcome,ready,"Decision explanation",rate,fiu);
        var visible = loans.queue(customer).applications().get(0);
        assertEquals("approve".equals(outcome) ? "APPROVED" : "DECLINED", visible.status());
        assertEquals("Decision explanation", visible.decisionNote());
        assertEquals("Salaried",visible.history().get(5).note());
        assertEquals(7,visible.history().size());
        if ("approve".equals(outcome)) {
            assertEquals(rate, visible.sanction().pricing().annualRate());
            assertEquals("SL-" + ref, visible.sanction().number());
            assertEquals("Demo Applicant", visible.sanction().borrower());
            long issued = visible.terms().revision();
            assertThrows(conflict, () -> loans.transition(ref,choice,issued,null,fiu));
            var chosen = loans.transition(ref,choice,issued,null,customer);
            long accepted = chosen.terms().revision();
            assertThrows(conflict, () -> loans.transition(ref,"disburse",accepted,null,customer));
            if (choice.equals("accept-offer")) {
                var released = loans.transition(ref,"disburse",accepted,null,fiu);
                assertEquals("DISBURSED", released.status());
                var rows = loans.schedule(ref,customer);
                assertEquals(12, rows.size());
                assertEquals(0,rows.getLast().balance().signum());
                assertThrows(conflict, () -> loans.transition(ref,"disburse",released.terms().revision(),null,fiu));
            } else assertThrows(conflict, () -> loans.transition(ref,"disburse",accepted,null,fiu));
            assertEquals(choice.equals("accept-offer") ? "OFFER_ACCEPTED" : "OFFER_REJECTED", chosen.status());
            assertThrows(conflict, () -> loans.transition(ref,choice,chosen.terms().revision(),null,customer));
        } else assertNull(visible.sanction());
        assertThrows(conflict, () -> loans.transition(ref,"decline",decision.terms().revision(),"Overwrite",fiu));
    }

    @Test
    @Transactional
    void applicationDraftIsPrivateAndEditableUntilSubmission() {
        User u = new User();
        u.setName("Draft owner");
        u.setUsername("draft-demo");
        u.setEmail("draft@example.invalid");
        u.setPassword("unused-test-value");
        u.setRole(Role.USER);
        u.setPanNumber("ABCDE4567Z");
        users.save(u);
        var customer = new com.consentchain.aggregatorservice.security.AuthenticatedPrincipal(u.getId(),"draft-demo","USER",null);
        var other = new com.consentchain.aggregatorservice.security.AuthenticatedPrincipal(-1L,"other","USER",null);
        var lender = new com.consentchain.aggregatorservice.security.AuthenticatedPrincipal(80L,"fiu","FIU","BAJAJ");
        var form = new com.consentchain.aggregatorservice.application.LoanApplicationService.Form(
                "BAJAJ","Home",java.math.BigDecimal.TEN,12,java.math.BigDecimal.ONE,"Salaried","First home",null);
        var draft = loans.save(null,form,customer);
        var ref = draft.reference();
        assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> loans.delete(ref,other));
        assertThrows(org.springframework.web.server.ResponseStatusException.class, () -> loans.transition(ref,"review",0,null,lender));
        var updated = loans.save(ref,draft.terms(),customer);
        assertTrue(updated.terms().revision() > draft.terms().revision());
        loans.delete(ref,customer);
        assertTrue(loans.queue(customer).applications().isEmpty());
        var next = loans.save(null,form,customer);
        var submitted = loans.transition(next.reference(),"submit",next.terms().revision(),null,customer);
        assertEquals("WITHDRAWN", loans.transition(next.reference(),"withdraw",submitted.terms().revision(),null,customer).status());
    }

    private boolean active() {
        return consents.existsByConsentIdAndStatusAndExpiresAtAfter("C-REVOKE", ConsentStatus.ACTIVE, LocalDateTime.now());
    }

    private long confirmations() {
        return logs.findAll().stream().filter(log -> log.getDescription().equals("FIP confirmed revocation of consent C-REVOKE")).count();
    }
}
