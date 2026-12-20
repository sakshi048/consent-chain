package com.consentchain.aggregatorservice.repository;


import com.consentchain.aggregatorservice.model.User;
import com.consentchain.aggregatorservice.model.Role;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface UserRepository extends JpaRepository<User, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<User> findForAccountLinkById(Long id);

    Optional<User> findByUsername(String username);

    Optional<User> findByEmail(String email);

    Optional<User> findByPanNumber(String panNumber);

    boolean existsByRole(Role role);
}
