-- Local development only. This deliberately deletes all business rows except movie.
-- Flyway history is kept so the schema remains managed by migrations.
-- Run with psql -v ON_ERROR_STOP=1 against the local Cinezo PostgreSQL database.
BEGIN;

DO $$
DECLARE table_list text;
BEGIN
  SELECT string_agg(format('%I.%I', schemaname, tablename), ', ' ORDER BY tablename)
    INTO table_list
  FROM pg_tables
  WHERE schemaname = 'public'
    AND tablename NOT IN ('movie', 'flyway_schema_history');
  EXECUTE 'TRUNCATE TABLE ' || table_list || ' RESTART IDENTITY CASCADE';
END $$;

INSERT INTO role (id, name, description) VALUES
  (1, 'ADMIN', 'Administrator'),
  (2, 'CLIENT', 'Customer Client'),
  (3, 'STAFF', 'Cinema Staff'),
  (4, 'MANAGER', 'Cinema Manager');
SELECT setval(pg_get_serial_sequence('role', 'id'), 4);

INSERT INTO cinema (name, address, phone, description, is_active) VALUES
  ('Cinezo Nguyễn Huệ', '42 Nguyễn Huệ, TP. Hồ Chí Minh', '02838220001', 'Chi nhánh trung tâm TP. Hồ Chí Minh', 1),
  ('Cinezo Hà Nội', '18 Tràng Tiền, Hà Nội', '02439360002', 'Chi nhánh trung tâm Hà Nội', 1),
  ('Cinezo Đà Nẵng', '26 Bạch Đằng, Đà Nẵng', '02363820003', 'Chi nhánh trung tâm Đà Nẵng', 1);

INSERT INTO room (cinema_id, name, type, total_seats, seat_layout, status)
SELECT c.id, v.name, v.type, 60, '[]'::jsonb, 1
FROM cinema c
CROSS JOIN (VALUES ('Phòng 01', '2D'), ('Phòng 02', '2D')) AS v(name, type);

INSERT INTO seat (room_id, seat_code, seat_type, extra_price)
SELECT r.id, rows.label || nums.num,
       CASE WHEN rows.label = 'F' THEN 'COUPLE'
            WHEN rows.label IN ('D', 'E') THEN 'VIP' ELSE 'STANDARD' END,
       CASE WHEN rows.label = 'F' THEN 30000
            WHEN rows.label IN ('D', 'E') THEN 15000 ELSE 0 END
FROM room r
CROSS JOIN (VALUES ('A'), ('B'), ('C'), ('D'), ('E'), ('F')) AS rows(label)
CROSS JOIN generate_series(1, 10) AS nums(num);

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
WHERE r.id = layout.room_id;

-- The existing BCrypt hash matches Demo@123456; all accounts are local demo accounts.
INSERT INTO "user" (role_id, cinema_id, position, full_name, email, password, is_active)
VALUES
  (1, NULL, NULL, 'Quản trị demo', 'demo.admin@cinezo.local',
   '$2b$12$njOdTJFkHtoC6WtJrG/yUuV5/zplSKtsuPM20F4AbUVzbJd/nMUj2', 1);

INSERT INTO "user" (role_id, cinema_id, position, full_name, email, password, is_active)
SELECT role.id, cinema.id, account.position, account.full_name, account.email,
       '$2b$12$njOdTJFkHtoC6WtJrG/yUuV5/zplSKtsuPM20F4AbUVzbJd/nMUj2', 1
FROM cinema
CROSS JOIN (VALUES
  ('MANAGER', 'MANAGER', 'Quản lý Nguyễn Huệ', 'demo.manager.nguyenhue@cinezo.local'),
  ('STAFF', 'TICKET_SELLER', 'Nhân viên bán vé Nguyễn Huệ', 'demo.seller.nguyenhue@cinezo.local'),
  ('STAFF', 'CLEANER', 'Nhân viên vệ sinh Nguyễn Huệ', 'demo.cleaner.nguyenhue@cinezo.local')
) AS account(role_name, position, full_name, email)
JOIN role ON role.name = account.role_name
WHERE cinema.name = 'Cinezo Nguyễn Huệ';

INSERT INTO work_shift (name, start_time, end_time)
VALUES ('Ca sáng', '08:00', '14:00'), ('Ca chiều', '14:00', '20:00');

INSERT INTO staff_schedule (staff_id, shift_id, work_date, status, requested_by_role)
SELECT u.id, ws.id, day::date, 'ASSIGNED', 'MANAGER'
FROM "user" u
JOIN work_shift ws ON ws.name = CASE WHEN u.position = 'CLEANER' THEN 'Ca sáng' ELSE 'Ca chiều' END
CROSS JOIN generate_series(
  (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 1,
  (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 5,
  interval '1 day'
) day
WHERE u.position IN ('TICKET_SELLER', 'CLEANER');

-- Four slots per room per day. The scheduler's ten-minute cleanup is included
-- in end_time, and the longest current film still fits the 210-minute spacing.
WITH slots AS (
  SELECT r.id AS room_id, day::date AS show_date, slot.slot_time,
         row_number() OVER (ORDER BY r.id, day, slot.slot_time) AS ordinal
  FROM room r
  CROSS JOIN generate_series(
    (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 1,
    (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date + 7,
    interval '1 day'
  ) day
  CROSS JOIN (VALUES ('09:00'::time), ('12:30'::time),
                     ('16:00'::time), ('19:30'::time)) slot(slot_time)
), planned AS (
  SELECT s.room_id, m.id AS movie_id, s.show_date + s.slot_time AS start_time,
         s.show_date + s.slot_time + make_interval(mins => m.duration_minutes + 10) AS end_time,
         CASE WHEN extract(isodow FROM s.show_date) IN (6, 7) THEN 95000 ELSE 85000 END AS base_price
  FROM slots s
  JOIN LATERAL (
    SELECT id, duration_minutes FROM movie
    WHERE status = 'NOW_SHOWING'
      AND (release_date IS NULL OR release_date <= s.show_date)
      AND (end_date IS NULL OR end_date >= s.show_date)
      AND duration_minutes > 0 AND duration_minutes + 10 <= 210
    ORDER BY md5(id::text || ':' || s.ordinal::text)
    LIMIT 1
  ) m ON true
)
INSERT INTO showtime (movie_id, room_id, start_time, end_time, base_price, status)
SELECT movie_id, room_id, start_time, end_time, base_price, 'SCHEDULED'
FROM planned;

COMMIT;
