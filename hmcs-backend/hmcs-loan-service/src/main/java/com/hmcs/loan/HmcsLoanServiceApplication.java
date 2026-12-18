package com.hmcs.loan;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class HmcsLoanServiceApplication {
	public static void main(String[] args) {
		SpringApplication.run(HmcsLoanServiceApplication.class, args);
	}
}
