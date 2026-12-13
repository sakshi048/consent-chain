package com.consentchain.aggregatorservice.dto;

import com.consentchain.aggregatorservice.model.User;
import java.time.LocalDateTime;

public record UserProfileResponse(Long userId, String name, String email, String username,
                                  String mobile, String role, LocalDateTime createdAt) {
    public static UserProfileResponse from(User user) {
        return new UserProfileResponse(user.getId(), user.getName(), user.getEmail(), user.getUsername(),
                user.getMobile(), user.getRole().name(), user.getCreatedAt());
    }
}
