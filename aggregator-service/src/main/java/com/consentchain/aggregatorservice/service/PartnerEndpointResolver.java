package com.consentchain.aggregatorservice.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class PartnerEndpointResolver {
    @Value("${fip.base-url:http://localhost:8081}")
    private String defaultFipUrl;
    @Value("${fiu.base-url:http://localhost:8081}")
    private String defaultFiuUrl;
    @Value("${partners.fip-connectors:}")
    private String fipConnectors;
    @Value("${partners.fiu-connectors:}")
    private String fiuConnectors;

    public String fip(String institutionId) { return resolve(fipConnectors, institutionId, defaultFipUrl); }
    public String fiu(String institutionId) { return resolve(fiuConnectors, institutionId, defaultFiuUrl); }

    private String resolve(String configured, String institutionId, String fallback) {
        if (institutionId == null || institutionId.isBlank() || configured == null || configured.isBlank()) return fallback;
        for (String entry : configured.split(",")) {
            int separator = entry.indexOf('=');
            if (separator <= 0) continue;
            if (entry.substring(0, separator).trim().equalsIgnoreCase(institutionId.trim())) {
                return entry.substring(separator + 1).trim().replaceAll("/$", "");
            }
        }
        return fallback;
    }
}
