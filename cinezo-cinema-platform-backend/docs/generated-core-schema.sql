-- Generated from MySQL-verified migration files; proposed redesign. Do not edit independently.
-- Source: V01__core_identity_cinema_catalog.sql
-- New empty database only. Proposed lifecycle policy; see business-audit/cinema/branch-lifecycle.md.
CREATE TABLE role (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  code VARCHAR(32) NOT NULL,
  CONSTRAINT uq_role_code UNIQUE (code)
) ENGINE=InnoDB;

CREATE TABLE cinema (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  address VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  description TEXT,
  image_url VARCHAR(500),
  operational_status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  status_reason VARCHAR(500),
  status_changed_at DATETIME(6),
  status_changed_by BIGINT,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT ck_cinema_status CHECK (operational_status IN ('ACTIVE','TEMPORARILY_CLOSED','PERMANENTLY_CLOSED'))
) ENGINE=InnoDB;

CREATE TABLE app_user (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  role_id BIGINT NOT NULL,
  cinema_id BIGINT,
  position VARCHAR(32),
  full_name VARCHAR(150) NOT NULL,
  email VARCHAR(150) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone VARCHAR(20),
  avatar_url VARCHAR(500),
  account_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT uq_user_email UNIQUE (email),
  CONSTRAINT fk_user_role FOREIGN KEY (role_id) REFERENCES role(id),
  CONSTRAINT fk_user_cinema FOREIGN KEY (cinema_id) REFERENCES cinema(id),
  CONSTRAINT ck_user_status CHECK (account_status IN ('ACTIVE','LOCKED','DISABLED'))
) ENGINE=InnoDB;

ALTER TABLE cinema ADD CONSTRAINT fk_cinema_status_actor FOREIGN KEY (status_changed_by) REFERENCES app_user(id);

CREATE TABLE room (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  cinema_id BIGINT NOT NULL,
  name VARCHAR(100) NOT NULL,
  format VARCHAR(50),
  operational_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT uq_room_name UNIQUE (cinema_id,name),
  CONSTRAINT fk_room_cinema FOREIGN KEY (cinema_id) REFERENCES cinema(id),
  CONSTRAINT ck_room_status CHECK (operational_status IN ('ACTIVE','MAINTENANCE','RETIRED'))
) ENGINE=InnoDB;

CREATE TABLE seat (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  room_id BIGINT NOT NULL,
  seat_code VARCHAR(12) NOT NULL,
  seat_type VARCHAR(16) NOT NULL DEFAULT 'STANDARD',
  extra_price DECIMAL(13,2) NOT NULL DEFAULT 0,
  operational_status VARCHAR(16) NOT NULL DEFAULT 'ACTIVE',
  CONSTRAINT uq_room_seat UNIQUE (room_id,seat_code),
  CONSTRAINT uq_seat_room_pair UNIQUE (id,room_id),
  CONSTRAINT fk_seat_room FOREIGN KEY (room_id) REFERENCES room(id),
  CONSTRAINT ck_seat_type CHECK (seat_type IN ('STANDARD','VIP','COUPLE')),
  CONSTRAINT ck_seat_price CHECK (extra_price >= 0),
  CONSTRAINT ck_seat_status CHECK (operational_status IN ('ACTIVE','BROKEN','RETIRED'))
) ENGINE=InnoDB;

CREATE TABLE movie (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  duration_minutes SMALLINT UNSIGNED NOT NULL,
  genre VARCHAR(100),
  language VARCHAR(50),
  format VARCHAR(50),
  poster_url VARCHAR(500),
  release_date DATE,
  end_date DATE,
  exhibition_status VARCHAR(20) NOT NULL DEFAULT 'COMING_SOON',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT ck_movie_duration CHECK (duration_minutes > 0),
  CONSTRAINT ck_movie_dates CHECK (end_date IS NULL OR release_date IS NULL OR end_date >= release_date),
  CONSTRAINT ck_movie_status CHECK (exhibition_status IN ('COMING_SOON','NOW_SHOWING','ENDED'))
) ENGINE=InnoDB;

-- Source: V02__showtime_inventory.sql
CREATE TABLE showtime (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  movie_id BIGINT NOT NULL,
  room_id BIGINT NOT NULL,
  start_at DATETIME(6) NOT NULL,
  end_at DATETIME(6) NOT NULL,
  base_price DECIMAL(13,2) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'SCHEDULED',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_showtime_movie FOREIGN KEY (movie_id) REFERENCES movie(id),
  CONSTRAINT fk_showtime_room FOREIGN KEY (room_id) REFERENCES room(id),
  CONSTRAINT uq_showtime_room_pair UNIQUE (id,room_id),
  CONSTRAINT ck_showtime_interval CHECK (end_at > start_at),
  CONSTRAINT ck_showtime_price CHECK (base_price >= 0),
  CONSTRAINT ck_showtime_status CHECK (status IN ('SCHEDULED','CANCELLED','COMPLETED')),
  INDEX ix_showtime_room_interval (room_id,start_at,end_at),
  INDEX ix_showtime_movie_start (movie_id,start_at)
) ENGINE=InnoDB;

-- One authoritative row per physical seat and showtime. Booking/payment service must
-- lock this row before changing AVAILABLE -> HELD -> SOLD; no cross-table CHECK exists.
CREATE TABLE showtime_seat (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  showtime_id BIGINT NOT NULL,
  room_id BIGINT NOT NULL,
  seat_id BIGINT NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'AVAILABLE',
  hold_token_hash CHAR(64),
  held_by_user_id BIGINT,
  hold_expires_at DATETIME(6),
  version BIGINT NOT NULL DEFAULT 0,
  CONSTRAINT uq_showtime_seat UNIQUE (showtime_id,seat_id),
  CONSTRAINT fk_inventory_showtime_room FOREIGN KEY (showtime_id,room_id) REFERENCES showtime(id,room_id),
  CONSTRAINT fk_inventory_seat_room FOREIGN KEY (seat_id,room_id) REFERENCES seat(id,room_id),
  CONSTRAINT fk_inventory_holder FOREIGN KEY (held_by_user_id) REFERENCES app_user(id),
  CONSTRAINT ck_inventory_status CHECK (status IN ('AVAILABLE','HELD','SOLD','BLOCKED')),
  CONSTRAINT ck_inventory_hold CHECK ((status = 'HELD' AND hold_token_hash IS NOT NULL AND hold_expires_at IS NOT NULL) OR (status <> 'HELD' AND hold_token_hash IS NULL AND hold_expires_at IS NULL)),
  INDEX ix_inventory_expiry (status,hold_expires_at)
) ENGINE=InnoDB;

-- Source: V03__booking_payment_ticket.sql
CREATE TABLE voucher (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  code VARCHAR(50) NOT NULL,
  discount_type VARCHAR(8) NOT NULL,
  discount_value DECIMAL(13,2) NOT NULL,
  min_order_amount DECIMAL(13,2) NOT NULL DEFAULT 0,
  start_at DATETIME(6),
  end_at DATETIME(6),
  usage_limit INT UNSIGNED,
  used_count INT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT uq_voucher_code UNIQUE (code),
  CONSTRAINT ck_voucher_type CHECK (discount_type IN ('PERCENT','AMOUNT')),
  CONSTRAINT ck_voucher_value CHECK (discount_value >= 0 AND (discount_type <> 'PERCENT' OR discount_value <= 100)),
  CONSTRAINT ck_voucher_window CHECK (end_at IS NULL OR start_at IS NULL OR end_at > start_at),
  CONSTRAINT ck_voucher_usage CHECK (usage_limit IS NULL OR used_count <= usage_limit)
) ENGINE=InnoDB;

CREATE TABLE booking (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  booking_code VARCHAR(50) NOT NULL,
  idempotency_key VARCHAR(80),
  customer_id BIGINT,
  created_by_staff_id BIGINT,
  showtime_id BIGINT NOT NULL,
  voucher_id BIGINT,
  discount_amount DECIMAL(13,2) NOT NULL DEFAULT 0,
  total_amount DECIMAL(13,2) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  expires_at DATETIME(6),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  confirmed_at DATETIME(6),
  CONSTRAINT uq_booking_code UNIQUE (booking_code),
  CONSTRAINT uq_booking_idempotency UNIQUE (idempotency_key),
  CONSTRAINT fk_booking_customer FOREIGN KEY (customer_id) REFERENCES app_user(id),
  CONSTRAINT fk_booking_staff FOREIGN KEY (created_by_staff_id) REFERENCES app_user(id),
  CONSTRAINT fk_booking_showtime FOREIGN KEY (showtime_id) REFERENCES showtime(id),
  CONSTRAINT fk_booking_voucher FOREIGN KEY (voucher_id) REFERENCES voucher(id),
  CONSTRAINT ck_booking_actor CHECK (customer_id IS NOT NULL OR created_by_staff_id IS NOT NULL),
  CONSTRAINT ck_booking_amount CHECK (total_amount >= 0 AND discount_amount >= 0),
  CONSTRAINT ck_booking_status CHECK (status IN ('PENDING','CONFIRMED','EXPIRED','CANCELLED')),
  INDEX ix_booking_customer_created (customer_id,created_at),
  INDEX ix_booking_expiry (status,expires_at)
) ENGINE=InnoDB;

CREATE TABLE booking_seat (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  booking_id BIGINT NOT NULL,
  showtime_seat_id BIGINT NOT NULL,
  seat_price DECIMAL(13,2) NOT NULL,
  CONSTRAINT uq_booking_inventory UNIQUE (booking_id,showtime_seat_id),
  CONSTRAINT fk_booking_seat_booking FOREIGN KEY (booking_id) REFERENCES booking(id),
  CONSTRAINT fk_booking_seat_inventory FOREIGN KEY (showtime_seat_id) REFERENCES showtime_seat(id),
  CONSTRAINT ck_booking_seat_price CHECK (seat_price >= 0),
  INDEX ix_booking_seat_inventory (showtime_seat_id)
) ENGINE=InnoDB;

CREATE TABLE payment_attempt (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  booking_id BIGINT NOT NULL,
  method VARCHAR(12) NOT NULL,
  amount DECIMAL(13,2) NOT NULL,
  provider_order_id VARCHAR(128),
  provider_payment_id VARCHAR(128),
  status VARCHAR(16) NOT NULL DEFAULT 'PENDING',
  successful_booking_id BIGINT GENERATED ALWAYS AS (CASE WHEN status = 'SUCCEEDED' THEN booking_id ELSE NULL END) STORED,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  settled_at DATETIME(6),
  CONSTRAINT fk_payment_booking FOREIGN KEY (booking_id) REFERENCES booking(id),
  CONSTRAINT uq_payment_order UNIQUE (method,provider_order_id),
  CONSTRAINT uq_payment_reference UNIQUE (method,provider_payment_id),
  CONSTRAINT uq_payment_one_success UNIQUE (successful_booking_id),
  CONSTRAINT ck_payment_amount CHECK (amount >= 0),
  CONSTRAINT ck_payment_method CHECK (method IN ('CASH','MOMO','VNPAY')),
  CONSTRAINT ck_payment_status CHECK (status IN ('PENDING','SUCCEEDED','FAILED','CANCELLED','RECONCILIATION_REQUIRED')),
  INDEX ix_payment_booking_created (booking_id,created_at)
) ENGINE=InnoDB;

CREATE TABLE ticket (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  booking_seat_id BIGINT NOT NULL,
  ticket_code VARCHAR(80) NOT NULL,
  issued_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  used_at DATETIME(6),
  used_by_staff_id BIGINT,
  CONSTRAINT uq_ticket_booking_seat UNIQUE (booking_seat_id),
  CONSTRAINT uq_ticket_code UNIQUE (ticket_code),
  CONSTRAINT fk_ticket_booking_seat FOREIGN KEY (booking_seat_id) REFERENCES booking_seat(id),
  CONSTRAINT fk_ticket_staff FOREIGN KEY (used_by_staff_id) REFERENCES app_user(id),
  CONSTRAINT ck_ticket_use CHECK ((used_at IS NULL AND used_by_staff_id IS NULL) OR (used_at IS NOT NULL AND used_by_staff_id IS NOT NULL))
) ENGINE=InnoDB;

-- Source: V04__supporting_business_domains.sql
-- Supporting domains are modeled for preservation and constraints; legacy JDBC remains incompatible.
CREATE TABLE product (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  price DECIMAL(13,2) NOT NULL,
  stock INT UNSIGNED NOT NULL DEFAULT 0,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  image_url VARCHAR(500),
  CONSTRAINT ck_product_price CHECK (price >= 0)
) ENGINE=InnoDB;

CREATE TABLE combo (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  price DECIMAL(13,2) NOT NULL,
  available BOOLEAN NOT NULL DEFAULT TRUE,
  image_url VARCHAR(500),
  CONSTRAINT ck_combo_price CHECK (price >= 0)
) ENGINE=InnoDB;

CREATE TABLE combo_item (
  combo_id BIGINT NOT NULL,
  product_id BIGINT NOT NULL,
  quantity SMALLINT UNSIGNED NOT NULL,
  PRIMARY KEY (combo_id,product_id),
  CONSTRAINT fk_combo_item_combo FOREIGN KEY (combo_id) REFERENCES combo(id),
  CONSTRAINT fk_combo_item_product FOREIGN KEY (product_id) REFERENCES product(id),
  CONSTRAINT ck_combo_item_quantity CHECK (quantity > 0)
) ENGINE=InnoDB;

CREATE TABLE booking_concession (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  booking_id BIGINT NOT NULL,
  product_id BIGINT,
  combo_id BIGINT,
  quantity SMALLINT UNSIGNED NOT NULL,
  unit_price DECIMAL(13,2) NOT NULL,
  item_name_snapshot VARCHAR(255) NOT NULL,
  CONSTRAINT fk_booking_concession_booking FOREIGN KEY (booking_id) REFERENCES booking(id),
  CONSTRAINT fk_booking_concession_product FOREIGN KEY (product_id) REFERENCES product(id),
  CONSTRAINT fk_booking_concession_combo FOREIGN KEY (combo_id) REFERENCES combo(id),
  CONSTRAINT ck_booking_concession_kind CHECK ((product_id IS NULL) <> (combo_id IS NULL)),
  CONSTRAINT ck_booking_concession_value CHECK (quantity > 0 AND unit_price >= 0)
) ENGINE=InnoDB;

CREATE TABLE price_adjustment (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  adjustment_type VARCHAR(8) NOT NULL,
  value DECIMAL(13,2) NOT NULL,
  start_date DATE,
  end_date DATE,
  apply_on_days VARCHAR(50),
  available BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT ck_adjustment_type CHECK (adjustment_type IN ('AMOUNT','PERCENT')),
  CONSTRAINT ck_adjustment_value CHECK (value >= 0 AND (adjustment_type <> 'PERCENT' OR value <= 100)),
  CONSTRAINT ck_adjustment_dates CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
) ENGINE=InnoDB;

CREATE TABLE movie_review (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  author_id BIGINT NOT NULL,
  movie_id BIGINT NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT,
  hidden BOOLEAN NOT NULL DEFAULT FALSE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT uq_review_author_movie UNIQUE (author_id,movie_id),
  CONSTRAINT fk_review_author FOREIGN KEY (author_id) REFERENCES app_user(id),
  CONSTRAINT fk_review_movie FOREIGN KEY (movie_id) REFERENCES movie(id),
  CONSTRAINT ck_review_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB;

CREATE TABLE otp (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT,
  email VARCHAR(150),
  code_hash CHAR(64) NOT NULL,
  purpose VARCHAR(20) NOT NULL,
  expires_at DATETIME(6) NOT NULL,
  consumed_at DATETIME(6),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_otp_user FOREIGN KEY (user_id) REFERENCES app_user(id),
  CONSTRAINT ck_otp_target CHECK (user_id IS NOT NULL OR email IS NOT NULL),
  CONSTRAINT ck_otp_purpose CHECK (purpose IN ('REGISTER','FORGOT_PASSWORD','TWO_FACTOR')),
  INDEX ix_otp_target (email,purpose,expires_at)
) ENGINE=InnoDB;

CREATE TABLE work_shift (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(50) NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  CONSTRAINT uq_shift_name UNIQUE (name)
) ENGINE=InnoDB;

CREATE TABLE staff_schedule (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  staff_id BIGINT NOT NULL,
  shift_id BIGINT NOT NULL,
  cinema_id BIGINT NOT NULL,
  work_date DATE NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'ASSIGNED',
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT uq_schedule_staff_shift_date UNIQUE (staff_id,shift_id,work_date),
  CONSTRAINT fk_schedule_staff FOREIGN KEY (staff_id) REFERENCES app_user(id),
  CONSTRAINT fk_schedule_shift FOREIGN KEY (shift_id) REFERENCES work_shift(id),
  CONSTRAINT fk_schedule_cinema FOREIGN KEY (cinema_id) REFERENCES cinema(id),
  CONSTRAINT ck_schedule_status CHECK (status IN ('ASSIGNED','CONFIRMED','CANCELLED')),
  INDEX ix_schedule_cinema_date (cinema_id,work_date)
) ENGINE=InnoDB;

CREATE TABLE staff_schedule_swap_request (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  schedule_id BIGINT NOT NULL,
  requester_staff_id BIGINT NOT NULL,
  target_staff_id BIGINT NOT NULL,
  approved_schedule_id BIGINT,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING_STAFF_RESPONSE',
  note VARCHAR(500),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_swap_schedule FOREIGN KEY (schedule_id) REFERENCES staff_schedule(id),
  CONSTRAINT fk_swap_requester FOREIGN KEY (requester_staff_id) REFERENCES app_user(id),
  CONSTRAINT fk_swap_target FOREIGN KEY (target_staff_id) REFERENCES app_user(id),
  CONSTRAINT fk_swap_approved_schedule FOREIGN KEY (approved_schedule_id) REFERENCES staff_schedule(id),
  CONSTRAINT ck_swap_distinct CHECK (requester_staff_id <> target_staff_id),
  CONSTRAINT ck_swap_status CHECK (status IN ('PENDING_STAFF_RESPONSE','PENDING_ADMIN_APPROVAL','STAFF_REJECTED','ADMIN_APPROVED','ADMIN_REJECTED','CANCELLED')),
  INDEX ix_swap_target_status (target_staff_id,status)
) ENGINE=InnoDB;

CREATE TABLE staff_schedule_urgent_request (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  schedule_id BIGINT NOT NULL,
  requester_staff_id BIGINT NOT NULL,
  request_type VARCHAR(40) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING_ADMIN_APPROVAL',
  reason VARCHAR(500) NOT NULL,
  expected_arrival_time TIME,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_urgent_schedule FOREIGN KEY (schedule_id) REFERENCES staff_schedule(id),
  CONSTRAINT fk_urgent_requester FOREIGN KEY (requester_staff_id) REFERENCES app_user(id),
  CONSTRAINT ck_urgent_status CHECK (status IN ('PENDING_ADMIN_APPROVAL','ADMIN_APPROVED','ADMIN_REJECTED','CANCELLED')),
  INDEX ix_urgent_staff_status (requester_staff_id,status)
) ENGINE=InnoDB;

CREATE TABLE post (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  author_id BIGINT,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  excerpt VARCHAR(500),
  content LONGTEXT,
  cover_url VARCHAR(500),
  published_at DATETIME(6),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT uq_post_slug UNIQUE (slug),
  CONSTRAINT fk_post_author FOREIGN KEY (author_id) REFERENCES app_user(id)
) ENGINE=InnoDB;

CREATE TABLE banner (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255),
  image_url VARCHAR(500) NOT NULL,
  link_url VARCHAR(500),
  placement VARCHAR(20) NOT NULL DEFAULT 'HOME',
  available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT ck_banner_placement CHECK (placement IN ('HOME','MOVIE_DETAIL','PROMO'))
) ENGINE=InnoDB;

CREATE TABLE user_notification (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  recipient_user_id BIGINT NOT NULL,
  type VARCHAR(80) NOT NULL,
  title VARCHAR(255) NOT NULL,
  message VARCHAR(1000) NOT NULL,
  action_url VARCHAR(500),
  read_at DATETIME(6),
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_notification_user FOREIGN KEY (recipient_user_id) REFERENCES app_user(id),
  INDEX ix_notification_user_read (recipient_user_id,read_at,created_at)
) ENGINE=InnoDB;

CREATE TABLE audit_log (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  actor_user_id BIGINT,
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(100),
  resource_id VARCHAR(100),
  details JSON,
  created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  CONSTRAINT fk_audit_actor FOREIGN KEY (actor_user_id) REFERENCES app_user(id),
  INDEX ix_audit_resource (resource_type,resource_id,created_at)
) ENGINE=InnoDB;

-- Source: V05__transactional_outbox.sql
-- Required for durable business notifications; service must insert in same transaction.
CREATE TABLE outbox_event (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  event_key VARCHAR(100) NOT NULL,
  aggregate_type VARCHAR(50) NOT NULL,
  aggregate_id BIGINT NOT NULL,
  event_type VARCHAR(80) NOT NULL,
  payload JSON NOT NULL,
  occurred_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  available_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  published_at DATETIME(6),
  attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  CONSTRAINT uq_outbox_event_key UNIQUE (event_key),
  INDEX ix_outbox_pending (published_at,available_at,id)
) ENGINE=InnoDB;

-- Source: V06__create_refresh_tokens_table.sql
-- Migration for Refresh Token Table (Phase 06)

CREATE TABLE IF NOT EXISTS refresh_tokens (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at DATETIME NOT NULL,
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revoked_at DATETIME NULL,
    replaced_by_token_hash VARCHAR(64) NULL,
    user_agent VARCHAR(500) NULL,
    ip_address VARCHAR(50) NULL,
    INDEX idx_refresh_tokens_user_id (user_id),
    INDEX idx_refresh_tokens_expires_at (expires_at),
    INDEX idx_refresh_tokens_token_hash (token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
