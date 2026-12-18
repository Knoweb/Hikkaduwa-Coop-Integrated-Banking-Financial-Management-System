package com.hmcs.auth.repository;

import com.hmcs.auth.dto.MemberSummaryDto;
import com.hmcs.auth.entity.Member;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface MemberRepository extends JpaRepository<Member, UUID> {
    Optional<Member> findByNic(String nic);
    List<Member> findByRegisteredBranchId(Integer registeredBranchId);

    @Query("SELECT m FROM Member m WHERE (:branchId IS NULL OR m.registeredBranchId = :branchId) " +
           "AND (LOWER(REPLACE(COALESCE(m.fullName, ''), ' ', '')) LIKE %:q% " +
           "OR LOWER(REPLACE(COALESCE(m.nameWithInitials, ''), ' ', '')) LIKE %:q% " +
           "OR LOWER(REPLACE(COALESCE(m.nic, ''), ' ', '')) LIKE %:q% " +
           "OR LOWER(REPLACE(COALESCE(m.membershipNumber, ''), ' ', '')) LIKE %:q% " +
           "OR LOWER(REPLACE(COALESCE(m.guardianNic, ''), ' ', '')) LIKE %:q%)")
    List<Member> searchMembers(@Param("branchId") Integer branchId, @Param("q") String normalizedQuery);

    @Query("SELECT new com.hmcs.auth.dto.MemberSummaryDto(" +
           "m.tenantId, m.memberId, m.membershipNumber, m.nic, m.nameWithInitials, " +
           "m.fullName, m.fullNameSinhala, m.dateOfBirth, m.gender, m.maritalStatus, " +
           "m.address, m.province, m.contactNumber, m.isMember, m.registeredBranchId, " +
           "m.shareAmount, m.numberOfShares, m.ageCategory, m.guardianNic, m.guardianMemberNo, " +
           "m.belongsToOtherSociety, m.otherSocietyName, m.status, m.createdAt, " +
           "m.deceasedDate, m.insuranceClaimNotes) " +
           "FROM Member m WHERE (:branchId IS NULL OR m.registeredBranchId = :branchId)")
    List<MemberSummaryDto> findMemberSummaries(@Param("branchId") Integer branchId);

    @org.springframework.data.jpa.repository.Query(value = "SELECT * FROM member_service.members", nativeQuery = true)
    java.util.List<Member> findAllIgnoreTenant();

    @org.springframework.data.jpa.repository.Query(value = "SELECT * FROM member_service.members WHERE member_id = :memberId", nativeQuery = true)
    Optional<Member> findByIdIgnoreTenant(@org.springframework.data.repository.query.Param("memberId") UUID memberId);
}
