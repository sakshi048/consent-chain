package com.consentchain.aggregatorservice.config;

import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;

import java.io.IOException;

/** Retries transient partner failures. POST integrations use stable request/consent IDs and are idempotent. */
public class PartnerRetryInterceptor implements ClientHttpRequestInterceptor {
    private final int maxAttempts;

    public PartnerRetryInterceptor(int maxAttempts) {
        this.maxAttempts = Math.max(1, maxAttempts);
    }

    @Override
    public ClientHttpResponse intercept(org.springframework.http.HttpRequest request, byte[] body,
                                        ClientHttpRequestExecution execution) throws IOException {
        IOException lastIo = null;
        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                ClientHttpResponse response = execution.execute(request, body);
                if (!response.getStatusCode().is5xxServerError() || attempt == maxAttempts) return response;
                response.close();
            } catch (IOException error) {
                lastIo = error;
                if (attempt == maxAttempts) throw error;
            }
            try {
                Thread.sleep(Math.min(100L * attempt, 500L));
            } catch (InterruptedException interrupted) {
                Thread.currentThread().interrupt();
                throw new IOException("Interrupted while retrying partner request", interrupted);
            }
        }
        throw lastIo == null ? new IOException("Partner request exhausted retry attempts") : lastIo;
    }
}
