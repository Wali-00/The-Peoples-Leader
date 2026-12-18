package com.peoplesleader.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/** Where the hero stands in the 3D world. Stored inside the save_games table. */
@Embeddable
public class Position {

    @Column(name = "pos_x", nullable = false) private double x;
    @Column(name = "pos_y", nullable = false) private double y;
    @Column(name = "pos_z", nullable = false) private double z;
    @Column(name = "rot_y", nullable = false) private double rotY;

    protected Position() { }

    public Position(double x, double y, double z, double rotY) {
        this.x = x; this.y = y; this.z = z; this.rotY = rotY;
    }

    public double getX() { return x; }
    public double getY() { return y; }
    public double getZ() { return z; }
    public double getRotY() { return rotY; }
}
