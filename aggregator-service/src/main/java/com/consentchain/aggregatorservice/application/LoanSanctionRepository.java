package com.consentchain.aggregatorservice.application;

import org.springframework.data.jpa.repository.JpaRepository;

public interface LoanSanctionRepository extends JpaRepository<LoanSanction, Long> {}
