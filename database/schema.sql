-- The People's Leader: MySQL schema (Backend Part B1 + B3 passwords)
-- Spring Boot creates these tables by itself (ddl-auto=update).
-- This file is for the report/viva and for creating the database by hand.

CREATE DATABASE IF NOT EXISTS peoples_leader
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE peoples_leader;

-- One row per player
CREATE TABLE IF NOT EXISTS players (
  id            BIGINT       NOT NULL AUTO_INCREMENT,
  username      VARCHAR(40)  NOT NULL,
  display_name  VARCHAR(60)  NOT NULL,
  password_hash VARCHAR(100) NULL,      -- BCrypt hash (B3); NULL = old account, first login sets it
  created_at    DATETIME(6)  NOT NULL,
  updated_at    DATETIME(6)  NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_players_username (username)
);

-- One row per named save; same player + same name = overwrite
CREATE TABLE IF NOT EXISTS save_games (
  id          BIGINT       NOT NULL AUTO_INCREMENT,
  player_id   BIGINT       NOT NULL,
  name        VARCHAR(40)  NOT NULL,
  chapter     INT          NOT NULL,
  mission     INT          NOT NULL,
  pos_x       DOUBLE       NOT NULL,
  pos_y       DOUBLE       NOT NULL,
  pos_z       DOUBLE       NOT NULL,
  rot_y       DOUBLE       NOT NULL,
  created_at  DATETIME(6)  NOT NULL,
  updated_at  DATETIME(6)  NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uk_save_player_name (player_id, name),
  CONSTRAINT fk_save_player FOREIGN KEY (player_id)
    REFERENCES players (id) ON DELETE CASCADE
);
