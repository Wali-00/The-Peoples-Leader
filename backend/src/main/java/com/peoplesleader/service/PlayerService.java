package com.peoplesleader.service;

import com.peoplesleader.dto.PlayerRequest;
import com.peoplesleader.dto.PlayerResponse;

/** What the app can do with players. OOP: interface (abstraction). */
public interface PlayerService {
    /** Returns the player with this username, creating it the first time. */
    PlayerResponse loginOrCreate(PlayerRequest request);
    PlayerResponse get(Long id);
}
