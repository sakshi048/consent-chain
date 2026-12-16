package com.consentchain.aggregatorservice.security;

import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.model.Consent;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.beans.factory.annotation.Value;

@Service
public class ResourceAuthorizationService {
    @Value("${institutions.default-fip-id:HDFC}")
    private String defaultFipId;
    public void requireRole(AuthenticatedPrincipal principal, String role) {
        if (!principal.hasRole(role)) deny();
    }

    public void requireAccountAccess(Long userId, AuthenticatedPrincipal principal) {
        if (principal.hasRole("ADMIN")) return;
        if (!principal.hasRole("USER") || !principal.userId().equals(userId)) deny();
    }

    public void requireConsentRead(Consent consent, AuthenticatedPrincipal principal) {
        if (principal.hasRole("ADMIN")) return;
        if (principal.hasRole("USER") && principal.userId().equals(consent.getUser().getId())) return;
        if (principal.hasRole("FIU") && principal.institutionId() != null
                && principal.institutionId().equals(consent.getFiuId())) return;
        if (principal.hasRole("FIP") && principal.institutionId() != null
                && principal.institutionId().equalsIgnoreCase(consent.getFipId() == null ? defaultFipId : consent.getFipId())
                && (consent.getStatus() == com.consentchain.aggregatorservice.model.ConsentStatus.ACTIVE
                || consent.getStatus() == com.consentchain.aggregatorservice.model.ConsentStatus.REVOKED
                || consent.getStatus() == com.consentchain.aggregatorservice.model.ConsentStatus.EXPIRED)) return;
        deny();
    }

    public void requireConsentOwner(Consent consent, AuthenticatedPrincipal principal) {
        if (!principal.hasRole("USER") || !principal.userId().equals(consent.getUser().getId())) deny();
    }

    public void requireDataRequestRead(AaDataRequest request, AuthenticatedPrincipal principal) {
        if (principal.hasRole("ADMIN")) return;
        if (principal.hasRole("USER") && principal.userId().equals(request.getUserId())) return;
        if (principal.hasRole("FIU") && principal.institutionId() != null
                && principal.institutionId().equals(request.getFiuId())) return;
        if (principal.hasRole("FIP") && principal.institutionId() != null
                && principal.institutionId().equalsIgnoreCase(request.getFipId() == null ? defaultFipId : request.getFipId())
                && isVisibleToFip(request.getStatus())) return;
        deny();
    }

    public void requireDataRequestOwner(AaDataRequest request, AuthenticatedPrincipal principal) {
        if (!principal.hasRole("USER") || !principal.userId().equals(request.getUserId())) deny();
    }

    private void deny() {
        throw new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not authorized to access this resource");
    }

    private boolean isVisibleToFip(com.consentchain.aggregatorservice.model.DataRequestStatus status) {
        return status == com.consentchain.aggregatorservice.model.DataRequestStatus.REVOKED
                || status == com.consentchain.aggregatorservice.model.DataRequestStatus.CONSENT_APPROVED
                || status == com.consentchain.aggregatorservice.model.DataRequestStatus.DATA_REQUESTED
                || status == com.consentchain.aggregatorservice.model.DataRequestStatus.DATA_RECEIVED
                || status == com.consentchain.aggregatorservice.model.DataRequestStatus.FULFILLMENT_FAILED;
    }
}
