package com.peoplesleader.controller;

import com.peoplesleader.dto.SaveRequest;
import com.peoplesleader.dto.SaveResponse;
import com.peoplesleader.service.SaveGameService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import java.util.List;

/** URLs for one player's saves: /api/players/{playerId}/saves. */
@RestController
@RequestMapping("/api/players/{playerId}/saves")
public class SaveGameController {

    private final SaveGameService saveService;

    public SaveGameController(SaveGameService saveService) {
        this.saveService = saveService;
    }

    @GetMapping
    public List<SaveResponse> list(@PathVariable Long playerId) {
        return saveService.list(playerId);
    }

    @GetMapping("/{saveId}")
    public SaveResponse get(@PathVariable Long playerId, @PathVariable Long saveId) {
        return saveService.get(playerId, saveId);
    }

    @PostMapping
    public SaveResponse save(@PathVariable Long playerId, @Valid @RequestBody SaveRequest request) {
        return saveService.save(playerId, request);
    }

    @DeleteMapping("/{saveId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long playerId, @PathVariable Long saveId) {
        saveService.delete(playerId, saveId);
    }
}
