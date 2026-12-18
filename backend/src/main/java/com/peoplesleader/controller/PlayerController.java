package com.peoplesleader.controller;

import com.peoplesleader.dto.PlayerRequest;
import com.peoplesleader.dto.PlayerResponse;
import com.peoplesleader.service.PlayerService;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

/** URLs for players: POST /api/players, GET /api/players/{id}. */
@RestController
@RequestMapping("/api/players")
public class PlayerController {

    private final PlayerService playerService;

    public PlayerController(PlayerService playerService) {
        this.playerService = playerService;
    }

    @PostMapping
    public PlayerResponse loginOrCreate(@Valid @RequestBody PlayerRequest request) {
        return playerService.loginOrCreate(request);
    }

    @GetMapping("/{id}")
    public PlayerResponse get(@PathVariable Long id) {
        return playerService.get(id);
    }
}
