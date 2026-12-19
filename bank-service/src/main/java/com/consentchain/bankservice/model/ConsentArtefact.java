package com.consentchain.bankservice.model;

import jakarta.persistence.*;
import lombok.Data;
import java.time.LocalDateTime;
import java.time.LocalDate;

@Entity
@Table(name = "consent_artefacts")
@Data
public class ConsentArtefact {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false)
    private String consentId;

    private String purpose;

    private String dataScope;

    @com.fasterxml.jackson.annotation.JsonIgnore
    private Long approvedAccountId;
    private String customerPan;
    private String fipId;
    private LocalDate fromDate;
    private LocalDate toDate;

    private LocalDateTime validTill;

    @Enumerated(EnumType.STRING)
    private ConsentStatus status;
}
