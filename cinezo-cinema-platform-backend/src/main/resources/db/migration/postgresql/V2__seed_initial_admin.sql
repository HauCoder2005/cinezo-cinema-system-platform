-- Initial administrator requested for first deployment.
-- Password is a BCrypt hash of the bootstrap password; rotate it after first login.
INSERT INTO "user" (role_id, cinema_id, position, full_name, email, password, is_active)
SELECT id, NULL, NULL, 'System Administrator', 'admin@gmail.com',
       '$2b$12$jxkXpX51CWdT5r98VQ1HU.HiofBZYzeCOnHda1Z5jgecA2Tmj001u', 1
FROM role
WHERE name = 'ADMIN';
