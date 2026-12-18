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

    protected Player() { } // for JPA

    public Player(String username, String displayName) {
        this.username = username;
        this.displayName = displayName;
    }

    public String getUsername() { return username; }
    public String getDisplayName() { return displayName; }

    public void rename(String displayName) { this.displayName = displayName; }
}
