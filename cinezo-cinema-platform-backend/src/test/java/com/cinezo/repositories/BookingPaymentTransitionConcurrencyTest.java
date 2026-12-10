package com.cinezo.repositories;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.Callable;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.cinezo.models.Booking.PaymentStatus;
import com.cinezo.repositories.booking.BookingRepository;

/**
 * Chứng minh trên database thật (H2) rằng chuyển trạng thái có điều kiện chỉ cho một request thắng.
 */
class BookingPaymentTransitionConcurrencyTest {

    private JdbcTemplate jdbc;
    private BookingRepository repository;

    @BeforeEach
    void setUp() {
        DriverManagerDataSource ds = new DriverManagerDataSource(
                "jdbc:h2:mem:payment_transition;DB_CLOSE_DELAY=-1", "sa", "");
        jdbc = new JdbcTemplate(ds);
        jdbc.execute("CREATE TABLE booking (id INT PRIMARY KEY, payment_status VARCHAR(20), "
                + "paid_at TIMESTAMP, payment_method VARCHAR(20))");
        jdbc.update("INSERT INTO booking (id, payment_status) VALUES (1, 'PENDING')");
        repository = new BookingRepository(jdbc);
    }

    @AfterEach
    void tearDown() {
        jdbc.execute("DROP TABLE booking");
    }

    @Test
    void concurrentSuccessCallbacks_onlyOneTransitionWins() throws Exception {
        int threads = 8;
        ExecutorService pool = Executors.newFixedThreadPool(threads);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<Integer>> results = new ArrayList<>();
        Callable<Integer> pay = () -> {
            start.await();
            return repository.transitionPaymentStatus(1, PaymentStatus.PENDING, PaymentStatus.PAID,
                    LocalDateTime.now(), "MOMO");
        };
        for (int i = 0; i < threads; i++) {
            results.add(pool.submit(pay));
        }
        start.countDown();
        int winners = 0;
        for (Future<Integer> result : results) {
            winners += result.get();
        }
        pool.shutdown();

        assertEquals(1, winners);
        assertEquals("PAID", jdbc.queryForObject("SELECT payment_status FROM booking WHERE id = 1", String.class));
    }

    @Test
    void lateFailureOrCancel_cannotOverwritePaid() {
        assertEquals(1, repository.transitionPaymentStatus(1, PaymentStatus.PENDING, PaymentStatus.PAID,
                LocalDateTime.now(), "VNPAY"));

        assertEquals(0, repository.transitionPaymentStatus(1, PaymentStatus.PENDING, PaymentStatus.FAILED,
                null, "VNPAY"));
        assertEquals(0, jdbc.update(
                "UPDATE booking SET payment_status = 'CANCELLED' WHERE id = ? AND payment_status = 'PENDING'", 1));
        assertEquals("PAID", jdbc.queryForObject("SELECT payment_status FROM booking WHERE id = 1", String.class));
    }
}
