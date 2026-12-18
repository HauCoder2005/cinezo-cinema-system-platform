package com.cinezo.repositories.reporting;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;

import com.cinezo.repositories.booking.BookingAssistantRepository;

class DashboardAssistantReadSqlTest {
    JdbcTemplate db;
    DashboardRepository reports;
    BookingAssistantRepository bookings;
    LocalDate start = LocalDate.of(2026, 12, 1);
    LocalDate end = LocalDate.of(2026, 12, 15);

    @BeforeEach
    void setup() {
        db = new JdbcTemplate(new DriverManagerDataSource("jdbc:h2:mem:" + UUID.randomUUID()
                + ";MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1", "sa", ""));
        db.execute("CREATE TABLE cinema(id int PRIMARY KEY, name varchar)");
        db.execute("CREATE TABLE room(id int PRIMARY KEY, cinema_id int, total_seats int, name varchar)");
        db.execute("CREATE TABLE seat(id int PRIMARY KEY, room_id int, seat_code varchar)");
        db.execute("CREATE TABLE movie(id int PRIMARY KEY, title varchar)");
        db.execute("CREATE TABLE showtime(id int PRIMARY KEY, room_id int, movie_id int, start_time timestamp, status varchar)");
        db.execute("CREATE TABLE booking(id int PRIMARY KEY, showtime_id int, payment_status varchar, paid_at timestamp, booking_code varchar, total_price numeric, created_at timestamp, user_id int)");
        db.execute("CREATE TABLE booking_seat(id int PRIMARY KEY, booking_id int, seat_id int)");
        db.execute("CREATE TABLE \"user\"(id int PRIMARY KEY, full_name varchar, email varchar, phone varchar)");
        db.execute("CREATE TABLE booking_concession(id int PRIMARY KEY, booking_id int, combo_id int, product_id int, quantity int, price numeric)");
        db.execute("CREATE TABLE combo(id int PRIMARY KEY, name varchar)");
        db.execute("CREATE TABLE product(id int PRIMARY KEY, name varchar)");
        db.update("INSERT INTO cinema VALUES (1, 'Nguyễn Huệ'), (2, 'Hai Bà Trưng')");
        db.update("INSERT INTO room VALUES (1, 1, 999, 'Room 1'), (2, 2, 999, 'Room 2')");
        db.update("INSERT INTO seat VALUES (1,1,'A1'), (2,1,'A2'), (3,1,'A3'), (4,2,'B1'), (5,2,'B2')");
        db.update("INSERT INTO movie VALUES (10,'Phim A'), (20,'Phim B')");
        db.update("""
                INSERT INTO showtime VALUES
                (1,1,10,'2026-12-01 00:00:00','SCHEDULED'),
                (2,1,10,'2026-12-15 23:59:59','COMPLETED'),
                (3,2,20,'2026-12-10 10:00:00','SCHEDULED'),
                (4,1,10,'2026-12-10 10:00:00','CANCELLED'),
                (5,1,10,'2026-12-16 00:00:00','SCHEDULED')
                """);
        db.update("INSERT INTO \"user\" VALUES (1, 'Nguyễn Văn An', 'private@example.test', '0900000000')");
        db.update("""
                INSERT INTO booking VALUES
                (1,1,'PAID','2026-11-30 10:00:00','BOOK1',100000,'2026-11-30 09:00:00',1),
                (2,1,'PENDING',NULL,'BOOK2',100000,'2026-12-01 10:00:00',1),
                (3,1,'PAID',NULL,'BOOK3',100000,'2026-12-01 10:00:00',1),
                (4,2,'PAID','2026-12-15 10:00:00','BOOK4',100000,'2026-12-15 10:00:00',1),
                (5,3,'PAID','2026-12-10 10:00:00','OTHER',100000,'2026-12-10 10:00:00',1),
                (6,4,'PAID','2026-12-10 10:00:00','CANCELLED_SHOW',100000,'2026-12-10 10:00:00',1),
                (7,5,'PAID','2026-12-10 10:00:00','OUTSIDE',100000,'2026-12-10 10:00:00',1)
                """);
        db.update("INSERT INTO booking_seat VALUES (1,1,1),(2,1,2),(3,2,3),(4,3,3),(5,4,1),(6,5,4),(7,6,1),(8,7,1)");
        db.update("INSERT INTO combo VALUES (1,'Combo A')");
        db.update("INSERT INTO product VALUES (1,'Nước')");
        db.update("INSERT INTO booking_concession VALUES (1,1,1,NULL,1,50000),(2,1,NULL,1,2,20000)");
        reports = new DashboardRepository(db);
        bookings = new BookingAssistantRepository(db);
    }

    @Test
    void countsCapacityOncePerShowtimeAndOnlyPaidSeatsWithoutJoinMultiplication() {
        var rows = reports.findOccupancy(start, end, null);
        assertEquals(2, rows.size());
        var first = rows.stream().filter(r -> r.movieId() == 10).findFirst().orElseThrow();
        assertEquals(2, first.totalShowtimes());
        assertEquals(6, first.totalCapacity());
        assertEquals(3, first.soldSeats());
        var second = rows.stream().filter(r -> r.movieId() == 20).findFirst().orElseThrow();
        assertEquals(1, second.totalShowtimes());
        assertEquals(2, second.totalCapacity());
        assertEquals(1, second.soldSeats());
    }

    @Test
    void reportCinemaFilterAndEmptyPeriod() {
        assertEquals(1, reports.findOccupancy(start, end, 1).size());
        assertEquals(20, reports.findOccupancy(start, end, 2).getFirst().movieId());
        assertTrue(reports.findOccupancy(start.minusYears(1), end.minusYears(1), null).isEmpty());
    }

    @Test
    void bookingScopeIsAppliedInSqlBeforeDetailLookups() {
        assertNotNull(bookings.findByCode("OTHER", null));
        assertNotNull(bookings.findByCode("OTHER", 2));
        assertNull(bookings.findByCode("OTHER", 1));
        assertNull(bookings.findByCode("MISSING", null));
        var own = bookings.findByCode("BOOK1", 1);
        assertEquals("Nguyễn Văn An", own.customerName());
        assertEquals(java.util.List.of("A1", "A2"), bookings.findSeats(own.bookingId()));
        var concessions = bookings.findConcessions(own.bookingId());
        assertEquals(2, concessions.size());
        assertEquals("Combo A", concessions.get(0).name());
        assertEquals("Nước", concessions.get(1).name());
    }
}
