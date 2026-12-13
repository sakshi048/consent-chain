package com.consentchain.aggregatorservice.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.client.RestTemplate;
import org.springframework.boot.web.client.RestTemplateBuilder;
import java.time.Duration;

@Configuration
public class AppConfig {

    @Bean
    public RestTemplate restTemplate(RestTemplateBuilder builder,
                                    @org.springframework.beans.factory.annotation.Value("${partners.http.connect-timeout-ms:3000}") long connectTimeoutMs,
                                    @org.springframework.beans.factory.annotation.Value("${partners.http.read-timeout-ms:10000}") long readTimeoutMs,
                                    @org.springframework.beans.factory.annotation.Value("${partners.http.max-attempts:3}") int maxAttempts) {
        return builder
                .setConnectTimeout(Duration.ofMillis(connectTimeoutMs))
                .setReadTimeout(Duration.ofMillis(readTimeoutMs))
                .additionalInterceptors(new PartnerRetryInterceptor(maxAttempts))
                .build();
    }
}
