package com.cinezo.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;

import com.cinezo.models.User;
import com.cinezo.repositories.users.UserRepository;

@Configuration
@Profile("dev")
public class DatabaseSeeder {

    private static final Logger logger = LoggerFactory.getLogger(DatabaseSeeder.class);

    @Bean
    @ConditionalOnProperty(name = "app.seed.admin.enabled", havingValue = "true")
    public CommandLineRunner initAdminAccount(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${app.seed.admin.email:}") String adminEmail,
            @Value("${app.seed.admin.password:}") String adminPassword) {
        
        return args -> {
            if (adminEmail.isBlank() || adminPassword.isBlank()) {
                throw new IllegalStateException("Dev admin seed requires email and password");
            }

            if (userRepository.existsByEmail(adminEmail)) {
                return;
            }

            User admin = new User();
            admin.setFullName("Admin System");
            admin.setEmail(adminEmail);
            admin.setPassword(passwordEncoder.encode(adminPassword));
            admin.setPhone("09090000000");
            admin.setRoleId(1); 
            admin.setIsActive(1); 
            
            userRepository.save(admin);
            logger.info("Đã tạo nhanh Admin (role_id=1) thành công!");
        };
    }
}
