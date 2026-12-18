package com.peoplesleader.service;

import com.peoplesleader.dto.SaveRequest;
import com.peoplesleader.dto.SaveResponse;
import com.peoplesleader.exception.NotFoundException;
import com.peoplesleader.model.Player;
import com.peoplesleader.model.SaveGame;
import com.peoplesleader.repository.PlayerRepository;
import com.peoplesleader.repository.SaveGameRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

/** Save/Load rules. */
@Service
@Transactional
public class SaveGameServiceImpl implements SaveGameService {

    private final PlayerRepository players;
    private final SaveGameRepository saves;

    public SaveGameServiceImpl(PlayerRepository players, SaveGameRepository saves) {
        this.players = players;
        this.saves = saves;
    }

    @Override
    @Transactional(readOnly = true)
    public List<SaveResponse> list(Long playerId) {
        requirePlayer(playerId);
        return saves.findByPlayerIdOrderByUpdatedAtDesc(playerId).stream()
                .map(SaveResponse::from).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public SaveResponse get(Long playerId, Long saveId) {
        return SaveResponse.from(requireSave(playerId, saveId));
    }

    @Override
    public SaveResponse save(Long playerId, SaveRequest request) {
        Player player = requirePlayer(playerId);
        String name = request.name().trim();
        SaveGame save = saves.findByPlayerIdAndName(playerId, name)
                .orElseGet(() -> new SaveGame(player, name));
        save.update(request.chapter(), request.mission(), request.player().toPosition());
        return SaveResponse.from(saves.saveAndFlush(save));
    }

    @Override
    public void delete(Long playerId, Long saveId) {
        saves.delete(requireSave(playerId, saveId));
    }

    private Player requirePlayer(Long playerId) {
        return players.findById(playerId)
                .orElseThrow(() -> new NotFoundException("Player " + playerId + " not found"));
    }

    private SaveGame requireSave(Long playerId, Long saveId) {
        return saves.findByIdAndPlayerId(saveId, playerId)
                .orElseThrow(() -> new NotFoundException("Save " + saveId + " not found"));
    }
}
