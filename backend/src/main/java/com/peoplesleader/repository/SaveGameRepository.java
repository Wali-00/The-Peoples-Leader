package com.peoplesleader.repository;

import com.peoplesleader.model.SaveGame;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

/** Database queries for save games. */
public interface SaveGameRepository extends JpaRepository<SaveGame, Long> {
    List<SaveGame> findByPlayerIdOrderByUpdatedAtDesc(Long playerId);
    Optional<SaveGame> findByPlayerIdAndName(Long playerId, String name);
    Optional<SaveGame> findByIdAndPlayerId(Long id, Long playerId);
}
