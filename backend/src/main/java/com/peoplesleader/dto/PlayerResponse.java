package com.peoplesleader.dto;

import com.peoplesleader.model.Player;
import java.time.Instant;

/** JSON the API sends back for a player. */
public record PlayerResponse(Long id, String username, String displayName, Instant createdAt) {
    public static PlayerResponse from(Player p) {
        return new PlayerResponse(p.getId(), p.getUsername(), p.getDisplayName(), p.getCreatedAt());
    }
}
