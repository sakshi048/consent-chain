package com.consentchain.aggregatorservice.config;

import com.consentchain.aggregatorservice.dto.RegisterRequest;
import com.consentchain.aggregatorservice.repository.UserRepository;
import com.consentchain.aggregatorservice.service.AuthService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("demo")
public class DemoCustomer implements ApplicationRunner {
    private final UserRepository users;
    private final AuthService auth;
    private final String password;

    public DemoCustomer(UserRepository users, AuthService auth, @Value("${DEMO_CUSTOMER_PASSWORD}") String password) {
        this.users = users;
        this.auth = auth;
        this.password = password;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (users.findByUsername("aa.ramlal").isPresent()) return;
        RegisterRequest customer = new RegisterRequest();
        customer.setUsername("aa.ramlal");
        customer.setName("Ramlal Patil");
        customer.setEmail("ramlal@example.invalid");
        customer.setMobile("9876543210");
        customer.setPanNumber("ABCPL1234D");
        customer.setPassword(password);
        auth.register(customer);
    }
}
