package com.consentchain.aggregatorservice.repository;


import com.consentchain.aggregatorservice.model.LinkedBankAccount;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LinkedBankAccountRepository
        extends JpaRepository<LinkedBankAccount, Long> {

    List<LinkedBankAccount> findByUserId(Long userId);

    Optional<LinkedBankAccount> findByIdAndUserId(Long id, Long userId);

    boolean existsByUserIdAndBankNameIgnoreCaseAndAccountNumber(
            Long userId, String bankName,
            String accountNumber
    );
}
