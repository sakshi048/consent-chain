package com.consentchain.bankservice.config;

import com.consentchain.bankservice.dto.RegisterRequest;
import com.consentchain.bankservice.model.Role;
import com.consentchain.bankservice.repository.CustomerRepository;
import com.consentchain.bankservice.service.AuthService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.core.io.FileSystemResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
@Profile("demo")
public class DemoBank implements ApplicationRunner {
    private final CustomerRepository customers;
    private final AuthService auth;
    private final PasswordEncoder encoder;
    private final JdbcTemplate jdbc;

    @Value("${DEMO_BANK_PASSWORD}") private String bankPassword;
    @Value("${DEMO_FIP_PASSWORD}") private String fipPassword;
    @Value("${DEMO_FIU_PASSWORD}") private String fiuPassword;

    public DemoBank(CustomerRepository customers, AuthService auth, PasswordEncoder encoder, JdbcTemplate jdbc) {
        this.customers = customers;
        this.auth = auth;
        this.encoder = encoder;
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (customers.count() == 0) {
            // The fixture uses MySQL session variables. Keep all statements on one connection.
            jdbc.execute((ConnectionCallback<Void>) connection -> {
                try (var statement = connection.prepareStatement(
                        "SET @cc_ramlal_hash = ?, @cc_anita_hash = ?, @cc_vikram_hash = ?")) {
                    statement.setString(1, encoder.encode(bankPassword));
                    for (int i = 2; i <= 3; i++) {
                        statement.setString(i, encoder.encode(java.util.UUID.randomUUID().toString()));
                    }
                    statement.execute();
                }
                ScriptUtils.executeSqlScript(connection, new FileSystemResource("/app/bank_data_seed.sql"));
                return null;
            });
        }
        institution(Role.FIP, "HDFC", "hdfc.fip", fipPassword);
        institution(Role.FIP, "SBI", "sbi.fip", fipPassword);
        institution(Role.FIU, "BAJAJ", "bajaj.fiu", fiuPassword);
    }

    private void institution(Role role, String id, String user, String password) {
        RegisterRequest login = new RegisterRequest();
        login.setInstitutionId(id);
        login.setUsername(user);
        login.setPassword(password);
        login.setRole(role);
        auth.register(login);
    }
}
