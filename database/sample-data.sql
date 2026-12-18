-- Test data: one player with one save (run after schema.sql)
USE peoples_leader;
INSERT INTO players (username, display_name, created_at, updated_at)
VALUES ('tanvir', 'Tanvir', NOW(6), NOW(6));
INSERT INTO save_games (player_id, name, chapter, mission, pos_x, pos_y, pos_z, rot_y, created_at, updated_at)
VALUES (LAST_INSERT_ID(), 'Gram er shuru', 1, 1, 0, 0, 0, 3.14, NOW(6), NOW(6));
