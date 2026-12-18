package com.peoplesleader.controller;

import com.peoplesleader.dto.LoginRequest;
import com.peoplesleader.dto.PlayerResponse;
import com.peoplesleader.dto.RegisterRequest;
import com.peoplesleader.service.PlayerService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

/** URLs for players: register, login, and get one player. */
@RestController
@RequestMapping("/api/players")
public class PlayerController {

    private final PlayerService playerService;

    public PlayerController(PlayerService playerService) {
        this.playerService = playerService;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public PlayerResponse register(@Valid @RequestBody RegisterRequest request) {
        return playerService.register(request);
    }

    @PostMapping("/login")
    public PlayerResponse login(@Valid @RequestBody LoginRequest request) {
        return playerService.login(request);
    }

    @GetMapping("/{id}")
    public PlayerResponse get(@PathVariable Long id) {
        return playerService.get(id);
    }
}
