package com.consentchain.aggregatorservice;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:aggregator_test;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "fiu.base-url=http://localhost:8081",
        "partners.sync-poll-delay-ms=60000"
})
class AggregatorServiceApplicationTests {

    @Test
    void contextLoads() {
    }
}
