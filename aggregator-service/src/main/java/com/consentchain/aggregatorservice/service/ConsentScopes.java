package com.consentchain.aggregatorservice.service;

import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

final class ConsentScopes {
    private static final Set<String> SUPPORTED = Set.of("ACCOUNT", "TRANSACTIONS", "LOANS");

    private ConsentScopes() {}

    static void validate(List<String> scopes) {
        Set<String> seen = new HashSet<>();
        for (String scope : scopes) {
            String key = scope == null ? "" : scope.toUpperCase(Locale.ROOT);
            if (!SUPPORTED.contains(key)) throw new IllegalArgumentException("Unsupported financial data scope");
            if (!seen.add(key)) throw new IllegalArgumentException("Duplicate financial data scope");
        }
    }
}
