package com.hmcs.loan.repository;

import com.hmcs.loan.entity.Loan;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface LoanRepository extends JpaRepository<Loan, UUID> {
    List<Loan> findByMemberId(UUID memberId);
    List<Loan> findByStatus(String status);
    List<Loan> findByBranchId(Integer branchId);
    List<Loan> findByEvaluatorId(UUID evaluatorId);
    List<Loan> findByLoanType_LoanTypeId(UUID loanTypeId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT l FROM Loan l WHERE l.loanId = :loanId")
    Optional<Loan> findByIdForUpdate(@Param("loanId") UUID loanId);
}
