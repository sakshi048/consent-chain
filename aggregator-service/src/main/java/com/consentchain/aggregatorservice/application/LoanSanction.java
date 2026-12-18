package com.consentchain.aggregatorservice.application;

import jakarta.persistence.*;
import java.math.*;
import java.time.LocalDateTime;
import org.springframework.web.server.ResponseStatusException;
import static org.springframework.http.HttpStatus.BAD_REQUEST;

@Entity
@Table(name = "loan_sanctions")
@org.hibernate.annotations.Immutable
public class LoanSanction {
    @Id Long applicationId;
    @Column(nullable = false) String borrower;
    @Column(nullable = false) LocalDateTime issuedAt;
    @Embedded Pricing pricing;

    @Embeddable
    public record Pricing(
        @Column(nullable = false, precision = 5, scale = 2) BigDecimal annualRate,
        @Column(nullable = false, precision = 18, scale = 2) BigDecimal emi,
        @Column(nullable = false, precision = 18, scale = 2) BigDecimal finalPayment,
        @Column(nullable = false, precision = 18, scale = 2) BigDecimal totalInterest,
        @Column(nullable = false, precision = 18, scale = 2) BigDecimal totalRepayment
    ) {}

    public record Letter(String number, String borrower, LocalDateTime issuedAt, Pricing pricing) {}

    protected LoanSanction() {}

    LoanSanction(LoanApplication loan, String borrower, Pricing pricing) {
        this.applicationId = loan.id;
        this.borrower = borrower;
        this.pricing = pricing;
        this.issuedAt = LocalDateTime.now();
    }

    Letter letter(String reference) {
        return new Letter("SL-" + reference, borrower, issuedAt, pricing);
    }

    public record Payment(int number, java.time.LocalDate due, BigDecimal principal, BigDecimal interest,
                          BigDecimal payment, BigDecimal balance) {}

    java.util.List<Payment> schedule(BigDecimal principal, int months, java.time.LocalDate start) {
        var rows = new java.util.ArrayList<Payment>();
        var balance = principal;
        for (int i = 1; i <= months; i++) {
            var interest = interest(balance, pricing.annualRate());
            var payment = i == months ? pricing.finalPayment() : pricing.emi();
            var paid = payment.subtract(interest);
            balance = balance.subtract(paid);
            rows.add(new Payment(i, start.plusMonths(i), paid, interest, payment, balance));
        }
        if (balance.signum() != 0) throw new IllegalStateException("Schedule does not reconcile with sanction");
        return rows;
    }

    private static BigDecimal interest(BigDecimal balance, BigDecimal annualRate) {
        return balance.multiply(annualRate).divide(BigDecimal.valueOf(1200), 2, RoundingMode.HALF_UP);
    }

    static Pricing calculate(BigDecimal principal, int months, BigDecimal annualRate) {
        if (annualRate == null || annualRate.signum() < 0 || annualRate.compareTo(BigDecimal.valueOf(100)) > 0
                || annualRate.scale() > 2)
            throw new ResponseStatusException(BAD_REQUEST, "Enter an annual rate from 0 to 100 with up to two decimal places.");
        var mc = MathContext.DECIMAL128;
        var monthly = annualRate.divide(BigDecimal.valueOf(1200), mc);
        var discount = BigDecimal.ONE.add(monthly).pow(-months, mc);
        var emi = (monthly.signum() == 0 ? principal.divide(BigDecimal.valueOf(months), mc)
                : principal.multiply(monthly).divide(BigDecimal.ONE.subtract(discount), mc))
                .setScale(2, RoundingMode.HALF_UP);
        var balance = principal;
        for (int i = 1; i <= months; i++) {
            var interest = interest(balance, annualRate);
            if (i < months && emi.compareTo(interest) <= 0)
                throw new ResponseStatusException(BAD_REQUEST, "The instalment is too small for this term. Check the amount and rate.");
            balance = balance.add(interest);
            if (i < months) balance = balance.subtract(emi);
            if (balance.signum() <= 0)
                throw new ResponseStatusException(BAD_REQUEST, "Rounding would repay this amount before the last month.");
        }
        var total = emi.multiply(BigDecimal.valueOf(months - 1)).add(balance);
        return new Pricing(annualRate.setScale(2), months == 1 ? balance : emi, balance, total.subtract(principal), total);
    }
}
