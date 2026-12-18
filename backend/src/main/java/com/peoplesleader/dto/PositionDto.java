package com.peoplesleader.dto;

import com.peoplesleader.model.Position;

/** Hero position in JSON: { x, y, z, rotY } (same shape as the frontend's SaveData.player). */
public record PositionDto(double x, double y, double z, double rotY) {
    public static PositionDto from(Position p) {
        return new PositionDto(p.getX(), p.getY(), p.getZ(), p.getRotY());
    }
    public Position toPosition() {
        return new Position(x, y, z, rotY);
    }
}
