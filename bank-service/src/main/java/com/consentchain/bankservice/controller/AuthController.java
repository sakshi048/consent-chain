package com.consentchain.bankservice.controller;

import com.consentchain.bankservice.dto.LoginRequest;
import com.consentchain.bankservice.dto.LoginResponse;
import com.consentchain.bankservice.dto.RegisterRequest;
import com.consentchain.bankservice.service.AuthService;
import com.consentchain.bankservice.service.ServiceToServiceAuthService;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
public class AuthController {
    private final AuthService authService;

    private final ServiceToServiceAuthService provisioning;

    public AuthController(AuthService authService, ServiceToServiceAuthService provisioning) {
        this.provisioning = provisioning;
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<String> register(
            @RequestHeader(value = ServiceToServiceAuthService.HEADER_NAME, required = false) String token,
            @RequestBody RegisterRequest request) {
        provisioning.requireAggregator(token);
        if (request.getRole() == null || request.getInstitutionId() == null || request.getInstitutionId().isBlank()
                || request.getUsername() == null || request.getUsername().isBlank()
                || request.getPassword() == null || request.getPassword().isBlank()) {
            return ResponseEntity.badRequest().body("Institution, role and login details are required");
        }

        String result = authService.register(request);

        if (result.equals("Username already exists")
                || result.equals("Role is required")) {

            return ResponseEntity.badRequest().body(result);
        }

        return ResponseEntity.ok(result);
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login( @RequestBody LoginRequest request) {
        LoginResponse response = authService.login(request);
        if (!response.isSuccess()) {
            return ResponseEntity.status(401).body(response);
        }
        return ResponseEntity.ok(response);
    }
}
