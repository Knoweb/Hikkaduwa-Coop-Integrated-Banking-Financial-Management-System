package com.hmcs.savings.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Lightweight savings account projection omitting large Base64 specimenSignature blobs.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AccountSummaryDto {
    private Integer tenantId;
    private UUID accountId;
    private String accountNumber;
    private UUID memberId;
    private UUID memberId2;
    private UUID memberId3;
    private String occupation1;
    private String occupation2;
    private String occupation3;
    private String accountMode;
    private String modeOfOperation;
    private String witnessName;
    private String witnessAddress;
    private String accountType;
    private BigDecimal balance;
    private BigDecimal initialDeposit;
    private Integer branchId;
    private LocalDateTime createdAt;
    private LocalDate openedDate;
    private String status;
    private String childName;
    private String childBirthCertificate;
    private LocalDate childDateOfBirth;
    private BigDecimal annualInterestRate;
    private Boolean isSocietyMember;
}
