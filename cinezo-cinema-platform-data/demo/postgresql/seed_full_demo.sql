-- Local development demo only. Run with psql -v ON_ERROR_STOP=1.
-- Showtime week: 2026-12-07 through 2026-12-13, Asia/Ho_Chi_Minh wall time.
-- Re-running inserts only missing rows; it never changes existing business records.
BEGIN;

-- Fresh databases get a small fictional catalogue; imported real movie data is preserved.
INSERT INTO movie (title, short_description, description, duration_minutes, genre, language,
                   director, poster_url, banner_url, release_date, status, agerating)
SELECT v.title, v.short_description, v.short_description, v.duration_minutes, v.genre,
       'Tiếng Việt', 'Cinezo Demo', '/poster/poster.jpg', '/poster/poster.jpg',
       v.release_date::date, v.status, v.agerating
FROM (VALUES
  ('Chuyến Tàu Bình Minh', 'Một hành trình đoàn tụ đầy cảm xúc.', 112, 'DRAMA', '2026-11-20', 'NOW_SHOWING', 'P'),
  ('Thành Phố Sau Cơn Mưa', 'Bí ẩn giữa những con phố quen thuộc.', 126, 'THRILLER', '2026-11-27', 'NOW_SHOWING', 'T13'),
  ('Vệ Tinh Xanh', 'Cuộc phiêu lưu của nhóm bạn trẻ trong không gian.', 118, 'SCI_FI', '2026-12-01', 'NOW_SHOWING', 'P'),
  ('Mùa Hè Của Chúng Ta', 'Tình bạn qua một mùa hè không thể quên.', 105, 'ROMANCE', '2026-12-03', 'NOW_SHOWING', 'P'),
  ('Bí Mật Rừng Sâu', 'Chuyến thám hiểm thay đổi mọi kế hoạch.', 134, 'ADVENTURE', '2026-12-04', 'NOW_SHOWING', 'T13'),
  ('Đội Cứu Hộ Tí Hon', 'Hoạt hình dành cho cả gia đình.', 91, 'ANIMATION', '2026-12-04', 'NOW_SHOWING', 'P'),
  ('Hành Tinh Thứ Chín', 'Bộ phim khoa học viễn tưởng sắp ra mắt.', 121, 'SCI_FI', '2026-12-18', 'COMING_SOON', 'T13'),
  ('Bản Nhạc Cuối Năm', 'Câu chuyện âm nhạc mùa lễ hội.', 109, 'MUSICAL', '2026-12-25', 'COMING_SOON', 'P')
) AS v(title, short_description, duration_minutes, genre, release_date, status, agerating)
WHERE NOT EXISTS (SELECT 1 FROM movie);

INSERT INTO cinema (name, address, phone, description, image_url, is_active)
SELECT v.name, v.address, v.phone, v.description, v.image_url, 1
FROM (VALUES
  ('Cinezo Nguyễn Huệ', '42 Nguyễn Huệ, Phường Sài Gòn, TP. Hồ Chí Minh', '02838220001', 'Rạp trung tâm với phòng chiếu hiện đại.', '/cinemas/cinema-1.jpeg'),
  ('Cinezo Landmark 81', '720A Điện Biên Phủ, Phường Thạnh Mỹ Tây, TP. Hồ Chí Minh', '02838220002', 'Không gian điện ảnh tại Landmark 81.', '/cinemas/cinema-2.jpeg'),
  ('Cinezo Thảo Điền', '12 Quốc Hương, Phường An Khánh, TP. Hồ Chí Minh', '02838220003', 'Điểm hẹn xem phim của gia đình.', '/cinemas/cinema-3.jpeg'),
  ('Cinezo Hà Nội', '18 Tràng Tiền, Phường Hoàn Kiếm, Hà Nội', '02439360004', 'Rạp chiếu tại trung tâm Hà Nội.', '/cinemas/cinema-4.jpeg'),
  ('Cinezo Đà Nẵng', '26 Bạch Đằng, Phường Hải Châu, Đà Nẵng', '02363820005', 'Trải nghiệm màn ảnh lớn bên sông Hàn.', '/cinemas/cinema-5.jpeg')
) AS v(name, address, phone, description, image_url)
WHERE NOT EXISTS (SELECT 1 FROM cinema c WHERE c.name = v.name);

INSERT INTO room (cinema_id, name, type, total_seats, seat_layout, status)
SELECT c.id, v.name, v.type, 60, '[]'::jsonb, 1
FROM cinema c
CROSS JOIN (VALUES ('Phòng 01', '2D'), ('Phòng 02', '3D')) AS v(name, type)
WHERE c.name LIKE 'Cinezo %'
  AND NOT EXISTS (SELECT 1 FROM room r WHERE r.cinema_id = c.id AND r.name = v.name);

INSERT INTO seat (room_id, seat_code, seat_type, extra_price)
SELECT r.id, row_label || seat_number,
       CASE WHEN row_label = 'F' THEN 'COUPLE'
            WHEN row_label IN ('D', 'E') THEN 'VIP' ELSE 'STANDARD' END,
       CASE WHEN row_label = 'F' THEN 30000
            WHEN row_label IN ('D', 'E') THEN 15000 ELSE 0 END
FROM room r
JOIN cinema c ON c.id = r.cinema_id
CROSS JOIN (VALUES ('A'), ('B'), ('C'), ('D'), ('E'), ('F')) AS rows(row_label)
CROSS JOIN generate_series(1, 10) AS nums(seat_number)
WHERE c.name LIKE 'Cinezo %' AND r.name IN ('Phòng 01', 'Phòng 02')
ON CONFLICT (room_id, seat_code) DO NOTHING;

UPDATE room r SET seat_layout = layout.value
FROM (
  SELECT s.room_id,
         jsonb_agg(jsonb_build_object('rowLabel', s.row_label, 'seats', s.seats) ORDER BY s.row_label) AS value
  FROM (
    SELECT room_id, left(seat_code, 1) AS row_label,
           jsonb_agg(jsonb_build_object('id', id, 'code', seat_code, 'type', seat_type)
                     ORDER BY substring(seat_code from 2)::integer) AS seats
    FROM seat GROUP BY room_id, left(seat_code, 1)
  ) s GROUP BY s.room_id
) layout
WHERE r.id = layout.room_id AND r.seat_layout = '[]'::jsonb;

INSERT INTO product (name, description, price, image_url, stock, is_active)
SELECT v.name, v.description, v.price, v.image_url, v.stock, 1
FROM (VALUES
  ('Bắp rang bơ', 'Bắp rang bơ cỡ vừa', 49000, NULL::varchar, 500),
  ('Bắp caramel', 'Bắp caramel cỡ vừa', 59000, NULL::varchar, 400),
  ('Nước ngọt', 'Nước ngọt cỡ vừa', 35000, NULL::varchar, 600),
  ('Nước suối', 'Chai nước suối 500 ml', 20000, NULL::varchar, 600)
) AS v(name, description, price, image_url, stock)
WHERE NOT EXISTS (SELECT 1 FROM product p WHERE p.name = v.name);

INSERT INTO combo (name, description, price, is_active)
SELECT v.name, v.description, v.price, 1
FROM (VALUES
  ('Combo Một Mình', '1 bắp rang bơ + 1 nước ngọt', 75000),
  ('Combo Cặp Đôi', '1 bắp caramel + 2 nước ngọt', 115000),
  ('Combo Gia Đình', '2 bắp rang bơ + 3 nước ngọt', 185000)
) AS v(name, description, price)
WHERE NOT EXISTS (SELECT 1 FROM combo c WHERE c.name = v.name);

INSERT INTO combo_item (combo_id, product_id, quantity)
SELECT c.id, p.id, v.quantity
FROM (VALUES
  ('Combo Một Mình', 'Bắp rang bơ', 1), ('Combo Một Mình', 'Nước ngọt', 1),
  ('Combo Cặp Đôi', 'Bắp caramel', 1), ('Combo Cặp Đôi', 'Nước ngọt', 2),
  ('Combo Gia Đình', 'Bắp rang bơ', 2), ('Combo Gia Đình', 'Nước ngọt', 3)
) AS v(combo_name, product_name, quantity)
JOIN combo c ON c.name = v.combo_name JOIN product p ON p.name = v.product_name
WHERE NOT EXISTS (SELECT 1 FROM combo_item ci WHERE ci.combo_id = c.id AND ci.product_id = p.id);

INSERT INTO voucher (code, description, discount_type, discount_value, min_order_amount,
                     start_at, end_at, usage_limit, used_count)
VALUES
  ('CINEZO10', 'Giảm 10% đơn vé từ 150.000đ', 'PERCENT', 10, 150000, '2026-12-01', '2026-12-31 23:59:59', 500, 0),
  ('CINEZO30K', 'Giảm 30.000đ đơn vé từ 200.000đ', 'AMOUNT', 30000, 200000, '2026-12-01', '2026-12-31 23:59:59', 300, 0),
  ('CINEZOWEEK', 'Giảm 15% tuần 07–13/12', 'PERCENT', 15, 120000, '2026-12-07', '2026-12-13 23:59:59', 200, 0)
ON CONFLICT (code) DO NOTHING;

INSERT INTO price_adjustment (name, adjustment_type, value, apply_on_days, start_date, end_date, is_active)
SELECT v.name, v.adjustment_type, v.value, NULL, '2026-12-12'::date, '2026-12-13'::date, 1
FROM (VALUES
  ('Cuối tuần demo', 'AMOUNT', 10000)
) AS v(name, adjustment_type, value)
WHERE NOT EXISTS (SELECT 1 FROM price_adjustment p WHERE p.name = v.name);

-- Limit this adjustment to the demo weekend; the booking service matches date range OR weekdays.
UPDATE price_adjustment SET apply_on_days = NULL,
                            start_date = '2026-12-12', end_date = '2026-12-13'
WHERE name = 'Cuối tuần demo' AND apply_on_days IS NOT NULL;
-- Repair a row created by the first version of this demo seed.
DELETE FROM price_adjustment
WHERE name = 'Giờ vàng tối demo' AND apply_on_days = 'MONDAY,TUESDAY,WEDNESDAY,THURSDAY,FRIDAY';

INSERT INTO work_shift (name, start_time, end_time)
SELECT v.name, v.start_time::time, v.end_time::time
FROM (VALUES ('Ca sáng', '08:00', '14:00'), ('Ca chiều', '14:00', '20:00'),
             ('Ca tối', '20:00', '02:00')) AS v(name, start_time, end_time)
WHERE NOT EXISTS (SELECT 1 FROM work_shift w WHERE w.name = v.name);

INSERT INTO post (title, slug, excerpt, content, category, cover_url, is_published, published_at)
SELECT v.title, v.slug, v.excerpt, v.content, v.category, v.cover_url, 1, '2026-12-05 09:00:00'::timestamp
FROM (VALUES
  ('Lịch phim tuần 07–13/12 tại Cinezo', 'lich-phim-tuan-07-13-12-2026',
   'Khám phá các suất chiếu mới tại hệ thống Cinezo.',
   '<p>Chọn phim, rạp và khung giờ phù hợp để đặt vé trực tuyến tại Cinezo.</p>', 'TIN_TUC', '/poster/poster.jpg'),
  ('Ưu đãi đặt vé trực tuyến tháng 12', 'uu-dai-ve-thang-12-2026',
   'Dùng mã giảm giá cho đơn vé đủ điều kiện.',
   '<p>Nhập mã CINEZO10 hoặc CINEZO30K ở bước thanh toán để xem ưu đãi áp dụng.</p>', 'UU_DAI', '/poster/poster.jpg'),
  ('Hướng dẫn nhận vé QR tại rạp', 'huong-dan-nhan-ve-qr-cinezo',
   'Các bước sử dụng mã QR sau khi đặt vé.',
   '<p>Sau khi thanh toán thành công, mở mục Vé của tôi và xuất trình mã QR tại quầy soát vé.</p>', 'HUONG_DAN', '/poster/poster.jpg')
) AS v(title, slug, excerpt, content, category, cover_url)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO banner (title, image_url, link_url, position, is_active)
SELECT v.title, v.image_url, v.link_url, 'HOME', 1
FROM (VALUES
  ('Tuần phim Cinezo', '/poster/poster.jpg', '/movies'),
  ('Đặt vé và chọn ghế trực tuyến', '/cinemas/cinema-2.jpeg', '/movies')
) AS v(title, image_url, link_url)
WHERE NOT EXISTS (SELECT 1 FROM banner b WHERE b.title = v.title);

-- Four fixed daily slots per room; 174-minute films still leave at least 36 minutes before the next slot.
-- Existing schedules take precedence, including the cleaning buffer of 15 minutes.
WITH slots AS (
  SELECT r.id AS room_id, day::date AS show_date, slot.slot_time,
         row_number() OVER (ORDER BY r.id, day, slot.slot_time) AS ordinal
  FROM room r JOIN cinema c ON c.id = r.cinema_id
  CROSS JOIN generate_series('2026-12-07'::date, '2026-12-13'::date, interval '1 day') day
  CROSS JOIN (VALUES ('09:00'::time), ('12:30'::time), ('16:00'::time), ('19:30'::time)) slot(slot_time)
  WHERE c.name LIKE 'Cinezo %' AND r.name IN ('Phòng 01', 'Phòng 02') AND r.status = 1
), planned AS (
  SELECT s.room_id, m.id AS movie_id, s.show_date + s.slot_time AS start_time,
         s.show_date + s.slot_time + make_interval(mins => m.duration_minutes) AS end_time,
         CASE WHEN extract(isodow FROM s.show_date) IN (6, 7) THEN 95000 ELSE 85000 END AS base_price
  FROM slots s
  JOIN LATERAL (
    SELECT id, duration_minutes FROM movie
    WHERE status = 'NOW_SHOWING' AND (release_date IS NULL OR release_date <= s.show_date)
      AND (end_date IS NULL OR end_date >= s.show_date)
    ORDER BY md5(id::text || ':' || s.ordinal::text)
    LIMIT 1
  ) m ON true
)
INSERT INTO showtime (movie_id, room_id, start_time, end_time, base_price, status)
SELECT p.movie_id, p.room_id, p.start_time, p.end_time, p.base_price, 'SCHEDULED'
FROM planned p
WHERE NOT EXISTS (
  SELECT 1 FROM showtime existing
  WHERE existing.room_id = p.room_id AND existing.status <> 'CANCELLED'
    AND existing.start_time < p.end_time + interval '15 minutes'
    AND existing.end_time + interval '15 minutes' > p.start_time
);

-- Demo-only accounts, all with password Demo@123456 (BCrypt). Do not use these in production.
INSERT INTO "user" (role_id, full_name, email, password, phone, is_active)
SELECT role.id, v.full_name, v.email,
       '$2b$12$njOdTJFkHtoC6WtJrG/yUuV5/zplSKtsuPM20F4AbUVzbJd/nMUj2', v.phone, 1
FROM (VALUES
  ('Nguyễn Minh An', 'demo.customer1@cinezo.local', '0901000001'),
  ('Trần Gia Hân', 'demo.customer2@cinezo.local', '0901000002'),
  ('Lê Quốc Bảo', 'demo.customer3@cinezo.local', '0901000003')
) AS v(full_name, email, phone)
JOIN role ON role.name = 'CLIENT'
ON CONFLICT (email) DO NOTHING;

INSERT INTO "user" (role_id, cinema_id, position, full_name, email, password, is_active)
SELECT role.id, c.id, v.position, v.full_name || ' ' || c.id,
       'demo.' || v.email_prefix || '.' || c.id || '@cinezo.local',
       '$2b$12$njOdTJFkHtoC6WtJrG/yUuV5/zplSKtsuPM20F4AbUVzbJd/nMUj2', 1
FROM cinema c
CROSS JOIN (VALUES
  ('MANAGER', 'MANAGER', 'Quản lý rạp', 'manager'),
  ('STAFF', 'TICKET_SELLER', 'Nhân viên bán vé', 'seller'),
  ('STAFF', 'TICKET_CHECKER', 'Nhân viên soát vé', 'checker')
) AS v(role_name, position, full_name, email_prefix)
JOIN role ON role.name = v.role_name
WHERE c.name LIKE 'Cinezo %'
ON CONFLICT (email) DO NOTHING;

INSERT INTO staff_schedule (staff_id, shift_id, work_date, status, requested_by_role)
SELECT u.id, w.id, day::date, 'ASSIGNED', 'MANAGER'
FROM "user" u JOIN cinema c ON c.id = u.cinema_id
JOIN work_shift w ON w.name = CASE WHEN u.position = 'TICKET_CHECKER' THEN 'Ca chiều' ELSE 'Ca sáng' END
CROSS JOIN generate_series('2026-12-07'::date, '2026-12-13'::date, interval '1 day') day
WHERE c.name LIKE 'Cinezo %' AND u.email LIKE 'demo.%@cinezo.local'
ON CONFLICT (staff_id, shift_id, work_date) DO NOTHING;

-- One paid two-seat booking per cinema and day, leaving the other seats available for testing.
INSERT INTO booking (booking_code, user_id, showtime_id, total_price,
                     payment_status, payment_method, paid_at)
SELECT 'DEMO-' || st.id, customer.id, st.id,
       (st.base_price + CASE WHEN extract(isodow FROM st.start_time) IN (6, 7) THEN 10000 ELSE 0 END) * 2,
       'PAID', 'CASH', CURRENT_TIMESTAMP
FROM showtime st JOIN room r ON r.id = st.room_id
JOIN cinema c ON c.id = r.cinema_id
JOIN LATERAL (
  SELECT id FROM "user"
  WHERE email IN ('demo.customer1@cinezo.local', 'demo.customer2@cinezo.local', 'demo.customer3@cinezo.local')
  ORDER BY id OFFSET ((c.id + extract(doy FROM st.start_time)::integer) % 3) LIMIT 1
) customer ON true
WHERE c.name LIKE 'Cinezo %' AND r.name = 'Phòng 01'
  AND st.start_time::date BETWEEN '2026-12-07' AND '2026-12-13'
  AND st.start_time::time = '19:30' AND st.status = 'SCHEDULED'
ON CONFLICT (booking_code) DO NOTHING;

UPDATE booking b
SET total_price = (st.base_price + CASE WHEN extract(isodow FROM st.start_time) IN (6, 7) THEN 10000 ELSE 0 END) * 2
FROM showtime st
WHERE b.showtime_id = st.id AND b.booking_code = 'DEMO-' || st.id
  AND b.total_price <> (st.base_price + CASE WHEN extract(isodow FROM st.start_time) IN (6, 7) THEN 10000 ELSE 0 END) * 2;

INSERT INTO booking_seat (booking_id, seat_id, seat_price, ticket_code)
SELECT b.id, s.id, b.total_price / 2, b.booking_code || '-' || s.seat_code
FROM booking b JOIN showtime st ON st.id = b.showtime_id
JOIN seat s ON s.room_id = st.room_id AND s.seat_code IN ('A1', 'A2')
WHERE b.booking_code LIKE 'DEMO-%'
  AND NOT EXISTS (SELECT 1 FROM booking_seat bs WHERE bs.booking_id = b.id AND bs.seat_id = s.id)
  AND NOT EXISTS (
    SELECT 1 FROM booking_seat bs JOIN booking other_booking ON other_booking.id = bs.booking_id
    WHERE other_booking.showtime_id = st.id AND bs.seat_id = s.id
      AND other_booking.payment_status IN ('PAID', 'PENDING')
  );

UPDATE booking_seat bs SET seat_price = b.total_price / 2
FROM booking b WHERE bs.booking_id = b.id AND b.booking_code LIKE 'DEMO-%'
  AND bs.seat_price <> b.total_price / 2;

INSERT INTO payment (booking_id, amount, method, provider_payment_id, status, paid_at)
SELECT b.id, b.total_price, 'CASH', b.booking_code, 'SUCCESS', b.paid_at
FROM booking b
WHERE b.booking_code LIKE 'DEMO-%'
  AND NOT EXISTS (SELECT 1 FROM payment p WHERE p.booking_id = b.id);

UPDATE payment p SET amount = b.total_price
FROM booking b WHERE p.booking_id = b.id AND b.booking_code LIKE 'DEMO-%'
  AND p.amount <> b.total_price;

INSERT INTO movie_review (user_id, movie_id, rating, comment)
SELECT u.id, m.id, v.rating, v.comment
FROM (VALUES
  ('demo.customer1@cinezo.local', 1, 5, 'Phim hấp dẫn, trải nghiệm rạp rất tốt.'),
  ('demo.customer2@cinezo.local', 2, 4, 'Hình ảnh đẹp, âm thanh rõ ràng.'),
  ('demo.customer3@cinezo.local', 3, 5, 'Sẽ quay lại xem cùng bạn bè.')
) AS v(email, movie_ordinal, rating, comment)
JOIN "user" u ON u.email = v.email
JOIN LATERAL (SELECT id FROM movie ORDER BY id OFFSET (v.movie_ordinal - 1) LIMIT 1) m ON true
ON CONFLICT (user_id, movie_id) DO NOTHING;

INSERT INTO user_notification (recipient_user_id, type, title, message, action_url, action_label)
SELECT u.id, 'BOOKING', 'Vé mẫu đã sẵn sàng',
       'Xem lịch chiếu và vé mẫu trong mục Vé của tôi.', '/my-tickets', 'Xem vé'
FROM "user" u WHERE u.email LIKE 'demo.customer%@cinezo.local'
  AND NOT EXISTS (SELECT 1 FROM user_notification n
                  WHERE n.recipient_user_id = u.id AND n.title = 'Vé mẫu đã sẵn sàng');

COMMIT;
