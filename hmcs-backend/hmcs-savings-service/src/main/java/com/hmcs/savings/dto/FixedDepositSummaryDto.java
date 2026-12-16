package com.hmcs.savings.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Lightweight fixed deposit projection omitting large Base64 depositorSignature blobs.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class FixedDepositSummaryDto {
    private Integer tenantId;
    private UUID fdId;
    private UUID typeId;
    private UUID memberId;
    private UUID memberId2;
    private UUID memberId3;
    private String fdNumber;
    private UUID linkedSavingsAccountId;
    private String receiptNumber;
    private String interestPayoutMethod;
    private String maturityInstruction;
    private BigDecimal principalAmount;
    private BigDecimal interestRate;
    private Integer termMonths;
    private LocalDate openedDate;
    private LocalDateTime createdAt;
    private LocalDate lastInterestPayoutDate;
    private BigDecimal accumulatedInterest;
    private LocalDate maturityDate;
    private Boolean isOfficerApproved;
    private String status;
    private Boolean hasSubmittedTaxForm;
    private Integer branchId;
    private String linkedSavingsAccountNumber;
}
