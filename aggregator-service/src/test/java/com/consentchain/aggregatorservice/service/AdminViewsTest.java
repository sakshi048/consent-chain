package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.dto.AdminViews;
import com.consentchain.aggregatorservice.model.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class AdminViewsTest {
    @Test
    void excludesPrivateFieldsAtEveryLevel() throws Exception {
        User owner = new User();
        LinkedBankAccount account = new LinkedBankAccount();
        account.setUser(owner);
        account.setAccountNumber("1234567890");
        Consent consent = new Consent();
        consent.setUser(owner);
        String json = new ObjectMapper().findAndRegisterModules().writeValueAsString(
                new Object[]{AdminViews.UserSummary.from(owner), AdminViews.AccountSummary.from(account),
                        AdminViews.ConsentSummary.from(consent)});
        assertTrue(json.contains("7890"));
        for (String field : new String[]{"1234567890", "panNumber", "customerPan", "bankCustomerId",
                "ifsc", "password", "mobile", "email"}) assertFalse(json.contains(field), field);
        account.setAccountNumber("1234");
        assertNull(AdminViews.AccountSummary.from(account).accountNumberLastFour());
    }
}
