package com.peoplesleader.service;

import com.peoplesleader.dto.LoginRequest;
import com.peoplesleader.dto.PlayerResponse;
import com.peoplesleader.dto.RegisterRequest;
import com.peoplesleader.exception.ConflictException;
import com.peoplesleader.exception.NotFoundException;
import com.peoplesleader.exception.UnauthorizedException;
import com.peoplesleader.model.Player;
import com.peoplesleader.repository.PlayerRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Player rules: unique usernames, hashed passwords. Implements PlayerService. */
@Service
@Transactional
public class PlayerServiceImpl implements PlayerService {

    private static final String WRONG_LOGIN = "ইউজারনেম বা পাসওয়ার্ড ভুল";

    private final PlayerRepository players;
    private final PasswordEncoder encoder;

    public PlayerServiceImpl(PlayerRepository players, PasswordEncoder encoder) {
        this.players = players;
        this.encoder = encoder;
    }

    @Override
    public PlayerResponse register(RegisterRequest request) {
        String username = normalize(request.username());
        if (players.findByUsername(username).isPresent()) {
            throw new ConflictException("এই ইউজারনেম আগেই নেওয়া হয়েছে");
        }
        String display = (request.displayName() == null || request.displayName().isBlank())
                ? request.username().trim() : request.displayName().trim();
        Player player = players.save(new Player(username, display, encoder.encode(request.password())));
        return PlayerResponse.from(player);
    }

    @Override
    public PlayerResponse login(LoginRequest request) {
        Player player = players.findByUsername(normalize(request.username()))
                .orElseThrow(() -> new UnauthorizedException(WRONG_LOGIN));
        if (player.getPasswordHash() == null) {
            // Account from before passwords existed: this first login sets the password.
            player.setPasswordHash(encoder.encode(request.password()));
        } else if (!encoder.matches(request.password(), player.getPasswordHash())) {
            throw new UnauthorizedException(WRONG_LOGIN);
        }
        return PlayerResponse.from(player);
    }

    @Override
    @Transactional(readOnly = true)
    public PlayerResponse get(Long id) {
        return players.findById(id).map(PlayerResponse::from)
                .orElseThrow(() -> new NotFoundException("Player " + id + " not found"));
    }

    private static String normalize(String username) {
        return username.trim().toLowerCase();
    }
}
