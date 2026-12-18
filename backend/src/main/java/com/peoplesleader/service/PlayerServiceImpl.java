package com.peoplesleader.service;

import com.peoplesleader.dto.PlayerRequest;
import com.peoplesleader.dto.PlayerResponse;
import com.peoplesleader.exception.NotFoundException;
import com.peoplesleader.model.Player;
import com.peoplesleader.repository.PlayerRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Player rules. Implements PlayerService (polymorphism). */
@Service
@Transactional
public class PlayerServiceImpl implements PlayerService {

    private final PlayerRepository players;

    public PlayerServiceImpl(PlayerRepository players) {
        this.players = players;
    }

    @Override
    public PlayerResponse loginOrCreate(PlayerRequest request) {
        String username = request.username().trim().toLowerCase();
        String display = (request.displayName() == null || request.displayName().isBlank())
                ? request.username().trim() : request.displayName().trim();
        Player player = players.findByUsername(username)
                .orElseGet(() -> players.save(new Player(username, display)));
        return PlayerResponse.from(player);
    }

    @Override
    @Transactional(readOnly = true)
    public PlayerResponse get(Long id) {
        return players.findById(id).map(PlayerResponse::from)
                .orElseThrow(() -> new NotFoundException("Player " + id + " not found"));
    }
}
