package com.hmcs.auth.repository;

import com.hmcs.auth.entity.Federation;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

public interface FederationRepository extends JpaRepository<Federation, Integer> {
    Optional<Federation> findByCode(String code);
}
