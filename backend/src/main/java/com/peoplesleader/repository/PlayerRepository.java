package com.peoplesleader.repository;

import com.peoplesleader.model.Player;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;

/** Database queries for players. Spring writes the SQL from the method names. */
public interface PlayerRepository extends JpaRepository<Player, Long> {
    Optional<Player> findByUsername(String username);
}
