package com.consentchain.aggregatorservice.application;

import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import org.springframework.web.server.ResponseStatusException;

class LoanSanctionTest {
    @Test void reducingBalance() {
        var quote = LoanSanction.calculate(new BigDecimal("100000.00"), 12, new BigDecimal("12"));
        assertEquals(new BigDecimal("8884.88"), quote.emi());
        assertEquals(quote.totalRepayment(), quote.emi().multiply(BigDecimal.valueOf(11)).add(quote.finalPayment()));
        assertEquals(quote.totalRepayment(), quote.totalInterest().add(new BigDecimal("100000.00")));
    }

    @Test void roundingAndSinglePayment() {
        var quote = LoanSanction.calculate(new BigDecimal("100.00"), 3, BigDecimal.ZERO);
        assertEquals(new BigDecimal("33.34"), quote.finalPayment());
        assertEquals(new BigDecimal("0.00"), quote.totalInterest());
        assertEquals(new BigDecimal("101.00"), LoanSanction.calculate(new BigDecimal("100.00"),1,new BigDecimal("12")).emi());
    }

    @Test void schedulePreservesPrincipalAndCalendarAnchor() {
        var loan = new LoanApplication();
        var amount = new BigDecimal("500000.00");
        var quote = LoanSanction.calculate(amount,36,new BigDecimal("10.25"));
        var rows = new LoanSanction(loan,"Test",quote).schedule(amount,36,java.time.LocalDate.of(2028,1,31));
        assertEquals(29, rows.getFirst().due().getDayOfMonth());
        assertEquals(31, rows.get(1).due().getDayOfMonth());
        assertEquals(amount,rows.stream().map(LoanSanction.Payment::principal).reduce(BigDecimal.ZERO,BigDecimal::add));
        assertEquals(quote.totalInterest(),rows.stream().map(LoanSanction.Payment::interest).reduce(BigDecimal.ZERO,BigDecimal::add));
    }

    @Test void invalidRates() {
        for (String rate : new String[]{"-1", "100.01", "2.222"})
            assertThrows(ResponseStatusException.class, () -> LoanSanction.calculate(BigDecimal.TEN, 12, new BigDecimal(rate)));
    }
}
