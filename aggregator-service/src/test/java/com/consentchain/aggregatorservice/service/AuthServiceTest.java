package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.dto.LoginRequest;
import com.consentchain.aggregatorservice.dto.LoginResponse;
import com.consentchain.aggregatorservice.dto.RegisterRequest;
import com.consentchain.aggregatorservice.dto.UserProfileRequest;
import com.consentchain.aggregatorservice.dto.UserProfileResponse;
import com.consentchain.aggregatorservice.model.Role;
import com.consentchain.aggregatorservice.model.User;
import com.consentchain.aggregatorservice.repository.UserRepository;
import com.consentchain.aggregatorservice.security.AccessTokenService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {
    @Mock
    private UserRepository userRepository;
    @Mock
    private AuditService auditService;

    private final PasswordEncoder passwordEncoder = new BCryptPasswordEncoder();
    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();
    private final AccessTokenService accessTokenService = new AccessTokenService(
            objectMapper, "test-aa-token-secret-0123456789abcdef", "test-inst-token-secret-0123456789ab");
    private AuthService authService;

    @BeforeEach
    void setUp() {
        authService = new AuthService(userRepository, auditService, passwordEncoder, accessTokenService);
    }

    @Test
    void registrationStoresBcryptHashAndDoesNotSerializePassword() throws Exception {
        RegisterRequest request = registerRequest();
        when(userRepository.findByUsername("new-demo-user")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("new-demo-user@example.test")).thenReturn(Optional.empty());
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        User registered = authService.register(request);

        assertNotEquals(request.getPassword(), registered.getPassword());
        assertTrue(registered.getPassword().matches("^\\$2[aby]\\$\\d{2}\\$[./A-Za-z0-9]{53}$"));
        assertTrue(passwordEncoder.matches(request.getPassword(), registered.getPassword()));

        String json = objectMapper.writeValueAsString(registered);
        assertCredentialFieldsAbsent(json);
        assertTrue(json.contains("new-demo-user"));
    }

    @Test
    void registrationReturnsConflictForExistingEmail() {
        RegisterRequest request = registerRequest();
        when(userRepository.findByUsername("new-demo-user")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("new-demo-user@example.test"))
                .thenReturn(Optional.of(userWithPassword("unused")));

        org.springframework.web.server.ResponseStatusException exception = assertThrows(
                org.springframework.web.server.ResponseStatusException.class,
                () -> authService.register(request));

        assertEquals(org.springframework.http.HttpStatus.CONFLICT, exception.getStatusCode());
        assertTrue(exception.getReason().contains("already registered"));
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void registrationRejectsMissingRequiredFieldsAsBadRequest() {
        org.springframework.web.server.ResponseStatusException exception = assertThrows(
                org.springframework.web.server.ResponseStatusException.class,
                () -> authService.register(new RegisterRequest()));

        assertEquals(org.springframework.http.HttpStatus.BAD_REQUEST, exception.getStatusCode());
        verifyNoInteractions(userRepository);
    }

    @Test
    void loginSucceedsWithCorrectRawPasswordAndStoredBcryptHash() {
        User user = userWithPassword(passwordEncoder.encode("correct-test-password"));
        when(userRepository.findByUsername("demo-user")).thenReturn(Optional.of(user));

        LoginResponse response = authService.login(loginRequest("correct-test-password"));

        assertTrue(response.isSuccess());
        assertEquals(user.getId(), response.getUserId());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void loginFailsWithIncorrectRawPassword() {
        User user = userWithPassword(passwordEncoder.encode("correct-test-password"));
        when(userRepository.findByUsername("demo-user")).thenReturn(Optional.of(user));

        LoginResponse response = authService.login(loginRequest("incorrect-test-password"));

        assertFalse(response.isSuccess());
        verify(userRepository, never()).save(any(User.class));
    }

    @Test
    void successfulLegacyPlaintextLoginUpgradesStoredPasswordToBcrypt() {
        User user = userWithPassword("legacy-test-password");
        when(userRepository.findByUsername("demo-user")).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        LoginResponse response = authService.login(loginRequest("legacy-test-password"));

        assertTrue(response.isSuccess());
        assertNotEquals("legacy-test-password", user.getPassword());
        assertTrue(passwordEncoder.matches("legacy-test-password", user.getPassword()));
        verify(userRepository).save(user);
    }

    @Test
    void profileUpdateChangesOnlyEditableFieldsAndReturnsSafeDto() throws Exception {
        User user = userWithPassword(passwordEncoder.encode("profile-test-password"));
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.findByEmail("updated@example.test")).thenReturn(Optional.empty());
        when(userRepository.save(user)).thenReturn(user);

        User updated = authService.updateProfile(7L,
                new UserProfileRequest("Updated Demo", "UPDATED@example.test", "+1 555 0123"));

        assertEquals("Updated Demo", updated.getName());
        assertEquals("updated@example.test", updated.getEmail());
        assertEquals("+1 555 0123", updated.getMobile());
        assertEquals("demo-user", updated.getUsername());
        assertTrue(passwordEncoder.matches("profile-test-password", updated.getPassword()));

        String json = objectMapper.writeValueAsString(UserProfileResponse.from(updated));
        assertTrue(json.contains("updated@example.test"));
        assertFalse(json.contains("password"));
        assertFalse(json.contains("panNumber"));
        verify(auditService).log(user, com.consentchain.aggregatorservice.model.AuditAction.USER_PROFILE_UPDATED,
                "AA user profile updated");
    }

    @Test
    void profileUpdateRejectsEmailAlreadyOwnedByAnotherUser() {
        User user = userWithPassword(passwordEncoder.encode("profile-test-password"));
        User other = userWithPassword("other-password");
        ReflectionTestUtils.setField(other, "id", 8L);
        when(userRepository.findById(7L)).thenReturn(Optional.of(user));
        when(userRepository.findByEmail("taken@example.test")).thenReturn(Optional.of(other));

        assertThrows(org.springframework.web.server.ResponseStatusException.class,
                () -> authService.updateProfile(7L,
                        new UserProfileRequest("Demo User", "taken@example.test", "12345678")));
        verify(userRepository, never()).save(any(User.class));
    }

    private RegisterRequest registerRequest() {
        RegisterRequest request = new RegisterRequest();
        request.setName("Demo User");
        request.setEmail("new-demo-user@example.test");
        request.setUsername("new-demo-user");
        request.setPassword("registration-test-password");
        request.setMobile("0000000000");
        request.setPanNumber("DEMO-PAN-TEST");
        return request;
    }

    private LoginRequest loginRequest(String password) {
        LoginRequest request = new LoginRequest();
        request.setUsername("demo-user");
        request.setPassword(password);
        return request;
    }

    private User userWithPassword(String password) {
        User user = new User();
        ReflectionTestUtils.setField(user, "id", 7L);
        user.setName("Demo User");
        user.setEmail("demo-user@example.test");
        user.setUsername("demo-user");
        user.setPassword(password);
        user.setRole(Role.USER);
        return user;
    }

    static void assertCredentialFieldsAbsent(String json) {
        assertFalse(json.contains("\"password\""), json);
        assertFalse(json.contains("\"passwordHash\""), json);
        assertFalse(json.contains("\"credentials\""), json);
    }
}
