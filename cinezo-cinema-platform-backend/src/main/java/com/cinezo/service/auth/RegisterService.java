package com.cinezo.service.auth;

import com.cinezo.service.mail.EmailService;


import java.time.LocalDateTime;
import java.util.Random;

import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import com.cinezo.dtos.auth.RegisterRequestDTO;
import com.cinezo.models.Otp;
import com.cinezo.repositories.auth.OtpRepository;
import com.cinezo.repositories.users.UserRepository;

@Service
public class RegisterService {

    private final UserRepository userRepo;
    private final OtpRepository otpRepo;
    private final EmailService emailService;
    private final PasswordEncoder encoder;

    public RegisterService(
            UserRepository userRepo,
            OtpRepository otpRepo,
            EmailService emailService,
            PasswordEncoder encoder) {
        this.userRepo = userRepo;
        this.otpRepo = otpRepo;
        this.emailService = emailService;
        this.encoder = encoder;
    }

    /**
     * Gửi OTP đăng ký (không tạo user trước)
     */
    public void sendOtp(String email) {
        if (userRepo.existsByEmail(email)) {
            throw new RuntimeException("Email đã tồn tại");
        }

        // Rate Limit: 3 OTP / 10 phút
        int count = otpRepo.countRecentRequests(email, 10, Otp.OtpPurpose.REGISTER);
        if (count >= 3) {
            throw new RuntimeException("Bạn đã gửi quá nhiều OTP, vui lòng thử lại sau ít phút.");
        }

        String otp = String.format("%06d", new Random().nextInt(999999));

        otpRepo.save(new Otp(
            email,
            otp,
            Otp.OtpPurpose.REGISTER,
            LocalDateTime.now().plusMinutes(5)
        ));

        emailService.sendOtp(email, otp);
    }



    /**
     * Xác thực OTP & tạo user
     */
    public void verify(RegisterRequestDTO req, String otpCode) {

        // 1) Lấy OTP
        var otpOptional = otpRepo.findLatestValid(req.getEmail(), Otp.OtpPurpose.REGISTER);

        Otp otp = otpOptional.orElseThrow(() -> 
            new RuntimeException("OTP không hợp lệ hoặc đã hết hạn")
        );

        // 2) Tạo user sau khi OTP hợp lệ
        int userId = userRepo.createUser(req, encoder.encode(req.getPassword()));

        if (userId <= 0) {
            throw new RuntimeException("Không thể tạo tài khoản. Vui lòng thử lại.");
        }
        // 3) Gắn user vào OTP + đánh dấu đã sử dụng
        otpRepo.attachUserAndMarkUsed(otp.getId(), userId);
    }

}
