package com.consentchain.aggregatorservice.controller;

import com.consentchain.aggregatorservice.dto.UserProfileRequest;
import com.consentchain.aggregatorservice.dto.UserProfileResponse;
import com.consentchain.aggregatorservice.model.Role;
import com.consentchain.aggregatorservice.model.User;
import com.consentchain.aggregatorservice.security.AuthenticatedPrincipal;
import com.consentchain.aggregatorservice.service.AuthService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AuthProfileControllerTest {
    @Mock private AuthService authService;
    @InjectMocks private AuthController controller;

    @Test
    void profileReadsOnlyTheAuthenticatedUsersRecord() {
        User user = user(12L);
        when(authService.getProfile(12L)).thenReturn(user);

        UserProfileResponse response = controller.profile(new AuthenticatedPrincipal(12L, "owner", "USER", null));

        assertEquals(12L, response.userId());
        assertEquals("owner@example.test", response.email());
        verify(authService).getProfile(12L);
        verifyNoMoreInteractions(authService);
    }

    @Test
    void profileUpdateUsesAuthenticatedIdAndRequestCannotChooseAnotherId() {
        User user = user(12L);
        when(authService.updateProfile(12L, new UserProfileRequest("Owner", "owner@example.test", "12345678")))
                .thenReturn(user);

        UserProfileResponse response = controller.updateProfile(
                new UserProfileRequest("Owner", "owner@example.test", "12345678"),
                new AuthenticatedPrincipal(12L, "owner", "USER", null));

        assertEquals(12L, response.userId());
        verify(authService).updateProfile(12L, new UserProfileRequest("Owner", "owner@example.test", "12345678"));
    }

    @Test
    void institutionCannotReadOrUpdateAaUserProfile() {
        AuthenticatedPrincipal principal = new AuthenticatedPrincipal(null, "partner", "FIU", "BAJAJ");
        assertEquals(403, assertThrows(ResponseStatusException.class, () -> controller.profile(principal)).getStatusCode().value());
        assertEquals(403, assertThrows(ResponseStatusException.class,
                () -> controller.updateProfile(new UserProfileRequest("X", "x@example.test", "12345678"), principal))
                .getStatusCode().value());
        verifyNoInteractions(authService);
    }

    private User user(Long id) {
        User user = new User();
        user.setName("Profile User");
        user.setEmail("owner@example.test");
        user.setUsername("owner");
        user.setMobile("12345678");
        user.setRole(Role.USER);
        user.setCreatedAt(LocalDateTime.parse("2025-01-01T00:00:00"));
        org.springframework.test.util.ReflectionTestUtils.setField(user, "id", id);
        return user;
    }
}
