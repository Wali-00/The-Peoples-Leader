package com.peoplesleader.service;

import com.peoplesleader.dto.LoginRequest;
import com.peoplesleader.dto.PlayerResponse;
import com.peoplesleader.dto.RegisterRequest;

/** What the app can do with players. OOP: interface (abstraction). */
public interface PlayerService {
    /** New account. Fails if the username is taken. */
    PlayerResponse register(RegisterRequest request);
    /** Checks username + password. Fails if either is wrong. */
    PlayerResponse login(LoginRequest request);
    PlayerResponse get(Long id);
}
