-- Disposable MySQL 8.4 database only. No production credentials or personal data.
INSERT INTO role (code) VALUES ('CUSTOMER');
INSERT INTO cinema (name,address) VALUES ('Audit Cinema','Test address');
INSERT INTO app_user (role_id,full_name,email,password_hash) VALUES (1,'Audit User','audit@example.invalid','test-only-hash');
INSERT INTO room (cinema_id,name) VALUES (1,'Room A');
INSERT INTO seat (room_id,seat_code) VALUES (1,'A1');
INSERT INTO movie (title,duration_minutes) VALUES ('Audit Movie',120);
INSERT INTO showtime (movie_id,room_id,start_at,end_at,base_price) VALUES (1,1,'2030-01-01 10:00:00','2030-01-01 12:00:00',100000.00);
INSERT INTO showtime_seat (showtime_id,room_id,seat_id) VALUES (1,1,1);
INSERT INTO booking (booking_code,customer_id,showtime_id,total_amount,expires_at) VALUES ('AUDIT-1',1,1,100000.00,'2030-01-01 09:55:00');
INSERT INTO booking_seat (booking_id,showtime_seat_id,seat_price) VALUES (1,1,100000.00);
INSERT INTO payment_attempt (booking_id,method,amount,provider_order_id,provider_payment_id) VALUES (1,'MOMO',100000.00,'ORDER-1','TXN-1');
INSERT INTO ticket (booking_seat_id,ticket_code) VALUES (1,'TICKET-1');
