package com.consentchain.aggregatorservice.controller;

import org.junit.jupiter.api.Test;
import org.springframework.dao.DataIntegrityViolationException;
import static org.junit.jupiter.api.Assertions.*;

class RequestErrorTest {
    @Test
    void returnsValidationFeedbackWithoutDatabaseDetails() {
        assertEquals("Invalid scope", RequestError.from(new IllegalArgumentException("Invalid scope")).message());
        var error = RequestError.from(new DataIntegrityViolationException("sensitive SQL details"));
        assertFalse(error.success());
        assertFalse(error.message().contains("SQL"));
    }
}
