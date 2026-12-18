package com.peoplesleader.controller;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import java.time.Instant;
import java.util.Map;

/** GET /api/status: the game calls this to know if the server is online. */
@RestController
@RequestMapping("/api/status")
public class StatusController {

    @GetMapping
    public Map<String, Object> status() {
        return Map.of("status", "ok", "service", "peoples-leader-backend", "time", Instant.now().toString());
    }
}
