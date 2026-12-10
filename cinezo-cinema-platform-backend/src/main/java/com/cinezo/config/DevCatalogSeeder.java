package com.cinezo.config;

import java.time.LocalDateTime;
import java.time.ZoneId;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.transaction.support.TransactionTemplate;
import java.sql.PreparedStatement;

/** Dữ liệu trình diễn cho môi trường dev; không thay đổi các bản ghi đã có. */
@Configuration
@Profile("dev")
public class DevCatalogSeeder {
    private static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    @Bean
    @ConditionalOnProperty(name = "app.seed.catalog.enabled", havingValue = "true")
    CommandLineRunner seedCatalog(JdbcTemplate db, TransactionTemplate transactionTemplate) {
        return args -> transactionTemplate.executeWithoutResult(status -> seed(db));
    }

    void seed(JdbcTemplate db) {
        int popcorn = product(db, "Bắp rang bơ lớn", "Bắp rang bơ 120 g", 59000);
        int cola = product(db, "Nước ngọt 500 ml", "Nước ngọt có ga 500 ml", 35000);
        product(db, "Nước suối 500 ml", "Nước suối 500 ml", 25000);
        int nachos = product(db, "Nachos phô mai", "Nachos kèm sốt phô mai", 55000);

        combo(db, "Combo Một Mình Cinezo", "1 bắp lớn + 1 nước ngọt", 79000,
                new int[] {popcorn, cola}, new int[] {1, 1});
        combo(db, "Combo Cặp Đôi Cinezo", "1 bắp lớn + 2 nước ngọt", 109000,
                new int[] {popcorn, cola}, new int[] {1, 2});
        combo(db, "Combo Gia Đình Cinezo", "2 bắp lớn + 2 nước ngọt + 1 nachos", 199000,
                new int[] {popcorn, cola, nachos}, new int[] {2, 2, 1});

        LocalDateTime now = LocalDateTime.now(BUSINESS_ZONE);
        voucher(db, "CINEZO10DEV", "Giảm 10% cho đơn từ 150.000đ", "PERCENT", 10,
                150000, now.minusDays(1), now.plusDays(14), 300);
        voucher(db, "CINEZO25KDEV", "Giảm 25.000đ cho đơn từ 200.000đ", "AMOUNT", 25000,
                200000, now.minusDays(1), now.plusDays(7), 150);
        voucher(db, "CINEZOWEEKENDDEV", "Giảm 15% cho đơn từ 250.000đ", "PERCENT", 15,
                250000, now.plusDays(2), now.plusDays(9), 100);
    }

    private int product(JdbcTemplate db, String name, String description, int price) {
        var ids = db.queryForList("SELECT id FROM product WHERE name = ? ORDER BY id LIMIT 1", Integer.class, name);
        if (!ids.isEmpty()) return ids.getFirst();
        var key = new GeneratedKeyHolder();
        db.update(connection -> {
            PreparedStatement statement = connection.prepareStatement(
                    "INSERT INTO product (name, description, price, stock, is_active) VALUES (?, ?, ?, 200, 1)",
                    new String[] {"id"});
            statement.setString(1, name);
            statement.setString(2, description);
            statement.setInt(3, price);
            return statement;
        }, key);
        return key.getKey().intValue();
    }

    private void combo(JdbcTemplate db, String name, String description, int price,
                       int[] productIds, int[] quantities) {
        var ids = db.queryForList("SELECT id FROM combo WHERE name = ? ORDER BY id LIMIT 1", Integer.class, name);
        if (!ids.isEmpty()) return;
        var key = new GeneratedKeyHolder();
        db.update(connection -> {
            PreparedStatement statement = connection.prepareStatement(
                    "INSERT INTO combo (name, description, price, is_active) VALUES (?, ?, ?, 1)",
                    new String[] {"id"});
            statement.setString(1, name);
            statement.setString(2, description);
            statement.setInt(3, price);
            return statement;
        }, key);
        int comboId = key.getKey().intValue();
        for (int i = 0; i < productIds.length; i++) {
            db.update("INSERT INTO combo_item (combo_id, product_id, quantity) VALUES (?, ?, ?)",
                    comboId, productIds[i], quantities[i]);
        }
    }

    private void voucher(JdbcTemplate db, String code, String description, String type, int discount,
                         int minimum, LocalDateTime start, LocalDateTime end, int limit) {
        Integer count = db.queryForObject("SELECT COUNT(*) FROM voucher WHERE code = ?", Integer.class, code);
        if (count != null && count > 0) return;
        db.update("INSERT INTO voucher (code, description, discount_type, discount_value, "
                        + "min_order_amount, start_at, end_at, usage_limit, used_count) "
                        + "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)",
                code, description, type, discount, minimum, start, end, limit);
    }
}
