package com.peoplesleader.dto;

import com.peoplesleader.model.SaveGame;

/**
 * JSON for one save. Field names match the frontend's SaveData,
 * so the game can use it directly: { id, name, chapter, mission, player, savedAt }.
 */
public record SaveResponse(String id, String name, int chapter, int mission,
                           PositionDto player, long savedAt) {
    public static SaveResponse from(SaveGame s) {
        return new SaveResponse(String.valueOf(s.getId()), s.getName(), s.getChapter(),
                s.getMission(), PositionDto.from(s.getPosition()),
                s.getUpdatedAt().toEpochMilli());
    }
}
