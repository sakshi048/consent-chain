package com.consentchain.aggregatorservice.service;
import com.consentchain.aggregatorservice.dto.LoginRequest;
import com.consentchain.aggregatorservice.dto.LoginResponse;
import com.consentchain.aggregatorservice.dto.RegisterRequest;
import com.consentchain.aggregatorservice.dto.UserProfileRequest;
import com.consentchain.aggregatorservice.model.AuditAction;
import com.consentchain.aggregatorservice.model.Role;
import com.consentchain.aggregatorservice.model.User;
import com.consentchain.aggregatorservice.repository.UserRepository;
import com.consentchain.aggregatorservice.security.AccessTokenService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.dao.DataIntegrityViolationException;

import java.time.LocalDateTime;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final AuditService auditService;
    private final PasswordEncoder passwordEncoder;
    private final AccessTokenService accessTokenService;

    public AuthService(
            UserRepository userRepository,
            AuditService auditService,
            PasswordEncoder passwordEncoder,
            AccessTokenService accessTokenService) {

        this.userRepository = userRepository;
        this.auditService = auditService;
        this.passwordEncoder = passwordEncoder;
        this.accessTokenService = accessTokenService;
    }

    public User register(RegisterRequest request) {

        String name = normalized(request.getName());
        String email = normalized(request.getEmail()).toLowerCase();
        String username = normalized(request.getUsername());
        String password = request.getPassword();
        String mobile = normalized(request.getMobile());
        String panNumber = normalized(request.getPanNumber()).toUpperCase();

        if (name.isBlank() || email.isBlank() || username.isBlank() || password == null || password.isBlank()
                || mobile.isBlank() || panNumber.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Complete all required registration fields");
        }
        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid email address");
        }
        if (password.length() < 8) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Password must be at least 8 characters");
        }

        if (userRepository.findByUsername(username).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Username already exists. Choose another username.");
        }

        if (userRepository.findByEmail(email).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email address is already registered. Sign in or use another email.");
        }
        if (userRepository.findByPanNumber(panNumber).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This PAN is already linked to an AA account. Sign in or contact support.");
        }

        User user = new User();

        user.setName(name);
        user.setEmail(email);
        user.setUsername(username);
        user.setPassword(passwordEncoder.encode(password));
        user.setMobile(mobile);
        user.setPanNumber(panNumber);

        // New customers are always USER
        user.setRole(Role.USER);

        user.setCreatedAt(LocalDateTime.now());

        User saved;
        try {
            saved = userRepository.save(user);
        } catch (DataIntegrityViolationException exception) {
            // Covers concurrent registrations that pass the pre-check at the same time.
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This username or email is already registered. Sign in or choose different details.", exception);
        }

        auditService.log(
                saved,
                AuditAction.USER_REGISTERED,
                "AA user registered"
        );

        return saved;
    }

    private String normalized(String value) {
        return value == null ? "" : value.trim();
    }

    public LoginResponse login(LoginRequest request) {

        User user = userRepository
                .findByUsername(request.getUsername())
                .orElse(null);

        if (user == null) {

            return new LoginResponse(
                    false,
                    "User not found",
                    null,
                    null,
                    null,
                    null
            );
        }

        if (!passwordMatchesAndUpgradeLegacy(user, request.getPassword())) {

            return new LoginResponse(
                    false,
                    "Invalid password",
                    null,
                    null,
                    null,
                    null
            );
        }

        auditService.log(
                user,
                AuditAction.USER_LOGIN,
                "User logged into AA"
        );

        return new LoginResponse(
                true,
                "Login successful",
                user.getId(),
                user.getUsername(),
                user.getName(),
                user.getRole().name(),
                accessTokenService.issue(user.getId(), user.getUsername(), user.getRole().name(), null)
        );
    }

    public User getProfile(Long authenticatedUserId) {
        return userRepository.findById(authenticatedUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User profile not found"));
    }

    public User updateProfile(Long authenticatedUserId, UserProfileRequest request) {
        User user = getProfile(authenticatedUserId);
        String name = request.name() == null ? "" : request.name().trim();
        String email = request.email() == null ? "" : request.email().trim().toLowerCase();
        String mobile = request.mobile() == null ? "" : request.mobile().trim();

        if (name.isBlank() || name.length() > 120) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Name is required and must be at most 120 characters");
        }
        if (!email.matches("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid email address");
        }
        if (!mobile.matches("^[0-9+() -]{8,20}$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a valid mobile number");
        }
        userRepository.findByEmail(email).filter(existing -> !existing.getId().equals(user.getId())).ifPresent(existing -> {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Email address is already in use");
        });

        user.setName(name);
        user.setEmail(email);
        user.setMobile(mobile);
        User saved = userRepository.save(user);
        auditService.log(saved, AuditAction.USER_PROFILE_UPDATED, "AA user profile updated");
        return saved;
    }

    private boolean passwordMatchesAndUpgradeLegacy(User user, String rawPassword) {
        String storedPassword = user.getPassword();
        if (storedPassword == null || rawPassword == null) {
            return false;
        }

        if (isBcryptHash(storedPassword)) {
            return passwordEncoder.matches(rawPassword, storedPassword);
        }

        // Existing AA accounts stored raw passwords. Accept them once, then upgrade
        // the stored value so a successful login migrates the account to BCrypt.
        if (!storedPassword.equals(rawPassword)) {
            return false;
        }

        user.setPassword(passwordEncoder.encode(rawPassword));
        userRepository.save(user);
        return true;
    }

    private boolean isBcryptHash(String value) {
        return value.matches("^\\$2[aby]\\$\\d{2}\\$[./A-Za-z0-9]{53}$");
    }
}
