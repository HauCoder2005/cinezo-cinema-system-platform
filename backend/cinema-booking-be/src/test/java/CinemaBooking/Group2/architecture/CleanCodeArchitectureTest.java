package CinemaBooking.Group2.architecture;

import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import CinemaBooking.Group2.config.DatabaseSeeder;
import CinemaBooking.Group2.config.SeatScheduledTasks;
import CinemaBooking.Group2.controllers.admin.BookingAdminController;
import CinemaBooking.Group2.controllers.admin.CinemaController;
import CinemaBooking.Group2.controllers.admin.ComboManageController;
import CinemaBooking.Group2.controllers.admin.HomeAdminController;
import CinemaBooking.Group2.controllers.admin.InvoiceController;
import CinemaBooking.Group2.controllers.admin.MovieController;
import CinemaBooking.Group2.controllers.admin.MovieReviewAdminController;
import CinemaBooking.Group2.controllers.admin.PriceAdjustmentAdminController;
import CinemaBooking.Group2.controllers.admin.RoomController;
import CinemaBooking.Group2.controllers.admin.TicketController;
import CinemaBooking.Group2.controllers.admin.UserController;
import CinemaBooking.Group2.controllers.auth.AuthController;
import CinemaBooking.Group2.controllers.client.BookingController;
import CinemaBooking.Group2.controllers.client.ComboController;
import CinemaBooking.Group2.controllers.client.HomeController;
import CinemaBooking.Group2.controllers.client.MovieReviewClientController;
import CinemaBooking.Group2.controllers.client.PaymentController;
import CinemaBooking.Group2.controllers.client.SeatController;
import CinemaBooking.Group2.controllers.client.ShowtimeController;
import CinemaBooking.Group2.controllers.client.ShowtimeSeatMapController;
import CinemaBooking.Group2.repositories.AuditLogRepository;
import CinemaBooking.Group2.repositories.BannerRepository;
import CinemaBooking.Group2.repositories.BookingRepository;
import CinemaBooking.Group2.repositories.BookingSeatRepository;
import CinemaBooking.Group2.repositories.CinemaRepository;
import CinemaBooking.Group2.repositories.DashboardRepository;
import CinemaBooking.Group2.repositories.InvoiceRepository;
import CinemaBooking.Group2.repositories.MovieRepository;
import CinemaBooking.Group2.repositories.MovieReviewRepository;
import CinemaBooking.Group2.repositories.OtpRepository;
import CinemaBooking.Group2.repositories.PaymentRepository;
import CinemaBooking.Group2.repositories.PriceAdjustmentAdminRepository;
import CinemaBooking.Group2.repositories.RefreshTokenRepository;
import CinemaBooking.Group2.repositories.RoomRepository;
import CinemaBooking.Group2.repositories.SeatHoldRepository;
import CinemaBooking.Group2.repositories.SeatRepository;
import CinemaBooking.Group2.repositories.ShowtimeRepository;
import CinemaBooking.Group2.repositories.UserRepository;
import CinemaBooking.Group2.repositories.concessions.ComboItemRepository;
import CinemaBooking.Group2.repositories.concessions.ComboRepository;
import CinemaBooking.Group2.repositories.concessions.ProductRepository;
import CinemaBooking.Group2.repositories.marketing.PostRepository;
import CinemaBooking.Group2.repositories.marketing.VoucherRepository;
import CinemaBooking.Group2.security.CustomUserDetailsService;
import CinemaBooking.Group2.security.JwtAuthFilter;
import CinemaBooking.Group2.security.SecurityConfig;
import CinemaBooking.Group2.service.AuthService;
import CinemaBooking.Group2.service.BannerService;
import CinemaBooking.Group2.service.BookingScheduler;
import CinemaBooking.Group2.service.BookingService;
import CinemaBooking.Group2.service.ChangePasswordService;
import CinemaBooking.Group2.service.CinemaService;
import CinemaBooking.Group2.service.EmailService;
import CinemaBooking.Group2.service.ForgotPasswordService;
import CinemaBooking.Group2.service.InvoiceService;
import CinemaBooking.Group2.service.MarketingService;
import CinemaBooking.Group2.service.MovieReviewService;
import CinemaBooking.Group2.service.MovieService;
import CinemaBooking.Group2.service.PaymentService;
import CinemaBooking.Group2.service.PriceAdjustmentAdminService;
import CinemaBooking.Group2.service.RegisterService;
import CinemaBooking.Group2.service.RoomService;
import CinemaBooking.Group2.service.SeatBookingFacade;
import CinemaBooking.Group2.service.SeatHoldService;
import CinemaBooking.Group2.service.SeatStatusService;
import CinemaBooking.Group2.service.ShowtimeSeatMapService;
import CinemaBooking.Group2.service.ShowtimeService;
import CinemaBooking.Group2.service.TicketService;
import CinemaBooking.Group2.service.UserService;
import CinemaBooking.Group2.service.concessions.ComboService;
import CinemaBooking.Group2.service.concessions.ProductService;

@DisplayName("Phase 05 Clean Code & Architecture Enforcement Tests")
class CleanCodeArchitectureTest {

    private final List<Class<?>> springBeans = List.of(
            // Controllers
            AuthController.class,
            CinemaBooking.Group2.controllers.admin.AdminPostController.class,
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
            CinemaBooking.Group2.controllers.client.ClientPostController.class,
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
            SeatStatusService.class,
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
            RefreshTokenRepository.class,
            ComboItemRepository.class,
            ProductRepository.class,
            ComboRepository.class,
            PaymentRepository.class,
            SeatRepository.class,
            AuditLogRepository.class,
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
