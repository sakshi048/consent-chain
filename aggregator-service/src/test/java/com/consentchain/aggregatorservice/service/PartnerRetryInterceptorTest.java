package com.consentchain.aggregatorservice.service;

import com.consentchain.aggregatorservice.config.PartnerRetryInterceptor;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.mock.http.client.MockClientHttpRequest;
import org.springframework.mock.http.client.MockClientHttpResponse;
import java.io.IOException;
import java.net.URI;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class PartnerRetryInterceptorTest {
    private final PartnerRetryInterceptor retry = new PartnerRetryInterceptor(3);
    private final ClientHttpRequestExecution send = mock(ClientHttpRequestExecution.class);
    private final byte[] body = new byte[0];

    @Test
    void doesNotReplayCodeExchange() throws IOException {
        var request = new MockClientHttpRequest(HttpMethod.POST, URI.create("/authorization/exchange"));
        when(send.execute(request, body)).thenThrow(new IOException("timeout"));
        assertThrows(IOException.class, () -> retry.intercept(request, body, send));
        verify(send).execute(request, body);
    }

    @Test
    void retriesTransientFailureButStopsOnClientError() throws IOException {
        var request = new MockClientHttpRequest(HttpMethod.GET, URI.create("/fip/data"));
        when(send.execute(request, body))
                .thenReturn(new MockClientHttpResponse(body, HttpStatus.SERVICE_UNAVAILABLE))
                .thenReturn(new MockClientHttpResponse(body, HttpStatus.FORBIDDEN));
        assertEquals(HttpStatus.FORBIDDEN, retry.intercept(request, body, send).getStatusCode());
        verify(send, times(2)).execute(request, body);
    }
}
