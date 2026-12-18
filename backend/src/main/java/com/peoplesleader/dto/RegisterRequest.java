package com.peoplesleader.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** JSON for a new account: username, password and an optional display name. */
public record RegisterRequest(
        @NotBlank @Size(min = 3, max = 40)
        @Pattern(regexp = "[a-zA-Z0-9_]+", message = "only letters, numbers and _")
        String username,
        @NotBlank @Size(min = 4, max = 72) String password,
        @Size(max = 60) String displayName) { }
