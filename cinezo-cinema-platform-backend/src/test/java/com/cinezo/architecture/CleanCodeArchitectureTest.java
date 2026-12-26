package com.cinezo.architecture;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.cinezo.config.DatabaseSeeder;
import com.cinezo.config.SeatScheduledTasks;
import com.cinezo.controllers.admin.BookingAdminController;
import com.cinezo.controllers.admin.CinemaController;
import com.cinezo.controllers.admin.ComboManageController;
import com.cinezo.controllers.admin.HomeAdminController;
import com.cinezo.controllers.admin.InvoiceController;
import com.cinezo.controllers.admin.MovieController;
import com.cinezo.controllers.admin.MovieReviewAdminController;
import com.cinezo.controllers.admin.PriceAdjustmentAdminController;
import com.cinezo.controllers.admin.RoomController;
import com.cinezo.controllers.admin.TicketController;
import com.cinezo.controllers.admin.UserController;
import com.cinezo.controllers.auth.AuthController;
import com.cinezo.controllers.client.BookingController;
import com.cinezo.controllers.client.ComboController;
import com.cinezo.controllers.client.HomeController;
import com.cinezo.controllers.client.MovieReviewClientController;
import com.cinezo.controllers.client.PaymentController;
import com.cinezo.controllers.client.SeatController;
import com.cinezo.controllers.client.ShowtimeController;
import com.cinezo.controllers.client.ShowtimeSeatMapController;
import com.cinezo.repositories.content.BannerRepository;
import com.cinezo.repositories.booking.BookingRepository;
import com.cinezo.repositories.booking.BookingSeatRepository;
import com.cinezo.repositories.cinema.CinemaRepository;
import com.cinezo.repositories.reporting.DashboardRepository;
import com.cinezo.repositories.reporting.InvoiceRepository;
import com.cinezo.repositories.movies.MovieRepository;
import com.cinezo.repositories.movies.MovieReviewRepository;
import com.cinezo.repositories.auth.OtpRepository;
import com.cinezo.repositories.pricing.PriceAdjustmentAdminRepository;
import com.cinezo.repositories.auth.EmployeeSessionRepository;
import com.cinezo.repositories.cinema.RoomRepository;
import com.cinezo.repositories.booking.SeatHoldRepository;
import com.cinezo.repositories.cinema.SeatRepository;
import com.cinezo.repositories.showtime.ShowtimeRepository;
import com.cinezo.repositories.users.UserRepository;
import com.cinezo.repositories.concessions.ComboItemRepository;
import com.cinezo.repositories.concessions.ComboRepository;
import com.cinezo.repositories.concessions.ProductRepository;
import com.cinezo.repositories.content.PostRepository;
import com.cinezo.repositories.pricing.VoucherRepository;
import com.cinezo.security.CustomUserDetailsService;
import com.cinezo.security.JwtAuthFilter;
import com.cinezo.security.SecurityConfig;
import com.cinezo.service.auth.AuthService;
import com.cinezo.service.content.BannerService;
import com.cinezo.service.booking.BookingScheduler;
import com.cinezo.service.booking.BookingService;
import com.cinezo.service.auth.ChangePasswordService;
import com.cinezo.service.cinema.CinemaService;
import com.cinezo.service.mail.EmailService;
import com.cinezo.service.auth.ForgotPasswordService;
import com.cinezo.service.reporting.InvoiceService;
import com.cinezo.service.content.MarketingService;
import com.cinezo.service.movies.MovieReviewService;
import com.cinezo.service.movies.MovieService;
import com.cinezo.service.payment.PaymentService;
import com.cinezo.service.pricing.PriceAdjustmentAdminService;
import com.cinezo.service.auth.RegisterService;
import com.cinezo.service.cinema.RoomService;
import com.cinezo.service.booking.SeatBookingFacade;
import com.cinezo.service.booking.SeatHoldService;
import com.cinezo.service.showtime.ShowtimeSeatMapService;
import com.cinezo.service.showtime.ShowtimeService;
import com.cinezo.service.ticket.TicketService;
import com.cinezo.service.users.UserService;
import com.cinezo.service.concessions.ComboService;
import com.cinezo.service.concessions.ProductService;

@DisplayName("Phase 05 Clean Code & Architecture Enforcement Tests")
class CleanCodeArchitectureTest {

    private final List<Class<?>> springBeans = List.of(
            // Controllers
            AuthController.class,
            com.cinezo.controllers.admin.AdminPostController.class,
            PriceAdjustmentAdminController.class,
            InvoiceController.class,
            UserController.class,
            BookingAdminController.class,
            ComboManageController.class,
            TicketController.class,
            CinemaController.class,
            MovieController.class,
            MovieReviewAdminController.class,
            RoomController.class,
            HomeAdminController.class,
            com.cinezo.controllers.client.ClientPostController.class,
            PaymentController.class,
            BookingController.class,
            ComboController.class,
            SeatController.class,
            MovieReviewClientController.class,
            HomeController.class,
            ShowtimeController.class,
            ShowtimeSeatMapController.class,
            // Services
            AuthService.class,
            RegisterService.class,
            ChangePasswordService.class,
            ForgotPasswordService.class,
            ShowtimeService.class,
            InvoiceService.class,
            UserService.class,
            RoomService.class,
            TicketService.class,
            SeatBookingFacade.class,
            BookingScheduler.class,
            BookingService.class,
            ShowtimeSeatMapService.class,
            PaymentService.class,
            EmailService.class,
            SeatHoldService.class,
            BannerService.class,
            CinemaService.class,
            MarketingService.class,
            MovieReviewService.class,
            MovieService.class,
            PriceAdjustmentAdminService.class,
            ComboService.class,
            ProductService.class,
            // Repositories
            EmployeeSessionRepository.class,
            ComboItemRepository.class,
            ProductRepository.class,
            ComboRepository.class,
            SeatRepository.class,
            ShowtimeRepository.class,
            BannerRepository.class,
            BookingRepository.class,
            BookingSeatRepository.class,
            CinemaRepository.class,
            DashboardRepository.class,
            InvoiceRepository.class,
            MovieRepository.class,
            MovieReviewRepository.class,
            OtpRepository.class,
            PriceAdjustmentAdminRepository.class,
            RoomRepository.class,
            SeatHoldRepository.class,
            UserRepository.class,
            PostRepository.class,
            VoucherRepository.class,
            // Security & Config
            SecurityConfig.class,
            JwtAuthFilter.class,
            com.cinezo.security.EmployeeSessionAuthFilter.class,
            com.cinezo.service.auth.EmployeeSessionService.class,
            com.cinezo.security.AuthCookieService.class,
            com.cinezo.security.JwtService.class,
            CustomUserDetailsService.class,
            DatabaseSeeder.class,
            SeatScheduledTasks.class
    );

    @Test
    @DisplayName("Kiem tra: Không còn bất kỳ field-level @Autowired nào trong toàn bộ Spring Beans")
    void testZeroFieldAutowiredInProductionBeans() {
        for (Class<?> clazz : springBeans) {
            for (Field field : clazz.getDeclaredFields()) {
                assertFalse(field.isAnnotationPresent(Autowired.class),
                        "Field " + field.getName() + " trong class " + clazz.getName() + " không được dùng @Autowired");
            }
        }
    }

    @Test
    @DisplayName("Kiem tra: Không tồn tại manual static singleton (_instance) trong các Spring Bean")
    void testNoStaticSingletonInstancesInSpringBeans() {
        for (Class<?> clazz : springBeans) {
            for (Field field : clazz.getDeclaredFields()) {
                if (Modifier.isStatic(field.getModifiers())) {
                    assertFalse(field.getName().equalsIgnoreCase("_instance") || field.getName().equalsIgnoreCase("instance"),
                            "Class " + clazz.getName() + " chứa manual singleton field: " + field.getName());
                }
            }
        }
    }

    @Test
    @DisplayName("Kiem tra: Các dependency field trong Controller, Service, Repository là private final")
    void testSpringBeansDependenciesArePrivateFinal() {
        for (Class<?> clazz : springBeans) {
            if (clazz.getName().contains(".config.") || clazz.getName().contains(".security.")) {
                continue;
            }
            for (Field field : clazz.getDeclaredFields()) {
                if (Modifier.isStatic(field.getModifiers()) || field.isSynthetic()) {
                    continue;
                }
                if (field.isAnnotationPresent(org.springframework.beans.factory.annotation.Value.class)
                        || field.getName().equals("objectMapper")
                        || field.getName().equals("uploadDir")
                        || field.getName().equals("publicPrefix")) {
                    continue;
                }
                int modifiers = field.getModifiers();
                assertTrue(Modifier.isPrivate(modifiers),
                        "Field " + field.getName() + " trong " + clazz.getSimpleName() + " phải là private");
                assertTrue(Modifier.isFinal(modifiers),
                        "Field " + field.getName() + " trong " + clazz.getSimpleName() + " phải là final");
            }
        }
    }
}
