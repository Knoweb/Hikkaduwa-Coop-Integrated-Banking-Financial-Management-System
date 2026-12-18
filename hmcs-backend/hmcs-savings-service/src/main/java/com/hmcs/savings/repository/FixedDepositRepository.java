package com.hmcs.savings.repository;
import com.hmcs.savings.dto.FixedDepositSummaryDto;
import com.hmcs.savings.entity.FixedDeposit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.UUID;

import java.util.List;

public interface FixedDepositRepository extends JpaRepository<FixedDeposit, UUID> {
    List<FixedDeposit> findByMemberId(UUID memberId);
    List<FixedDeposit> findByBranchId(Integer branchId);
    List<FixedDeposit> findByStatus(String status);
    List<FixedDeposit> findByBranchIdOrderByOpenedDateDesc(Integer branchId, org.springframework.data.domain.Pageable pageable);
    List<FixedDeposit> findByBranchIdAndOpenedDateOrderByOpenedDateDesc(Integer branchId, java.time.LocalDate date, org.springframework.data.domain.Pageable pageable);

    @Query("SELECT new com.hmcs.savings.dto.FixedDepositSummaryDto(" +
           "f.tenantId, f.fdId, f.typeId, f.memberId, f.memberId2, f.memberId3, " +
           "f.fdNumber, f.linkedSavingsAccountId, f.receiptNumber, f.interestPayoutMethod, " +
           "f.maturityInstruction, f.principalAmount, f.interestRate, f.termMonths, " +
           "f.openedDate, f.createdAt, f.lastInterestPayoutDate, f.accumulatedInterest, " +
           "f.maturityDate, f.isOfficerApproved, f.status, f.hasSubmittedTaxForm, f.branchId, null) " +
           "FROM FixedDeposit f WHERE (:branchId IS NULL OR f.branchId = :branchId)")
    List<FixedDepositSummaryDto> findFdSummaries(@Param("branchId") Integer branchId);
}
