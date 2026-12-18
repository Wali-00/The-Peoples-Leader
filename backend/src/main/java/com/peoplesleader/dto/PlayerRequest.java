package com.peoplesleader.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** JSON the game sends to log in / create a player. */
public record PlayerRequest(
        @NotBlank @Size(min = 3, max = 40)
        @Pattern(regexp = "[a-zA-Z0-9_]+", message = "only letters, numbers and _")
        String username,
        @Size(max = 60) String displayName) { }
