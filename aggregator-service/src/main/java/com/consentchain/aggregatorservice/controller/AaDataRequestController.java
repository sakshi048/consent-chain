package com.consentchain.aggregatorservice.controller;

import com.consentchain.aggregatorservice.dto.AaDataRequestCreateRequest;
import com.consentchain.aggregatorservice.dto.InstitutionDataRequestResponse;
import com.consentchain.aggregatorservice.model.AaDataRequest;
import com.consentchain.aggregatorservice.service.AaDataRequestService;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import com.consentchain.aggregatorservice.security.ResourceAuthorizationService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/aa/data-requests")
public class AaDataRequestController {

    private final AaDataRequestService dataRequestService;
    private final ResourceAuthorizationService authorizationService;

    public AaDataRequestController(
            AaDataRequestService dataRequestService,
            ResourceAuthorizationService authorizationService) {

        this.dataRequestService =
                dataRequestService;
        this.authorizationService = authorizationService;
    }

    // =========================================================
    // CREATE DATA REQUEST
    // =========================================================

    @PostMapping
    public ResponseEntity<?> createDataRequest(
            @RequestBody
            AaDataRequestCreateRequest request,
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {

        if (principal.hasRole("FIU")) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(
                    new RequestError(false, "Open an assigned loan application before requesting data."));
        }
        try {

            AaDataRequest response =
                    dataRequestService
                            .createDataRequest(request, principal);

            return ResponseEntity
                    .status(HttpStatus.CREATED)
                    .body(InstitutionDataRequestResponse.from(response));

        } catch (RuntimeException e) {

            return ResponseEntity
                    .badRequest()
                    .body(RequestError.from(e));
        }
    }

    // =========================================================
    // GET DATA REQUEST
    // =========================================================

    @GetMapping
    public ResponseEntity<?> listDataRequests(
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {
        if (principal.hasRole("FIU")) {
            return ResponseEntity.ok(dataRequestService.getRequestsForFiu(principal.institutionId()).stream()
                    .map(InstitutionDataRequestResponse::from).toList());
        }
        if (principal.hasRole("FIP") || principal.hasRole("ADMIN")) {
            if (principal.hasRole("ADMIN")) return ResponseEntity.ok(dataRequestService.getAllRequestsForAdmin().stream()
                    .map(InstitutionDataRequestResponse::from).toList());
            return ResponseEntity.ok(dataRequestService.getRequestsForFip(principal.institutionId()).stream()
                    .map(InstitutionDataRequestResponse::from).toList());
        }
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Institution role required");
    }

    @GetMapping("/available-fips")
    public ResponseEntity<?> availableFips(
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {
        if (!principal.hasRole("FIU")) return ResponseEntity.status(HttpStatus.FORBIDDEN).body("FIU role required");
        return ResponseEntity.ok(dataRequestService.getVerifiedFips());
    }

    @GetMapping("/{requestId}")
    public ResponseEntity<?> getDataRequest(
            @PathVariable String requestId,
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {

        AaDataRequest response;
        try {
            response = dataRequestService.getDataRequest(requestId);

        } catch (RuntimeException e) {

            return ResponseEntity
                    .status(HttpStatus.NOT_FOUND)
                    .body(RequestError.from(e));
        }
        authorizationService.requireDataRequestRead(response, principal);
        return ResponseEntity.ok(InstitutionDataRequestResponse.from(response, principal.hasRole("USER")));
    }

    @GetMapping("/{requestId}/result")
    public ResponseEntity<?> getDataRequestResult(
            @PathVariable String requestId,
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {
        if (!principal.hasRole("FIU")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("FIU role required");
        }
        AaDataRequest request;
        try {
            request = dataRequestService.getDataRequest(requestId);
        } catch (RuntimeException e) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(RequestError.from(e));
        }
        authorizationService.requireDataRequestRead(request, principal);
        if (request.getStatus() != com.consentchain.aggregatorservice.model.DataRequestStatus.DATA_RECEIVED) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(new RequestError(false, "Financial data has not been delivered"));
        }
        var noStore = org.springframework.http.CacheControl.noStore();
        try {
            return ResponseEntity.ok().cacheControl(noStore).body(dataRequestService.getFiuResult(request));
        } catch (org.springframework.web.server.ResponseStatusException denied) {
            return ResponseEntity.status(denied.getStatusCode()).cacheControl(noStore).body(RequestError.from(denied));
        }
    }
}
