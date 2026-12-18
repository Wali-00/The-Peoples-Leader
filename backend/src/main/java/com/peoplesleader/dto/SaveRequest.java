package com.peoplesleader.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** JSON the game sends when the player presses Save Game. */
public record SaveRequest(
        @NotBlank @Size(max = 40) String name,
        @Min(1) int chapter,
        @Min(1) int mission,
        @NotNull @Valid PositionDto player) { }
