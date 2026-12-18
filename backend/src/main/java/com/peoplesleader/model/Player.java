package com.peoplesleader.model;

import jakarta.persistence.*;

/** One person who plays the game. Username is unique. */
@Entity
@Table(name = "players")
public class Player extends BaseEntity {

    @Column(nullable = false, unique = true, length = 40)
    private String username;

    @Column(name = "display_name", nullable = false, length = 60)
    private String displayName;

    /** BCrypt hash of the password. The real password is never stored. */
    @Column(name = "password_hash", length = 100)
    private String passwordHash;

    protected Player() { } // for JPA

    public Player(String username, String displayName, String passwordHash) {
        this.username = username;
        this.displayName = displayName;
        this.passwordHash = passwordHash;
    }

    public String getUsername() { return username; }
    public String getDisplayName() { return displayName; }

    public String getPasswordHash() { return passwordHash; }

    public void rename(String displayName) { this.displayName = displayName; }

    /** Old players from Part B1 have no password: the first login sets it. */
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
}
