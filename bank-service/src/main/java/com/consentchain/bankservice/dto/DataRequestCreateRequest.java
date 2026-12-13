package com.consentchain.bankservice.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

import java.time.LocalDate;

public class DataRequestCreateRequest {

    private String requestId;

    @NotBlank
    private String customerPan;
    private String fipId;

    @NotBlank
    private String purpose;

    @NotBlank
    private String dataScope;

    @NotNull
    private LocalDate fromDate;

    @NotNull
    private LocalDate toDate;

    public String getCustomerPan() {
        return customerPan;
    }
    public String getFipId() { return fipId; }
    public void setFipId(String fipId) { this.fipId = fipId; }

    public String getRequestId() { return requestId; }
    public void setRequestId(String requestId) { this.requestId = requestId; }

    public void setCustomerPan(String customerPan) {
        this.customerPan = customerPan;
    }

    public String getPurpose() {
        return purpose;
    }

    public void setPurpose(String purpose) {
        this.purpose = purpose;
    }

    public String getDataScope() {
        return dataScope;
    }

    public void setDataScope(String dataScope) {
        this.dataScope = dataScope;
    }

    public LocalDate getFromDate() {
        return fromDate;
    }

    public void setFromDate(LocalDate fromDate) {
        this.fromDate = fromDate;
    }

    public LocalDate getToDate() {
        return toDate;
    }

    public void setToDate(LocalDate toDate) {
        this.toDate = toDate;
    }
}
