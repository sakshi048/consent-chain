package com.consentchain.aggregatorservice.controller;


import com.consentchain.aggregatorservice.dto.LoginRequest;
import com.consentchain.aggregatorservice.dto.LoginResponse;
import com.consentchain.aggregatorservice.dto.RegisterRequest;
import com.consentchain.aggregatorservice.dto.UserProfileRequest;
import com.consentchain.aggregatorservice.dto.UserProfileResponse;
import com.consentchain.aggregatorservice.model.User;
import com.consentchain.aggregatorservice.service.AuthService;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/aa/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<?> register(
            @RequestBody RegisterRequest request) {

        User user = authService.register(request);

        return ResponseEntity.ok(user);
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(
            @RequestBody LoginRequest request) {

        return ResponseEntity.ok(
                authService.login(request)
        );
    }

    @GetMapping("/profile")
    public UserProfileResponse profile(
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {
        requireUser(principal);
        return UserProfileResponse.from(authService.getProfile(principal.userId()));
    }

    @PutMapping("/profile")
    public UserProfileResponse updateProfile(
            @RequestBody UserProfileRequest request,
            @RequestAttribute(AuthenticatedPrincipal.REQUEST_ATTRIBUTE) AuthenticatedPrincipal principal) {
        requireUser(principal);
        return UserProfileResponse.from(authService.updateProfile(principal.userId(), request));
    }

    private void requireUser(AuthenticatedPrincipal principal) {
        if (!principal.hasRole("USER")) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "AA user profile access required");
        }
    }
}
