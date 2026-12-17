package com.hmcs.auth.controller;

import com.hmcs.auth.entity.Member;
import com.hmcs.auth.repository.MemberRepository;
import com.hmcs.auth.security.BranchContext;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/v1/members")
public class MemberController {

    private final MemberRepository memberRepository;
    private final BranchContext branchContext;

    public MemberController(MemberRepository memberRepository, BranchContext branchContext) {
        this.memberRepository = memberRepository;
        this.branchContext = branchContext;
    }

    @GetMapping("/count")
    public ResponseEntity<java.util.Map<String, Long>> getMemberCount() {
        return ResponseEntity.ok(java.util.Map.of("total", memberRepository.count()));
    }

    @GetMapping
    public ResponseEntity<?> getMembers(
            HttpServletRequest request,
            @RequestParam(value = "branchOnly", defaultValue = "false") boolean branchOnly,
            @RequestParam(value = "summary", defaultValue = "false") boolean summary) {
        Integer branchId = branchOnly ? branchContext.extractBranchId(request) : null;
        if (summary) {
            return ResponseEntity.ok(memberRepository.findMemberSummaries(branchId));
        }

        List<Member> members = (branchOnly && branchId != null)
                ? memberRepository.findByRegisteredBranchId(branchId)
                : memberRepository.findAll();
        return ResponseEntity.ok(members);
    }

    @GetMapping("/{id}")
    public ResponseEntity<Member> getMemberById(@PathVariable UUID id) {
        return memberRepository.findByIdIgnoreTenant(id)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/search")
    public ResponseEntity<List<Member>> searchMembers(@RequestParam("q") String query, HttpServletRequest request) {
        Integer branchId = branchContext.extractBranchId(request);
        
        List<Member> members = memberRepository.findAll().stream()
                .filter(m -> branchId == null || branchId.equals(m.getRegisteredBranchId()))
                .filter(m -> {
                    String q = query.toLowerCase().replace(" ", "");
                    boolean matchName = m.getFullName() != null && m.getFullName().toLowerCase().replace(" ", "").contains(q);
                    boolean matchNameInitials = m.getNameWithInitials() != null && m.getNameWithInitials().toLowerCase().replace(" ", "").contains(q);
                    boolean matchNic = m.getNic() != null && m.getNic().toLowerCase().replace(" ", "").contains(q);
                    boolean matchMembershipNum = m.getMembershipNumber() != null && m.getMembershipNumber().toLowerCase().replace(" ", "").contains(q);
                    boolean matchGuardianNic = m.getGuardianNic() != null && m.getGuardianNic().toLowerCase().replace(" ", "").contains(q);
                    return matchName || matchNameInitials || matchNic || matchMembershipNum || matchGuardianNic;
                })
                .collect(Collectors.toList());
        return ResponseEntity.ok(members);
    }

    @PostMapping
    public ResponseEntity<?> registerMember(@jakarta.validation.Valid @RequestBody Member member, HttpServletRequest request) {
        if (member.getNic() == null || member.getNic().trim().isEmpty()) {
            return ResponseEntity.badRequest().body("NIC must be provided");
        }

        Optional<Member> existing = memberRepository.findByNic(member.getNic());
        if (existing.isPresent()) {
            if (member.getMemberId() == null || !existing.get().getMemberId().equals(member.getMemberId())) {
                return ResponseEntity.badRequest().body("NIC already registered");
            }
        }

        Integer branchId = branchContext.extractBranchId(request);
        member.setRegisteredBranchId(branchId != null ? branchId : 1);
        member.setStatus("ACTIVE");
        
        Member saved = memberRepository.save(member);
        return ResponseEntity.ok(saved);
    }
}
