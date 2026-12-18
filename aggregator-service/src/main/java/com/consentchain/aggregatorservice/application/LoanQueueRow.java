package com.consentchain.aggregatorservice.application;

import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.Consent;
import com.consentchain.aggregatorservice.model.User;

/** Internal queue projection. Only the masked View leaves the service. */
public record LoanQueueRow(LoanApplication application, User borrower, AaDataRequest request,
                           Consent consent, LoanSanction sanction) {}
