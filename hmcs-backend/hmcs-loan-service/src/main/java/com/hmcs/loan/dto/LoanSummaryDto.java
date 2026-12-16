package com.hmcs.loan.dto;

import com.hmcs.loan.entity.LoanType;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;

/**
 * Lightweight loan projection stripping heavy nested guarantor/signature payloads
 * from applicationData for fast branch loan lists and overview dashboards.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class LoanSummaryDto {
    private Integer tenantId;
    private UUID loanId;
    private UUID memberId;
    private LoanType loanType;
    private String loanTypeStr;
    private BigDecimal requestedAmount;
    private BigDecimal approvedAmount;
    private BigDecimal interestRate;
    private Integer termMonths;
    private Integer branchId;
    private String currentStage;
    private String status;
    private LocalDate appliedDate;
    private String applicationNumber;
    private String repaymentMethod;
    private Map<String, Object> applicationData;
    private String accountNumber;
    private BigDecimal outstandingBalance;
    private LocalDateTime disbursementDate;
    private BigDecimal disbursedAmount;
    private String disbursedBy;
    private UUID evaluatorId;
    private String evaluationStatus;
    private String evaluationNotes;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
