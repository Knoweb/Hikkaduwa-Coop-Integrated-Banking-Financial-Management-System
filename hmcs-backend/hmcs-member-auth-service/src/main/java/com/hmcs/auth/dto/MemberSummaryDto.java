package com.hmcs.auth.dto;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.UUID;

/**
 * Lightweight member projection omitting large Base64 photograph and signature blobs
 * for fast branch member list responses.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class MemberSummaryDto {
    private Integer tenantId;
    private UUID memberId;
    private String membershipNumber;
    private String nic;
    private String nameWithInitials;
    private String fullName;
    private String fullNameSinhala;
    private LocalDate dateOfBirth;
    private String gender;
    private String maritalStatus;
    private String address;
    private String province;
    private String contactNumber;
    private Boolean isMember;
    private Integer registeredBranchId;
    private BigDecimal shareAmount;
    private Integer numberOfShares;
    private String ageCategory;
    private String guardianNic;
    private String guardianMemberNo;
    private Boolean belongsToOtherSociety;
    private String otherSocietyName;
    private String status;
    private LocalDateTime createdAt;
    private LocalDate deceasedDate;
    private String insuranceClaimNotes;
}
