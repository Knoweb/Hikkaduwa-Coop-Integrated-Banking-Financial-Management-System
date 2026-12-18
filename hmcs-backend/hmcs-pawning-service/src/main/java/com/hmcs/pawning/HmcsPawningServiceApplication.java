package com.hmcs.pawning;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class HmcsPawningServiceApplication {
	public static void main(String[] args) {
		SpringApplication.run(HmcsPawningServiceApplication.class, args);
	}
}
