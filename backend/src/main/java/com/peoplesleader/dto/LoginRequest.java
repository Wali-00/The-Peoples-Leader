package com.peoplesleader.dto;

import jakarta.validation.constraints.NotBlank;

/** JSON for logging in. */
public record LoginRequest(@NotBlank String username, @NotBlank String password) { }
