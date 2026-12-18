package com.peoplesleader.model;

import jakarta.persistence.*;

/**
 * One named save of a player: chapter, mission and the hero's position.
 * A player cannot have two saves with the same name (saving again overwrites).
 */
@Entity
@Table(name = "save_games",
       uniqueConstraints = @UniqueConstraint(columnNames = {"player_id", "name"}))
public class SaveGame extends BaseEntity {

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "player_id", nullable = false)
    private Player player;

    @Column(nullable = false, length = 40)
    private String name;

    @Column(nullable = false)
    private int chapter;

    @Column(nullable = false)
    private int mission;

    @Embedded
    private Position position;

    protected SaveGame() { }

    public SaveGame(Player player, String name) {
        this.player = player;
        this.name = name;
    }

    /** Copies new progress into this save (used for new saves and overwrites). */
    public void update(int chapter, int mission, Position position) {
        this.chapter = chapter;
        this.mission = mission;
        this.position = position;
    }

    public Player getPlayer() { return player; }
    public String getName() { return name; }
    public int getChapter() { return chapter; }
    public int getMission() { return mission; }
    public Position getPosition() { return position; }
}
