package com.consentchain.aggregatorservice.controller;

import org.springframework.web.server.ResponseStatusException;

record RequestError(boolean success, String message) {
    static RequestError from(RuntimeException error) {
        String message = null;
        if (error instanceof ResponseStatusException status) {
            message = status.getReason();
        } else if (error.getClass() == RuntimeException.class || error.getClass() == IllegalStateException.class
                || error.getClass() == IllegalArgumentException.class) {
            message = error.getMessage();
        }
        return new RequestError(false, message == null || message.isBlank()
                ? "Unable to process this request" : message);
    }
}
