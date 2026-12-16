package com.consentchain.aggregatorservice.config;

import org.springframework.http.HttpMethod;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.http.client.ClientHttpRequestInterceptor;
import org.springframework.http.client.ClientHttpResponse;

import java.io.IOException;

/** Retry only replayable operations. Approved POST routes use stable request or consent IDs. */
public class PartnerRetryInterceptor implements ClientHttpRequestInterceptor {
    private final int maxAttempts;

    public PartnerRetryInterceptor(int maxAttempts) {
        this.maxAttempts = Math.max(1, maxAttempts);
    }

    @Override
    public ClientHttpResponse intercept(org.springframework.http.HttpRequest request, byte[] body,
                                        ClientHttpRequestExecution execution) throws IOException {
        // Authorization-code exchanges may consume a one-time code even if the response is lost.
        String path = request.getURI().getPath();
        boolean replayable = request.getMethod() == HttpMethod.GET
                || request.getMethod() == HttpMethod.PUT
                || (request.getMethod() == HttpMethod.POST
                    && (path.equals("/fip/consents") || path.equals("/fiu/data-request")
                        || path.matches("/fiu/data-request/[^/]+/result")));
        if (!replayable) return execution.execute(request, body);
        IOException lastIo = null;
        for (int attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                ClientHttpResponse response = execution.execute(request, body);
                int status = response.getStatusCode().value();
                if (attempt == maxAttempts || (status != 500 && status != 502 && status != 503 && status != 504)) {
                    return response;
                }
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
